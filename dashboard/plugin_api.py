"""Dashboard API for hermes-team-radar, mounted at /api/plugins/hermes-team-radar/."""

from __future__ import annotations

import importlib.util
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Query

_PLUGIN_ROOT = Path(__file__).resolve().parent.parent
_COLLECTOR_PATH = _PLUGIN_ROOT / "collector.py"

_spec = importlib.util.spec_from_file_location("hermes_team_radar_collector", _COLLECTOR_PATH)
assert _spec and _spec.loader
_collector = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_collector)

router = APIRouter()


@router.get("/boards")
def get_boards():
    return {"boards": _collector.list_boards()}


@router.get("/live")
def get_live_radar(board: Optional[str] = Query(None), active_boards: bool = False):
    if active_boards:
        return _collector.collect_live_with_active_boards(board=board)
    return _collector.collect_team_radar(board=board)


@router.get("/history")
def get_history(board: Optional[str] = Query(None), days: int = Query(7, ge=1, le=30)):
    return _collector.collect_history(board=board, days=days)
