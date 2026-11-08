"""Exact session identity at the boundary between tmux and native transcripts."""
from datetime import datetime, timezone
import importlib.util
import json
import os
from pathlib import Path
import socket
import sqlite3
import subprocess
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('resolver', Path(__file__).resolve().parents[1] / 'scripts/plannotator-agent-session.py')
resolver = importlib.util.module_from_spec(spec)
spec.loader.exec_module(resolver)
SID = '11111111-1111-4111-8111-111111111111'
OTHER = '22222222-2222-4222-8222-222222222222'


class Sessions(unittest.TestCase):
    def test_delivery_guard_sees_codex_and_pi_composers(self):
        guard = Path(__file__).resolve().parents[1] / 'scripts/pane-write-guard.sh'
        for screen, expected in [
            ('An earlier reply\n› Ask Codex to do anything\n\n  GPT-6.1-Sol · /project\n', 0),
            ('An earlier reply\n› preserve this human draft\n\n  GPT-6.1-Sol · /project\n', 1),
            ('Working (esc to interrupt)\n› Ask Codex to do anything\n', 2),
            ('────────────────────\npreserve this Pi draft\n────────────────────\nmodel\n', 1),
        ]:
            with self.subTest(screen=screen):
                result = subprocess.run(['bash', str(guard), '-', '--quiet'], input=screen, text=True, capture_output=True)
                self.assertEqual(result.returncode, expected, result.stdout + result.stderr)

    def test_native_abbreviation_requires_one_full_identity(self):
        with tempfile.TemporaryDirectory() as directory:
            home = Path(directory)
            db = sqlite3.connect(home / 'state_5.sqlite')
            db.execute('create table threads (id text)')
            db.execute('insert into threads values (?)', (SID,))
            db.commit()
            title = 'Task | ' + SID[:29] + '...'
            self.assertEqual(resolver.codex_id(title, home), SID)
            db.execute('insert into threads values (?)', (SID[:-1] + '2',))
            db.commit()
            with self.assertRaises(ValueError):
                resolver.codex_id(title, home)
            db.close()

    def test_native_rollout_fallback_never_uses_recency_or_cwd(self):
        with tempfile.TemporaryDirectory() as directory:
            home = Path(directory)
            sessions = home / 'sessions/2026/10/23'
            sessions.mkdir(parents=True)
            for sid in (SID, OTHER):
                (sessions / f'rollout-2026-10-23T00-00-00-{sid}.jsonl').write_text('{}\n')
            self.assertEqual(resolver.codex_id(SID[:29] + '...', home), SID)
            self.assertIsNone(resolver.codex_id('Task without a native identity', home))
            with self.assertRaises(ValueError):
                resolver.codex_id(SID + ' | ' + OTHER, home)

    def test_pi_binding_rejects_reused_pid_other_pane_and_closed_session(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'data').mkdir()
            transcript = root / 'native-pi.jsonl'
            transcript.write_text('{}\n')
            start = resolver.started_at(os.getpid())
            record = dict(agent='pi', pid=os.getpid(), host=socket.gethostname(), session_id=SID,
                          event='session.start', at=datetime.now(timezone.utc).isoformat(),
                          tmux={'pane_id': '%1'}, transcript_path=str(transcript))
            bindings = root / 'data/terminal_bindings.jsonl'
            def write(*records):
                bindings.write_text(''.join(json.dumps(row) + '\n' for row in records))
            write(record, {**record, 'pid': os.getpid() + 1, 'session_id': OTHER})
            self.assertEqual(resolver.captured_session(root, 'pi', os.getpid(), '%1', start)['session_id'], SID)
            with self.assertRaises(ValueError):
                resolver.captured_session(root, 'pi', os.getpid(), '%2', start)
            with self.assertRaises(ValueError):
                resolver.captured_session(root, 'pi', os.getpid(), '%1', start + 10**9)
            write(record, {**record, 'event': 'session.end'})
            with self.assertRaises(ValueError):
                resolver.captured_session(root, 'pi', os.getpid(), '%1', start)


if __name__ == '__main__':
    unittest.main()
