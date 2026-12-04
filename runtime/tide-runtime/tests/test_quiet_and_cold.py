# Ref: jgwill/Miadi#1183
"""On the Pro plan (2026-12-03): wake-up messages only for the duties and the first wave, sessions no one
sent a message for a week stay down, and `tide agents recovery` brings them back on demand."""

from __future__ import annotations

import json
from pathlib import Path

from click.testing import CliRunner

from tide_runtime import agent_restore
from tide_runtime.agent_restore import (PARKED, arrange, briefed_first, launch_lines, mark_duties, mark_steered,
                                        park_cold, plan, quiet, resume_note, steered_first)
from tide_runtime.duties import Duty
from tide_runtime.recovery import Noted, bring_back, noted, resolve
from tide_runtime.steering import Steer, from_history

from tests.test_returning_tide import CUT, LAUNCHERS, PANES, SNAPSHOT, STEERS, _draft, _pane, _terminal

DAY = 86400.0
CUT_OFF = "You were cut off while background work you started was still running. It ended with the machine."
# Any message, not only a person's: the companion heard from a circle six days ago, the spec seat 9 days ago.
MESSAGES = {**STEERS, "823b9193": Steer(CUT - 6 * DAY, "history"), "0f8d10bb": Steer(CUT - 9 * DAY, "history")}


def _planned(briefed: dict[str, str] | None = None, duties: dict | None = None, messages: dict | None = None,
             cold_days: float = 7.0, wake_all: bool = False, limit: int = 2) -> tuple[list, list, list]:
    steps = plan(SNAPSHOT, PANES, LAUNCHERS)
    for step in steps:
        step.briefing = (briefed or {}).get(step.session_id, "")
    mark_duties(steps, duties or {})
    mark_steered(steps, STEERS, CUT, limit=limit)
    parked = park_cold(steps, MESSAGES if messages is None else messages, CUT, days=cold_days)
    silent = quiet(steps, wake_all=wake_all)
    return steered_first(briefed_first(arrange(steps, 100))), parked, silent


def test_only_the_duties_and_the_first_wave_get_a_wake_up_message() -> None:
    briefed = {sid: CUT_OFF for sid in ("ade6a83d", "823b9193", "6af891a5")}
    steps, _, silent = _planned(briefed, duties={"6af891a5": Duty(key="watch", session_id="6af891a5")})
    by_sid = {step.session_id: step for step in steps}
    assert by_sid["ade6a83d"].briefing == CUT_OFF  # first wave
    assert by_sid["6af891a5"].briefing.startswith("You were cut off while holding the standing duty")
    assert (by_sid["823b9193"].briefing, by_sid["823b9193"].held) == ("", CUT_OFF)
    assert [step.session_id for step in silent] == ["823b9193"]


def test_wake_all_switches_the_silence_off() -> None:
    steps, _, silent = _planned({"823b9193": CUT_OFF}, wake_all=True)
    assert silent == [] and {s.session_id: s.briefing for s in steps}["823b9193"] == CUT_OFF


def test_a_silent_plan_session_keeps_its_mode_and_nothing_else() -> None:
    held = "/plan You were cut off while your plan was waiting for my answer."
    steps, _, silent = _planned({"823b9193": held, "3c023080": "/plan"}, limit=0)
    by_sid = {step.session_id: step for step in steps}
    assert (by_sid["823b9193"].briefing, by_sid["823b9193"].held) == ("/plan", held)
    assert by_sid["3c023080"].briefing == "/plan" and not by_sid["3c023080"].held  # a bare mode is no message


def test_a_session_sent_no_message_for_a_week_stays_down_as_a_parked_note() -> None:
    steps, parked, _ = _planned()
    assert [step.session_id for step in parked] == ["0f8d10bb"]
    step = parked[0]
    assert (step.action, step.state, step.briefing) == ("note", PARKED, "")
    assert "no message for 7 days" in step.reason and "tide agents recovery open" in step.reason
    assert json.loads(resume_note(step))["state"] == PARKED
    assert "0f8d10bb" not in [s.session_id for s in steps if s.action in ("relaunch", "type")]


def test_cold_days_zero_brings_every_session_back() -> None:
    _, parked, _ = _planned(cold_days=0)
    assert parked == []


def test_a_duty_and_the_first_wave_are_never_parked() -> None:
    old = {sid: Steer(CUT - 30 * DAY, "history") for sid in MESSAGES}
    steps, parked, _ = _planned(messages=old, duties={"823b9193": Duty(key="c", session_id="823b9193")}, limit=2)
    assert {s.session_id for s in parked} == {"3c023080", "6af891a5", "0f8d10bb"}
    assert {s.session_id for s in steps if s.action == "relaunch"} == {"823b9193", "ade6a83d", "c06e9b53"}


def test_no_message_on_record_parks_a_claude_session_and_spares_a_kind_tide_cannot_read() -> None:
    hermes = _terminal("hermes-seat", "h-1", CUT)
    hermes["agent"].update(kind="hermes", argv=["hermes", "chat"])
    snapshot = {"timestamp": SNAPSHOT["timestamp"], "terminals": [_terminal("quiet-claude", "q-1", CUT), hermes]}
    panes = {("quiet-claude", 0, 0): _pane("quiet-claude"), ("hermes-seat", 0, 0): _pane("hermes-seat")}
    steps = plan(snapshot, panes, LAUNCHERS)
    parked = park_cold(steps, {}, CUT)
    assert [s.session_id for s in parked] == ["q-1"] and "none on record" in parked[0].reason


def test_a_parked_note_in_the_next_snapshot_stays_parked() -> None:
    terminal = _terminal("t8-dmdf-spec-upgrade", "0f8d10bb", CUT - 9 * DAY)
    terminal["agent"]["state"] = PARKED
    steps = plan({"terminals": [terminal]}, PANES, LAUNCHERS)
    assert (steps[0].action, steps[0].state) == ("note", PARKED)


def test_the_launch_line_of_a_parked_session_is_not_typed_back() -> None:
    steps, parked, _ = _planned()
    line = _draft("launch", "t8-dmdf-spec-upgrade", "claudeissue -n t8-dmdf-spec-upgrade", 1.0)
    assert launch_lines([line], steps) == [line]


def test_any_message_counts_for_cold_but_not_for_the_first_wave() -> None:
    lines = [json.dumps({"sessionId": "s", "timestamp": int((CUT - 100) * 1000),
                         "display": "<cross-session-message from=circle>turn</cross-session-message>"}),
             json.dumps({"sessionId": "s", "timestamp": int((CUT - 50) * 1000), "display": CUT_OFF})]
    assert from_history(lines, CUT) == {}
    assert from_history(lines, CUT, any_message=True) == {"s": CUT - 100}


def _noted(pane: str, sid: str, state: str = PARKED, name: str = "") -> Noted:
    return Noted(_pane(pane), {"kind": "claude", "state": state, "session_id": sid, "name": name or pane,
                               "command": f"claudeissue --resume {sid}"})


def test_recovery_lists_parked_first_and_resolves_names() -> None:
    notes = {("b-exited", 0, 0): {"state": "exited", "session_id": "e-1", "command": "c"},
             ("a-parked", 0, 0): {"state": PARKED, "session_id": "0f8d10bb-aaaa", "command": "c"},
             ("gone", 0, 0): {"state": PARKED, "session_id": "x", "command": "c"}}
    items = noted({("a-parked", 0, 0): _pane("a-parked"), ("b-exited", 0, 0): _pane("b-exited")}, notes)
    assert [(i.pane.session, i.state) for i in items] == [("a-parked", PARKED), ("b-exited", "exited")]
    assert resolve(["0f8d10"], items)[0].pane.session == "a-parked"
    assert resolve(["%b-exited"], items)[0].session_id == "e-1"
    for target, message in (("nothing", "no noted session"), ("0f8d", "no noted session")):
        try:
            resolve([target], items)
        except LookupError as error:
            assert message in str(error)
        else:
            raise AssertionError(target)


def test_bring_back_resumes_in_its_own_pane_paced_and_stops_at_the_memory_floor() -> None:
    items = [_noted("a", "s-a"), _noted("b", "s-b"), _noted("c", "s-c"), _noted("busy", "s-d")]
    sent: list[tuple[str, str, bool]] = []
    unnoted: list[str] = []
    slept: list[float] = []
    memory = iter([64, 64, 1, 64])
    done = bring_back(items, pace=10, memory_floor=16, agent_memory=1, available=lambda: next(memory),
                      current_command=lambda pane_id: "claude" if pane_id == "%busy" else "bash",
                      send=lambda *a: sent.append(a), unnote=unnoted.append, sleep=slept.append, echo=lambda s: None)
    assert [outcome for _, outcome in done] == ["opened", "opened", "held: memory is at the floor",
                                               "skipped: the pane runs claude"]
    assert sent == [("%a", "claudeissue --resume s-a", True), ("%b", "claudeissue --resume s-b", True)]
    assert unnoted == ["%a", "%b"] and slept == [10]


def test_the_cli_lists_and_opens(monkeypatch) -> None:
    from tide_runtime import recovery
    from tide_runtime.cli import main

    items = [_noted("t8-dmdf-spec-upgrade", "0f8d10bb-aaaa"), _noted("ep-44", "e-1", state="exited")]
    monkeypatch.setattr(recovery, "noted", lambda: items)
    monkeypatch.setattr("tide_runtime.steering.last_steers", lambda before, **k: {
        "0f8d10bb-aaaa": Steer(CUT - 9 * DAY, "history")})
    opened: list[list] = []
    monkeypatch.setattr(recovery, "bring_back", lambda chosen, **k: opened.append(chosen))
    runner = CliRunner()
    listed = runner.invoke(main, ["agents", "recovery", "list"])
    assert listed.exit_code == 0, listed.output
    assert "parked" in listed.output and "0f8d10bb" in listed.output and "exited" in listed.output
    assert runner.invoke(main, ["agents", "recovery", "open"]).exit_code != 0
    assert runner.invoke(main, ["agents", "recovery", "open", "--all"]).exit_code == 0
    assert [i.session_id for i in opened[-1]] == ["0f8d10bb-aaaa"]
    assert runner.invoke(main, ["agents", "recovery", "open", "e-1"]).exit_code == 0
    assert [i.session_id for i in opened[-1]] == ["e-1"]


def test_the_dry_run_reports_the_parked_and_the_silent(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr(agent_restore, "tmux_server", lambda: ("/tmp/tmux-test/default", CUT + 74))
    monkeypatch.setattr(agent_restore, "current_panes", lambda: dict(PANES))
    monkeypatch.setattr(agent_restore, "snapshot_before", lambda *a, **k: SNAPSHOT)
    monkeypatch.setattr(agent_restore, "resurrect_last_save", lambda: None)
    monkeypatch.setattr(agent_restore, "interrupted", lambda started: {})
    monkeypatch.setattr(agent_restore, "memory_available", lambda: 64 * 1024**3)
    monkeypatch.setattr(agent_restore, "waiting", lambda store, started: [])
    monkeypatch.setattr(agent_restore, "brief", lambda steps, works, **k: [
        setattr(step, "briefing", CUT_OFF if step.session_id == "823b9193" else "") or step for step in steps])
    said: list[str] = []
    agent_restore.restore(tmp_path, tmp_path / "index.sqlite3", lambda: LAUNCHERS, dry_run=True, duties=[],
                          steers_of=lambda before: STEERS, messages_of=lambda before: MESSAGES, echo=said.append)
    assert any(line.startswith("1 sent no message for 7 days before the cut stay down") and "t8-dmdf-spec-upgrade" in line
               for line in said)
    assert any(line.startswith("1 relaunch silent") and "episode-580-companion" in line for line in said)
    held = [row for row in (json.loads(line) for line in said if line.startswith("{")) if row["held"]]
    assert [row["session_id"] for row in held] == ["823b9193"]
    assert held[0]["held"] == f"<held {len(CUT_OFF)} chars>" and held[0]["briefing"] == ""
