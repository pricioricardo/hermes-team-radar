"""History contract tests backed by synthetic board and profile databases."""

import sqlite3
import tempfile
import time
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from dashboard import plugin_api


class TestHistory(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        self.board = self.home / 'kanban' / 'boards' / 'demo'
        self.board.mkdir(parents=True)
        with closing(sqlite3.connect(self.board / 'kanban.db')) as db:
            db.execute('CREATE TABLE tasks (id TEXT PRIMARY KEY)')
        home_patch = patch.object(plugin_api._collector, 'get_hermes_home', return_value=self.home)
        home_patch.start()
        self.addCleanup(home_patch.stop)
        app = FastAPI()
        app.include_router(plugin_api.router)
        self.client = TestClient(app)

    def test_validates_day_range(self):
        for days in (0, 31, 'no'):
            with self.subTest(days=days):
                self.assertEqual(self.client.get('/history', params={'board': 'demo', 'days': days}).status_code, 422)
        from collector import collect_history
        for days in (0, 31, 'no', True):
            with self.subTest(direct=days), self.assertRaises(ValueError):
                collect_history(board='demo', days=days, hermes_home=self.home)  # type: ignore[arg-type]

    def test_events_are_board_scoped_rolling_and_metadata_only(self):
        now = int(time.time())
        other = self.board.with_name('other')
        other.mkdir()
        for board, kind in ((self.board, 'completed'), (other, 'blocked')):
            with closing(sqlite3.connect(board / 'kanban.db')) as db, db:
                db.executescript(
                    'CREATE TABLE task_events (id INTEGER PRIMARY KEY, task_id TEXT, run_id INTEGER, '
                    'kind TEXT, payload TEXT, created_at INTEGER);'
                    'CREATE TABLE task_runs (id INTEGER PRIMARY KEY, task_id TEXT, '
                    'profile TEXT, started_at INTEGER, ended_at INTEGER);'
                    'CREATE INDEX run_time ON task_runs(started_at);'
                    "INSERT INTO task_runs VALUES (1, 't1', 'worker', 0, 0);"
                )
                db.executemany('INSERT INTO task_events VALUES (?, ?, ?, ?, ?, ?)', [
                    (1, 't1', 1, kind, 'PRIVATE PAYLOAD', now - 1),
                    (2, 't1', 1, 'old', None, now - 8 * 86400),
                    (3, 't1', 1, 'future', None, now + 86400),
                ])
        response = self.client.get('/history', params={'board': 'demo'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), dict(ok=True, board='demo', usage=[], partial=False, events=[
            dict(ts=now - 1, profile='worker', task_id='t1', kind='completed'),
        ]))

    def test_missing_schema_returns_partial_success(self):
        self.assertEqual(self.client.get('/history', params={'board': 'demo'}).json(),
                         dict(ok=True, board='demo', events=[], usage=[], partial=True))

    def test_unknown_board_does_not_fall_back(self):
        data = self.client.get('/history', params={'board': '../demo'}).json()
        self.assertFalse(data['ok'])

    def test_event_cap_returns_newest_rows_and_marks_partial_without_writing_db(self):
        now = int(time.time())
        path = self.board / 'kanban.db'
        with closing(sqlite3.connect(path)) as db, db:
            db.executescript(
                'CREATE TABLE task_runs (id INTEGER PRIMARY KEY, task_id TEXT, profile TEXT, '
                'started_at INTEGER, ended_at INTEGER);'
                'CREATE TABLE task_events (id INTEGER PRIMARY KEY, task_id TEXT, run_id INTEGER, '
                'kind TEXT, created_at INTEGER);'
            )
            db.executemany("INSERT INTO task_events VALUES (?, 't1', NULL, 'updated', ?)",
                           [(i, now - i) for i in range(1, 502)])
        before = path.read_bytes()
        data = self.client.get('/history', params={'board': 'demo', 'days': 1}).json()
        self.assertTrue(data['partial'])
        self.assertEqual([e['ts'] for e in data['events']], list(range(now - 1, now - 501, -1)))
        self.assertEqual(path.read_bytes(), before)

    def test_missing_profile_returns_events_and_partial_usage(self):
        with closing(sqlite3.connect(self.board / 'kanban.db')) as db, db:
            db.executescript(
                'CREATE TABLE task_runs (id INTEGER PRIMARY KEY, task_id TEXT, profile TEXT, '
                'started_at INTEGER, ended_at INTEGER);'
                'CREATE TABLE task_events (id INTEGER PRIMARY KEY, task_id TEXT, run_id INTEGER, '
                'kind TEXT, payload TEXT, created_at INTEGER);'
            )
            now = int(time.time())
            db.execute("INSERT INTO task_runs VALUES (1, 't1', 'not-installed', ?, NULL)", (now - 20,))
            db.execute("INSERT INTO task_events VALUES (1, 't1', 1, 'owner_admitted', ?, ?)",
                       ('{"session_id":"missing"}', now - 10))
        data = self.client.get('/history', params={'board': 'demo'}).json()
        self.assertTrue(data['ok'])
        self.assertTrue(data['partial'])
        self.assertEqual(data['usage'], [])
        self.assertEqual(data['events'][0]['profile'], 'not-installed')
        self.assertFalse((self.home / 'profiles' / 'not-installed' / 'state.db').exists())

    def test_usage_only_counts_board_linked_distinct_sessions_started_in_window(self):
        now = int(time.time())
        with closing(sqlite3.connect(self.board / 'kanban.db')) as db, db:
            db.executescript(
                'CREATE TABLE task_events (id INTEGER PRIMARY KEY, task_id TEXT, run_id INTEGER, '
                'kind TEXT, payload TEXT, created_at INTEGER);'
                'CREATE TABLE task_runs (id INTEGER PRIMARY KEY, task_id TEXT, profile TEXT, '
                'started_at INTEGER, ended_at INTEGER);'
            )
            db.executemany('INSERT INTO task_runs VALUES (?, ?, ?, ?, ?)', [
                (1, 't1', 'default', now - 60, now - 20),
                (2, 't2', 'default', now - 19, None),
                (3, 't2', 'default', now - 10 * 86400, now - 100),
            ])
            db.executemany('INSERT INTO task_events VALUES (?, ?, ?, ?, ?, ?)', [
                (1, 't1', 1, 'owner_admitted', '{"session_id":"sid1","db":"PRIVATE_PATH"}', now - 59),
                (2, 't1', 1, 'owner_admitted', '{"session_id":"sid1"}', now - 58),
            ])
        logs = self.board / 'logs'
        logs.mkdir()
        (logs / 't2.log').write_text('Session: old\nPRIVATE_LOG\nsession_id: current\n', encoding='utf-8')
        with closing(sqlite3.connect(self.home / 'state.db')) as db, db:
            db.execute('CREATE TABLE sessions (id TEXT PRIMARY KEY, source TEXT, started_at REAL, ended_at REAL, '
                       'model TEXT, input_tokens INTEGER, output_tokens INTEGER, cache_read_tokens INTEGER, '
                       'cache_write_tokens INTEGER, actual_cost_usd REAL, estimated_cost_usd REAL, '
                       'api_call_count INTEGER, system_prompt TEXT)')
            db.executemany("INSERT INTO sessions VALUES (?, 'kanban', ?, ?, 'example/model', 100, 10, 20, 5, ?, 0.5, 3, 'PRIVATE_PROMPT')", [
                ('sid1', now - 59, now - 20, 0.0), ('current', now - 18, None, None),
                ('old', now - 9 * 86400, now - 100, 0.75), ('unlinked', now - 30, None, 1.0),
            ])
        response = self.client.get('/history', params={'board': 'demo'})
        data = response.json()
        self.assertNotIn('PRIVATE_', response.text)
        self.assertFalse(data['partial'])
        self.assertEqual(data['usage'], [
            dict(ts=now - 18, profile='default', task_id='t2', model='example/model', tokens=135,
                 cost=0.5, calls=3, cache=25, duration=None),
            dict(ts=now - 59, profile='default', task_id='t1', model='example/model', tokens=135,
                 cost=0.0, calls=3, cache=25, duration=39),
        ])
