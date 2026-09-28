# Ref: jgwill/Miadi#691
"""Which agent runs, or ran, in a pane: the process tree first, the binding lines second."""

from __future__ import annotations

import json
from pathlib import Path

from tide_runtime.pane_agents import (
    PaneAgentResolver,
    agent_from_binding,
    find_agent_pid,
    load_bindings,
    process_children,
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


def test_a_pane_without_a_registered_descendant_has_no_running_agent(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {100: (1, "bash", ["bash"], {}), 101: (100, "nvim", ["nvim"], {})})
    assert find_agent_pid(100, process_children(proc), tmp_path / "sessions") is None


def _binding(event: str, at: str, session: str = "work", window: int = 0, pane: int = 1,
             socket: str = "/tmp/tmux-1007/default", sid: str = "s1") -> str:
    return json.dumps({"at": at, "event": event, "source": "prompt_input_exit" if event == "session.end" else "startup",
                       "agent": "claude", "session_id": sid, "argv": ["claude", "--model", "haiku"],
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
    resolver = PaneAgentResolver("/tmp/tmux-1007/default", 0.0, sessions_dir=sessions, bindings=bindings, proc=proc)
    assert resolver.agent_for(100, "work", 0, 1)["session_id"] == "live"
    assert resolver.agent_for(999, "work", 0, 1)["session_id"] == "old"
    assert resolver.agent_for(999, "work", 0, 2) is None
