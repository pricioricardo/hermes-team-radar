"""Slash (/radar) and CLI (hermes radar) handlers for hermes-team-radar."""

from __future__ import annotations

import argparse
import json
import os
import re
from datetime import datetime
from typing import Any, Optional

from .collector import collect_team_radar, list_boards

_MESSAGES: dict[str, dict[str, str]] = {
    "en": {
        "unknown_error": "Unknown error",
        "invalid_board": "Unable to read the selected board",
        "available_boards": " Available boards: {boards}",
        "header": (
            "Team Radar — board `{board}` | active: {active} | "
            "ready: {ready} | todo: {todo} | blocked: {blocked} | done: {done}"
        ),
        "running_now": "Running now:",
        "fallback_expected": "FALLBACK {model} (expected: {expected})",
        "no_tool_calls": "no tool calls yet",
        "no_pid": "no pid",
        "dead": " (DEAD)",
        "task_label": "Task",
        "model_label": "Model",
        "tools_label": "Tools",
        "subagent_label": "Subagent",
        "sub_active": "active",
        "sub_done": "done",
        "no_active_agents": "No agents running tasks right now.",
        "team_header": "Team:",
        "fallback_alerts": "Fallback alerts (last 24h):",
        "live_tag": "LIVE",
        "usage": (
            "Usage: /radar [board] [json] [lang=en|pt] | /radar boards\n"
            "Examples: /radar | /radar my-board | /radar my-board json | /radar lang=pt"
        ),
        "no_boards": "No Kanban boards found.",
        "boards_prefix": "Boards: ",
    },
    "pt": {
        "unknown_error": "Erro desconhecido",
        "invalid_board": "Não foi possível ler o quadro selecionado",
        "available_boards": " Quadros disponíveis: {boards}",
        "header": (
            "Team Radar — quadro `{board}` | ativos: {active} | "
            "prontas: {ready} | a fazer: {todo} | bloqueadas: {blocked} | concluídas: {done}"
        ),
        "running_now": "Em execução agora:",
        "fallback_expected": "TROCA DE MODELO {model} (esperado: {expected})",
        "no_tool_calls": "nenhuma chamada de ferramenta",
        "no_pid": "sem pid",
        "dead": " (MORTO)",
        "task_label": "Tarefa",
        "model_label": "Modelo",
        "tools_label": "Ferramentas",
        "subagent_label": "Subagente",
        "sub_active": "ativo",
        "sub_done": "concluído",
        "no_active_agents": "Nenhum agente executando tarefas no momento.",
        "team_header": "Equipe:",
        "fallback_alerts": "Alertas de troca de modelo (últimas 24h):",
        "live_tag": "AO VIVO",
        "usage": (
            "Uso: /radar [quadro] [json] [lang=en|pt] | /radar boards\n"
            "Exemplos: /radar | /radar my-board | /radar my-board json | /radar lang=pt"
        ),
        "no_boards": "Nenhum quadro Kanban encontrado.",
        "boards_prefix": "Quadros: ",
    },
}


def resolve_locale(locale: Optional[str] = None) -> str:
    """Resolve display locale: defaults to English (``en``), supports Portuguese (``pt``)."""
    raw = (
        locale
        or os.environ.get("HERMES_TEAM_RADAR_LOCALE")
        or os.environ.get("HERMES_LOCALE")
        or "en"
    )
    normalized = str(raw).strip().lower()
    if normalized.startswith("pt"):
        return "pt"
    return "en"


def _t(locale: str, key: str, **kwargs: Any) -> str:
    bundle = _MESSAGES.get(locale, _MESSAGES["en"])
    template = bundle.get(key, _MESSAGES["en"][key])
    return template.format(**kwargs) if kwargs else template


def _fmt_duration(seconds: Optional[float]) -> str:
    if seconds is None:
        return "?"
    s = max(0, int(seconds))
    if s < 60:
        return f"{s}s"
    m, s = divmod(s, 60)
    if m < 60:
        return f"{m}m{s:02d}s"
    h, m = divmod(m, 60)
    return f"{h}h{m:02d}m"


def _fmt_ts(ts: Optional[float]) -> str:
    if not ts:
        return "?"
    try:
        return datetime.fromtimestamp(float(ts)).strftime("%H:%M")
    except Exception:
        return "?"


def format_radar_text(data: dict[str, Any], locale: Optional[str] = None) -> str:
    loc = resolve_locale(locale)
    if not data.get("ok"):
        boards = [b["slug"] for b in data.get("boards", [])]
        hint = _t(loc, "available_boards", boards=", ".join(boards)) if boards else ""
        error = data.get("error") or _t(loc, "unknown_error")
        if loc == "pt":
            m = re.match(r"Kanban board '([^']*)' not found", error)
            if m:
                error = f"Quadro '{m.group(1)}' não encontrado"
            elif error.startswith("Kanban board "):
                error = "Quadro não encontrado"
            elif error.startswith("Could not open"):
                error = "Não foi possível abrir o banco do quadro"
            else:
                error = _t(loc, "invalid_board")
        return f"[Team Radar] {error}.{hint}"

    board = data["board"]
    summary = data["summary"]
    counts = summary["counts"]
    lines: list[str] = [
        _t(
            loc,
            "header",
            board=board,
            active=summary["active_workers"],
            ready=counts.get("ready", 0),
            todo=counts.get("todo", 0),
            blocked=counts.get("blocked", 0),
            done=counts.get("done", 0),
        ),
        "",
    ]

    flows = data.get("active_flows", [])
    if flows:
        lines.append(_t(loc, "running_now"))
        for f in flows:
            model_badge = f.get("actual_model") or f.get("configured_model") or "?"
            status = f.get("model_status", "unknown")
            if status == "fallback":
                expected = f.get("model_override") or f.get("configured_model") or "?"
                model_str = _t(loc, "fallback_expected", model=model_badge, expected=expected)
            else:
                if loc == "pt":
                    status = {"primary": "principal", "override": "definido na tarefa",
                              "auxiliary": "auxiliar"}.get(status, "desconhecido")
                model_str = f"{model_badge} [{status}]"
            tools = [t["name"] for t in f.get("recent_tools", [])][:4]
            tools_str = " -> ".join(reversed(tools)) if tools else _t(loc, "no_tool_calls")
            pid_str = f"pid {f['worker_pid']}" if f.get("worker_pid") else _t(loc, "no_pid")
            if f.get("pid_alive") is False:
                pid_str += _t(loc, "dead")
            lines.append(
                f"  [{f['profile']}]" + (" → " if loc == "pt" else " -> ") + f"{f['task_id']} ({_fmt_duration(f.get('elapsed_seconds'))}, {pid_str})"
            )
            lines.append(f"     {_t(loc, 'task_label')}: {f['task_title']}")
            lines.append(
                f"     {_t(loc, 'model_label')}: {model_str} | "
                f"{_t(loc, 'tools_label')} ({f.get('tool_call_count', 0)}): {tools_str}"
            )
            for sub in f.get("subagents", []):
                sub_state = _t(loc, "sub_active" if sub.get("active") else "sub_done")
                lines.append(
                    f"     {_t(loc, 'subagent_label')} ({sub_state}): "
                    f"{sub.get('model') or '?'} | {_t(loc, 'tools_label').lower()}={sub.get('tool_call_count', 0)}"
                )
        lines.append("")
    else:
        lines.append(_t(loc, "no_active_agents"))
        lines.append("")

    lines.append(_t(loc, "team_header"))
    for m in data.get("members", []):
        c = m["counts"]
        cfg_m = m.get("configured_model") or "?"
        aux_dict = m.get("auxiliary") or {}
        aux_str = f" | aux={len(aux_dict)}" if aux_dict else ""
        state = m["state"]
        if loc == "pt":
            state = {"working": "em execução", "idle": "ocioso", "blocked": "bloqueado",
                     "ready": "pronto"}.get(state, "desconhecido")
            labels = ("em execução", "prontas", "a fazer", "bloqueadas")
        else:
            labels = ("run", "ready", "todo", "blocked")
        stats = " ".join(f"{label}={c[key]}" for label, key in zip(
            labels, ("running", "ready", "todo", "blocked")))
        lines.append(f"  • {m['profile']} [{state.upper()}] {_t(loc, 'model_label').lower()}={cfg_m}{aux_str} | {stats}")

    alerts = data.get("fallback_alerts", [])
    if alerts:
        lines.append("")
        lines.append(_t(loc, "fallback_alerts"))
        for a in alerts[:6]:
            tag = _t(loc, "live_tag") if a.get("live") else _fmt_ts(a.get("when"))
            tid = f" ({a['task_id']})" if a.get("task_id") else ""
            lines.append(
                f"  ! [{tag}] {a['profile']}{tid}: {a.get('expected_model')} -> {a.get('actual_model')}"
            )

    return "\n".join(lines)


def _parse_slash_tokens(raw_args: str) -> tuple[Optional[str], bool, Optional[str], Optional[str]]:
    """Parse slash args into ``(subcommand, as_json, board, locale)``."""
    tokens = (raw_args or "").strip().split()
    subcommand: Optional[str] = None
    as_json = False
    board: Optional[str] = None
    locale: Optional[str] = None
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        if tok in ("help", "-h", "--help"):
            subcommand = "help"
        elif tok == "boards" and subcommand is None:
            subcommand = "boards"
        elif tok == "json":
            as_json = True
        elif tok.startswith((LangPrefix := ("lang=", "locale="))):
            locale = tok.split("=", 1)[1]
        elif tok in ("--lang", "--locale") and i + 1 < len(tokens):
            i += 1
            locale = tokens[i]
        elif board is None:
            board = tok
        i += 1
    return subcommand, as_json, board, locale


def radar_command(raw_args: str = "", **_kwargs: Any) -> str:
    subcommand, as_json, board, locale = _parse_slash_tokens(raw_args)
    loc = resolve_locale(locale)
    if subcommand == "help":
        return _t(loc, "usage")
    if subcommand == "boards":
        boards = list_boards()
        if not boards:
            return _t(loc, "no_boards")
        return _t(loc, "boards_prefix") + ", ".join(
            f"{b['slug']}{'*' if b.get('is_current') else ''}" for b in boards
        )
    data = collect_team_radar(board=board)
    if as_json:
        return json.dumps(data, indent=2, ensure_ascii=False)
    return format_radar_text(data, locale=loc)


def setup_argparse(parser: argparse.ArgumentParser) -> None:
    pt = resolve_locale() == "pt"
    parser.add_argument("--board", default=None, help="Identificador do quadro Kanban (ex.: my-board)" if pt else "Kanban board slug (e.g. my-board)")
    parser.add_argument("--json", action="store_true", help="Exibir em JSON" if pt else "Output as JSON")
    parser.add_argument("--boards", action="store_true", help="Listar quadros disponíveis" if pt else "List available boards")
    parser.add_argument(
        "--locale",
        "--lang",
        dest="locale",
        default=None,
        choices=("en", "pt"),
        help="Idioma de saída (padrão: en; opções: en, pt)" if pt else "Output language (default: en; options: en, pt)",
    )


def handle_cli(args: argparse.Namespace) -> int:
    if getattr(args, "boards", False):
        print(json.dumps(list_boards(), indent=2, ensure_ascii=False))
        return 0
    data = collect_team_radar(board=getattr(args, "board", None))
    if getattr(args, "json", False):
        print(json.dumps(data, indent=2, ensure_ascii=False))
    else:
        print(format_radar_text(data, locale=getattr(args, "locale", None)))
    return 0 if data.get("ok") else 1
