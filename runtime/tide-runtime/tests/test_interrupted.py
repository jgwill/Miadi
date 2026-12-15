# Ref: jgwill/gaia#97
"""A session the power-off cut off mid-reply comes back first and is told what it was doing."""

from __future__ import annotations

import json
import shlex
from pathlib import Path

from tide_runtime.agent_restore import PaneNow, arrange, brief, briefed_first, execute, plan, shown
from tide_runtime.interrupted import (LISTENER, PlanSeat, Turn, Work, briefing, first_prompt, interrupted, is_listener,
                                      mark_briefed, open_background, plan_seat, still_unanswered, transcript_of,
                                      turn_at_cut)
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
    steps = briefed_first(arrange(brief(plan(snapshot, panes, LAUNCHERS), works,
                                        turn_of=lambda path: Turn("bypassPermissions")), room=1))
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


PLAN_FILE = "/home/x/.claude/plans/the-plan.md"


def _transcript(directory: Path, *entries: dict) -> Path:
    directory.mkdir(parents=True, exist_ok=True)
    path = directory / "t.jsonl"
    path.write_text("".join(json.dumps(entry) + "\n" for entry in entries))
    return path


def _prompt(text: str) -> dict:
    return {"type": "user", "permissionMode": "plan", "message": {"content": text}}


def _uses(name: str, tool_id: str = "t1", **tool_input: str) -> dict:
    return {"type": "assistant", "message": {"content": [
        {"type": "tool_use", "id": tool_id, "name": name, "input": tool_input}]}}


def _result(tool_id: str = "t1", said: str = "ok") -> dict:
    return {"type": "user", "message": {"content": [{"type": "tool_result", "tool_use_id": tool_id, "content": said}]}}


MODE_PLAN = {"type": "permission-mode", "permissionMode": "plan"}
MODE_BYPASS = {"type": "permission-mode", "permissionMode": "bypassPermissions"}


def test_a_plan_left_open_is_read_from_the_transcript(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _prompt("plan it"), MODE_PLAN,
                       _uses("ExitPlanMode", plan="p", planFilePath=PLAN_FILE), {"type": "bridge-session"})
    assert turn_at_cut(path) == Turn("plan", "ExitPlanMode", PLAN_FILE)


def test_an_answered_plan_is_not_waiting(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _prompt("plan it"), _uses("ExitPlanMode", planFilePath=PLAN_FILE), _result(), MODE_BYPASS)
    assert turn_at_cut(path) == Turn("bypassPermissions", person_answered=True)


def test_a_plan_accepted_just_before_the_cut_is_not_plan_mode_any_more(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _prompt("plan it"), MODE_PLAN, _uses("ExitPlanMode"), _result())
    turn = turn_at_cut(path)
    assert (turn.waiting_on, turn.mode != "plan") == ("", True)


def test_a_plan_sent_back_with_changes_stays_in_plan_mode(tmp_path: Path) -> None:
    refused = {"type": "user", "message": {"content": [
        {"type": "tool_result", "tool_use_id": "t1", "is_error": True, "content": "change this"}]}}
    path = _transcript(tmp_path, _prompt("plan it"), MODE_PLAN, _uses("ExitPlanMode"), refused)
    assert turn_at_cut(path) == Turn("plan", person_answered=True)


def test_a_question_left_open_is_read_from_the_transcript(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _prompt("go"), MODE_BYPASS, _uses("AskUserQuestion"))
    assert turn_at_cut(path) == Turn("bypassPermissions", "AskUserQuestion")


def test_an_ordinary_tool_left_open_is_not_waiting_for_the_person(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _prompt("go"), MODE_BYPASS, _uses("Bash"))
    assert turn_at_cut(path).waiting_on == ""


def test_a_plan_accepted_after_the_mode_was_written_is_not_plan_mode(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _prompt("plan it"), _uses("ExitPlanMode"), MODE_PLAN, _result())
    turn = turn_at_cut(path)
    assert (turn.waiting_on, turn.mode != "plan", turn.person_answered) == ("", True, True)


def test_a_line_separator_inside_a_plan_does_not_lose_the_open_dialog(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _prompt("plan it"), MODE_PLAN, _uses("ExitPlanMode", plan="one\u2028two"))
    path.write_bytes(path.read_bytes().replace(b"\\u2028", "\u2028".encode()))
    assert turn_at_cut(path).waiting_on == "ExitPlanMode"


def test_a_second_cut_before_the_plan_was_presented_again_keeps_it_unanswered(tmp_path: Path) -> None:
    sent = first_prompt(Turn("plan", "ExitPlanMode", PLAN_FILE), None, None, True)
    turn = still_unanswered(Turn("plan"), _work(tmp_path, sent[:600]))
    assert (turn.waiting_on, turn.plan_file) == ("ExitPlanMode", PLAN_FILE)


def test_a_second_cut_before_the_question_was_asked_again_never_says_continue(tmp_path: Path) -> None:
    sent = first_prompt(Turn("bypassPermissions", "AskUserQuestion"), None, None, True)
    work = _work(tmp_path, sent)
    text = first_prompt(still_unanswered(Turn("bypassPermissions"), work), work, None, True)
    assert text == sent


def test_once_the_person_answered_the_earlier_briefing_no_longer_stands(tmp_path: Path) -> None:
    sent = first_prompt(Turn("bypassPermissions", "AskUserQuestion"), None, None, True)
    turn = Turn("bypassPermissions", person_answered=True)
    assert still_unanswered(turn, _work(tmp_path, sent)) == turn


def test_a_person_s_own_plan_command_is_quoted_as_the_request(tmp_path: Path) -> None:
    assert '"/plan refactor the parser"' in briefing(_work(tmp_path, "/plan refactor the parser"))


def test_an_unreadable_transcript_never_gets_a_bare_continue(tmp_path: Path) -> None:
    text = first_prompt(turn_at_cut(tmp_path / "none.jsonl"), _work(tmp_path), None, True)
    assert "do not carry it out" in text


def test_a_session_is_found_when_its_folder_is_not_the_one_it_started_in(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr(Path, "home", lambda: tmp_path)
    folder = tmp_path / ".claude" / "projects" / "-started-here"
    folder.mkdir(parents=True)
    (folder / "s1.jsonl").write_text("")
    assert transcript_of("s1", "/moved/elsewhere") == folder / "s1.jsonl"


def test_a_missing_transcript_tells_nothing(tmp_path: Path) -> None:
    assert turn_at_cut(tmp_path / "none.jsonl") == Turn()


def _work(tmp_path: Path, prompt: str = "your visualizer idea") -> Work:
    return Work("cut", BEFORE, prompt, "", _marker(tmp_path, "cut", BEFORE, prompt))


def test_an_unanswered_plan_is_presented_again_and_never_continued(tmp_path: Path) -> None:
    text = first_prompt(Turn("plan", "ExitPlanMode", PLAN_FILE), _work(tmp_path), None, bypass=True)
    assert text.startswith("/plan You were cut off while your plan was waiting for my answer.")
    assert "Do not carry it out." in text and PLAN_FILE in text and "unchanged" in text
    assert "continue" not in text and "your visualizer idea" not in text


def test_a_launch_without_bypass_gets_the_text_alone(tmp_path: Path) -> None:
    text = first_prompt(Turn("plan", "ExitPlanMode", PLAN_FILE), _work(tmp_path), None, bypass=False)
    assert text.startswith("You were cut off while your plan")


def test_the_planner_reports_the_insight_and_keeps_the_plan(tmp_path: Path) -> None:
    text = first_prompt(Turn("plan", "ExitPlanMode", PLAN_FILE), None, PlanSeat("s-miette-insight", "/i.md"), True)
    assert "/i.md" in text and "change nothing in the plan on her word" in text


def test_a_plan_being_written_stays_in_plan_mode(tmp_path: Path) -> None:
    assert first_prompt(Turn("plan"), _work(tmp_path), None, True).startswith("/plan You were cut off while writing a plan.")


def test_an_open_question_is_asked_again(tmp_path: Path) -> None:
    text = first_prompt(Turn("bypassPermissions", "AskUserQuestion"), _work(tmp_path), None, True)
    assert text.startswith("You were cut off while your question") and "continue" not in text


def test_ordinary_work_keeps_its_briefing(tmp_path: Path) -> None:
    work = _work(tmp_path)
    assert first_prompt(Turn("bypassPermissions"), work, None, True) == briefing(work)


def test_an_idle_session_in_plan_mode_gets_the_mode_back_and_nothing_else() -> None:
    assert first_prompt(Turn("plan"), None, None, True) == "/plan"
    assert first_prompt(Turn("plan"), None, None, False) == ""
    assert first_prompt(Turn("bypassPermissions"), None, None, True) == ""


def test_a_briefing_is_not_quoted_inside_the_next_briefing(tmp_path: Path) -> None:
    earlier = "You were cut off while working on my request of 2027-01-15 07:50: \"x\". Check it."
    assert '"You were cut off' not in briefing(_work(tmp_path, earlier))


def _seat_file(root: Path, sid: str, seat: str, plan: str, insights: list[dict]) -> None:
    (root / sid).mkdir(parents=True)
    (root / sid / "seat.json").write_text(json.dumps({"seat": seat, "last_plan": plan, "insights": insights}))


def test_an_insight_on_an_older_plan_is_not_named(tmp_path: Path) -> None:
    _seat_file(tmp_path, "cut", "s-m", "/p2.md", [{"plan": "/p1.md", "file": "/i1.md"}])
    assert plan_seat("cut", tmp_path) == PlanSeat("s-m", "")


def test_the_insight_on_the_last_plan_is_named(tmp_path: Path) -> None:
    _seat_file(tmp_path, "cut", "s-m", "/p2.md", [{"plan": "/p2.md", "file": "/i2.md"}])
    assert plan_seat("cut", tmp_path) == PlanSeat("s-m", "/i2.md")


def test_a_session_with_no_seat_has_none(tmp_path: Path) -> None:
    assert plan_seat("cut", tmp_path) is None


def test_the_restore_gives_the_plan_back_in_plan_mode_and_wakes_miette() -> None:
    snapshot = {"terminals": [_terminal("t6", "running", "planner", updated=2),
                              _terminal("t6-miette-insight", "running", "miette", updated=1),
                              _terminal("other", "running", "idle", updated=3)]}
    panes = {(p.session, p.window, p.pane): p for p in [_pane("t6"), _pane("t6-miette-insight"), _pane("other")]}
    turns = {"planner": Turn("plan", "ExitPlanMode", PLAN_FILE)}
    steps = brief(plan(snapshot, panes, LAUNCHERS), {}, turn_of=lambda path: turns.get(path.stem, Turn("bypassPermissions")),
                  seat_of=lambda sid: PlanSeat("t6-miette-insight", "/i.md") if sid == "planner" else None)
    told = {step.session_id: step.briefing for step in steps}
    assert told["planner"].startswith("/plan You were cut off while your plan")
    assert told["miette"].startswith("You were cut off while the plan you serve") and "/miette-listen" in told["miette"]
    assert told["idle"] == ""
    assert [step.session_id for step in steps][:2] == ["planner", "miette"]


CUT = 1_800_000_000.0
RECENT = "2027-01-15T07:50:00Z"  # less than a day before CUT
LONG_AGO = "2027-01-10T07:50:00Z"


def _started(name: str, tool_id: str, at: str = RECENT, **tool_input: object) -> dict:
    entry = _uses(name, tool_id, **tool_input)
    entry["timestamp"] = at
    return entry


def _ended(tool_id: str) -> dict:
    return {"type": "user", "origin": {"kind": "task-notification"}, "message": {
        "content": f"<task-notification><tool-use-id>{tool_id}</tool-use-id><status>completed</status></task-notification>"}}


def _human(text: str) -> dict:
    return {"type": "user", "origin": {"kind": "human"}, "message": {"content": text}}


def _agent_started(tool_id: str) -> dict:
    return {"type": "user", "message": {"content": [
        {"type": "tool_result", "tool_use_id": tool_id, "content": "Async agent launched successfully."}]}}


def test_what_the_last_turn_left_running_is_named(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _human("go"), _started("Bash", "b1", run_in_background=True, description="Wait for the build"),
                       _started("Monitor", "m1", description="Watch the deploy"),
                       _started("Agent", "a1", description="Fourth reading"), _agent_started("a1"))
    assert open_background(path, CUT) == ("Fourth reading", "Watch the deploy", "Wait for the build")


def test_finished_work_and_foreground_work_are_not_named(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _human("go"), _started("Bash", "toolu_b1", run_in_background=True, description="Done"), _ended("toolu_b1"),
                       _started("Bash", "b2", description="Foreground"), _result("b2"),
                       _started("Agent", "a1", description="Foreground agent"), _result("a1"))
    assert open_background(path, CUT) == ()


def test_work_from_before_the_last_prompt_is_dead_already(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _started("Bash", "b1", run_in_background=True, description="Old"), _human("later"))
    assert open_background(path, CUT) == ()


def test_work_from_long_before_the_cut_is_not_named(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _human("go"), _started("Bash", "b1", LONG_AGO, run_in_background=True, description="Old"))
    assert open_background(path, CUT) == ()


def test_a_session_that_ended_its_reply_is_woken_by_what_it_left_running() -> None:
    text = first_prompt(Turn("bypassPermissions"), None, None, True, ("Fourth reading",))
    assert text.startswith("You were cut off while background work you started") and '"Fourth reading"' in text


def test_interrupted_work_also_hears_of_its_background_work(tmp_path: Path) -> None:
    text = first_prompt(Turn("bypassPermissions"), _work(tmp_path), None, True, ("Fourth reading",))
    assert text.endswith('Background work of yours also ended with the machine: "Fourth reading".')


def test_an_unanswered_plan_is_not_told_to_restart_anything() -> None:
    text = first_prompt(Turn("plan", "ExitPlanMode", PLAN_FILE), None, None, True, ("Fourth reading",))
    assert "Fourth reading" not in text


# A listener or a watch outlives the turn that started it (2026-11-24, jgwill/Miadi#869).
PROCESS_START = CUT - 3 * 24 * 3600  # the session's process started three days before the cut
TWO_DAYS_AGO = "2027-01-13T07:50:00Z"  # after PROCESS_START, more than a day before CUT


def _end_queued(tool_id: str) -> dict:
    return {"type": "queue-operation", "operation": "enqueue", "content":
            f"<task-notification><tool-use-id>{tool_id}</tool-use-id><status>completed</status></task-notification>"}


def test_a_listener_armed_before_later_prompts_is_named_for_a_session_that_had_a_shell(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _human("listen"),
                       _started("Bash", "b1", run_in_background=True, description="Re-arm the Mia listener"),
                       _human("and what about the helper?"), _uses("Bash", "b2", description="Foreground"), _result("b2"))
    assert open_background(path, CUT) == ()  # the last prompt's turn left nothing
    assert open_background(path, CUT, since=PROCESS_START) == ("Re-arm the Mia listener",)


def test_a_listener_armed_days_ago_is_named_and_one_from_before_the_process_started_is_not(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _human("go"),
                       _started("Bash", "b0", LONG_AGO, run_in_background=True, description="Died with an earlier process"),
                       _started("Bash", "b1", TWO_DAYS_AGO, run_in_background=True, description="Wait for the next mail"))
    assert open_background(path, CUT) == ()  # older than a day
    assert open_background(path, CUT, since=PROCESS_START) == ("Wait for the next mail",)


def test_an_end_that_arrived_during_a_reply_is_read_from_the_queue(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _human("go"),
                       _started("Bash", "toolu_b1", run_in_background=True, description="Ended mid-reply"),
                       _end_queued("toolu_b1"),
                       _started("Bash", "toolu_b2", run_in_background=True, description="Still listening"))
    assert open_background(path, CUT) == ("Still listening",)
    assert open_background(path, CUT, since=PROCESS_START) == ("Still listening",)


def test_a_session_that_had_a_shell_is_woken_even_when_nothing_can_be_named(tmp_path: Path) -> None:
    text = first_prompt(Turn("bypassPermissions"), None, None, True, (), running=True)
    assert text.startswith("You were cut off while background work you started was still running. It ended")
    assert first_prompt(Turn("bypassPermissions"), None, None, True, ()) == ""
    assert first_prompt(Turn("bypassPermissions"), _work(tmp_path), None, True, (), running=True).endswith(
        "Background work of yours also ended with the machine.")
    assert first_prompt(Turn("plan", "ExitPlanMode", PLAN_FILE), None, None, True, (), running=True).startswith(
        "/plan You were cut off while your plan")


def test_the_restore_wakes_the_sessions_that_had_a_shell_and_reads_them_from_their_process_start() -> None:
    listening, idle = _terminal("episode-120", "running", "mia", updated=2), _terminal("other", "running", "idle", updated=3)
    listening["agent"].update(status="shell", started_at=PROCESS_START * 1000)  # Claude Code keeps milliseconds
    idle["agent"].update(status="idle")
    panes = {(p.session, p.window, p.pane): p for p in [_pane("episode-120"), _pane("other")]}
    asked: dict[str, float] = {}

    def background_of(transcript: Path, step) -> tuple[str, ...]:
        asked[step.session_id] = step.started_at
        return ("Re-arm the Mia listener",) if step.status == "shell" else ()

    steps = brief(plan({"terminals": [listening, idle]}, panes, LAUNCHERS), {},
                  turn_of=lambda path: Turn("bypassPermissions"), background_of=background_of)
    told = {step.session_id: step.briefing for step in steps}
    assert '"Re-arm the Mia listener"' in told["mia"] and told["idle"] == ""
    assert asked["mia"] == PROCESS_START
    assert [step.session_id for step in steps][0] == "mia"  # started before the agents that wait for nothing


def test_a_session_that_had_a_shell_is_read_over_the_snapshots_reach_when_its_process_start_is_unknown(
        tmp_path: Path) -> None:
    from tide_runtime.agent_restore import RestoreStep, background_at_cut

    path = _transcript(tmp_path, _human("go"),
                       _started("Bash", "b1", TWO_DAYS_AGO, run_in_background=True, description="Wait for the next mail"),
                       _human("later"))
    step = RestoreStep("relaunch", "s", 0, 0, "sid", "", "running", "claude --resume sid")
    assert background_at_cut(path, step, CUT) == ()
    step.status = "shell"
    assert background_at_cut(path, step, CUT) == ("Wait for the next mail",)
    step.started_at = CUT - 3600  # the process started an hour before the cut: that launch died before it
    assert background_at_cut(path, step, CUT) == ()


def test_a_session_started_in_code_mode_is_resumed_with_its_variable_and_its_briefing_stays_last() -> None:
    from tide_runtime.agent_restore import sent_command

    coded, plain = _terminal("episode-580", "running", "coded", updated=2), _terminal("other", "running", "plain", updated=1)
    coded["agent"].update(code_mode=True, status="shell")
    panes = {(p.session, p.window, p.pane): p for p in [_pane("episode-580"), _pane("other")]}
    steps = {step.session_id: step for step in brief(plan({"terminals": [coded, plain]}, panes, LAUNCHERS), {},
                                                     turn_of=lambda path: Turn("bypassPermissions"))}
    assert steps["coded"].command == "CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 claudeyolo --resume coded"
    assert steps["plain"].command == "claudeyolo --resume plain"
    sent = shlex.split(sent_command(steps["coded"]))
    assert sent[:4] == ["CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1", "claudeyolo", "--resume", "coded"]
    assert sent[4].startswith("You were cut off while background work you started was still running. It ended")


# A Mia companion that was only listening comes back silent (jgwill/Miadi#1207). In code mode a shell
# command is a Bash call with an id repl_…; one that moved to the background has a backgroundTaskId.
LISTEN_COMMAND = "cd '/srv/ep' && node '/kit/claude/mia-episode-companion/scripts/mia-listen.mjs' await --episode '/srv/ep'"


def _code_mode_started(tool_id: str, command: str, at: str = RECENT) -> dict:
    return _started("Bash", tool_id, at, command=command, timeout=3000)


def _moved_to_background(tool_id: str, task: str) -> dict:
    return {"type": "user", "toolUseResult": {"stdout": "", "backgroundTaskId": task, "timedOutAfterMs": 3000},
            "message": {"content": [{"type": "tool_result", "tool_use_id": tool_id, "content": ""}]}}


def test_a_code_mode_listener_is_read_and_one_that_ended_is_not(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _human("listen"),
                       _code_mode_started("repl_0a1b-2c", LISTEN_COMMAND, TWO_DAYS_AGO), _moved_to_background("repl_0a1b-2c", "t1"),
                       _ended("repl_0a1b-2c"),
                       _code_mode_started("repl_3d4e-5f", "git status"), _result("repl_3d4e-5f"),
                       _code_mode_started("repl_6a7b-8c", LISTEN_COMMAND), _moved_to_background("repl_6a7b-8c", "t2"))
    assert open_background(path, CUT, since=PROCESS_START) == (LISTENER,)
    assert open_background(path, CUT) == (LISTENER,)


def test_a_code_mode_build_left_running_is_named_beside_the_listener(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _human("listen"),
                       _code_mode_started("repl_1", LISTEN_COMMAND), _moved_to_background("repl_1", "t1"),
                       _code_mode_started("repl_2", "pnpm build"), _moved_to_background("repl_2", "t2"))
    assert open_background(path, CUT, since=PROCESS_START) == ("Bash", LISTENER)


def test_a_bash_listener_is_named_by_its_command_whatever_its_description(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _human("listen"),
                       _started("Bash", "toolu_b1", run_in_background=True, description="Re-arm", command=LISTEN_COMMAND))
    assert open_background(path, CUT, since=PROCESS_START) == (LISTENER,)
    assert is_listener({"command": 'node "${CLAUDE_PLUGIN_ROOT}/scripts/mia-listen.mjs" await'})
    assert not is_listener({"command": "node mia-listen.mjs status --episode /srv/ep"})


def test_a_task_the_session_stopped_itself_has_ended(tmp_path: Path) -> None:
    path = _transcript(tmp_path, _human("listen"),
                       _code_mode_started("repl_1", "python3 watch_mail.py"), _moved_to_background("repl_1", "t1"),
                       _started("Bash", "toolu_b1", run_in_background=True, description="Watch the build"),
                       _result("toolu_b1", "Command running in background with ID: t2. Output is being written to: /t2"),
                       _started("Bash", "toolu_b2", run_in_background=True, description="Watch the mail"),
                       _result("toolu_b2", "Command running in background with ID: t3. Output is being written to: /t3"),
                       _started("TaskStop", "repl_s1", task_id="t1"), _started("TaskStop", "toolu_s2", task_id="t2"))
    assert open_background(path, CUT, since=PROCESS_START) == ("Watch the mail",)
    assert open_background(path, CUT) == ("Watch the mail",)


def test_the_listener_is_named_however_many_launches_came_after_it(tmp_path: Path) -> None:
    later = [entry for n in range(6) for entry in (_code_mode_started(f"repl_{n}", "sleep 9"),
                                                   _moved_to_background(f"repl_{n}", f"t{n}"))]
    path = _transcript(tmp_path, _human("listen"), _code_mode_started("repl_l", LISTEN_COMMAND),
                       _moved_to_background("repl_l", "tl"), *later)
    named = open_background(path, CUT, since=PROCESS_START)
    assert len(named) == 5 and LISTENER in named


def test_a_companion_that_had_answered_is_told_nothing(tmp_path: Path) -> None:
    assert first_prompt(Turn("bypassPermissions"), None, None, True, (LISTENER,), running=True) == ""
    assert first_prompt(Turn("bypassPermissions"), None, None, True, (LISTENER, LISTENER), running=True) == ""
    # It had answered and waited for the person, whatever else it ran: the mail watch beside the listener of
    # Episode 587's seat had it woken 14 times for nothing (2026-12-15).
    assert first_prompt(Turn("bypassPermissions"), None, None, True, ("Bash", LISTENER), running=True) == ""
    other = first_prompt(Turn("bypassPermissions"), None, None, True, ("Wait for the build",), running=True)
    assert other.startswith("You were cut off while background work") and '"Wait for the build"' in other
    cut = first_prompt(Turn("bypassPermissions"), _work(tmp_path), None, True, (LISTENER,), running=True)
    assert cut.startswith("You were cut off while working on my request")  # a reply cut mid-way keeps its line
    question = first_prompt(Turn("bypassPermissions", "AskUserQuestion"), None, None, True, (LISTENER,), running=True)
    assert question.startswith("You were cut off while your question was waiting")


def test_the_restore_relaunches_a_listening_companion_silent_and_says_so() -> None:
    companion, worker = _terminal("episode-590", "running", "mia", updated=2), _terminal("lane", "running", "lane", updated=1)
    for terminal in (companion, worker):
        terminal["agent"].update(status="shell", started_at=PROCESS_START * 1000, code_mode=True)
    panes = {(p.session, p.window, p.pane): p for p in [_pane("episode-590"), _pane("lane")]}
    names = {"mia": (LISTENER,), "lane": ("Bash",)}
    steps = {step.session_id: step for step in brief(plan({"terminals": [companion, worker]}, panes, LAUNCHERS), {},
                                                     turn_of=lambda path: Turn("bypassPermissions"),
                                                     background_of=lambda transcript, step: names[step.session_id])}
    assert (steps["mia"].briefing, steps["mia"].listening) == ("", True)
    assert steps["lane"].briefing.startswith("You were cut off while background work") and not steps["lane"].listening
