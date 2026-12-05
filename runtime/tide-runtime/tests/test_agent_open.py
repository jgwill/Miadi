# Ref: jgwill/Miadi#868
"""Tests for `tide agents open`: a mission's session opened where it runs, or resumed in tmux."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

import pytest

from tide_runtime.agent_open import (
    OPENING_SECONDS,
    NEW_SESSION,
    NEW_WINDOW,
    IN_PANE,
    recorded_place,
    REFUSED,
    RESUME,
    RUNNING,
    RunningPane,
    build_open_plan,
    conversation_of,
    execute_open_plan,
    mark_opened,
    plan_fingerprint,
    safe_tmux_name,
    session_records,
    tmux_argv,
)
from tide_runtime.launchers import Launcher

SID = "3f7a7113-1111-4222-8333-444455556666"
OTHER = "3f7a7113-9999-4222-8333-444455556666"
YOLO = Launcher("claudeyolochronicle", ("claude", "--dangerously-skip-permissions"), ())


def bindings(tmp_path: Path, *records: dict) -> Path:
    path = tmp_path / "terminal_bindings.jsonl"
    path.write_text("".join(json.dumps(r) + "\n" for r in records))
    return path


def start(sid: str = SID, **extra) -> dict:
    record = {
        "at": "2026-11-02T10:00:00Z",
        "event": "session.start",
        "agent": "claude",
        "session_id": sid,
        "cwd": "/a/src/Miadi-18",
        "argv": ["claude", "--dangerously-skip-permissions", "-n", "t8-missions"],
        "launch_alias": "claudeyolochronicle",
        "name": {"name": "t8-missions"},
        "tmux": {"session": "t8-missions", "window": 0, "pane": 0, "pane_id": "%133"},
        "transcript_path": f"/home/test/.claude/projects/-a-src-Miadi-18/{sid}.jsonl",
    }
    record.update(extra)
    return record


def plan_for(path: Path, key: str = SID, *, running=None, exists=False, elsewhere=None, folder=True,
             transcript=True, opened=None, alive=False, idle=None):
    return build_open_plan(
        key,
        bindings=path,
        find_running=lambda sid: running,
        session_exists=lambda name: exists,
        launchers=lambda: [YOLO],
        elsewhere=lambda sid: elsewhere,
        folder_exists=lambda cwd: folder,
        home=Path("/home/test"),
        transcript_exists=lambda p: transcript,
        opened=opened,
        pane_alive=lambda pane_id: alive,
        idle_pane=lambda name, window, pane: idle(name, window, pane) if idle else None,
    )


def test_a_running_session_answers_its_pane_and_starts_nothing(tmp_path: Path) -> None:
    plan = plan_for(bindings(tmp_path, start()), running=RunningPane("t8-missions", 0, 0, "%133"))
    assert plan.state == RUNNING
    assert (plan.tmux_session, plan.pane_id) == ("t8-missions", "%133")
    assert plan.command == [] and plan.tmux_commands == []


def test_a_session_that_does_not_run_is_resumed_with_its_alias_in_a_session_of_its_name(tmp_path: Path) -> None:
    plan = plan_for(bindings(tmp_path, start(), {**start(), "event": "session.end", "at": "2026-11-02T11:00:00Z"}))
    assert plan.state == RESUME and plan.target == NEW_SESSION
    assert plan.command == ["claudeyolochronicle", "-n", "t8-missions", "--resume", SID]
    assert plan.tmux_session == "t8-missions"
    assert plan.last_seen == "2026-11-02T11:00:00Z"
    argv = tmux_argv(plan)
    assert argv[:7] == ["tmux", "new-session", "-d", "-P", "-F", "#{pane_id}", "-s"]
    assert argv[7:10] == ["t8-missions", "-c", "/a/src/Miadi-18"]
    assert argv[10].startswith("bash -ic ") and "exec bash -i" in argv[10]


def test_a_session_of_that_name_is_never_typed_into_it_gets_a_new_window(tmp_path: Path) -> None:
    plan = plan_for(bindings(tmp_path, start()), exists=True)
    assert plan.state == RESUME and plan.target == NEW_WINDOW
    assert tmux_argv(plan)[:8] == ["tmux", "new-window", "-d", "-P", "-F", "#{pane_id}", "-t", "=t8-missions:"]


def test_a_prefix_of_eight_names_the_session_and_two_matches_are_refused(tmp_path: Path) -> None:
    path = bindings(tmp_path, start())
    assert session_records("3f7a7113", path)[0] == SID
    with pytest.raises(ValueError, match="more than one"):
        session_records("3f7a7113", bindings(tmp_path, start(), start(OTHER)))
    with pytest.raises(ValueError, match="no session"):
        session_records("deadbeef", path)
    with pytest.raises(ValueError, match="not a session id"):
        session_records("t8-missions", path)


def test_a_session_running_outside_tmux_is_refused_rather_than_opened_twice(tmp_path: Path) -> None:
    plan = plan_for(bindings(tmp_path, start()), elsewhere=4242)
    assert plan.state == REFUSED and "4242" in plan.reason


def test_a_session_whose_folder_is_gone_is_refused(tmp_path: Path) -> None:
    plan = plan_for(bindings(tmp_path, start()), folder=False)
    assert plan.state == REFUSED and "/a/src/Miadi-18" in plan.reason


def test_a_kind_no_rule_resumes_is_refused_with_the_reason(tmp_path: Path) -> None:
    plan = plan_for(bindings(tmp_path, start(agent="codex", argv=["codex"])))
    assert plan.state == REFUSED and plan.reason == "no resume rule for codex"


def test_a_name_without_tmux_comes_from_the_session_name_made_safe(tmp_path: Path) -> None:
    plan = plan_for(bindings(tmp_path, start(tmux=None, name={"name": "ep.44: missions"})))
    assert plan.tmux_session == "ep-44-missions"
    assert safe_tmux_name("  ") == "agent"


def test_execute_answers_the_new_pane(tmp_path: Path) -> None:
    plan = plan_for(bindings(tmp_path, start()))
    seen: list[list[str]] = []

    def run(argv: list[str]) -> subprocess.CompletedProcess:
        seen.append(argv)
        return subprocess.CompletedProcess(argv, 0, "%201\n", "")

    assert execute_open_plan(plan, run).pane_id == "%201"
    assert seen == [tmux_argv(plan)]


def test_execute_refuses_a_plan_that_is_not_a_resume(tmp_path: Path) -> None:
    plan = plan_for(bindings(tmp_path, start()), running=RunningPane("t8-missions", 0, 0, "%133"))
    with pytest.raises(RuntimeError, match="nothing to run"):
        execute_open_plan(plan)


def test_a_headless_call_opens_as_a_conversation_under_its_own_name(tmp_path: Path) -> None:
    record = start(
        argv=["claude", "--dangerously-skip-permissions", "--print", "--output-format", "json", "--model", "opus"],
        tmux={"session": "miawa", "window": 0, "pane": 0, "pane_id": "%5"},
        name={"name": "workspace-d3"},
    )
    plan = plan_for(bindings(tmp_path, record), exists=False)
    assert plan.state == RESUME
    assert plan.command == ["claudeyolochronicle", "--model", "opus", "--resume", SID]
    assert plan.tmux_session == "workspace-d3"
    assert "headless" in plan.how


def test_a_headless_prompt_is_never_sent_again_and_its_tools_stay() -> None:
    command = ["claudeissue", "--restricted", "--mcp-config", "a.json", "b.json", "--model", "haiku",
               "Reply with the single word ok.", "--add-dir", "/x", "--print", "--output-format", "json",
               "--unknown", "its value", "--resume", SID]
    assert conversation_of(command) == ["claudeissue", "--restricted", "--mcp-config", "a.json", "b.json",
                                        "--model", "haiku", "--add-dir", "/x", "--resume", SID]


def test_a_headless_prompt_in_the_record_is_not_in_the_plan(tmp_path: Path) -> None:
    record = start(argv=["claude", "--dangerously-skip-permissions", "-p", "Invoke the Agent tool once", "--model", "opus"])
    plan = plan_for(bindings(tmp_path, record))
    assert plan.headless and "Invoke the Agent tool once" not in plan.command
    assert plan.command == ["claudeyolochronicle", "--model", "opus", "--resume", SID]


def test_another_accounts_session_or_one_with_no_transcript_is_refused(tmp_path: Path) -> None:
    other = plan_for(bindings(tmp_path, start(transcript_path=f"/home/jgi/.claude/projects/x/{SID}.jsonl")))
    assert other.state == REFUSED and "another account" in other.reason
    gone = plan_for(bindings(tmp_path, start()), transcript=False)
    assert gone.state == REFUSED and "does not exist" in gone.reason
    kept_none = plan_for(bindings(tmp_path, start(argv=["claude", "--no-session-persistence"])))
    assert kept_none.state == REFUSED and "no transcript" in kept_none.reason


def test_a_session_resumed_moments_ago_answers_its_pane_instead_of_a_second_resume(tmp_path: Path) -> None:
    opened = tmp_path / "agent-open"
    first = plan_for(bindings(tmp_path, start()))
    first.pane_id = "%201"
    mark_opened(opened, first)
    again = plan_for(bindings(tmp_path, start()), opened=opened, alive=True)
    assert again.state == RUNNING and again.pane_id == "%201" and again.tmux_session == "t8-missions"
    assert plan_for(bindings(tmp_path, start()), opened=opened, alive=False).state == RESUME
    mark_opened(opened, first, now=0)
    assert plan_for(bindings(tmp_path, start()), opened=opened, alive=True).state == RESUME
    assert OPENING_SECONDS >= 60


def test_the_fingerprint_names_what_the_person_approves(tmp_path: Path) -> None:
    a = plan_for(bindings(tmp_path, start()))
    b = plan_for(bindings(tmp_path, start()), exists=True)
    assert a.fingerprint == plan_fingerprint(a) and len(a.fingerprint) == 16
    assert a.fingerprint != b.fingerprint
    assert plan_for(bindings(tmp_path, start()), running=RunningPane("t8", 0, 0, "%1")).fingerprint == ""


def test_an_idle_shell_where_it_last_ran_takes_it_back_and_keeps_its_id(tmp_path: Path) -> None:
    asked: list[tuple] = []

    def idle(name, window, pane):
        asked.append((name, window, pane))
        return "%13"

    plan = plan_for(bindings(tmp_path, start()), exists=True, idle=idle)
    assert asked == [("t8-missions", 0, 0)], "the pane it last ran in is the one asked about"
    assert plan.state == RESUME and plan.target == IN_PANE and plan.pane_id == "%13"
    assert tmux_argv(plan)[:7] == ["tmux", "respawn-pane", "-k", "-t", "%13", "-c", "/a/src/Miadi-18"]
    seen: list[list[str]] = []

    def run(argv: list[str]) -> subprocess.CompletedProcess:
        seen.append(argv)
        return subprocess.CompletedProcess(argv, 0, "", "")

    assert execute_open_plan(plan, run).pane_id == "%13", "respawn-pane prints nothing; the pane keeps its id"
    assert seen == [tmux_argv(plan)]


def test_no_idle_shell_there_opens_a_new_window_as_before(tmp_path: Path) -> None:
    plan = plan_for(bindings(tmp_path, start()), exists=True, idle=lambda name, window, pane: None)
    assert plan.target == NEW_WINDOW


def test_the_fingerprint_of_an_in_pane_plan_names_the_pane(tmp_path: Path) -> None:
    a = plan_for(bindings(tmp_path, start()), exists=True, idle=lambda *_: "%13")
    b = plan_for(bindings(tmp_path, start()), exists=True, idle=lambda *_: "%14")
    assert a.fingerprint != b.fingerprint


def test_the_recorded_place_is_the_last_line_under_that_name() -> None:
    records = [start(tmux={"session": "x", "window": 2, "pane": 1}), start(tmux={"session": "t8-missions", "window": 0, "pane": 3}), {"event": "session.end"}]
    assert recorded_place(records, "t8-missions") == (0, 3)
    assert recorded_place(records, "nowhere") == (None, None)
