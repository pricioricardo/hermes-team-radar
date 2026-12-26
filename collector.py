"""Read-only collector for Hermes Kanban boards and profile state.db databases.

Never writes to kanban.db or state.db; opens SQLite databases in URI read-only
mode (?mode=ro) with a short busy timeout so active workers are never blocked.
"""

from __future__ import annotations

import json
import math
import os
import re
import sqlite3
import sys
import time
from contextlib import closing
from pathlib import Path
from typing import Any, Optional

try:
    from hermes_yaml import safe_load as _yaml_safe_load
except ImportError:  # pragma: no cover — standalone fallback outside Hermes runtime
    import yaml as _pyyaml  # type: ignore

    _yaml_safe_load = _pyyaml.safe_load

_SESSION_RE = re.compile(r"^(?:Session|session_id):[ \t]+(\S+)", re.MULTILINE)
_BOARD_SLUG_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
_EVENT_KIND_RE = re.compile(r"[a-z][a-z0-9_-]{0,63}")
_HISTORY_EVENT_LIMIT = 500
_HISTORY_RUN_LIMIT = 200
_SESSION_ID_RE = re.compile(r"[A-Za-z0-9_-]{1,160}")
_LOG_TAIL_BYTES = 65536


def _resolve_active_hermes_home() -> Path:
    try:
        from hermes_constants import get_hermes_home as _core_get_hermes_home

        return Path(_core_get_hermes_home()).expanduser()
    except ImportError:  # pragma: no cover — standalone fallback outside Hermes runtime
        env = os.environ.get("HERMES_HOME")
        return Path(env).expanduser() if env else Path.home() / ".hermes"


def get_hermes_home() -> Path:
    """Resolve the active Hermes home per call via ``hermes_constants.get_hermes_home()``."""
    base = _resolve_active_hermes_home()
    # When invoked from a secondary profile's plugin host, the active home points to
    # <root>/profiles/<name>. Kanban boards and sibling profiles live at <root>.
    has_local_kanban = (base / "kanban").exists() or (base / "kanban.db").exists()
    if not has_local_kanban and base.parent.name == "profiles":
        parent_root = base.parent.parent
        if (parent_root / "kanban").exists() or (parent_root / "kanban.db").exists():
            return parent_root
    return base


def _connect_ro(db_path: Path) -> Optional[sqlite3.Connection]:
    if not db_path.is_file():
        return None
    try:
        uri = f"{db_path.absolute().as_uri()}?mode=ro"
        conn = sqlite3.connect(uri, uri=True, timeout=1.0)
        conn.row_factory = sqlite3.Row
        return conn
    except sqlite3.Error:
        return None


def _read_current_board_slug(home: Path) -> Optional[str]:
    current_path = home / "kanban" / "current"
    if current_path.is_symlink():
        try:
            return current_path.resolve().name
        except OSError:
            return None
    if current_path.is_file():
        try:
            text = current_path.read_text(encoding="utf-8").strip()
            return text or None
        except OSError:
            return None
    return None


def list_boards(hermes_home: Optional[Path] = None) -> list[dict[str, Any]]:
    home = hermes_home or get_hermes_home()
    boards_dir = home / "kanban" / "boards"
    current_slug = _read_current_board_slug(home)

    results: list[dict[str, Any]] = []
    if boards_dir.is_dir():
        for entry in sorted(boards_dir.iterdir(), key=lambda p: p.name):
            if not _BOARD_SLUG_RE.match(entry.name):
                continue
            db = entry / "kanban.db"
            if entry.is_dir() and db.is_file():
                results.append({
                    "slug": entry.name,
                    "db_path": str(db),
                    "is_current": entry.name == current_slug,
                })
    default_db = home / "kanban.db"
    legacy_db = home / "kanban" / "kanban.db"
    chosen_default_db = default_db if default_db.is_file() else (legacy_db if legacy_db.is_file() else None)
    if chosen_default_db is not None and not any(b["slug"] == "default" for b in results):
        results.append({
            "slug": "default",
            "db_path": str(chosen_default_db),
            "is_current": current_slug in (None, "default"),
        })
    return results


def resolve_board_paths(
    board: Optional[str] = None,
    hermes_home: Optional[Path] = None,
) -> tuple[str, Optional[Path], Optional[Path]]:
    """Return ``(slug, db_path, logs_dir)`` for the requested or active Kanban board.

    Hermes stores the ``default`` board at ``<root>/kanban.db`` with worker logs
    under ``<root>/kanban/logs`` (and legacy installs may have ``<root>/kanban/kanban.db``),
    while named boards live at ``<root>/kanban/boards/<slug>/kanban.db`` with logs
    at ``<root>/kanban/boards/<slug>/logs``.

    Board slugs are validated against discovered known boards before resolving paths.
    """
    home = hermes_home or get_hermes_home()
    return _resolve_board_paths(board, home, list_boards(home))


def _resolve_board_paths(board, home, known_boards):
    known_by_slug = {b["slug"]: b for b in known_boards}
    slug = board or os.environ.get("HERMES_KANBAN_BOARD") or _read_current_board_slug(home)
    if slug:
        if not isinstance(slug, str) or not _BOARD_SLUG_RE.match(slug):
            return str(slug), None, None
        entry = known_by_slug.get(slug)
        if entry is None:
            return slug, None, None
        return _board_paths(entry, home)
    if known_boards:
        chosen = next((b for b in known_boards if b.get("is_current")), known_boards[0])
        return _board_paths(chosen, home)
    return "default", None, None


def _board_paths(entry, home):
    db_path = Path(entry["db_path"])
    logs_dir = home / "kanban" / "logs" if db_path == home / "kanban.db" else db_path.parent / "logs"
    return entry["slug"], db_path, logs_dir


def resolve_board_dir(board: Optional[str] = None, hermes_home: Optional[Path] = None) -> tuple[str, Optional[Path]]:
    slug, db_path, _ = resolve_board_paths(board, hermes_home)
    return slug, (db_path.parent if db_path is not None else None)


def collect_history(board: Optional[str] = None, days: int = 7,
                    hermes_home: Optional[Path] = None) -> dict[str, Any]:
    """Return board events and cumulative usage for sessions started in the window."""
    if isinstance(days, bool) or not isinstance(days, int) or not 1 <= days <= 30:
        raise ValueError("days must be an integer from 1 to 30")
    home = hermes_home or get_hermes_home()
    slug, db_path, logs_dir = resolve_board_paths(board, home)
    if db_path is None:
        return {"ok": False, "board": slug, "error": "Kanban board not found"}
    now = time.time()
    cutoff = now - days * 86400
    events: list[dict[str, Any]] = []
    result = {"ok": True, "board": slug, "events": events, "usage": [], "partial": False}
    conn = _connect_ro(db_path)
    if conn is None:
        return {**result, "partial": True}
    with closing(conn):
        deadline = time.monotonic() + 0.25
        conn.set_progress_handler(lambda: time.monotonic() >= deadline, 1000)
        event_cols = _table_columns(conn, "task_events")
        run_cols = _table_columns(conn, "task_runs")
        linked = "run_id" in event_cols and {"id", "task_id", "profile"} <= run_cols
        join = "LEFT JOIN task_runs r ON r.id = e.run_id AND r.task_id = e.task_id" if linked else ""
        profile = "r.profile" if linked else "NULL"
        result["partial"] = not linked
        try:
            rows = conn.execute(
                f"SELECT e.created_at AS ts, {profile} AS profile, e.task_id, e.kind "
                f"FROM task_events e {join} WHERE e.created_at BETWEEN ? AND ? "
                "ORDER BY e.created_at DESC, e.id DESC LIMIT ?",
                (cutoff, now, _HISTORY_EVENT_LIMIT + 1),
            ).fetchall()
            result["partial"] |= len(rows) > _HISTORY_EVENT_LIMIT
            for row in rows[:_HISTORY_EVENT_LIMIT]:
                if not isinstance(row["kind"], str) or not _EVENT_KIND_RE.fullmatch(row["kind"]):
                    result["partial"] = True
                    continue
                events.append(dict(row))
        except sqlite3.Error:
            result["partial"] = True
        runs, markers, partial = _history_run_refs(conn, cutoff, now, event_cols, run_cols)
    result["usage"], usage_partial = _history_usage(home, logs_dir, runs, markers, cutoff, now)
    result["partial"] |= partial or usage_partial
    return result


def _history_run_refs(conn, cutoff, now, event_cols, run_cols):
    if not {"id", "task_id", "profile", "started_at"} <= run_cols:
        return [], {}, True
    ended = "ended_at" if "ended_at" in run_cols else "NULL"
    outcome = "outcome" if "outcome" in run_cols else "NULL"
    # Include attempts started before the window if a session could have started later.
    overlap = " OR ended_at >= ? OR ended_at IS NULL" if ended == "ended_at" else ""
    params = (now, cutoff, cutoff) if overlap else (now, cutoff)
    try:
        runs = conn.execute(
            f"SELECT id, task_id, profile, started_at, {ended} AS ended_at, {outcome} AS outcome "
            f"FROM task_runs WHERE started_at <= ? AND (started_at >= ?{overlap}) "
            "ORDER BY started_at DESC, id DESC LIMIT ?",
            (*params, _HISTORY_RUN_LIMIT + 1),
        ).fetchall()
    except sqlite3.Error:
        return [], {}, True
    partial = len(runs) > _HISTORY_RUN_LIMIT or ended == "NULL"
    markers: dict[tuple[int, str], set[str]] = {}
    if not {"run_id", "kind", "payload", "created_at", "task_id", "id"} <= event_cols:
        partial = True
    else:
        try:
            rows = conn.execute(
                "SELECT run_id, task_id, substr(payload, 1, 4096) AS payload FROM task_events "
                "WHERE kind = 'owner_admitted' AND created_at BETWEEN ? AND ? ORDER BY id DESC LIMIT ?",
                (cutoff, now, _HISTORY_RUN_LIMIT + 1),
            ).fetchall()
            partial |= len(rows) > _HISTORY_RUN_LIMIT
            for row in rows[:_HISTORY_RUN_LIMIT]:
                sid = _marker_session_id(row["payload"])
                if sid:
                    markers.setdefault((row["run_id"], row["task_id"]), set()).add(sid)
                else:
                    partial = True
        except sqlite3.Error:
            partial = True
    return runs[:_HISTORY_RUN_LIMIT], markers, partial


def _marker_session_id(payload):
    try:
        sid = json.loads(payload).get("session_id")
    except (AttributeError, ValueError, TypeError, RecursionError):
        return None
    return sid if isinstance(sid, str) and _SESSION_ID_RE.fullmatch(sid) else None


def _session_ids_from_log(logs_dir: Optional[Path], task_id: str) -> tuple[list[str], bool]:
    if logs_dir is None or not isinstance(task_id, str) or not _SESSION_ID_RE.fullmatch(task_id):
        return [], True
    path = logs_dir / f"{task_id}.log"
    try:
        if not path.is_file() or path.is_symlink():
            return [], True
        with path.open("rb") as log:
            offset = max(0, log.seek(0, os.SEEK_END) - _LOG_TAIL_BYTES)
            log.seek(offset)
            text = log.read(_LOG_TAIL_BYTES).decode("utf-8", errors="replace")
    except OSError:
        return [], True
    if offset:
        text = text.partition("\n")[2]
    matches = list(dict.fromkeys(sid for sid in reversed(_SESSION_RE.findall(text)) if _SESSION_ID_RE.fullmatch(sid)))
    return list(reversed(matches[:32])), bool(offset or len(matches) > 32)


def _finite_number(value):
    return value if isinstance(value, (int, float)) and math.isfinite(value) else None


def _history_usage(home, logs_dir, runs, markers, cutoff, now):
    by_profile: dict[str, dict[str, list[Any]]] = {}
    logs: dict[str, tuple[list[str], bool]] = {}
    partial = False
    for run in runs:
        task_id, profile = run["task_id"], run["profile"]
        if (not isinstance(profile, str) or not _BOARD_SLUG_RE.fullmatch(profile)
                or not isinstance(task_id, str) or _finite_number(run["started_at"]) is None
                or (run["ended_at"] is not None and _finite_number(run["ended_at"]) is None)):
            partial |= run["outcome"] != "spawn_failed"
            continue
        sids = markers.get((run["id"], task_id))
        if not sids:
            if run["outcome"] == "spawn_failed":
                continue
            if task_id not in logs:
                logs[task_id] = _session_ids_from_log(logs_dir, task_id)
            sids, truncated = logs[task_id]
            partial |= truncated or not sids
        for sid in sorted(sids):
            by_profile.setdefault(profile, {}).setdefault(sid, []).append(run)

    usage: list[dict[str, Any]] = []
    deadline = time.monotonic() + 1.0
    metrics = ("model", "ended_at", "input_tokens", "output_tokens", "cache_read_tokens",
               "cache_write_tokens", "estimated_cost_usd", "actual_cost_usd", "api_call_count")
    for n, (profile, candidates) in enumerate(by_profile.items()):
        if n >= 32 or time.monotonic() >= deadline:
            partial = True
            break
        conn = _connect_ro(_profile_state_db(profile, home))
        if conn is None:
            partial = True
            continue
        with closing(conn):
            conn.execute("PRAGMA busy_timeout=50")
            conn.set_progress_handler(lambda: time.monotonic() >= deadline, 1000)
            cols = _table_columns(conn, "sessions")
            if not {"id", "started_at"} <= cols:
                partial = True
                continue
            partial |= not set(metrics) <= cols
            select = ", ".join(col if col in cols else f"NULL AS {col}" for col in metrics)
            sids = list(candidates)[:400]
            partial |= len(candidates) > len(sids)
            marks = ", ".join("?" for _ in sids)
            source = "AND source = 'kanban'" if "source" in cols else ""
            try:
                rows = conn.execute(
                    f"SELECT id, started_at, {select} FROM sessions WHERE id IN ({marks}) {source}", sids,
                ).fetchall()
            except sqlite3.Error:
                partial = True
                continue
        matched_runs = set()
        for row in rows:
            ts = _finite_number(row["started_at"])
            if ts is None:
                partial = True
                continue
            # Legacy worker logs accumulate across attempts; use only sessions whose
            # start lands in a matching run interval. Explicit owner markers win.
            matching = [run for run in candidates[row["id"]] if
                        row["id"] in markers.get((run["id"], run["task_id"]), ()) or
                        (run["started_at"] <= ts and
                         (run["ended_at"] is None or ts <= run["ended_at"] + 1))]
            tasks = {run["task_id"] for run in matching}
            if len(tasks) != 1:
                partial |= len(tasks) > 1
                continue
            matched_runs.update(run["id"] for run in matching)
            if not cutoff <= ts <= now:
                continue
            cache = sum(_finite_number(row[col]) or 0 for col in ("cache_read_tokens", "cache_write_tokens"))
            tokens = cache + sum(_finite_number(row[col]) or 0 for col in ("input_tokens", "output_tokens"))
            cost = _finite_number(row["actual_cost_usd"])
            end = _finite_number(row["ended_at"])
            usage.append(dict(ts=ts, profile=profile, task_id=next(iter(tasks)), model=row["model"],
                              tokens=tokens, cost=cost if cost is not None else _finite_number(row["estimated_cost_usd"]),
                              calls=_finite_number(row["api_call_count"]) or 0, cache=cache,
                              duration=end - ts if end is not None and end >= ts else None))
        partial |= any(run["id"] not in matched_runs for group in candidates.values() for run in group)
    usage.sort(key=lambda row: row["ts"], reverse=True)
    return usage[:_HISTORY_EVENT_LIMIT], partial or len(usage) > _HISTORY_EVENT_LIMIT


def _read_profile_config(profile: str, hermes_home: Path) -> dict[str, Any]:
    if profile == "default":
        cfg_path = hermes_home / "config.yaml"
    else:
        cfg_path = hermes_home / "profiles" / profile / "config.yaml"
    out: dict[str, Any] = {
        "configured_model": None,
        "configured_provider": None,
        "fallback_providers": [],
        "auxiliary": {},
    }
    if not cfg_path.is_file():
        return out
    try:
        data = _yaml_safe_load(cfg_path.read_text(encoding="utf-8")) or {}
    except Exception:
        return out
    if not isinstance(data, dict):
        return out
    model_cfg = data.get("model")
    if isinstance(model_cfg, dict):
        out["configured_model"] = model_cfg.get("default") or model_cfg.get("model")
        out["configured_provider"] = model_cfg.get("provider")
    elif isinstance(model_cfg, str):
        out["configured_model"] = model_cfg
    fb = data.get("fallback_providers")
    if isinstance(fb, list):
        out["fallback_providers"] = [
            {"provider": item.get("provider"), "model": item.get("model")}
            for item in fb if isinstance(item, dict)
        ]
    aux = data.get("auxiliary")
    if isinstance(aux, dict):
        out["auxiliary"] = {
            k: {"provider": v.get("provider"), "model": v.get("model")}
            for k, v in aux.items() if isinstance(v, dict) and (v.get("model") or v.get("provider"))
        }
    return out


def _profile_state_db(profile: str, hermes_home: Path) -> Path:
    if profile == "default":
        return hermes_home / "state.db"
    return hermes_home / "profiles" / profile / "state.db"


def _session_id_from_log(logs_dir: Optional[Path], task_id: str) -> Optional[str]:
    matches, _ = _session_ids_from_log(logs_dir, task_id)
    return matches[-1] if matches else None


def _parse_tool_names(raw_tool_calls: Optional[str]) -> list[str]:
    if not raw_tool_calls:
        return []
    try:
        parsed = json.loads(raw_tool_calls)
    except Exception:
        return []
    names: list[str] = []
    if isinstance(parsed, list):
        for item in parsed:
            if isinstance(item, dict):
                fn = item.get("function")
                if isinstance(fn, dict) and fn.get("name"):
                    names.append(str(fn["name"]))
                elif item.get("name"):
                    names.append(str(item["name"]))
    return names


def _table_columns(conn: sqlite3.Connection, table: str) -> set[str]:
    try:
        return {str(r["name"]) for r in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    except sqlite3.Error:
        return set()


def _optional_rows(conn, sql, params=()):
    try:
        return conn.execute(sql, params).fetchall()
    except sqlite3.Error:
        return []


def _bounded_rows(conn, sql, params=()):
    deadline = time.monotonic() + 0.05
    conn.set_progress_handler(lambda: time.monotonic() >= deadline, 1000)
    try:
        return _optional_rows(conn, sql, params)
    finally:
        conn.set_progress_handler(None, 0)


def _call_signature(raw):
    """Return only an in-memory comparison key for a single tool invocation."""
    try:
        calls = json.loads(raw)
        if not isinstance(calls, list) or len(calls) != 1:
            return None
        call = calls[0].get("function", calls[0])
        name = call["name"]
        args = call["arguments"]
        if isinstance(args, str):
            args = json.loads(args)
        if not isinstance(name, str) or not isinstance(args, dict):
            return None
        return name, json.dumps(args, sort_keys=True, separators=(",", ":"))
    except (AttributeError, KeyError, TypeError, ValueError, RecursionError):
        return None


def _tool_failed(content):
    if not isinstance(content, str):
        return False
    try:
        result = json.loads(content)
    except (ValueError, RecursionError):
        return bool(re.match(r"^(error|exception|traceback)[: (]", content.lstrip(), re.IGNORECASE))
    return isinstance(result, dict) and (
        bool(result.get("error")) or result.get("success") is False or result.get("ok") is False
        or (type(result.get("exit_code")) is int and result["exit_code"] != 0)
    )


def _recent_loop_reason(conn, sid, now):
    cols = _table_columns(conn, "messages")
    if not {"id", "session_id", "role", "tool_calls", "timestamp"} <= cols:
        return None
    active = "AND active = 1" if "active" in cols else ""
    tool_name = "tool_name" if "tool_name" in cols else "NULL"
    error_input = "CASE WHEN role = 'tool' THEN substr(content, 1, 4096) END" if "content" in cols else "NULL"
    rows = _bounded_rows(conn,
        "SELECT role, CASE WHEN length(tool_calls) <= 8192 THEN tool_calls END AS calls, "
        f"{tool_name} AS tool, {error_input} AS error_input, tool_calls IS NOT NULL AS has_calls "
        f"FROM messages WHERE session_id = ? {active} AND timestamp >= ? ORDER BY id DESC LIMIT 24",
        (sid, now - 900),
    )
    error_tool = None
    errors = 0
    for row in rows:
        if row["role"] == "assistant" and row["has_calls"]:
            continue
        if (row["role"] != "tool" or not row["tool"] or not _tool_failed(row["error_input"])
                or (error_tool is not None and row["tool"] != error_tool)):
            break
        error_tool = row["tool"]
        errors += 1
        if errors >= 3:
            return "error"
    latest = None
    repeats = 0
    for row in rows:
        if row["role"] == "tool":
            continue
        if row["role"] != "assistant":
            break
        signature = _call_signature(row["calls"])
        if signature is None or (latest is not None and signature != latest):
            break
        latest = signature
        repeats += 1
        if repeats >= 3:
            return "repeat"
    return None


def _extract_context_tokens(model_config_raw: Any) -> Optional[int]:
    if not model_config_raw or not isinstance(model_config_raw, str):
        return None
    try:
        cfg = json.loads(model_config_raw)
    except Exception:
        return None
    if not isinstance(cfg, dict):
        return None
    anchor = cfg.get("_usage_anchor")
    if isinstance(anchor, dict) and anchor.get("prompt_tokens") is not None:
        try:
            return int(anchor["prompt_tokens"])
        except (TypeError, ValueError):
            return None
    return None


def _inspect_session(state_conn: sqlite3.Connection, session_id: str) -> dict[str, Any]:
    cols = _table_columns(state_conn, "sessions")
    base_cols = [
        "id", "source", "model", "billing_provider", "started_at", "ended_at",
        "last_activity_at", "last_activity_description", "tool_call_count", "message_count",
    ]
    opt_cols = [
        "input_tokens", "output_tokens", "cache_read_tokens", "cache_write_tokens",
        "reasoning_tokens", "estimated_cost_usd", "actual_cost_usd",
        "api_call_count", "model_config", "git_branch", "cwd",
    ]
    select_cols = [c for c in base_cols + opt_cols if c in cols]
    if "id" not in cols:
        return {}
    row = state_conn.execute(
        f"SELECT {', '.join(select_cols)} FROM sessions WHERE id = ?",
        (session_id,),
    ).fetchone()
    if not row:
        return {}
    r = dict(row)
    msgs = _optional_rows(state_conn,
        "SELECT role, tool_name, CASE WHEN length(tool_calls) <= 8192 THEN tool_calls END AS tool_calls, timestamp FROM messages "
        "WHERE session_id = ? AND (role = 'tool' OR tool_calls IS NOT NULL) "
        "ORDER BY id DESC LIMIT 12",
        (session_id,),
    )
    recent_tools: list[dict[str, Any]] = []
    for m in msgs:
        if m["tool_name"]:
            recent_tools.append({"name": m["tool_name"], "timestamp": m["timestamp"]})
        elif m["tool_calls"]:
            for name in reversed(_parse_tool_names(m["tool_calls"])):
                recent_tools.append({"name": name, "timestamp": m["timestamp"]})
        if len(recent_tools) >= 6:
            break

    subagents: list[dict[str, Any]] = []
    sub_rows = _optional_rows(state_conn,
        "SELECT id, model, billing_provider, started_at, ended_at, tool_call_count, last_activity_description "
        "FROM sessions WHERE parent_session_id = ? ORDER BY started_at DESC LIMIT 6",
        (session_id,),
    )
    for s in sub_rows:
        subagents.append({
            "session_id": s["id"],
            "model": s["model"],
            "provider": s["billing_provider"],
            "active": s["ended_at"] is None,
            "tool_call_count": s["tool_call_count"] or 0,
            "last_activity": s["last_activity_description"],
        })

    in_tok = int(r.get("input_tokens") or 0)
    out_tok = int(r.get("output_tokens") or 0)
    cache_read = int(r.get("cache_read_tokens") or 0)
    cache_write = int(r.get("cache_write_tokens") or 0)
    reasoning_tok = int(r.get("reasoning_tokens") or 0)
    cost = r.get("actual_cost_usd")
    if cost is None:
        cost = r.get("estimated_cost_usd")

    return {
        "session_id": r.get("id"),
        "source": r.get("source"),
        "actual_model": r.get("model"),
        "actual_provider": r.get("billing_provider"),
        "started_at": r.get("started_at"),
        "ended_at": r.get("ended_at"),
        "last_activity_at": r.get("last_activity_at"),
        "last_activity": r.get("last_activity_description"),
        "tool_call_count": int(r.get("tool_call_count") or 0),
        "message_count": int(r.get("message_count") or 0),
        "api_call_count": int(r.get("api_call_count") or 0),
        "input_tokens": in_tok,
        "output_tokens": out_tok,
        "cache_read_tokens": cache_read,
        "cache_write_tokens": cache_write,
        "reasoning_tokens": reasoning_tok,
        "total_tokens": in_tok + out_tok + cache_read + cache_write,
        "context_tokens": _extract_context_tokens(r.get("model_config")),
        "cost_usd": float(cost) if cost is not None else None,
        "git_branch": r.get("git_branch"),
        "cwd": r.get("cwd"),
        "recent_tools": recent_tools[:6],
        "subagents": subagents,
    }


def _find_recent_kanban_session(
    state_conn: sqlite3.Connection,
    started_at: Optional[float] = None,
    exclude_ids: Optional[set[str]] = None,
) -> Optional[str]:
    excluded = exclude_ids or set()
    if started_at is not None:
        rows = _optional_rows(state_conn,
            "SELECT id FROM sessions WHERE source = 'kanban' "
            "ORDER BY ABS(started_at - ?) ASC LIMIT 10",
            (float(started_at),),
        )
    else:
        rows = _optional_rows(state_conn,
            "SELECT id FROM sessions WHERE source = 'kanban' ORDER BY started_at DESC LIMIT 10"
        )
    for row in rows:
        sid = str(row["id"])
        if sid not in excluded:
            return sid
    return str(rows[0]["id"]) if rows else None


def _classify_model_status(configured: Optional[str], override: Optional[str], actual: Optional[str]) -> str:
    if not actual:
        return "unknown"
    expected = override or configured
    if not expected:
        return "unknown"
    if actual == expected:
        return "override" if override else "primary"
    return "fallback"


def _has_spawn_failure_streak(task, recent_runs, now):
    current_run = task.get("current_run_id")
    if current_run is None:
        return False
    streak = 0
    # recent_runs is ordered newest first and already capped by the live query.
    for run in recent_runs:
        if run["task_id"] != task["id"] or run["id"] >= current_run:
            continue
        ended = _finite_number(run.get("ended_at"))
        if (run["outcome"] != "spawn_failed" or run["profile"] != task["assignee"]
                or ended is None or not now - 1800 <= ended <= now):
            return False
        streak += 1
        if streak >= 3:
            return True
    return False


def _pid_alive_windows(pid: int) -> Optional[bool]:
    """Check process liveness on Windows without sending CTRL_C_EVENT."""
    import ctypes
    from ctypes import wintypes

    PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
    STILL_ACTIVE = 259
    ERROR_ACCESS_DENIED = 5

    win_dll = getattr(ctypes, "WinDLL", None)
    get_last_error = getattr(ctypes, "get_last_error", None)
    if win_dll is None or get_last_error is None:
        return None

    kernel32 = win_dll("kernel32", use_last_error=True)
    kernel32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
    kernel32.OpenProcess.restype = wintypes.HANDLE
    kernel32.GetExitCodeProcess.argtypes = [wintypes.HANDLE, ctypes.POINTER(wintypes.DWORD)]
    kernel32.GetExitCodeProcess.restype = wintypes.BOOL
    kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
    kernel32.CloseHandle.restype = wintypes.BOOL

    handle = kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
    if not handle:
        if get_last_error() == ERROR_ACCESS_DENIED:
            return True
        return False
    try:
        exit_code = wintypes.DWORD()
        if not kernel32.GetExitCodeProcess(handle, ctypes.byref(exit_code)):
            return None
        return exit_code.value == STILL_ACTIVE
    finally:
        kernel32.CloseHandle(handle)


def _pid_alive(pid: Optional[int]) -> Optional[bool]:
    if not pid or pid <= 0:
        return None
    if sys.platform == "win32":
        return _pid_alive_windows(pid)
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True


def collect_live_with_active_boards(
    board: Optional[str] = None, hermes_home: Optional[Path] = None,
) -> dict[str, Any]:
    """Keep the selected board intact for the page, status bar and alerts."""
    home = hermes_home or get_hermes_home()
    boards = list_boards(home)
    selected = _resolve_board_paths(board, home, boards)

    # Determine ambiguity from the same running rows we will enrich, including
    # the selected board. A profile's state.db has no board discriminator.
    pending = {}
    seen_profiles = set()
    shared_profiles = set()
    board_errors = (sqlite3.Error, OSError, ValueError, TypeError, OverflowError)
    for entry in boards:
        slug = entry["slug"]
        try:
            data = _load_board(*_board_paths(entry, home), running_only=slug != selected[0])
            profiles = {t["assignee"] for t in data.get("tasks", []) if t["status"] == "running"}
            shared_profiles.update(seen_profiles & profiles)
            seen_profiles.update(profiles)
            pending[slug] = data
        except board_errors:
            pending[slug] = {"ok": False, "board": slug, "error": "Board unavailable"}

    def read(slug):
        try:
            return _collect_board(home, pending.pop(slug), shared_profiles)
        except board_errors:
            return {"ok": False, "board": slug, "error": "Board unavailable"}

    snapshot = read(selected[0]) if selected[0] in pending else _load_board(*selected)
    partial = not snapshot["ok"]
    groups = []
    for entry in boards:
        slug = entry["slug"]
        live = snapshot if slug == selected[0] else read(slug)
        flows = live.get("active_flows", [])
        running = live.get("summary", {}).get("counts", {}).get("running", 0)
        if not live["ok"] or running != len(flows):
            partial = True
        if flows:
            groups.append({"board": slug, "active_flows": flows})
    return {**snapshot, "boards": boards, "active_boards": groups, "partial": partial}


def collect_team_radar(board: Optional[str] = None, hermes_home: Optional[Path] = None) -> dict[str, Any]:
    home = hermes_home or get_hermes_home()
    boards = list_boards(home)
    snapshot = _collect_board(home, _load_board(*_resolve_board_paths(board, home, boards)))
    return {**snapshot, "boards": boards}


def _load_board(slug, db_path, logs_dir, *, running_only=False):
    now = time.time()
    if db_path is None:
        return {
            "ok": False,
            "error": f"Kanban board '{slug}' not found",
            "board": slug,
            "collected_at": now,
        }

    kconn = _connect_ro(db_path)
    if kconn is None:
        return {
            "ok": False,
            "error": f"Could not open kanban.db for '{slug}'",
            "board": slug,
            "collected_at": now,
        }

    try:
        condition = "status = 'running'" if running_only else "status != 'archived'"
        tasks = [dict(r) for r in kconn.execute(
            "SELECT id, title, assignee, status, priority, worker_pid, started_at, "
            "last_heartbeat_at, current_run_id, model_override, provider_override, "
            "block_kind, last_failure_error, created_at "
            f"FROM tasks WHERE {condition} ORDER BY priority DESC, created_at ASC"
        ).fetchall()]
        if running_only and not tasks:
            return {"ok": True, "active_flows": []}
        runs_by_id = {
            r["id"]: dict(r)
            for r in _optional_rows(kconn,
                "SELECT id, task_id, profile, ended_at, outcome FROM task_runs ORDER BY id DESC LIMIT 200"
            )
        }
        links = [] if running_only else _optional_rows(kconn, "SELECT parent_id, child_id FROM task_links")
        live_session_ids: dict[tuple[str, int], str] = {}
        for row in _bounded_rows(kconn,
            "SELECT task_id, run_id, substr(payload, 1, 4096) AS payload FROM task_events "
            "WHERE kind = 'owner_admitted' ORDER BY id DESC LIMIT 200"
        ):
            sid = _marker_session_id(row["payload"])
            if sid:
                live_session_ids.setdefault((row["task_id"], row["run_id"]), sid)
        block_reasons: dict[str, str] = {}
        try:
            for ev in kconn.execute(
                "SELECT task_id, payload FROM task_events WHERE kind = 'blocked' ORDER BY id DESC LIMIT 200"
            ).fetchall():
                tid = ev["task_id"]
                if tid in block_reasons:
                    continue
                raw_p = ev["payload"]
                if isinstance(raw_p, str):
                    try:
                        parsed = json.loads(raw_p)
                        if isinstance(parsed, dict) and parsed.get("reason"):
                            block_reasons[tid] = str(parsed["reason"])[:400]
                    except Exception:
                        pass
        except sqlite3.OperationalError:
            pass
    finally:
        kconn.close()

    return dict(slug=slug, logs_dir=logs_dir, running_only=running_only, now=now, tasks=tasks,
                runs_by_id=runs_by_id, links=links, live_session_ids=live_session_ids, block_reasons=block_reasons)


def _collect_board(home, data, shared_profiles=frozenset()):
    if "ok" in data:  # Unavailable or no running tasks.
        return data
    return _enrich_board(home, shared_profiles, **data)


def _enrich_board(home, shared_profiles, *, slug, logs_dir, running_only, now, tasks,
                  runs_by_id, links, live_session_ids, block_reasons):
    counts: dict[str, int] = {}
    assignees_set: set[str] = set()
    for t in tasks:
        st = t["status"]
        counts[st] = counts.get(st, 0) + 1
        if t.get("assignee"):
            assignees_set.add(str(t["assignee"]))
    for r in runs_by_id.values():
        if not running_only and r.get("profile"):
            assignees_set.add(str(r["profile"]))

    state_conns: dict[str, Optional[sqlite3.Connection]] = {}
    try:
        members: list[dict[str, Any]] = []
        active_flows: list[dict[str, Any]] = []
        fallback_alerts: list[dict[str, Any]] = []

        for profile in sorted(assignees_set):
            # Task and run rows are data, not trusted filesystem paths.
            if not _BOARD_SLUG_RE.fullmatch(profile):
                continue
            cfg = _read_profile_config(profile, home)
            sconn = _connect_ro(_profile_state_db(profile, home))
            state_conns[profile] = sconn

            member_tasks = [t for t in tasks if t.get("assignee") == profile]
            running_tasks = [t for t in member_tasks if t["status"] == "running"]
            blocked_tasks = [t for t in member_tasks if t["status"] == "blocked"]
            ready_tasks = [t for t in member_tasks if t["status"] == "ready"]
            todo_tasks = [t for t in member_tasks if t["status"] == "todo"]

            latest_session: dict[str, Any] = {}
            member_flows: list[dict[str, Any]] = []
            if running_tasks:
                used_sids: set[str] = set()
                for rt in running_tasks:
                    sess: dict[str, Any] = {}
                    sid = live_session_ids.get((rt["id"], rt.get("current_run_id"))) or _session_id_from_log(logs_dir, rt["id"])
                    linked = sid is not None
                    if sconn is not None:
                        if not sid and profile not in shared_profiles:
                            sid = _find_recent_kanban_session(sconn, rt.get("started_at"), exclude_ids=used_sids)
                        if sid:
                            used_sids.add(sid)
                            sess = _inspect_session(sconn, sid)
                    if not latest_session and sess:
                        latest_session = sess
                    model_status = _classify_model_status(
                        cfg["configured_model"],
                        rt.get("model_override"),
                        sess.get("actual_model"),
                    )
                    pid_alive = _pid_alive(rt.get("worker_pid"))
                    hb_age = (
                        round(now - float(rt["last_heartbeat_at"]), 1)
                        if rt.get("last_heartbeat_at") else None
                    )
                    tot_tok = sess.get("total_tokens", 0)
                    ctx_tok = sess.get("context_tokens")
                    stalled = (pid_alive is False) or (hb_age is not None and hb_age >= 180.0)
                    high_burn = (tot_tok >= 2_000_000) or (ctx_tok is not None and ctx_tok >= 160_000)
                    loop_reason = None
                    if (linked and sconn is not None and sid and sess.get("started_at") is not None
                            and sess.get("ended_at") is None and rt.get("started_at") is not None
                            and sess["started_at"] >= rt["started_at"]):
                        loop_reason = _recent_loop_reason(sconn, sid, now)
                        # Session totals, not a polling-rate estimate. Require both
                        # spend and repeated API calls with almost no visible output.
                        if (loop_reason is None and now - sess["started_at"] >= 60
                                and sess["input_tokens"] >= 500_000 and sess["api_call_count"] >= 8
                                and sess["output_tokens"] <= 256 and sess["tool_call_count"] == 0
                                and not sess["recent_tools"]):
                            loop_reason = "burn"
                    if loop_reason is None and _has_spawn_failure_streak(rt, runs_by_id.values(), now):
                        loop_reason = "restarts"
                    flow = {
                        "profile": profile,
                        "task_id": rt["id"],
                        "task_title": rt["title"],
                        "worker_pid": rt.get("worker_pid"),
                        "pid_alive": pid_alive,
                        "started_at": rt.get("started_at"),
                        "elapsed_seconds": round(now - float(rt["started_at"]), 1) if rt.get("started_at") else None,
                        "heartbeat_age_seconds": hb_age,
                        "stalled": stalled,
                        "high_burn": high_burn,
                        "loop_reason": loop_reason,
                        "configured_model": cfg["configured_model"],
                        "configured_provider": cfg["configured_provider"],
                        "model_override": rt.get("model_override"),
                        "actual_model": sess.get("actual_model"),
                        "actual_provider": sess.get("actual_provider"),
                        "model_status": model_status,
                        "tool_call_count": sess.get("tool_call_count", 0),
                        "message_count": sess.get("message_count", 0),
                        "api_call_count": sess.get("api_call_count", 0),
                        "input_tokens": sess.get("input_tokens", 0),
                        "output_tokens": sess.get("output_tokens", 0),
                        "cache_read_tokens": sess.get("cache_read_tokens", 0),
                        "cache_write_tokens": sess.get("cache_write_tokens", 0),
                        "reasoning_tokens": sess.get("reasoning_tokens", 0),
                        "total_tokens": sess.get("total_tokens", 0),
                        "context_tokens": sess.get("context_tokens"),
                        "cost_usd": sess.get("cost_usd"),
                        "last_activity": sess.get("last_activity"),
                        "last_activity_at": sess.get("last_activity_at"),
                        "git_branch": sess.get("git_branch"),
                        "recent_tools": sess.get("recent_tools", []),
                        "subagents": sess.get("subagents", []),
                        "session_id": sess.get("session_id"),
                    }
                    active_flows.append(flow)
                    member_flows.append(flow)
                    if model_status == "fallback":
                        fallback_alerts.append({
                            "profile": profile,
                            "task_id": rt["id"],
                            "expected_model": rt.get("model_override") or cfg["configured_model"],
                            "actual_model": sess.get("actual_model"),
                            "when": sess.get("started_at"),
                            "live": True,
                        })
            elif sconn is not None:
                sid = _find_recent_kanban_session(sconn)
                if sid:
                    latest_session = _inspect_session(sconn, sid)

            # Check recent kanban sessions for silent fallbacks (last 24h)
            if sconn is not None:
                cutoff = now - 86400
                fb_rows = _optional_rows(sconn,
                    "SELECT id, model, started_at FROM sessions "
                    "WHERE source = 'kanban' AND started_at >= ? ORDER BY started_at DESC LIMIT 10",
                    (cutoff,),
                )
                for row in fb_rows:
                    m = row["model"]
                    if cfg["configured_model"] and m and m != cfg["configured_model"]:
                        # Avoid duplicating live alert for the exact same session
                        if not any(a.get("live") and a["profile"] == profile and latest_session.get("session_id") == row["id"] for a in fallback_alerts):
                            fallback_alerts.append({
                                "profile": profile,
                                "task_id": None,
                                "expected_model": cfg["configured_model"],
                                "actual_model": m,
                                "when": row["started_at"],
                                "live": False,
                                "session_id": row["id"],
                            })

            state = "working" if running_tasks else ("blocked" if blocked_tasks else ("ready" if ready_tasks else "idle"))
            enriched_blocked = [
                {
                    **bt,
                    "block_reason": block_reasons.get(bt["id"]) or bt.get("last_failure_error") or None,
                }
                for bt in blocked_tasks[:5]
            ]
            members.append({
                "profile": profile,
                "state": state,
                "configured_model": cfg["configured_model"],
                "configured_provider": cfg["configured_provider"],
                "fallback_providers": cfg["fallback_providers"],
                "auxiliary": cfg["auxiliary"],
                "counts": {
                    "running": len(running_tasks),
                    "ready": len(ready_tasks),
                    "todo": len(todo_tasks),
                    "blocked": len(blocked_tasks),
                },
                "active_task": running_tasks[0] if running_tasks else None,
                "running_tasks": running_tasks,
                "active_flows": member_flows,
                "blocked_tasks": enriched_blocked,
                "latest_session": latest_session,
            })

        member_counts = {
            "working": sum(1 for m in members if m["state"] == "working"),
            "blocked": sum(1 for m in members if m["state"] == "blocked"),
            "ready": sum(1 for m in members if m["state"] == "ready"),
            "idle": sum(1 for m in members if m["state"] == "idle"),
        }

        return {
            "ok": True,
            "board": slug,
            "collected_at": now,
            "summary": {
                "total_open": sum(v for k, v in counts.items() if k != "done"),
                "counts": counts,
                "member_counts": member_counts,
                "active_workers": len(active_flows),
                "fallback_count": len(fallback_alerts),
            },
            "members": members,
            "active_flows": active_flows,
            "fallback_alerts": fallback_alerts[:15],
            "links_count": len(links),
        }
    finally:
        for conn in state_conns.values():
            if conn is not None:
                try:
                    conn.close()
                except Exception:
                    pass
