#!/usr/bin/env python3
"""Exact terminal session selection for the tmux review loop. No cwd/mtime guesses."""
import argparse
from datetime import datetime
import json
import os
from pathlib import Path
import re
import socket
import sqlite3
import sys

UUID = re.compile(r"(?<![\w-])[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?![\w-])", re.I)
SHORT_ID = re.compile(r"(?<![\w-])([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{5,11})\.{3}(?!\w)", re.I)


def codex_id(title, home=None):
    ids = set(UUID.findall(title))
    home = home or Path(os.environ.get('CODEX_HOME', Path.home() / '.codex'))
    for prefix in SHORT_ID.findall(title):
        candidates = set()
        for database in home.glob('state_*.sqlite'):
            try:
                connection = sqlite3.connect(database.as_uri() + '?mode=ro', uri=True, timeout=.2)
                try:
                    candidates.update(row[0] for row in connection.execute('select id from threads where id like ?', (prefix + '%',)))
                finally:
                    connection.close()
            except sqlite3.Error:
                continue
        # Older versions may not have a state database. Native rollout names
        # carry full IDs; never pick by cwd, creation time, or modification time.
        for bucket in ('sessions', 'archived_sessions'):
            for path in (home / bucket).rglob('rollout-*' + prefix + '*.jsonl'):
                candidate = path.stem[-36:]
                if UUID.fullmatch(candidate) and candidate.startswith(prefix):
                    candidates.add(candidate)
        if len(candidates) != 1:
            raise ValueError('abbreviated Codex title does not identify one native session; pass --session explicitly')
        ids.update(candidates)
    if len(ids) > 1:
        raise ValueError("several thread IDs in the Codex terminal title; pass --session explicitly")
    return next(iter(ids), None)


def started_at(pid, proc=Path('/proc')):
    # comm can contain spaces and parentheses. Field 22 follows the final ')'.
    ticks = int((proc / str(pid) / 'stat').read_text().rsplit(')', 1)[1].split()[19])
    boot = next(int(line.split()[1]) for line in (proc / 'stat').read_text().splitlines()
                if line.startswith('btime '))
    return boot + ticks / os.sysconf('SC_CLK_TCK')


def captured_session(root, host, pid, pane_id, start):
    latest = None
    try:
        with (root / 'data/terminal_bindings.jsonl').open() as stream:
            for line in stream:
                try:
                    record = json.loads(line)
                    if record.get('agent') != host or record.get('pid') != pid:
                        continue
                    if record.get('host') not in (socket.gethostname(), socket.gethostname().split('.')[0]):
                        continue
                    at = datetime.fromisoformat(record['at'].replace('Z', '+00:00')).timestamp()
                    if at < start:
                        continue  # PIDs and tmux pane IDs are reused after exit/reboot.
                    tmux = record.get('tmux') or {}
                    if tmux.get('pane_id') != pane_id:
                        continue
                    latest = record
                except (ValueError, TypeError, KeyError):
                    continue
    except FileNotFoundError:
        pass
    if not latest or latest.get('event') == 'session.end':
        raise ValueError(f"no current {host} capture binding for PID {pid}; enable its session-observability plugin")
    transcript = Path(latest.get('transcript_path') or '')
    if not transcript.is_file():
        raise ValueError(f"the {host} capture binding names a missing transcript")
    return {'session': str(transcript), 'session_id': latest['session_id']}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host', choices=['codex', 'pi'], required=True)
    parser.add_argument('--pid', type=int, required=True)
    parser.add_argument('--pane-id', required=True)
    parser.add_argument('--title', default='')
    args = parser.parse_args()
    try:
        agent_env = dict(item.decode().split('=', 1) for item in Path(f'/proc/{args.pid}/environ').read_bytes().split(b'\0') if b'=' in item)
    except (OSError, UnicodeError):
        agent_env = {}
    if args.host == 'codex':
        home = Path(agent_env['CODEX_HOME']) if agent_env.get('CODEX_HOME') else None
        sid = codex_id(args.title, home)
        # Older Codex processes can still be resolved by their open rollout descriptor.
        print(json.dumps({'session_id': sid} if sid else {}))
        return
    env = {**os.environ, **agent_env}
    default = '/src/_sessiondata' if Path('/src').exists() else str(Path.home() / '_sessiondata')
    root = next((env[k] for k in ('MIADI_SESSION_DIR', 'MIADI_SESSIONDATA_ROOT', 'SESSION_DATA_ROOT') if env.get(k)), default)
    print(json.dumps(captured_session(Path(root), args.host, args.pid, args.pane_id, started_at(args.pid))))


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError) as error:
        print(f'agent session: {error}', file=sys.stderr)
        sys.exit(1)
