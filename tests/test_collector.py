"""Unit tests for hermes-team-radar collector & formatter."""

from __future__ import annotations

import json
import sqlite3
import tempfile
import time
import unittest
from pathlib import Path

import importlib.util
import sys
_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(_ROOT.parent))
_SPEC = importlib.util.spec_from_file_location(
    "hermes_team_radar",
    _ROOT / "__init__.py",
    submodule_search_locations=[str(_ROOT)],
)
assert _SPEC and _SPEC.loader
_PKG = importlib.util.module_from_spec(_SPEC)
sys.modules["hermes_team_radar"] = _PKG
_SPEC.loader.exec_module(_PKG)

from hermes_team_radar.collector import collect_team_radar  # noqa: E402
from hermes_team_radar.commands import format_radar_text  # noqa: E402


class TestTeamRadarCollector(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.home = Path(self.tmp.name)
        self.board_dir = self.home / "kanban" / "boards" / "demo"
        (self.board_dir / "logs").mkdir(parents=True)
        (self.home / "profiles" / "agent-a").mkdir(parents=True)
        (self.home / "profiles" / "agent-b").mkdir(parents=True)

        (self.home / "profiles" / "agent-a" / "config.yaml").write_text(
            "model:\n  default: primary-model\n  provider: antigravity-oauth\n"
            "auxiliary:\n  vision:\n    model: flash-lite\n",
            encoding="utf-8",
        )
        (self.home / "profiles" / "agent-b" / "config.yaml").write_text(
            "model:\n  default: reviewer-model\n  provider: openai-codex\n",
            encoding="utf-8",
        )

        now = time.time()
        kconn = sqlite3.connect(self.board_dir / "kanban.db")
        kconn.executescript(
            "CREATE TABLE tasks (id TEXT PRIMARY KEY, title TEXT, body TEXT, assignee TEXT, "
            "status TEXT, priority INTEGER, worker_pid INTEGER, started_at INTEGER, "
            "last_heartbeat_at INTEGER, current_run_id INTEGER, model_override TEXT, "
            "provider_override TEXT, block_kind TEXT, last_failure_error TEXT, created_at INTEGER);"
            "CREATE TABLE task_runs (id INTEGER PRIMARY KEY, task_id TEXT, profile TEXT, status TEXT, "
            "worker_pid INTEGER, started_at INTEGER, ended_at INTEGER, last_heartbeat_at INTEGER, outcome TEXT);"
            "CREATE TABLE task_links (parent_id TEXT, child_id TEXT);"
        )
        kconn.execute(
            "INSERT INTO tasks VALUES ('t_1', 'Fix MFA race', '', 'agent-a', 'running', 10, NULL, ?, ?, 1, NULL, NULL, NULL, NULL, ?)",
            (int(now) - 30, int(now) - 5, int(now) - 60),
        )
        kconn.execute(
            "INSERT INTO tasks VALUES ('t_2', 'Review MFA', '', 'agent-b', 'blocked', 5, NULL, NULL, NULL, NULL, NULL, NULL, 'dependency', NULL, ?)",
            (int(now) - 50,),
        )
        kconn.commit()
        kconn.close()

        (self.board_dir / "logs" / "t_1.log").write_text("Session: sess_live_1\n", encoding="utf-8")

        sconn = sqlite3.connect(self.home / "profiles" / "agent-a" / "state.db")
        sconn.executescript(
            "CREATE TABLE sessions (id TEXT PRIMARY KEY, source TEXT, model TEXT, billing_provider TEXT, "
            "parent_session_id TEXT, started_at REAL, ended_at REAL, last_activity_at REAL, "
            "last_activity_description TEXT, tool_call_count INTEGER, message_count INTEGER);"
            "CREATE TABLE messages (id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT, role TEXT, "
            "tool_name TEXT, tool_calls TEXT, timestamp REAL);"
        )
        sconn.execute(
            "INSERT INTO sessions VALUES ('sess_live_1', 'kanban', 'fallback-grok', 'xai', NULL, ?, NULL, ?, 'running tests', 4, 8)",
            (now - 25, now - 2),
        )
        sconn.execute(
            "INSERT INTO sessions VALUES ('sub_1', 'subagent', 'flash-lite', 'gemini', 'sess_live_1', ?, NULL, ?, 'sub', 2, 4)",
            (now - 10, now - 1),
        )
        sconn.execute(
            "INSERT INTO messages (session_id, role, tool_name, tool_calls, timestamp) VALUES ('sess_live_1', 'tool', 'read_file', NULL, ?)",
            (now - 15,),
        )
        sconn.execute(
            "INSERT INTO messages (session_id, role, tool_name, tool_calls, timestamp) VALUES ('sess_live_1', 'assistant', NULL, ?, ?)",
            (json.dumps([{"function": {"name": "terminal"}}]), now - 5),
        )
        sconn.commit()
        sconn.close()

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_detects_live_fallback_tools_and_subagents(self) -> None:
        data = collect_team_radar(board="demo", hermes_home=self.home)
        self.assertTrue(data["ok"])
        self.assertEqual(data["summary"]["active_workers"], 1)
        self.assertEqual(len(data["active_flows"]), 1)
        flow = data["active_flows"][0]
        self.assertEqual(flow["profile"], "agent-a")
        self.assertEqual(flow["model_status"], "fallback")
        self.assertEqual(flow["actual_model"], "fallback-grok")
        tool_names = [t["name"] for t in flow["recent_tools"]]
        self.assertEqual(tool_names, ["terminal", "read_file"])
        self.assertEqual(len(flow["subagents"]), 1)
        self.assertEqual(flow["subagents"][0]["model"], "flash-lite")
        self.assertGreaterEqual(data["summary"]["fallback_count"], 1)

        rendered = format_radar_text(data)
        self.assertIn("FALLBACK fallback-grok", rendered)
        self.assertIn("terminal", rendered)

    def test_detects_stalled_high_burn_and_block_reason(self) -> None:
        now = time.time()
        kconn = sqlite3.connect(self.board_dir / "kanban.db")
        kconn.execute(
            "CREATE TABLE task_events (id INTEGER PRIMARY KEY AUTOINCREMENT, task_id TEXT, kind TEXT, payload TEXT, created_at INTEGER)"
        )
        kconn.execute(
            "INSERT INTO task_events (task_id, kind, payload, created_at) VALUES ('t_2', 'blocked', ?, ?)",
            (json.dumps({"reason": "Waiting on parent SHA"}), int(now) - 10),
        )
        kconn.execute("UPDATE tasks SET last_heartbeat_at = ? WHERE id = 't_1'", (int(now) - 300,))
        kconn.commit()
        kconn.close()

        sconn = sqlite3.connect(self.home / "profiles" / "agent-a" / "state.db")
        sconn.execute("ALTER TABLE sessions ADD COLUMN input_tokens INTEGER DEFAULT 0")
        sconn.execute("UPDATE sessions SET input_tokens = 2500000 WHERE id = 'sess_live_1'")
        sconn.commit()
        sconn.close()

        data = collect_team_radar(board="demo", hermes_home=self.home)
        flow = data["active_flows"][0]
        self.assertTrue(flow["stalled"])
        self.assertTrue(flow["high_burn"])
        agent_b = next(m for m in data["members"] if m["profile"] == "agent-b")
        self.assertEqual(agent_b["blocked_tasks"][0]["block_reason"], "Waiting on parent SHA")


if __name__ == "__main__":
    unittest.main()
