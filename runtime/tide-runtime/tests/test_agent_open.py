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
    started_in_code_mode,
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
             transcript=True, opened=None, alive=False, idle=None, code=False):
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
        code_mode=lambda path: code,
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
    plan = plan_for(bindings(tmp_path, start(agent="gemini", argv=["gemini"])))
    assert plan.state == REFUSED and plan.reason == "no resume rule for gemini"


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


def test_a_session_started_in_code_mode_is_resumed_in_code_mode(tmp_path: Path) -> None:
    plain = plan_for(bindings(tmp_path, start()), exists=True, idle=lambda *_: "%13")
    code = plan_for(bindings(tmp_path, start()), exists=True, idle=lambda *_: "%13", code=True)
    assert not plain.code_mode and code.code_mode
    assert "Code Mode" in code.how
    line = tmux_argv(code)[-1]
    assert "CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 claudeyolochronicle" in line, line
    assert "CLAUDE_CODE_EXPERIMENTAL_CODE_MODE" not in tmux_argv(plain)[-1]
    assert "CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1" in code.tmux_commands[0]
    assert code.fingerprint != plain.fingerprint, "approving a plain resume does not approve a Code Mode one"


def test_code_mode_is_read_from_the_transcript_s_last_repl_mode_record(tmp_path: Path) -> None:
    path = tmp_path / "t.jsonl"
    path.write_text("\n".join([
        json.dumps({"type": "mode", "mode": "normal"}),
        json.dumps({"type": "repl-mode", "replMode": True}),
        json.dumps({"type": "user", "message": {"content": "the words repl-mode in a prompt"}}),
    ]) + "\n")
    assert started_in_code_mode(str(path))
    with path.open("a") as f:
        f.write(json.dumps({"type": "repl-mode", "replMode": False}) + "\n")
    assert not started_in_code_mode(str(path))
    assert not started_in_code_mode(str(tmp_path / "missing.jsonl"))


def test_an_agent_found_only_on_the_binding_line_is_resumed_in_code_mode_from_its_transcript(tmp_path: Path) -> None:
    from tide_runtime.launchers import claude_in_code_mode
    folder = tmp_path / ".claude" / "projects" / "-srv-x"
    folder.mkdir(parents=True)
    (folder / "abc-123.jsonl").write_text(json.dumps({"type": "repl-mode", "replMode": True}) + "\n")
    assert claude_in_code_mode({"kind": "claude", "session_id": "abc-123"}, home=tmp_path)
    assert not claude_in_code_mode({"kind": "claude", "session_id": "other"}, home=tmp_path)
    assert not claude_in_code_mode({"kind": "codex", "session_id": "abc-123"}, home=tmp_path)
    assert claude_in_code_mode({"kind": "claude", "session_id": "x", "code_mode": True}, home=tmp_path)


def test_a_run_is_confirmed_when_its_agent_runs_in_the_pane() -> None:
    from tide_runtime.agent_open import AgentOpenPlan, confirm_open
    plan = AgentOpenPlan(session_id="abc", state="resume", pane_id="%13")
    seen = iter([None, None, object()])
    t = [0.0]
    confirm_open(plan, "$ ", find_running=lambda sid: next(seen), screen=lambda p: "banner\n",
                 at_prompt=lambda p, s: False, clock=lambda: t[0], sleep=lambda d: t.__setitem__(0, t[0] + d))
    assert plan.came_back == "running"


def test_a_run_whose_agent_stops_at_once_says_so_with_the_pane_s_last_lines() -> None:
    from tide_runtime.agent_open import AgentOpenPlan, confirm_open
    plan = AgentOpenPlan(session_id="abc", state="resume", pane_id="%13")
    screens = iter(["mia@gaia:~$ ", "banner\n", "banner\nThis session was started in Code Mode\nmia@gaia:~$ "])
    shown = [""]

    def screen(p):
        shown[0] = next(screens)
        return shown[0]
    t = [0.0]
    confirm_open(plan, "mia@gaia:~$ ", find_running=lambda sid: None, screen=screen,
                 at_prompt=lambda p, s: shown[0].rstrip().endswith("$"), clock=lambda: t[0],
                 sleep=lambda d: t.__setitem__(0, t[0] + d))
    assert plan.came_back == "exited", "the prompt it had before the run is not taken for an exit"
    assert "Code Mode" in plan.exit_screen


def test_a_run_not_seen_running_in_time_is_unconfirmed() -> None:
    from tide_runtime.agent_open import AgentOpenPlan, confirm_open
    plan = AgentOpenPlan(session_id="abc", state="resume", pane_id="%13")
    t = [0.0]
    confirm_open(plan, None, wait=10, find_running=lambda sid: None, screen=lambda p: "loading\n",
                 at_prompt=lambda p, s: False, clock=lambda: t[0], sleep=lambda d: t.__setitem__(0, t[0] + d))
    assert plan.came_back == "unconfirmed"


def test_a_respawn_never_takes_an_empty_target_or_its_own_pane(monkeypatch) -> None:
    from tide_runtime.agent_open import AgentOpenPlan, pane_at_prompt, pane_screen
    plan = AgentOpenPlan(session_id="abc", state="resume", target="in-pane", pane_id="", cwd="/tmp",
                         command=["claude", "--resume", "abc"])
    with pytest.raises(RuntimeError, match="not a pane id"):
        tmux_argv(plan)
    monkeypatch.setenv("TMUX_PANE", "%16")
    plan.pane_id = "%16"
    with pytest.raises(RuntimeError, match="the pane this runs in"):
        tmux_argv(plan)
    plan.pane_id = "%17"
    assert tmux_argv(plan)[:5] == ["tmux", "respawn-pane", "-k", "-t", "%17"]
    assert pane_screen("") is None and pane_at_prompt("") is False
