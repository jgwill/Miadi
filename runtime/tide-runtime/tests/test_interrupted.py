# Ref: jgwill/gaia#97
"""A session the power-off cut off mid-reply comes back first and is told what it was doing."""

from __future__ import annotations

import json
import shlex
from pathlib import Path

from tide_runtime.agent_restore import PaneNow, arrange, brief, briefed_first, execute, plan, shown
from tide_runtime.interrupted import Work, briefing, interrupted, mark_briefed
from tide_runtime.launchers import Launcher

LAUNCHERS = [Launcher("claudeyolo", ("claude",), ("--dangerously-skip-permissions",))]
BOOT = 1_800_000_000.0  # the tmux server started after the power-off
BEFORE = "2027-01-15T07:50:00Z"  # earlier than BOOT
AFTER = "2027-01-15T08:30:00Z"  # later than BOOT


def _terminal(session: str, state: str, sid: str, updated: float) -> dict:
    return {"session_name": session, "window_index": 0, "pane_index": 0, "cwd": f"/work/{session}",
            "agent": {"kind": "claude", "state": state, "session_id": sid, "name": sid,
                      "argv": ["claude", "--dangerously-skip-permissions"], "updated_at": updated,
                      "cwd": f"/work/{session}"}}


def _pane(session: str) -> PaneNow:
    return PaneNow(session, 0, 0, f"%{session}", "bash", f"/work/{session}")


def _marker(directory: Path, sid: str, started_at: str, prompt: str, transcript: str = "") -> Path:
    directory.mkdir(parents=True, exist_ok=True)
    path = directory / f"{sid}.json"
    path.write_text(json.dumps({"session_id": sid, "started_at": started_at, "cwd": "/w",
                                "transcript_path": transcript, "prompt": prompt}))
    return path


def test_only_markers_older_than_the_tmux_server_are_interrupted(tmp_path: Path) -> None:
    _marker(tmp_path, "cut", BEFORE, "Create the child issue")
    _marker(tmp_path, "new", AFTER, "asked after the boot")
    (tmp_path / "broken.json").write_text("{")
    assert list(interrupted(BOOT, tmp_path)) == ["cut"]


def test_a_reply_the_person_interrupted_is_not_resumed(tmp_path: Path) -> None:
    transcript = tmp_path / "t.jsonl"
    transcript.write_text("\n".join(json.dumps(e) for e in [
        {"type": "user", "message": {"content": "do it"}},
        {"type": "assistant", "message": {"content": [{"type": "text", "text": "starting"}]}},
        {"type": "user", "message": {"content": [{"type": "text", "text": "[Request interrupted by user]"}]}},
    ]) + "\n")
    _marker(tmp_path / "w", "stopped", BEFORE, "do it", str(transcript))
    assert interrupted(BOOT, tmp_path / "w") == {}


def test_the_briefing_is_one_line_with_the_request_and_what_to_do(tmp_path: Path) -> None:
    work = Work("s", BEFORE, "Create the child issue\nof jgwill/Miadi#666  " + "x" * 600, "", tmp_path / "s.json")
    line = briefing(work)
    assert "\n" not in line
    assert line.startswith("You were cut off while working on my request of ")
    assert '"Create the child issue of jgwill/Miadi#666 x' in line
    assert line.endswith('…". Check the live state of what you had started, then continue until it is finished.')


def test_the_briefing_says_nothing_of_why_the_work_stopped(tmp_path: Path) -> None:
    line = briefing(Work("s", BEFORE, "do it", "", tmp_path / "s.json"))
    assert not any(word in line for word in ("powered off", "reboot", "crash", "tmux"))


def test_a_prompt_from_the_machine_is_not_quoted_back_as_the_request(tmp_path: Path) -> None:
    for prompt in ("<task-notification> <task-id>a2a8</task-id>", "<cross-session-message from=\"x\">hello"):
        line = briefing(Work("s", BEFORE, prompt, "", tmp_path / "s.json"))
        assert line.startswith("You were cut off in the middle of your work of ")
        assert "<" not in line and "my request" not in line
    # A person's own prompt may begin with a tag of their own.
    assert '"<brief>do it</brief>"' in briefing(Work("s", BEFORE, "<brief>do it</brief>", "", tmp_path / "s.json"))


def test_the_interrupted_session_starts_first_with_its_briefing_typed_after_the_resume(tmp_path: Path) -> None:
    snapshot = {"terminals": [
        _terminal("a", "running", "older", updated=1),
        _terminal("b", "running", "cut", updated=2),
        _terminal("c", "running", "newest", updated=3),
    ]}
    panes = {(p.session, p.window, p.pane): p for p in [_pane("a"), _pane("b"), _pane("c")]}
    works = {"cut": Work("cut", BEFORE, "Create the child issue", "", _marker(tmp_path, "cut", BEFORE, "x"))}
    # Room for one agent only: the interrupted one gets it, though another was active later.
    steps = briefed_first(arrange(brief(plan(snapshot, panes, LAUNCHERS), works), room=1))
    assert [(s.action, s.session_id) for s in steps] == [
        ("relaunch", "cut"), ("type", "newest"), ("type", "older")]
    sent: list[tuple[str, str, bool]] = []
    execute(steps, pace=10, settle=0, available=lambda: 64 * 1024**3,
            send=lambda p, c, e: sent.append((p, c, e)), current_command=lambda pane: "bash", sleep=lambda s: None)
    pane, command, enter = sent[0]
    assert (pane, enter) == ("%b", True)
    argv = shlex.split(command)
    assert argv[:3] == ["claudeyolo", "--resume", "cut"]
    assert argv[3].endswith("Check the live state of what you had started, then continue until it is finished.")
    assert '"Create the child issue"' in argv[3]
    assert sent[1][1] == "claudeyolo --resume newest"
    assert shown(steps[0])["briefing"].startswith("<briefing ")
    assert "Create the child issue" not in json.dumps(shown(steps[0]))


def test_a_briefed_marker_moves_aside_so_a_second_restore_says_nothing(tmp_path: Path) -> None:
    path = _marker(tmp_path, "cut", BEFORE, "x")
    mark_briefed(Work("cut", BEFORE, "x", "", path))
    assert not path.exists() and (tmp_path / "briefed" / "cut.json").exists()
    assert interrupted(BOOT, tmp_path) == {}
