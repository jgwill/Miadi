# Ref: jgwill/Miadi#691
"""Which agent runs, or ran, in a pane: the process tree first, the binding lines second."""

from __future__ import annotations

import json
from pathlib import Path

from tide_runtime.pane_agents import (
    PaneAgentResolver,
    agent_from_binding,
    agent_from_command_line,
    find_agent_pid,
    in_pane,
    load_bindings,
    process_children,
    runs_program,
    running_agent,
)


def _fake_proc(root: Path, processes: dict[int, tuple[int, str, list[str], dict[str, str]]]) -> Path:
    """processes: pid -> (ppid, comm, argv, environ)."""
    for pid, (ppid, comm, argv, environ) in processes.items():
        entry = root / str(pid)
        entry.mkdir(parents=True)
        (entry / "stat").write_text(f"{pid} ({comm}) S {ppid} 1 1 0 -1\n")
        (entry / "cmdline").write_bytes(b"\0".join(a.encode() for a in argv) + b"\0")
        (entry / "environ").write_bytes(b"\0".join(f"{k}={v}".encode() for k, v in environ.items()))
    return root


def _session_file(sessions: Path, pid: int, **fields) -> None:
    sessions.mkdir(parents=True, exist_ok=True)
    data = {"pid": pid, "sessionId": "0296bc73-5dee-436d-ad77-c2b0a2221e22", "name": "stpb-admin",
            "nameSource": "user", "status": "idle", "updatedAt": 1790592943378, "cwd": "/a/src/STPB"}
    data.update(fields)
    (sessions / f"{pid}.json").write_text(json.dumps(data))


def test_process_children_reads_ppid_after_a_command_name_with_spaces(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {
        100: (1, "bash", ["bash"], {}),
        200: (100, "Web Content (x)", ["firefox"], {}),
    })
    assert process_children(proc) == {1: [100], 100: [200]}


def test_the_agent_is_the_descendant_claude_code_registered(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {
        100: (1, "bash", ["bash"], {}),
        150: (100, "sh", ["sh", "-c", "wrapper"], {}),
        200: (150, "claude", ["claude", "--dangerously-skip-permissions"], {"MIADI_LAUNCH_ALIAS": "claudeyolo"}),
        300: (200, "node", ["node", "mcp-server"], {}),
    })
    sessions = tmp_path / "sessions"
    _session_file(sessions, 200)

    pid = find_agent_pid(100, process_children(proc), sessions)
    assert pid == 200
    agent = running_agent(200, sessions, proc)
    assert agent is not None
    assert agent["state"] == "running"
    assert agent["session_id"] == "0296bc73-5dee-436d-ad77-c2b0a2221e22"
    assert agent["argv"] == ["claude", "--dangerously-skip-permissions"]
    assert agent["launch_alias"] == "claudeyolo"
    assert agent["name"] == "stpb-admin"


def test_a_running_agent_carries_its_status_and_when_its_process_started(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {200: (1, "claude", ["claude"], {})})
    sessions = tmp_path / "sessions"
    _session_file(sessions, 200, status="shell", startedAt=1790500000000)
    agent = running_agent(200, sessions, proc)
    assert (agent["status"], agent["started_at"]) == ("shell", 1790500000000)
    _session_file(sessions, 200)  # an older Claude Code that keeps no start
    assert running_agent(200, sessions, proc)["started_at"] is None


def test_a_running_agent_says_whether_it_was_started_in_code_mode(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {
        200: (1, "claude", ["claude"], {"CLAUDE_CODE_EXPERIMENTAL_CODE_MODE": "1"}),
        300: (1, "claude", ["claude"], {}),
    })
    sessions = tmp_path / "sessions"
    _session_file(sessions, 200)
    _session_file(sessions, 300)
    assert running_agent(200, sessions, proc)["code_mode"] is True
    assert running_agent(300, sessions, proc)["code_mode"] is False


def test_a_pane_without_a_registered_descendant_has_no_running_agent(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {100: (1, "bash", ["bash"], {}), 101: (100, "nvim", ["nvim"], {})})
    assert find_agent_pid(100, process_children(proc), tmp_path / "sessions") is None


def _binding(event: str, at: str, session: str = "work", window: int = 0, pane: int = 1,
             socket: str = "/tmp/tmux-1007/default", sid: str = "s1", agent: str = "claude",
             pid: int | None = None) -> str:
    return json.dumps({"at": at, "event": event, "source": "prompt_input_exit" if event == "session.end" else "startup",
                       "agent": agent, "session_id": sid, "pid": pid, "argv": ["claude", "--model", "haiku"],
                       "launch_alias": "", "cwd": "/a/src", "name": {"name": "named-session"},
                       "tmux": {"session": session, "window": window, "pane": pane, "pane_id": "%3", "socket": socket}})


def test_bindings_keep_the_last_line_per_pane_on_this_server_since_it_started(tmp_path: Path) -> None:
    path = tmp_path / "terminal_bindings.jsonl"
    path.write_text("\n".join([
        _binding("session.start", "2026-09-28T10:00:00Z", sid="before-start"),
        _binding("session.start", "2026-09-28T13:00:00Z", sid="s1"),
        _binding("session.end", "2026-09-28T13:05:00Z", sid="s1"),
        _binding("session.start", "2026-09-28T13:06:00Z", sid="other-server", socket="/tmp/tmux-1007/t1check"),
        "not json",
    ]) + "\n")
    started = 1790600000.0  # between the 10:00 line and the 13:00 line
    latest = load_bindings(path, "/tmp/tmux-1007/default", started)
    assert list(latest) == [("work", 0, 1)]
    agent = agent_from_binding(latest[("work", 0, 1)])
    assert agent["state"] == "exited"
    assert agent["session_id"] == "s1"
    assert agent["name"] == "named-session"


def test_a_start_line_with_no_process_left_is_a_lost_agent() -> None:
    agent = agent_from_binding(json.loads(_binding("session.start", "2026-09-28T13:00:00Z")))
    assert agent["state"] == "lost"


def test_resolver_prefers_the_running_process_over_the_binding(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {
        100: (1, "bash", ["bash"], {}),
        200: (100, "claude", ["claude"], {}),
    })
    sessions = tmp_path / "sessions"
    _session_file(sessions, 200, sessionId="live")
    bindings = tmp_path / "terminal_bindings.jsonl"
    bindings.write_text(_binding("session.end", "2026-09-28T13:05:00Z", sid="old") + "\n")
    resolver = PaneAgentResolver("/tmp/tmux-1007/default", 0.0, sessions_dir=sessions, bindings=bindings, proc=proc,
                                 notes={})
    assert resolver.agent_for(100, "work", 0, 1)["session_id"] == "live"
    assert resolver.agent_for(999, "work", 0, 1)["session_id"] == "old"
    assert resolver.agent_for(999, "work", 0, 2) is None


def test_an_agent_claude_does_not_register_runs_while_the_pid_on_its_line_runs_it_in_the_pane(tmp_path: Path) -> None:
    hermes = ["/venv/bin/python3", "/venv/bin/hermes", "chat"]
    proc = _fake_proc(tmp_path / "proc", {
        100: (1, "bash", ["bash"], {}),
        200: (100, "hermes", hermes, {}),
        300: (1, "bash", ["bash"], {}),
        400: (300, "vim", ["vim"], {}),
        500: (1, "node", ["node", "/bin/pi"], {}),
    })
    bindings = tmp_path / "terminal_bindings.jsonl"
    bindings.write_text("\n".join([
        _binding("session.start", "2026-09-28T13:00:00Z", pane=1, sid="h1", agent="hermes", pid=200),
        _binding("session.start", "2026-09-28T13:00:00Z", pane=2, sid="h2", agent="hermes", pid=400),
        _binding("session.end", "2026-09-28T13:00:00Z", pane=3, sid="h3", agent="hermes", pid=200),
        _binding("session.start", "2026-09-28T13:00:00Z", pane=4, sid="p1", agent="pi", pid=500),
    ]) + "\n")
    resolver = PaneAgentResolver("/tmp/tmux-1007/default", 0.0, sessions_dir=tmp_path / "sessions",
                                 bindings=bindings, proc=proc, notes={})
    running = resolver.agent_for(100, "work", 0, 1)
    assert (running["kind"], running["state"], running["pid"]) == ("hermes", "running", 200)
    assert running["updated_at"] == 1790600400.0
    assert resolver.agent_for(300, "work", 0, 2)["state"] == "lost"  # pid 400 runs vim now
    assert resolver.agent_for(100, "work", 0, 3)["state"] == "exited"  # the line says it ended
    assert resolver.agent_for(100, "work", 0, 4)["state"] == "lost"  # pid 500 is not in this pane


def test_a_program_counts_by_its_name_or_as_the_script_an_interpreter_runs(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {
        10: (1, "pi", ["pi"], {}),
        11: (1, "python3", ["/venv/bin/python3", "-u", "/venv/bin/hermes", "chat"], {}),
        12: (1, "python3", ["/venv/bin/python3", "-m", "hermes_cli.main", "gateway"], {}),
    })
    assert runs_program(10, "pi", proc)
    assert runs_program(11, "hermes", proc)
    assert not runs_program(12, "hermes", proc)
    assert not runs_program(13, "hermes", proc)
    assert in_pane(11, 1, process_children(proc)) and not in_pane(1, 11, process_children(proc))


def test_hermes_counts_through_its_launcher_stub_and_codex_by_its_native_name(tmp_path: Path) -> None:
    script = "import sys\nfrom hermes_cli.main import main\nsys.exit(main())\n"
    proc = _fake_proc(tmp_path / "proc", {
        20: (1, "python3", ["/h/bin/python3", "-I", "-c", script, "chat"], {}),
        21: (1, "python3", ["/h/bin/python3", "-I", "-c", script, "gateway", "run"], {}),
        22: (1, "python3", ["/h/bin/python3", "-I", "-c", "print('hermes')", "chat"], {}),
        23: (1, "codex", ["/home/gmusic/.codex/packages/standalone/current/bin/codex"], {}),
    })
    assert runs_program(20, "hermes", proc)
    assert not runs_program(21, "hermes", proc)  # the gateway service, not a conversation
    assert not runs_program(22, "hermes", proc)
    assert runs_program(23, "codex", proc)


def test_a_resumed_codex_is_seen_running_from_its_command_line(tmp_path: Path) -> None:
    sid = "01a25062-7872-76c2-8f33-23e39faf4067"
    proc = _fake_proc(tmp_path / "proc", {
        100: (1, "bash", ["bash"], {}),
        200: (100, "codex", ["/home/gmusic/.local/bin/codex", "-m", "gpt-5.5", "resume", sid], {}),
    })
    agent = agent_from_command_line(100, process_children(proc), proc)
    assert agent is not None
    assert (agent["kind"], agent["state"], agent["session_id"], agent["pid"]) == ("codex", "running", sid, 200)


def test_a_resumed_hermes_runs_before_its_first_turn_writes_a_line(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {
        100: (1, "bash", ["bash"], {}),
        200: (100, "hermes", ["/venv/bin/python3", "/venv/bin/hermes", "chat", "--resume", "20261005_x"], {}),
    })
    agent = agent_from_command_line(100, process_children(proc), proc)
    assert agent is not None
    assert (agent["kind"], agent["state"], agent["session_id"], agent["pid"]) == ("hermes", "running", "20261005_x", 200)
    resolver = PaneAgentResolver("/tmp/tmux-1007/default", 0.0, sessions_dir=tmp_path / "sessions",
                                 bindings=tmp_path / "none.jsonl", proc=proc, notes={})
    assert resolver.agent_for(100, "work", 0, 1)["state"] == "running"


def test_a_pane_keeps_the_agent_a_restore_noted_until_it_is_resumed(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {100: (1, "bash", ["bash"], {})})
    note = {"kind": "claude", "state": "exited", "session_id": "s9", "name": "left", "command": "claude --resume s9"}
    resolver = PaneAgentResolver("/tmp/tmux-1007/default", 0.0, sessions_dir=tmp_path / "sessions",
                                 bindings=tmp_path / "none.jsonl", proc=proc, notes={("work", 0, 1): note})
    assert resolver.agent_for(100, "work", 0, 1) == note
    assert resolver.agent_for(100, "work", 0, 2) is None
