# Ref: jgwill/Miadi#1194
"""A Codex session reads in the cockpit as a Claude Code session does: its dialogue from its
rollout, its turn state, and the agent before its first prompt."""

from __future__ import annotations

import json
from pathlib import Path

from tide_runtime.codex_rollout import codex_rollout_path, codex_turn_status, read_codex_dialogue
from tide_runtime.pane_agents import PaneAgentResolver, agent_from_command_line, process_children
from tide_runtime.transcript import session_dialogue

SID = "01a271d0-021e-7c83-af7d-d46fd03ff77b"
CODEX = "/home/mia/.nvm/versions/node/v24/lib/node_modules/@openai/codex/vendor/x86_64-unknown-linux-musl/bin/codex"


def _at(second: int) -> str:
    return f"2026-12-13T23:53:{second:02d}.000Z"


def _message(role: str, text: str, second: int = 0) -> dict:
    kind = "output_text" if role == "assistant" else "input_text"
    return {"type": "response_item", "timestamp": _at(second),
            "payload": {"type": "message", "role": role, "content": [{"type": kind, "text": text}]}}


def _call(name: str, call_id: str, second: int = 0, *, arguments: dict | None = None, code: str | None = None) -> dict:
    if code is not None:
        payload = {"type": "custom_tool_call", "name": name, "call_id": call_id, "input": code, "status": "completed"}
    else:
        payload = {"type": "function_call", "name": name, "call_id": call_id, "arguments": json.dumps(arguments or {})}
    return {"type": "response_item", "timestamp": _at(second), "payload": payload}


def _output(call_id: str, text: str, second: int = 0, custom: bool = True) -> dict:
    if custom:
        payload = {"type": "custom_tool_call_output", "call_id": call_id, "output": [{"type": "input_text", "text": text}]}
    else:
        payload = {"type": "function_call_output", "call_id": call_id, "output": text}
    return {"type": "response_item", "timestamp": _at(second), "payload": payload}


def _event(kind: str, second: int = 0) -> dict:
    return {"type": "event_msg", "timestamp": _at(second), "payload": {"type": kind, "turn_id": "t"}}


def _rollout(root: Path, records: list[dict], sid: str = SID) -> Path:
    path = root / "2026" / "12" / "13" / f"rollout-2026-12-13T18-49-47-{sid}.jsonl"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(json.dumps(r) for r in records) + "\nnot json\n")
    return path


def test_the_dialogue_keeps_what_the_person_and_the_agent_said_and_leaves_the_harness_out(tmp_path: Path) -> None:
    path = _rollout(tmp_path, [
        {"type": "session_meta", "timestamp": _at(0), "payload": {"id": SID}},
        _event("task_started", 0),
        _message("user", "# AGENTS.md instructions for /a/src/Miadi-18\n\n<INSTRUCTIONS>…", 0),
        _message("user", "<environment_context>\n  <cwd>/a/src/Miadi-18</cwd>", 0),
        _message("developer", "permissions text", 0),
        _message("user", "Why does tide not show the codex agent?", 1),
        _message("assistant", "🧠: I'll trace the pane.", 2),
        {"type": "response_item", "timestamp": _at(2), "payload": {"type": "reasoning", "summary": []}},
        _message("user", '<hook_prompt hook_run_id="stop:23">continue</hook_prompt>', 3),
        {"type": "compacted", "timestamp": _at(4), "payload": {"message": ""}},
        _message("assistant", "🧠: Found it.", 5),
        _event("task_complete", 6),
    ])
    entries = read_codex_dialogue(path)
    assert [(e["role"], e["text"]) for e in entries] == [
        ("human", "Why does tide not show the codex agent?"),
        ("agent", "🧠: I'll trace the pane."),
        ("note", "The conversation was compacted."),
        ("agent", "🧠: Found it."),
    ]
    assert entries[0]["kind"] == "prompt" and entries[0]["at"] == _at(1)


def test_tool_calls_are_briefed_and_pending_until_their_output(tmp_path: Path) -> None:
    path = _rollout(tmp_path, [
        _event("task_started", 0),
        _message("user", "go", 0),
        _call("exec", "c1", 1, code='text(await tools.exec_command({cmd:"git status --short"}))'),
        _output("c1", "Script completed\nWall time 0.4 seconds", 2),
        _call("apply_patch", "c2", 3, code="*** Begin Patch\n*** Update File: lib/a.ts\n*** Add File: lib/b.ts\n*** End Patch"),
        _call("exec_command", "c3", 4, arguments={"cmd": ["ls", "-la"]}),
    ])
    (tools,) = [e["tools"] for e in read_codex_dialogue(path) if e["role"] == "tools"]
    assert [(t["name"], t["brief"], t.get("pending", False)) for t in tools] == [
        ("exec", "git status --short", False),
        ("apply_patch", "lib/a.ts, lib/b.ts", True),
        ("exec_command", "ls -la", True),
    ]
    verbatim = read_codex_dialogue(path, verbatim=True)[1]["tools"]
    assert verbatim[0]["input"].startswith("text(await") and verbatim[0]["result"].startswith("Script completed")
    assert json.loads(verbatim[2]["input"]) == {"cmd": ["ls", "-la"]}


def test_a_script_that_runs_on_is_numbered_until_a_wait_reads_its_end(tmp_path: Path) -> None:
    records = [
        _event("task_started", 0),
        _message("user", "build it", 0),
        _call("exec", "c1", 1, code='await tools.exec_command({cmd:"npm run build"})'),
        _output("c1", "Script running with cell ID g2:2\nWall time 1.0 seconds\nOutput:\n", 2),
        _call("wait", "w1", 3, arguments={"cell_id": "g2:2", "yield_time_ms": 1000}),
        _output("w1", "Script running with cell ID g2:2\nWall time 1.0 seconds", 4, custom=False),
    ]
    path = _rollout(tmp_path, records)
    entries = read_codex_dialogue(path)
    (script,) = entries[-1]["tools"]
    assert (script["name"], script["script"], script["cell"], script["pending"]) == ("exec", 1, "g2:2", True)

    _rollout(tmp_path, records + [
        _call("wait", "w2", 5, arguments={"cell_id": "g2:2"}),
        _output("w2", "Script failed\nError: exit 1", 6, custom=False),
    ])
    (script,) = read_codex_dialogue(path)[-1]["tools"]
    assert "pending" not in script and script["is_error"] and script["status"] == "failed"


def test_a_turn_that_ends_answers_its_open_calls(tmp_path: Path) -> None:
    path = _rollout(tmp_path, [
        _event("task_started", 0),
        _message("user", "go", 0),
        _call("exec_command", "c1", 1, arguments={"cmd": "sleep 100"}),
        _event("turn_aborted", 2),
    ])
    (tool,) = read_codex_dialogue(path)[-1]["tools"]
    assert "pending" not in tool


def test_a_question_asked_on_the_side_waits_for_the_persons_next_words(tmp_path: Path) -> None:
    ask = {"questions": [{"title": "Who should get local access?", "options": ["Owner", "Everyone"]}]}
    records = [
        _event("task_started", 0),
        _message("user", "share the inquiry", 0),
        _call("request_user_input_async", "q1", 1, arguments=ask),
        _output("q1", '{"accepted":true}', 1, custom=False),
        _event("task_complete", 2),
    ]
    path = _rollout(tmp_path, records)
    (question,) = read_codex_dialogue(path)[-1]["tools"]
    assert question["pending"] and question["brief"] == "Who should get local access?"
    _rollout(tmp_path, records + [_message("user", "Owner only", 3)])
    (question,) = read_codex_dialogue(path)[1]["tools"]
    assert "pending" not in question


def test_the_turn_state_is_the_last_turn_event_read_backwards(tmp_path: Path) -> None:
    filler = [_message("assistant", "x" * 300, 1) for _ in range(40)]
    path = _rollout(tmp_path, [_event("task_started", 0)] + filler)
    assert codex_turn_status(path, chunk_bytes=512)["status"] == "busy"
    _rollout(tmp_path, [_event("task_started", 0)] + filler + [_event("task_complete", 9)] + filler)
    status = codex_turn_status(path, chunk_bytes=256)
    assert status["status"] == "idle" and status["updated_at"] == 1797205989.0
    assert codex_turn_status(path, chunk_bytes=256, max_bytes=512) == status  # the file did not change
    assert codex_turn_status(_rollout(tmp_path, filler, sid="other")) == {}


def test_a_rollout_is_found_by_its_recorded_path_or_its_session_id(tmp_path: Path) -> None:
    path = _rollout(tmp_path, [_event("task_started", 0)])
    assert codex_rollout_path(SID, sessions_dir=tmp_path) == path
    assert codex_rollout_path("missing", str(path), sessions_dir=tmp_path) == path
    assert codex_rollout_path("../x", sessions_dir=tmp_path) is None


def _fake_proc(root: Path, processes: dict[int, tuple[int, str, list[str]]]) -> Path:
    for pid, (ppid, comm, argv) in processes.items():
        entry = root / str(pid)
        entry.mkdir(parents=True)
        (entry / "stat").write_text(f"{pid} ({comm}) S {ppid} 1 1 0 -1\n")
        (entry / "cmdline").write_bytes(b"\0".join(a.encode() for a in argv) + b"\0")
        (entry / "environ").write_bytes(b"")
    return root


def test_a_new_codex_runs_in_its_pane_before_its_first_prompt_writes_a_session(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {
        100: (1, "bash", ["bash"]),
        200: (100, "codex", [CODEX, "--yolo", "--add-dir", "/workspace/repos/"]),
        300: (1, "bash", ["bash"]),
        400: (300, "codex", [CODEX, "exec", "summarize"]),
    })
    children = process_children(proc)
    assert agent_from_command_line(100, children, proc) is None  # its command line names no session
    starting = agent_from_command_line(100, children, proc, starting=True)
    assert starting is not None
    assert (starting["kind"], starting["state"], starting["session_id"], starting["pid"]) == ("codex", "running", "", 200)
    assert agent_from_command_line(300, children, proc, starting=True) is None  # codex exec is not a session

    old = json.dumps({"at": "2026-12-13T20:00:00Z", "event": "session.start", "agent": "codex", "session_id": "earlier",
                      "pid": 999, "tmux": {"session": "t8", "window": 0, "pane": 0, "socket": "/tmp/tmux-1007/default"}})
    bindings = tmp_path / "terminal_bindings.jsonl"
    bindings.write_text(old + "\n")
    resolver = PaneAgentResolver("/tmp/tmux-1007/default", 0.0, sessions_dir=tmp_path / "sessions",
                                 bindings=bindings, proc=proc, notes={}, account={})
    agent = resolver.agent_for(100, "t8", 0, 0)
    assert (agent["kind"], agent["state"], agent["session_id"]) == ("codex", "running", "")


def test_a_running_codex_carries_its_turn_state_from_its_rollout(tmp_path: Path) -> None:
    rollout = _rollout(tmp_path / "codex", [_event("task_started", 20), _message("user", "go", 20)])
    proc = _fake_proc(tmp_path / "proc", {100: (1, "bash", ["bash"]), 200: (100, "codex", [CODEX, "--yolo"])})
    line = json.dumps({"at": _at(22), "event": "session.start", "agent": "codex", "session_id": SID, "pid": 200,
                       "transcript_path": str(rollout),
                       "tmux": {"session": "t8", "window": 0, "pane": 0, "socket": "/tmp/tmux-1007/default"}})
    bindings = tmp_path / "terminal_bindings.jsonl"
    bindings.write_text(line + "\n")
    resolver = PaneAgentResolver("/tmp/tmux-1007/default", 0.0, sessions_dir=tmp_path / "sessions",
                                 bindings=bindings, proc=proc, notes={}, account={})
    agent = resolver.agent_for(100, "t8", 0, 0)
    assert (agent["state"], agent["session_id"], agent["status"]) == ("running", SID, "busy")
    assert agent["updated_at"] == 1797206000.0 and agent["transcript_path"] == str(rollout)


def test_the_session_door_reads_a_codex_session_from_the_rollout_its_line_recorded(tmp_path: Path) -> None:
    rollout = _rollout(tmp_path / "codex", [_event("task_started", 0), _message("user", "what were you doing", 1),
                                            _message("assistant", "Restoring the jgi sessions.", 2), _event("task_complete", 3)])
    bindings = tmp_path / "terminal_bindings.jsonl"
    bindings.write_text(json.dumps({"at": _at(1), "event": "session.start", "agent": "codex", "session_id": SID,
                                    "cwd": "/a/src/Miadi-18", "transcript_path": str(rollout)}) + "\n")
    result = session_dialogue(SID[:8], bindings=bindings)
    assert result["error"] is None and result["transcript"] == str(rollout)
    assert [e["text"] for e in result["entries"]] == ["what were you doing", "Restoring the jgi sessions."]
