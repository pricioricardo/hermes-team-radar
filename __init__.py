"""Hermes Team Radar plugin — registers /radar slash & CLI commands."""

from __future__ import annotations

from . import commands


def register(ctx) -> None:
    ctx.register_command(
        "radar",
        handler=commands.radar_command,
        description="Live read-only team radar (agents, models/fallbacks, tools)",
        args_hint="[board] [json|boards|help]",
    )
    ctx.register_cli_command(
        name="radar",
        help="Live read-only team radar for Hermes Kanban boards",
        setup_fn=commands.setup_argparse,
        handler_fn=commands.handle_cli,
    )
