"""Slash (/radar) and CLI (hermes radar) handlers for hermes-team-radar."""

from __future__ import annotations

import argparse
import json
from datetime import datetime
from typing import Any, Optional

from .collector import collect_team_radar, list_boards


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


def format_radar_text(data: dict[str, Any]) -> str:
    if not data.get("ok"):
        boards = [b["slug"] for b in data.get("boards", [])]
        hint = f" Boards disponíveis: {', '.join(boards)}" if boards else ""
        return f"[Team Radar] {data.get('error', 'Erro desconhecido')}.{hint}"

    board = data["board"]
    summary = data["summary"]
    counts = summary["counts"]
    lines: list[str] = [
        f"Team Radar — board `{board}` | ativos: {summary['active_workers']} | "
        f"ready: {counts.get('ready', 0)} | todo: {counts.get('todo', 0)} | "
        f"blocked: {counts.get('blocked', 0)} | done: {counts.get('done', 0)}",
        "",
    ]

    flows = data.get("active_flows", [])
    if flows:
        lines.append("Em execução agora:")
        for f in flows:
            model_badge = f.get("actual_model") or f.get("configured_model") or "?"
            status = f.get("model_status", "unknown")
            if status == "fallback":
                expected = f.get("model_override") or f.get("configured_model") or "?"
                model_str = f"FALLBACK {model_badge} (esperado: {expected})"
            elif status == "override":
                model_str = f"{model_badge} [override]"
            else:
                model_str = f"{model_badge} [{status}]"
            tools = [t["name"] for t in f.get("recent_tools", [])][:4]
            tools_str = " -> ".join(reversed(tools)) if tools else "sem tool calls ainda"
            pid_str = f"pid {f['worker_pid']}" if f.get("worker_pid") else "sem pid"
            if f.get("pid_alive") is False:
                pid_str += " (MORTO)"
            lines.append(
                f"  [{f['profile']}] -> {f['task_id']} ({_fmt_duration(f.get('elapsed_seconds'))}, {pid_str})"
            )
            lines.append(f"     Task: {f['task_title']}")
            lines.append(f"     Modelo: {model_str} | Tools ({f.get('tool_call_count', 0)}): {tools_str}")
            for sub in f.get("subagents", []):
                sub_state = "ativo" if sub.get("active") else "fim"
                lines.append(
                    f"     Subagente ({sub_state}): {sub.get('model') or '?'} | tools={sub.get('tool_call_count', 0)}"
                )
        lines.append("")
    else:
        lines.append("Nenhum agente executando task no momento.")
        lines.append("")

    lines.append("Equipe:")
    for m in data.get("members", []):
        c = m["counts"]
        cfg_m = m.get("configured_model") or "?"
        aux_dict = m.get("auxiliary") or {}
        aux_str = f" | aux={len(aux_dict)}" if aux_dict else ""
        lines.append(
            f"  • {m['profile']} [{m['state'].upper()}] model={cfg_m}{aux_str} | "
            f"run={c['running']} ready={c['ready']} todo={c['todo']} blocked={c['blocked']}"
        )

    alerts = data.get("fallback_alerts", [])
    if alerts:
        lines.append("")
        lines.append("Alertas de fallback (últimas 24h):")
        for a in alerts[:6]:
            tag = "AO VIVO" if a.get("live") else _fmt_ts(a.get("when"))
            tid = f" ({a['task_id']})" if a.get("task_id") else ""
            lines.append(
                f"  ! [{tag}] {a['profile']}{tid}: {a.get('expected_model')} -> {a.get('actual_model')}"
            )

    return "\n".join(lines)


def radar_command(raw_args: str = "", **_kwargs: Any) -> str:
    tokens = (raw_args or "").strip().split()
    if tokens and tokens[0] in ("help", "-h", "--help"):
        return (
            "Uso: /radar [board] [json] | /radar boards\n"
            "Exemplos: /radar | /radar suaterapia | /radar suaterapia json"
        )
    if tokens and tokens[0] == "boards":
        boards = list_boards()
        if not boards:
            return "Nenhum board Kanban encontrado."
        return "Boards: " + ", ".join(
            f"{b['slug']}{'*' if b.get('is_current') else ''}" for b in boards
        )
    as_json = "json" in tokens
    board = next((t for t in tokens if t != "json"), None)
    data = collect_team_radar(board=board)
    if as_json:
        return json.dumps(data, indent=2, ensure_ascii=False)
    return format_radar_text(data)


def setup_argparse(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--board", default=None, help="Slug do board Kanban (ex.: suaterapia)")
    parser.add_argument("--json", action="store_true", help="Saída em JSON")
    parser.add_argument("--boards", action="store_true", help="Listar boards disponíveis")


def handle_cli(args: argparse.Namespace) -> int:
    if getattr(args, "boards", False):
        print(json.dumps(list_boards(), indent=2, ensure_ascii=False))
        return 0
    data = collect_team_radar(board=getattr(args, "board", None))
    if getattr(args, "json", False):
        print(json.dumps(data, indent=2, ensure_ascii=False))
    else:
        print(format_radar_text(data))
    return 0 if data.get("ok") else 1
