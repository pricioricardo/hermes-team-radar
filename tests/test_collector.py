"""Unit tests for hermes-team-radar collector & formatter."""

from __future__ import annotations

import json
import shutil
import sqlite3
import tempfile
import time
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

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

from hermes_team_radar import collector  # noqa: E402
from hermes_team_radar.collector import (  # noqa: E402
    collect_team_radar,
    get_hermes_home,
    list_boards,
    resolve_board_paths,
)
from hermes_team_radar.commands import format_radar_text, radar_command  # noqa: E402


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

    def _loop_flow(self):
        return collect_team_radar(board="demo", hermes_home=self.home)["active_flows"][0]

    def _add_tool_calls(self, arguments):
        with closing(sqlite3.connect(self.home / "profiles" / "agent-a" / "state.db")) as conn, conn:
            for arg in arguments:
                calls = json.dumps([{"function": {"name": "read_file", "arguments": arg}}])
                conn.execute("INSERT INTO messages(session_id, role, tool_calls, timestamp) VALUES ('sess_live_1', 'assistant', ?, ?)",
                             (calls, time.time()))

    def test_identical_recent_tool_calls_signal_repeat_without_exposing_args(self):
        self._add_tool_calls(['{"path":"PRIVATE_ARG","offset":1}', '{"offset":1,"path":"PRIVATE_ARG"}',
                              '{"path":"PRIVATE_ARG","offset":1}'])
        flow = self._loop_flow()
        self.assertEqual(flow.get("loop_reason"), "repeat")
        self.assertNotIn("PRIVATE_ARG", json.dumps(flow))

    def test_same_tool_with_different_arguments_is_not_a_loop(self):
        self._add_tool_calls([json.dumps({"offset": i}) for i in range(5)])
        self.assertIn("loop_reason", self._loop_flow())
        self.assertIsNone(self._loop_flow()["loop_reason"])

    def test_unlinked_profile_session_does_not_create_board_loop(self):
        self._add_tool_calls(['{"path":"x"}'] * 3)
        (self.board_dir / "logs" / "t_1.log").unlink()
        self.assertIn("loop_reason", self._loop_flow())
        self.assertIsNone(self._loop_flow()["loop_reason"])

    def test_repeated_tool_errors_signal_error_without_exposing_tool_result(self):
        with closing(sqlite3.connect(self.home / "profiles" / "agent-a" / "state.db")) as conn, conn:
            conn.execute("ALTER TABLE messages ADD COLUMN content TEXT")
            for i in range(3):
                calls = json.dumps([{"function": {"name": "terminal", "arguments": {"retry": i}}}])
                conn.execute("INSERT INTO messages(session_id, role, tool_calls, timestamp) VALUES ('sess_live_1', 'assistant', ?, ?)",
                             (calls, time.time()))
                conn.execute("INSERT INTO messages(session_id, role, tool_name, content, timestamp) VALUES ('sess_live_1', 'tool', 'terminal', ?, ?)",
                             ('{\"exit_code\":2,\"output\":\"PRIVATE_ERROR\"}', time.time()))
        flow = self._loop_flow()
        self.assertEqual(flow["loop_reason"], "error")
        self.assertNotIn("PRIVATE_ERROR", json.dumps(flow))
        with closing(sqlite3.connect(self.home / "profiles" / "agent-a" / "state.db")) as conn, conn:
            conn.execute("INSERT INTO messages(session_id, role, content, timestamp) VALUES ('sess_live_1', 'assistant', 'finished', ?)",
                         (time.time(),))
        self.assertIsNone(self._loop_flow()["loop_reason"])

    def test_many_calls_with_high_input_but_no_output_or_tools_signal_burn(self):
        now = time.time()
        with closing(sqlite3.connect(self.board_dir / "kanban.db")) as conn, conn:
            conn.execute("UPDATE tasks SET started_at = ? WHERE id = 't_1'", (int(now) - 300,))
        db = self.home / "profiles" / "agent-a" / "state.db"
        with closing(sqlite3.connect(db)) as conn, conn:
            conn.execute("ALTER TABLE sessions ADD COLUMN input_tokens INTEGER")
            conn.execute("ALTER TABLE sessions ADD COLUMN output_tokens INTEGER")
            conn.execute("ALTER TABLE sessions ADD COLUMN api_call_count INTEGER")
            conn.execute("UPDATE sessions SET started_at = ?, input_tokens = 2000000, output_tokens = 0, "
                         "tool_call_count = 0, api_call_count = 12 WHERE id = 'sess_live_1'", (now - 290,))
            conn.execute("DELETE FROM messages WHERE session_id = 'sess_live_1'")
        self.assertEqual(self._loop_flow()["loop_reason"], "burn")
        with closing(sqlite3.connect(db)) as conn, conn:
            conn.execute("UPDATE sessions SET output_tokens = 10000, tool_call_count = 5 WHERE id = 'sess_live_1'")
        self.assertIsNone(self._loop_flow()["loop_reason"])

    def test_recent_consecutive_spawn_failures_for_current_task_signal_restarts(self):
        now = int(time.time())
        with closing(sqlite3.connect(self.board_dir / "kanban.db")) as conn, conn:
            conn.execute("UPDATE tasks SET current_run_id = 4 WHERE id = 't_1'")
            conn.executemany('INSERT INTO task_runs VALUES (?, ?, ?, ?, NULL, ?, ?, NULL, ?)', [
                (1, 't_1', 'agent-a', 'failed', now - 120, now - 110, 'spawn_failed'),
                (2, 't_1', 'agent-a', 'failed', now - 100, now - 90, 'spawn_failed'),
                (3, 't_1', 'agent-a', 'failed', now - 75, now - 65, 'spawn_failed'),
                (4, 't_1', 'agent-a', 'running', now - 30, None, None),
                (5, 't_2', 'agent-b', 'failed', now - 20, now - 10, 'spawn_failed'),
            ])
        self.assertEqual(self._loop_flow()["loop_reason"], "restarts")
        with closing(sqlite3.connect(self.board_dir / "kanban.db")) as conn, conn:
            conn.execute("UPDATE task_runs SET outcome = 'completed' WHERE id = 2")
        self.assertIsNone(self._loop_flow()["loop_reason"])

    def test_current_board_owner_marker_links_live_loop_without_worker_log(self):
        (self.board_dir / "logs" / "t_1.log").unlink()
        self._add_tool_calls(['{"path":"x"}'] * 3)
        with closing(sqlite3.connect(self.board_dir / "kanban.db")) as conn, conn:
            conn.execute("CREATE TABLE task_events (id INTEGER PRIMARY KEY, task_id TEXT, run_id INTEGER, kind TEXT, "
                         "payload TEXT, created_at INTEGER)")
            conn.execute("INSERT INTO task_events VALUES (1, 't_1', 1, 'owner_admitted', ?, ?)",
                         ('{"session_id":"sess_live_1"}', int(time.time()) - 20))
        self.assertEqual(self._loop_flow()["loop_reason"], "repeat")

    def test_live_loop_gracefully_handles_missing_message_and_run_tables(self):
        for path, table in ((self.home / "profiles" / "agent-a" / "state.db", "messages"),
                            (self.board_dir / "kanban.db", "task_runs")):
            with closing(sqlite3.connect(path)) as conn, conn:
                conn.execute(f"DROP TABLE {table}")
        flow = self._loop_flow()
        self.assertEqual(flow["actual_model"], "fallback-grok")
        self.assertIsNone(flow["loop_reason"])

    def test_active_boards_share_live_details_but_not_task_ids(self):
        for slug in ("other", "quiet"):
            dest = self.board_dir.parent / slug
            shutil.copytree(self.board_dir, dest)
            if slug == "quiet":
                with closing(sqlite3.connect(dest / "kanban.db")) as conn:
                    conn.execute("UPDATE tasks SET status = 'done' WHERE status = 'running'")
                    conn.commit()

        with patch.object(collector, "list_boards", wraps=list_boards) as discover:
            snapshot = collector.collect_live_with_active_boards("demo", self.home)
            discover.assert_called_once_with(self.home)
        self.assertEqual(snapshot["board"], "demo")
        self.assertEqual(snapshot["summary"]["counts"]["blocked"], 1)
        groups = snapshot["active_boards"]
        self.assertEqual([g["board"] for g in groups], ["demo", "other"])
        for group in groups:
            self.assertEqual(group["active_flows"], snapshot["active_flows"])
            self.assertEqual([f["task_id"] for f in group["active_flows"]], ["t_1"])
        self.assertFalse(snapshot["partial"])

    def test_active_boards_shared_profile_requires_explicit_session(self):
        log = self.board_dir / "logs" / "t_1.log"
        log.unlink()
        other = self.board_dir.parent / "other"
        shutil.copytree(self.board_dir, other)
        self.assertEqual(collect_team_radar("demo", self.home)["active_flows"][0]["session_id"], "sess_live_1")

        for linked in (None, "other", "demo"):
            with self.subTest(linked=linked):
                if linked:
                    (self.board_dir.parent / linked / "logs" / log.name).write_text("Session: sess_live_1\n")
                snapshot = collector.collect_live_with_active_boards("demo", self.home)
                flows = {g["board"]: g["active_flows"][0] for g in snapshot["active_boards"]}
                self.assertEqual(snapshot["active_flows"], [flows["demo"]])
                self.assertEqual({slug: f["session_id"] for slug, f in flows.items()},
                                 {slug: "sess_live_1" if slug == linked else None for slug in ("demo", "other")})
                for slug, flow in flows.items():
                    self.assertEqual(flow["actual_model"], "fallback-grok" if slug == linked else None)
            if linked:
                (self.board_dir.parent / linked / "logs" / log.name).unlink()

    @unittest.skipIf(sys.platform == "win32", "POSIX os.kill PID conversion")
    def test_active_boards_isolate_overflowing_worker_pid(self):
        broken = self.board_dir.parent / "broken"
        shutil.copytree(self.board_dir, broken)
        shutil.copytree(self.board_dir, self.board_dir.parent / "healthy")
        with closing(sqlite3.connect(broken / "kanban.db")) as conn, conn:
            conn.execute("UPDATE tasks SET worker_pid = 9223372036854775807 WHERE status = 'running'")

        snapshot = collector.collect_live_with_active_boards("demo", self.home)
        self.assertTrue(snapshot["ok"])
        self.assertTrue(snapshot["partial"])
        self.assertEqual(snapshot["active_flows"][0]["task_id"], "t_1")
        self.assertEqual({g["board"]: [f["task_id"] for f in g["active_flows"]]
                          for g in snapshot["active_boards"]}, {"demo": ["t_1"], "healthy": ["t_1"]})

    def test_active_boards_api_is_opt_in_and_isolates_broken_boards(self):
        from fastapi import FastAPI
        from fastapi.testclient import TestClient
        from dashboard import plugin_api

        app = FastAPI()
        app.include_router(plugin_api.router)
        client = TestClient(app)
        (self.home / "kanban.db").write_bytes(b"not a database")
        with patch.object(plugin_api._collector, "get_hermes_home", return_value=self.home):
            self.assertNotIn("active_boards", client.get("/live?board=demo").json())
            for board in ("demo", "default", "missing"):
                with self.subTest(board=board):
                    data = client.get("/live", params={"board": board, "active_boards": True}).json()
                    self.assertIn("active_boards", data)
                    self.assertEqual(data["ok"], board == "demo")
                    self.assertTrue(data["partial"])
                    self.assertEqual([g["board"] for g in data["active_boards"]], ["demo"])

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

    def test_discovers_root_default_board_and_logs(self) -> None:
        import os
        from unittest import mock

        with tempfile.TemporaryDirectory() as tmp_dir:
            root = Path(tmp_dir)
            (root / "kanban" / "logs").mkdir(parents=True)
            (root / "profiles" / "worker-1").mkdir(parents=True)
            (root / "profiles" / "worker-1" / "config.yaml").write_text(
                "model:\n  default: primary-model\n  provider: openrouter\n",
                encoding="utf-8",
            )

            now = time.time()
            kconn = sqlite3.connect(root / "kanban.db")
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
                "INSERT INTO tasks VALUES ('t_def', 'Default board task', '', 'worker-1', 'running', 1, NULL, ?, ?, 1, NULL, NULL, NULL, NULL, ?)",
                (int(now) - 20, int(now) - 2, int(now) - 40),
            )
            kconn.commit()
            kconn.close()

            (root / "kanban" / "logs" / "t_def.log").write_text(
                "Session: sess_default_1\n", encoding="utf-8"
            )
            sconn = sqlite3.connect(root / "profiles" / "worker-1" / "state.db")
            sconn.executescript(
                "CREATE TABLE sessions (id TEXT PRIMARY KEY, source TEXT, model TEXT, billing_provider TEXT, "
                "parent_session_id TEXT, started_at REAL, ended_at REAL, last_activity_at REAL, "
                "last_activity_description TEXT, tool_call_count INTEGER, message_count INTEGER);"
                "CREATE TABLE messages (id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT, role TEXT, "
                "tool_name TEXT, tool_calls TEXT, timestamp REAL);"
            )
            sconn.execute(
                "INSERT INTO sessions VALUES ('sess_default_1', 'kanban', 'primary-model', 'openrouter', NULL, ?, NULL, ?, 'working', 1, 2)",
                (now - 18, now - 1),
            )
            sconn.commit()
            sconn.close()

            boards = list_boards(root)
            self.assertEqual([b["slug"] for b in boards], ["default"])
            self.assertEqual(boards[0]["db_path"], str(root / "kanban.db"))
            self.assertTrue(boards[0]["is_current"])

            slug, db_path, logs_dir = resolve_board_paths(None, root)
            self.assertEqual(slug, "default")
            self.assertEqual(db_path, root / "kanban.db")
            self.assertEqual(logs_dir, root / "kanban" / "logs")

            data = collect_team_radar(board=None, hermes_home=root)
            self.assertTrue(data["ok"])
            self.assertEqual(data["board"], "default")
            self.assertEqual(len(data["active_flows"]), 1)
            self.assertEqual(data["active_flows"][0]["session_id"], "sess_default_1")

            # Secondary profile HERMES_HOME should still resolve parent root when only <root>/kanban.db exists.
            with mock.patch.dict(os.environ, {"HERMES_HOME": str(root / "profiles" / "worker-1")}):
                self.assertEqual(get_hermes_home(), root)

    def test_pid_alive_on_windows_never_calls_os_kill(self) -> None:
        from unittest import mock

        with (
            mock.patch.object(collector.sys, "platform", "win32"),
            mock.patch.object(collector, "_pid_alive_windows", return_value=True) as win_probe,
            mock.patch.object(collector.os, "kill", side_effect=AssertionError("os.kill must not run on win32")),
        ):
            self.assertTrue(collector._pid_alive(12345))
            win_probe.assert_called_once_with(12345)

    def test_desktop_plugin_uses_renderable_titlebar_right_area(self) -> None:
        plugin_js = (_ROOT / "desktop" / "plugin.js").read_text(encoding="utf-8")
        self.assertIn("TITLEBAR_AREAS.right", plugin_js)
        self.assertNotIn('area: "titleBar.tools.right"', plugin_js)

    def test_rejects_path_traversal_and_unknown_board_slugs(self) -> None:
        # Create a decoy kanban.db outside kanban/boards to verify traversal cannot reach it.
        decoy_dir = self.home / "secret"
        decoy_dir.mkdir(parents=True)
        (decoy_dir / "kanban.db").write_bytes(b"SQLite format 3\x00")

        for bad_slug in ("../../secret", "../secret", "/etc", "demo/../secret", "unknown-board"):
            slug, db_path, logs_dir = resolve_board_paths(bad_slug, self.home)
            self.assertEqual(slug, bad_slug)
            self.assertIsNone(db_path)
            self.assertIsNone(logs_dir)

            res = collect_team_radar(board=bad_slug, hermes_home=self.home)
            self.assertFalse(res["ok"])
            self.assertIn("not found", res["error"])

    def test_invalid_profile_names_never_reach_disk_lookup(self):
        db = sqlite3.connect(self.board_dir / 'kanban.db')
        try:
            db.execute('UPDATE tasks SET assignee=?', ('../outside',))
            db.execute('INSERT INTO task_runs(id,task_id,profile) VALUES(?,?,?)',
                       (5, 't_1', 'bad/profile'))
            db.commit()
        finally:
            db.close()
        data = collect_team_radar(board='demo', hermes_home=self.home)
        self.assertEqual(data['members'], [])

    def test_resolves_active_home_per_call_via_hermes_constants(self) -> None:
        import types
        from unittest import mock

        with tempfile.TemporaryDirectory() as d1, tempfile.TemporaryDirectory() as d2:
            p1, p2 = Path(d1), Path(d2)
            calls = [p1, p2]
            fake_mod = types.ModuleType("hermes_constants")
            fake_mod.get_hermes_home = lambda: calls.pop(0)  # type: ignore[attr-defined]
            with mock.patch.dict(sys.modules, {"hermes_constants": fake_mod}):
                self.assertEqual(get_hermes_home(), p1)
                self.assertEqual(get_hermes_home(), p2)

    def test_cli_defaults_to_english_and_supports_portuguese_locale(self) -> None:
        import os
        from unittest import mock

        data = collect_team_radar(board="demo", hermes_home=self.home)
        with mock.patch.dict(os.environ, {}, clear=False):
            os.environ.pop("HERMES_TEAM_RADAR_LOCALE", None)
            os.environ.pop("HERMES_LOCALE", None)
            en_out = format_radar_text(data)
            self.assertIn("Running now:", en_out)
            self.assertIn("Model: FALLBACK fallback-grok (expected: primary-model)", en_out)
            self.assertIn("Team:", en_out)
            self.assertIn("Fallback alerts (last 24h):", en_out)
            self.assertIn("Usage: /radar", radar_command("help"))

            pt_out = format_radar_text(data, locale="pt")
            self.assertIn("Em execução agora:", pt_out)
            self.assertIn("Modelo: TROCA DE MODELO fallback-grok (esperado: primary-model)", pt_out)
            self.assertIn("Equipe:", pt_out)
            for label in ("quadro", "prontas:", "Tarefa:", "Ferramentas (", "bloqueadas="):
                self.assertIn(label, pt_out)
            self.assertNotIn("[WORKING]", pt_out)
            self.assertIn("Não foi possível ler o quadro selecionado", format_radar_text({'ok': False}, locale='pt'))
            self.assertIn('concluídas', format_radar_text(data, locale='pt'))
            self.assertIn("Quadro 'demo' não encontrado", format_radar_text(
                {"ok": False, "error": "Kanban board 'demo' not found"}, locale="pt-BR"))
            self.assertIn("Alertas de troca de modelo (últimas 24h):", pt_out)
            self.assertIn("Uso: /radar", radar_command("help lang=pt"))

    def test_dashboard_uses_sdk_authed_fetch_and_english_default(self) -> None:
        import re

        dash_js = (_ROOT / "dashboard" / "dist" / "index.js").read_text(encoding="utf-8")
        self.assertIn("SDK.fetchJSON", dash_js)
        self.assertIn("SDK.authedFetch", dash_js)
        self.assertIn('kpiBlocked: "Bloqueadas"', dash_js)
        self.assertIn('kpiReady: "Prontas"', dash_js)
        self.assertIn('area: TITLEBAR_AREAS.right', (_ROOT / 'desktop/plugin.js').read_text(encoding='utf-8'))
        self.assertIsNone(re.search(r"(?<![A-Za-z0-9_.])fetch\s*\(", dash_js))
        self.assertIn('title: "Team Radar"', dash_js)
        self.assertIn('kpiWorking: "Working now"', dash_js)
        self.assertIn('kpiWorking: "Trabalhando agora"', dash_js)

    def test_desktop_plugin_defaults_to_english_with_portuguese_locale(self) -> None:
        plugin_js = (_ROOT / "desktop" / "plugin.js").read_text(encoding="utf-8")
        self.assertIn("I18N_BUNDLES.en[key]", plugin_js)
        self.assertIn('cmdToggle: "Team Radar: Toggle side pane"', plugin_js)
        self.assertIn('cmdToggle: "Team Radar: Mostrar / Ocultar painel lateral"', plugin_js)
        self.assertNotIn("DOCK_MODE_LABELS", plugin_js)


if __name__ == "__main__":
    unittest.main()
