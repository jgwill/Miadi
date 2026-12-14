# Ref: jgwill/Miadi#726
"""The dialogue read from a Claude Code transcript: every human input, every agent reply."""

from __future__ import annotations

import json
from pathlib import Path

from tide_runtime.transcript import claude_transcript_path, format_dialogue, read_dialogue, session_dialogue

SESSION = "0296bc73-5dee-436d-ad77-c2b0a2221e22"


def _write(path: Path, records: list[dict]) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(json.dumps(r) for r in records) + "\nnot json\n")
    return path


def _user(content, **extra) -> dict:
    return {"type": "user", "timestamp": "2026-10-04T12:00:00Z", "message": {"role": "user", "content": content}, **extra}


def _assistant(*blocks) -> dict:
    return {"type": "assistant", "timestamp": "2026-10-04T12:00:01Z", "message": {"role": "assistant", "content": list(blocks)}}


def _queued(prompt: str, origin: str | None = "human") -> dict:
    attachment = {"type": "queued_command", "prompt": prompt, "commandMode": "prompt"}
    if origin is not None:
        attachment["origin"] = {"kind": origin}
    return {"type": "attachment", "timestamp": "2026-10-04T12:00:02Z", "attachment": attachment}


def test_dialogue_keeps_every_human_input_and_every_reply(tmp_path: Path) -> None:
    path = _write(tmp_path / "s.jsonl", [
        {"type": "custom-title", "customTitle": "x"},
        _user("<command-name>/rename</command-name>\n<command-message>rename</command-message>\n"
              "<command-args>tide-dialogue</command-args>"),
        _user("<local-command-stdout>renamed</local-command-stdout>"),
        _user("<system-reminder>named</system-reminder>", isMeta=True),
        _user([{"type": "text", "text": "show me the whole dialogue"}, {"type": "image", "source": {}}]),
        _assistant({"type": "thinking", "thinking": ""}, {"type": "text", "text": "Reading the transcript."}),
        _assistant({"type": "tool_use", "name": "Bash", "input": {"command": "ls", "description": "List files"}}),
        _user([{"type": "tool_result", "tool_use_id": "t1", "content": "a\nb"}]),
        _assistant({"type": "tool_use", "name": "Read", "input": {"file_path": "/a/b.py"}}),
        _queued("and the queued ones too"),
        _queued("<task-notification>done</task-notification>", origin="task-notification"),
        _user("<task-notification>\n<task-id>b1</task-id>\n</task-notification>"),
        _assistant({"type": "text", "text": "Both are in."}),
        {**_assistant({"type": "text", "text": "a subagent's words"}), "isSidechain": True},
    ])

    entries = read_dialogue(path)

    assert [(e["role"], e["kind"]) for e in entries] == [
        ("human", "command"), ("human", "prompt"), ("agent", "text"),
        ("tools", "tools"), ("human", "queued"), ("agent", "text"),
    ]
    assert entries[0]["text"] == "/rename tide-dialogue"
    assert entries[1]["text"] == "show me the whole dialogue\n[image]"
    assert entries[3]["tools"] == [{"name": "Bash", "brief": "List files"}, {"name": "Read", "brief": "/a/b.py"}]
    assert entries[4]["text"] == "and the queued ones too"


def test_queued_message_without_origin_counts_unless_the_harness_wrote_it(tmp_path: Path) -> None:
    path = _write(tmp_path / "s.jsonl", [
        _queued("typed while it worked", origin=None),
        _queued("<task-notification>x</task-notification>", origin=None),
    ])
    assert [e["text"] for e in read_dialogue(path)] == ["typed while it worked"]


def test_a_message_sent_twice_from_the_queue_appears_once(tmp_path: Path) -> None:
    path = _write(tmp_path / "s.jsonl", [_queued("once"), _user("once")])
    assert [e["text"] for e in read_dialogue(path)] == ["once"]


def test_a_pasted_brief_is_the_person_s_prompt(tmp_path: Path) -> None:
    """A brief pasted as the first prompt starts with `<pasted_content>`; the record's origin says a person typed it."""
    brief = '\n\n<pasted_content id="a9b6">\n# T8 session prompt\n</pasted_content id="a9b6">'
    path = _write(tmp_path / "s.jsonl", [
        _user(brief, origin={"kind": "human"}, promptSource="typed"),
        _user("<task-notification>done</task-notification>", origin={"kind": "task-notification"}),
        _user("<local-command-stdout>renamed</local-command-stdout>"),
        _assistant({"type": "text", "text": "Reading the brief."}),
    ])
    entries = read_dialogue(path)
    assert [(e["role"], e["kind"]) for e in entries] == [("human", "prompt"), ("agent", "text")]
    assert entries[0]["text"].startswith('<pasted_content id="a9b6">')


def test_compact_summary_is_a_note(tmp_path: Path) -> None:
    path = _write(tmp_path / "s.jsonl", [
        _user("This session is being continued from a previous conversation that ran out of context."),
        _user("summary flagged by the harness", isCompactSummary=True),
    ])
    assert [(e["role"], e["kind"]) for e in read_dialogue(path)] == [("note", "compact"), ("note", "compact")]


def test_transcript_path_from_cwd_then_by_search(tmp_path: Path) -> None:
    by_cwd = _write(tmp_path / "-a-src-Miadi-18" / f"{SESSION}.jsonl", [])
    assert claude_transcript_path(SESSION, "/a/src/Miadi-18", tmp_path) == by_cwd
    assert claude_transcript_path(SESSION, "/elsewhere", tmp_path) == by_cwd
    assert claude_transcript_path("../etc", "", tmp_path) is None
    assert claude_transcript_path("missing", "", tmp_path) is None


def test_format_dialogue_marks_each_role() -> None:
    text = format_dialogue([
        {"role": "human", "kind": "prompt", "text": "hi"},
        {"role": "agent", "kind": "text", "text": "hello"},
        {"role": "tools", "kind": "tools", "text": "", "tools": [{"name": "Bash", "brief": ""}]},
    ])
    assert text == "› hi\n\n⏺ hello\n\n  ⎿ 1 tool calls: Bash"


# jgwill/Miadi#1031: the verbatim reading, and the call that still waits.

def _call(tool_id: str, name: str, tool_input: dict) -> dict:
    return _assistant({"type": "tool_use", "id": tool_id, "name": name, "input": tool_input})


def _result(tool_id: str, content, is_error: bool = False) -> dict:
    block = {"type": "tool_result", "tool_use_id": tool_id, "content": content}
    if is_error:
        block["is_error"] = True
    return _user([block])


def test_verbatim_keeps_each_call_whole_input_and_result(tmp_path: Path) -> None:
    path = _write(tmp_path / "s.jsonl", [
        _user("run it"),
        _call("t1", "Bash", {"command": "ls -la", "description": "List files"}),
        _result("t1", "a\nb"),
        _call("t2", "Read", {"file_path": "/nope"}),
        _result("t2", [{"type": "text", "text": "File does not exist."}], is_error=True),
    ])

    short = read_dialogue(path)
    assert short[1]["tools"] == [{"name": "Bash", "brief": "List files"}, {"name": "Read", "brief": "/nope"}]

    tools = read_dialogue(path, verbatim=True)[1]["tools"]
    assert tools[0]["result"] == "a\nb"
    assert json.loads(tools[0]["input"]) == {"command": "ls -la", "description": "List files"}
    assert tools[1]["result"] == "File does not exist."
    assert tools[1]["is_error"] is True
    assert "pending" not in tools[0] and "pending" not in tools[1]


def test_a_call_with_no_result_is_pending_and_its_question_is_the_brief(tmp_path: Path) -> None:
    path = _write(tmp_path / "s.jsonl", [
        _user("which one?"),
        _call("t1", "AskUserQuestion", {"questions": [
            {"question": "Which name do we keep?", "options": []},
            {"question": "Ship tonight?", "options": []},
        ]}),
    ])
    tool = read_dialogue(path)[-1]["tools"][0]
    assert tool == {"name": "AskUserQuestion", "brief": "Which name do we keep? · Ship tonight?", "pending": True}


def test_a_plan_to_approve_is_briefed_by_its_first_line(tmp_path: Path) -> None:
    path = _write(tmp_path / "s.jsonl", [_call("t1", "ExitPlanMode", {"plan": "\n# Lift the cap\n\nsteps"})])
    assert read_dialogue(path)[-1]["tools"][0]["brief"] == "Lift the cap"


def test_verbatim_text_prints_input_and_result(tmp_path: Path) -> None:
    path = _write(tmp_path / "s.jsonl", [
        _call("t1", "Bash", {"command": "echo hi"}),
        _result("t1", "hi"),
        _call("t2", "Bash", {"command": "sleep 9"}),
    ])
    text = format_dialogue(read_dialogue(path, verbatim=True), verbatim=True)
    assert "⎿ Bash\n{\n  \"command\": \"echo hi\"\n}\n── result ──\nhi" in text
    assert "⎿ Bash (waiting)" in text


# jgwill/Miadi#1113: a Code Mode script, the calls it made, and its output.

def _inner(tool_id: str, name: str, tool_input: dict) -> dict:
    return {**_call(tool_id, name, tool_input), "isVirtual": True}


def _event(number: int, body: str, status: str = "settled") -> str:
    return (f'<system>nonces: abc</system>\n<event nonce="abc" kind="repl-eval" at="2026-11-28T11:44:05Z" '
            f'eval="{number}" ms="20" status="{status}">\n{body}\n</event>')


def _code_mode_session(tmp_path: Path, *tail: dict) -> Path:
    return _write(tmp_path / "s.jsonl", [
        {"type": "repl-mode", "replMode": True},
        _user("look around"),
        _call("t1", "REPL", {"code": "await $`ls`", "description": "List the folder"}),
        _result("t1", "(dispatched #1)"),
        _inner("repl_a", "Bash", {"command": "ls"}),
        _result("repl_a", ""),
        _inner("repl_b", "Read", {"file_path": "/etc/hosts"}),
        _result("repl_b", ""),
        _call("p1", "Poll", {}),
        *tail,
    ])


def test_a_script_is_one_tool_with_its_calls_and_waits_for_its_output(tmp_path: Path) -> None:
    path = _code_mode_session(tmp_path)
    entries = read_dialogue(path)
    assert len(entries) == 2
    assert entries[1]["tools"] == [{
        "name": "REPL", "brief": "List the folder", "script": 1, "pending": True,
        "calls": [{"name": "Bash", "brief": "ls"}, {"name": "Read", "brief": "/etc/hosts"}],
    }]


def test_the_output_in_a_poll_result_settles_its_script(tmp_path: Path) -> None:
    path = _code_mode_session(tmp_path, _result("p1", _event(1, "<log>seen</log>\n<result>a\nb</result>")))
    tool = read_dialogue(path)[1]["tools"][0]
    assert "pending" not in tool and tool["status"] == "settled" and "is_error" not in tool
    whole = read_dialogue(path, verbatim=True)[1]["tools"][0]
    assert whole["input"] == "await $`ls`"
    assert whole["result"] == "── log ──\nseen\na\nb"
    assert [c["name"] for c in whole["calls"]] == ["Bash", "Read"]


def test_the_output_queued_before_the_poll_settles_its_script(tmp_path: Path) -> None:
    path = _code_mode_session(tmp_path, {"type": "queue-operation", "operation": "enqueue",
                                         "content": _event(1, "<error>TypeError: x</error>")})
    tool = read_dialogue(path, verbatim=True)[1]["tools"][0]
    assert "pending" not in tool and tool["is_error"] is True
    assert tool["result"] == "── error ──\nTypeError: x"


def test_a_refused_call_inside_a_script_is_an_error_of_that_call(tmp_path: Path) -> None:
    path = _write(tmp_path / "s.jsonl", [
        _call("t1", "REPL", {"code": "x", "description": "Read the capture"}),
        _result("t1", "(dispatched #4)"),
        _inner("repl_c", "Bash", {"command": "cat /src/_sessiondata/x/_claude_PreToolUse.jsonl"}),
        _result("repl_c", "Permission denied for Bash", is_error=True),
        _inner("repl_d", "Bash", {"command": "sleep 99"}),
    ])
    calls = read_dialogue(path)[0]["tools"][0]["calls"]
    assert calls[0]["is_error"] is True and "pending" not in calls[0]
    assert calls[1]["pending"] is True


def test_a_script_answered_in_place_keeps_its_result(tmp_path: Path) -> None:
    # A permission mode that asks: the REPL call returns the script's output itself.
    path = _write(tmp_path / "s.jsonl", [
        _call("t1", "REPL", {"code": "1+1", "description": "Add"}),
        _result("t1", "2"),
    ])
    tool = read_dialogue(path, verbatim=True)[0]["tools"][0]
    assert tool["result"] == "2" and "pending" not in tool and "script" not in tool


def test_format_dialogue_names_a_script_s_calls(tmp_path: Path) -> None:
    path = _code_mode_session(tmp_path, _result("p1", _event(1, "<result>done</result>")))
    assert format_dialogue(read_dialogue(path)).endswith("⎿ 1 tool calls: REPL (2 calls)")
    text = format_dialogue(read_dialogue(path, verbatim=True), verbatim=True)
    assert "⎿ REPL #1\nawait $`ls`\n  · Bash: ls\n  · Read: /etc/hosts\n── result ──\ndone" in text


def test_a_script_s_calls_follow_its_output_even_when_another_script_started_after_it(tmp_path: Path) -> None:
    # Critic U16, the order measured on session 3623a66e: #7 runs three minutes, #8 starts and ends,
    # and each script's calls are written after its own output event.
    def queued(n: int, body: str) -> dict:
        return {"type": "queue-operation", "operation": "enqueue", "content": _event(n, body)}

    path = _write(tmp_path / "s.jsonl", [
        _call("t7", "REPL", {"code": "await $`node packages/foundations/scripts/release.mjs 2>&1 | tail -15`.cwd(WB)", "description": "Publish"}),
        _result("t7", "(dispatched #7)"),
        _call("t8", "REPL", {"code": "await $`sed -n 110,140p components/tide/pane-inspector.tsx`; await file(x).text()", "description": "Read"}),
        _result("t8", "(dispatched #8)"),
        queued(8, "<result>css</result>"),
        _inner("repl_y", "Bash", {"command": "cd '/a/ws/y' && sed -n 110,140p components/tide/pane-inspector.tsx"}),
        _inner("repl_z", "Read", {"file_path": "/a/ws/y/notes.md"}),
        queued(7, "<result>published</result>"),
        _inner("repl_x", "Bash", {"command": "cd '/a/ws/x' && node packages/foundations/scripts/release.mjs 2>&1 | tail -15"}),
        _inner("repl_w", "Read", {"file_path": "/a/ws/x/components/tide/pane-inspector.tsx"}),
    ])
    tools = read_dialogue(path)[0]["tools"]
    # #7's calls follow #7's output, even the one whose file name only #8's code holds.
    assert [c["name"] for c in tools[0]["calls"]] == ["Bash", "Read"] and "release.mjs" in tools[0]["calls"][0]["brief"]
    assert [c["name"] for c in tools[1]["calls"]] == ["Bash", "Read"]


def test_outputs_delivered_together_share_their_calls_by_the_code_that_holds_them(tmp_path: Path) -> None:
    path = _write(tmp_path / "s.jsonl", [
        _call("t1", "REPL", {"code": "await $`git status --short`", "description": "Status"}),
        _result("t1", "(dispatched #1)"),
        _call("t2", "REPL", {"code": "await $`npx tsc --noEmit -p tsconfig.json`", "description": "Types"}),
        _result("t2", "(dispatched #2)"),
        _call("p1", "Poll", {}),
        _result("p1", _event(1, "<result>a</result>") + "\n" + _event(2, "<result>b</result>")),
        _inner("repl_a", "Bash", {"command": "cd '/w' && git status --short"}),
        _inner("repl_b", "Bash", {"command": "cd '/w' && npx tsc --noEmit -p tsconfig.json"}),
    ])
    tools = read_dialogue(path)[0]["tools"]
    assert [c["brief"].split("&& ")[1] for c in tools[0]["calls"]] == ["git status --short"]
    assert [c["brief"].split("&& ")[1] for c in tools[1]["calls"]] == ["npx tsc --noEmit -p tsconfig.json"]


def test_call_key_reads_the_literal_part_of_a_call() -> None:
    from tide_runtime.transcript import call_key
    assert call_key("Bash", {"command": "cd '/x' && cd runtime && git -C '/repo' log --oneline -5"}) == "log --oneline -5"
    assert call_key("Read", {"file_path": "/src/_sessiondata/s/_claude_PreToolUse.jsonl"}) == "_claude_PreToolUse.jsonl"
    assert call_key("Bash", {"command": "ls"}) == ""



def test_an_output_delivered_twice_keeps_its_calls(tmp_path: Path) -> None:
    # Queued, then in a Poll result: the second delivery must not move the calls that follow.
    path = _write(tmp_path / "s.jsonl", [
        _call("t1", "REPL", {"code": "await $`git status --short`", "description": "Status"}),
        _result("t1", "(dispatched #1)"),
        _call("t2", "REPL", {"code": "await $`ls`", "description": "List"}),
        _result("t2", "(dispatched #2)"),
        {"type": "queue-operation", "operation": "enqueue", "content": _event(1, "<result>a</result>")},
        _call("p1", "Poll", {}),
        _result("p1", _event(1, "<result>a</result>")),
        _inner("repl_a", "Bash", {"command": "cd '/w' && git status --short"}),
    ])
    tools = read_dialogue(path)[0]["tools"]
    assert [c["name"] for c in tools[0]["calls"]] == ["Bash"] and tools[1]["calls"] == []


def test_a_session_s_dialogue_is_read_by_its_id_without_a_pane(tmp_path: Path) -> None:
    transcript = _write(tmp_path / "t" / f"{SESSION}.jsonl", [
        _user("what were you doing"), _assistant({"type": "text", "text": "Closing the tmux sessions."}),
    ])
    bindings = tmp_path / "terminal_bindings.jsonl"
    bindings.write_text(json.dumps({"event": "session.start", "agent": "claude", "session_id": SESSION,
                                    "cwd": "/nowhere", "transcript_path": str(transcript),
                                    "name": {"name": "t8-close"}}) + "\n")

    result = session_dialogue(SESSION[:8], bindings=bindings)

    assert result["error"] is None and result["total"] == 2
    assert [e["text"] for e in result["entries"]] == ["what were you doing", "Closing the tmux sessions."]
    assert result["agent"]["name"] == "t8-close" and result["transcript"] == str(transcript)
    assert session_dialogue(SESSION, limit=1, bindings=bindings)["entries"][0]["text"] == "Closing the tmux sessions."


def test_an_unknown_session_or_another_agent_kind_answers_an_error(tmp_path: Path) -> None:
    bindings = tmp_path / "terminal_bindings.jsonl"
    bindings.write_text(json.dumps({"event": "session.start", "agent": "hermes", "session_id": SESSION, "cwd": "/x"}) + "\n")
    assert "no session" in session_dialogue("ffffffff", bindings=bindings)["error"]
    assert session_dialogue(SESSION, bindings=bindings)["error"] == "no transcript reader for hermes agents"
