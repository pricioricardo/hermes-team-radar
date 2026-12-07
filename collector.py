"""Read-only collector for Hermes Kanban boards and profile state.db databases.

Never writes to kanban.db or state.db; opens SQLite databases in URI read-only
mode (?mode=ro) with a short busy timeout so active workers are never blocked.
"""

from __future__ import annotations

import json
import os
import re
import sqlite3
import time
from pathlib import Path
from typing import Any, Optional

try:
    import yaml  # type: ignore
except ImportError:  # pragma: no cover
    yaml = None

_SESSION_RE = re.compile(r"^Session:\s+(\S+)", re.MULTILINE)


def get_hermes_home() -> Path:
    env = os.environ.get("HERMES_HOME")
    base = Path(env).expanduser() if env else Path.home() / ".hermes"
    # When invoked from a secondary profile's plugin host, HERMES_HOME points to
    # <root>/profiles/<name>. Kanban boards and sibling profiles live at <root>.
    if not (base / "kanban").exists() and base.parent.name == "profiles" and (base.parent.parent / "kanban").exists():
        return base.parent.parent
    return base


def _connect_ro(db_path: Path) -> Optional[sqlite3.Connection]:
    if not db_path.is_file():
        return None
    try:
        uri = f"file:{db_path.as_posix()}?mode=ro"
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
            db = entry / "kanban.db"
            if entry.is_dir() and db.is_file():
                results.append({
                    "slug": entry.name,
                    "db_path": str(db),
                    "is_current": entry.name == current_slug,
                })
    legacy_db = home / "kanban" / "kanban.db"
    if legacy_db.is_file() and not any(b["slug"] == "default" for b in results):
        results.append({
            "slug": "default",
            "db_path": str(legacy_db),
            "is_current": current_slug in (None, "default"),
        })
    return results


def resolve_board_dir(board: Optional[str] = None, hermes_home: Optional[Path] = None) -> tuple[str, Optional[Path]]:
    home = hermes_home or get_hermes_home()
    slug = board or os.environ.get("HERMES_KANBAN_BOARD") or _read_current_board_slug(home)
    if slug:
        candidate = home / "kanban" / "boards" / slug
        if (candidate / "kanban.db").is_file():
            return slug, candidate
        if slug == "default" and (home / "kanban" / "kanban.db").is_file():
            return "default", home / "kanban"
        return slug, None
    boards = list_boards(home)
    if boards:
        first = boards[0]
        return first["slug"], Path(first["db_path"]).parent
    return "default", None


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
    if not cfg_path.is_file() or yaml is None:
        return out
    try:
        data = yaml.safe_load(cfg_path.read_text(encoding="utf-8")) or {}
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


def _session_id_from_log(board_dir: Path, task_id: str) -> Optional[str]:
    log_path = board_dir / "logs" / f"{task_id}.log"
    if not log_path.is_file():
        return None
    try:
        text = log_path.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return None
    matches = _SESSION_RE.findall(text)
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


def _inspect_session(state_conn: sqlite3.Connection, session_id: str) -> dict[str, Any]:
    row = state_conn.execute(
        "SELECT id, source, model, billing_provider, started_at, ended_at, "
        "last_activity_at, last_activity_description, tool_call_count, message_count "
        "FROM sessions WHERE id = ?",
        (session_id,),
    ).fetchone()
    if not row:
        return {}
    msgs = state_conn.execute(
        "SELECT role, tool_name, tool_calls, timestamp FROM messages "
        "WHERE session_id = ? AND (role = 'tool' OR tool_calls IS NOT NULL) "
        "ORDER BY id DESC LIMIT 12",
        (session_id,),
    ).fetchall()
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
    sub_rows = state_conn.execute(
        "SELECT id, model, billing_provider, started_at, ended_at, tool_call_count, last_activity_description "
        "FROM sessions WHERE parent_session_id = ? ORDER BY started_at DESC LIMIT 6",
        (session_id,),
    ).fetchall()
    for s in sub_rows:
        subagents.append({
            "session_id": s["id"],
            "model": s["model"],
            "provider": s["billing_provider"],
            "active": s["ended_at"] is None,
            "tool_call_count": s["tool_call_count"] or 0,
            "last_activity": s["last_activity_description"],
        })

    return {
        "session_id": row["id"],
        "source": row["source"],
        "actual_model": row["model"],
        "actual_provider": row["billing_provider"],
        "started_at": row["started_at"],
        "ended_at": row["ended_at"],
        "last_activity_at": row["last_activity_at"],
        "last_activity": row["last_activity_description"],
        "tool_call_count": row["tool_call_count"] or 0,
        "message_count": row["message_count"] or 0,
        "recent_tools": recent_tools[:6],
        "subagents": subagents,
    }


def _find_recent_kanban_session(state_conn: sqlite3.Connection, started_at: Optional[float] = None) -> Optional[str]:
    if started_at is not None:
        row = state_conn.execute(
            "SELECT id FROM sessions WHERE source = 'kanban' "
            "ORDER BY ABS(started_at - ?) ASC LIMIT 1",
            (float(started_at),),
        ).fetchone()
    else:
        row = state_conn.execute(
            "SELECT id FROM sessions WHERE source = 'kanban' ORDER BY started_at DESC LIMIT 1"
        ).fetchone()
    return str(row["id"]) if row else None


def _classify_model_status(configured: Optional[str], override: Optional[str], actual: Optional[str]) -> str:
    if not actual:
        return "unknown"
    expected = override or configured
    if not expected:
        return "unknown"
    if actual == expected:
        return "override" if override else "primary"
    return "fallback"


def _pid_alive(pid: Optional[int]) -> Optional[bool]:
    if not pid or pid <= 0:
        return None
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True


def collect_team_radar(board: Optional[str] = None, hermes_home: Optional[Path] = None) -> dict[str, Any]:
    home = hermes_home or get_hermes_home()
    slug, board_dir = resolve_board_dir(board, home)
    now = time.time()
    if board_dir is None:
        return {
            "ok": False,
            "error": f"Kanban board '{slug}' not found",
            "board": slug,
            "boards": list_boards(home),
            "collected_at": now,
        }

    kconn = _connect_ro(board_dir / "kanban.db")
    if kconn is None:
        return {
            "ok": False,
            "error": f"Could not open kanban.db for '{slug}'",
            "board": slug,
            "boards": list_boards(home),
            "collected_at": now,
        }

    try:
        tasks = [dict(r) for r in kconn.execute(
            "SELECT id, title, assignee, status, priority, worker_pid, started_at, "
            "last_heartbeat_at, current_run_id, model_override, provider_override, "
            "block_kind, last_failure_error, created_at "
            "FROM tasks WHERE status != 'archived' ORDER BY priority DESC, created_at ASC"
        ).fetchall()]
        runs_by_id = {
            r["id"]: dict(r)
            for r in kconn.execute(
                "SELECT id, task_id, profile, status, worker_pid, started_at, ended_at, "
                "last_heartbeat_at, outcome FROM task_runs ORDER BY id DESC LIMIT 200"
            ).fetchall()
        }
        links = [dict(r) for r in kconn.execute("SELECT parent_id, child_id FROM task_links").fetchall()]
    finally:
        kconn.close()

    counts: dict[str, int] = {}
    assignees_set: set[str] = set()
    for t in tasks:
        st = t["status"]
        counts[st] = counts.get(st, 0) + 1
        if t.get("assignee"):
            assignees_set.add(str(t["assignee"]))
    for r in runs_by_id.values():
        if r.get("profile"):
            assignees_set.add(str(r["profile"]))

    state_conns: dict[str, Optional[sqlite3.Connection]] = {}
    try:
        members: list[dict[str, Any]] = []
        active_flows: list[dict[str, Any]] = []
        fallback_alerts: list[dict[str, Any]] = []

        for profile in sorted(assignees_set):
            cfg = _read_profile_config(profile, home)
            sconn = _connect_ro(_profile_state_db(profile, home))
            state_conns[profile] = sconn

            member_tasks = [t for t in tasks if t.get("assignee") == profile]
            running_tasks = [t for t in member_tasks if t["status"] == "running"]
            blocked_tasks = [t for t in member_tasks if t["status"] == "blocked"]
            ready_tasks = [t for t in member_tasks if t["status"] == "ready"]
            todo_tasks = [t for t in member_tasks if t["status"] == "todo"]

            latest_session: dict[str, Any] = {}
            if running_tasks:
                rt = running_tasks[0]
                sid = _session_id_from_log(board_dir, rt["id"])
                if sconn is not None:
                    if not sid:
                        sid = _find_recent_kanban_session(sconn, rt.get("started_at"))
                    if sid:
                        latest_session = _inspect_session(sconn, sid)
                model_status = _classify_model_status(
                    cfg["configured_model"],
                    rt.get("model_override"),
                    latest_session.get("actual_model"),
                )
                pid_alive = _pid_alive(rt.get("worker_pid"))
                hb_age = (
                    round(now - float(rt["last_heartbeat_at"]), 1)
                    if rt.get("last_heartbeat_at") else None
                )
                flow = {
                    "profile": profile,
                    "task_id": rt["id"],
                    "task_title": rt["title"],
                    "worker_pid": rt.get("worker_pid"),
                    "pid_alive": pid_alive,
                    "started_at": rt.get("started_at"),
                    "elapsed_seconds": round(now - float(rt["started_at"]), 1) if rt.get("started_at") else None,
                    "heartbeat_age_seconds": hb_age,
                    "configured_model": cfg["configured_model"],
                    "configured_provider": cfg["configured_provider"],
                    "model_override": rt.get("model_override"),
                    "actual_model": latest_session.get("actual_model"),
                    "actual_provider": latest_session.get("actual_provider"),
                    "model_status": model_status,
                    "tool_call_count": latest_session.get("tool_call_count", 0),
                    "recent_tools": latest_session.get("recent_tools", []),
                    "subagents": latest_session.get("subagents", []),
                    "session_id": latest_session.get("session_id"),
                }
                active_flows.append(flow)
                if model_status == "fallback":
                    fallback_alerts.append({
                        "profile": profile,
                        "task_id": rt["id"],
                        "expected_model": rt.get("model_override") or cfg["configured_model"],
                        "actual_model": latest_session.get("actual_model"),
                        "when": latest_session.get("started_at"),
                        "live": True,
                    })
            elif sconn is not None:
                sid = _find_recent_kanban_session(sconn)
                if sid:
                    latest_session = _inspect_session(sconn, sid)

            # Check recent kanban sessions for silent fallbacks (last 24h)
            if sconn is not None:
                cutoff = now - 86400
                fb_rows = sconn.execute(
                    "SELECT id, model, started_at FROM sessions "
                    "WHERE source = 'kanban' AND started_at >= ? ORDER BY started_at DESC LIMIT 10",
                    (cutoff,),
                ).fetchall()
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
                "blocked_tasks": blocked_tasks[:3],
                "latest_session": latest_session,
            })

        return {
            "ok": True,
            "board": slug,
            "boards": list_boards(home),
            "collected_at": now,
            "summary": {
                "total_open": sum(v for k, v in counts.items() if k != "done"),
                "counts": counts,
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
