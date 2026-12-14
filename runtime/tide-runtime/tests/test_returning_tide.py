# Ref: jgwill/Miadi#1183
"""Returning Tide: after a reboot, the sessions a person steered last come back first, and the drafts
no longer hold every agent back."""

from __future__ import annotations

import json
from pathlib import Path

from tide_runtime import agent_restore
from tide_runtime.agent_restore import (SUPERSEDED, PaneNow, arrange, briefed_first, execute, mark_steered, plan,
                                        plan_drafts, steered_first, superseded_typed)
from tide_runtime.launchers import Launcher
from tide_runtime.pane_drafts import Draft
from tide_runtime.steering import Steer

LAUNCHERS = [Launcher("claudeyolo", ("claude",), ("--dangerously-skip-permissions",))]
CUT = 1796322699.0  # the snapshot of 2026-12-03 13:31:39 EST
HOUR = 3600.0


def _terminal(session: str, sid: str, updated: float) -> dict:
    return {"session_name": session, "window_index": 0, "pane_index": 0, "cwd": f"/work/{session}",
            "agent": {"kind": "claude", "state": "running", "session_id": sid, "name": session,
                      "argv": ["claude", "--dangerously-skip-permissions"], "updated_at": updated * 1000,
                      "cwd": f"/work/{session}"}}


def _pane(session: str, window: int = 0, pane: int = 0, command: str = "bash") -> PaneNow:
    return PaneNow(session, window, pane, f"%{session}", command, f"/work/{session}")


def _draft(draft_id: str, session: str, text: str, changed: float, box: str = "", agent: str = "") -> Draft:
    return Draft(id=draft_id, text=text, state="parked", server_started=0.0, pane_id="", session=session,
                 window=0, pane=0, changed_at=changed, box=box, agent_session_id=agent)


# The 13:31 snapshot of 2026-12-03, reduced: who worked alone and who Guillaume steered.
SNAPSHOT = {"timestamp": "2026-12-03T18:31:39+00:00", "terminals": [
    _terminal("t3-code-mia-with-ava", "ade6a83d", CUT - 0.2 * HOUR),
    _terminal("f1-t6-mailing", "c06e9b53", CUT - 0.25 * HOUR),
    _terminal("episode-580-companion", "823b9193", CUT - 2.5 * HOUR),
    _terminal("t8-dmdf-spec-upgrade", "0f8d10bb", CUT - 2.4 * HOUR),
    _terminal("t1-tide-reboot", "3c023080", CUT - 2.4 * HOUR),
    _terminal("t8-cockpit-minuit", "6af891a5", CUT - 2.4 * HOUR),
]}
STEERS = {
    "ade6a83d": Steer(CUT - 0.7 * HOUR, "history"),
    "c06e9b53": Steer(CUT - 1.5 * HOUR, "ledger"),
    "3c023080": Steer(CUT - 4.0 * HOUR, "history"),
    "6af891a5": Steer(CUT - 12.5 * HOUR, "history"),
    "0f8d10bb": Steer(CUT - 29.5 * HOUR, "history"),  # steered, but more than a day before the cut
}
PANES = {(t["session_name"], 0, 0): _pane(t["session_name"]) for t in SNAPSHOT["terminals"]}


def _ordered(room: int = 100, limit: int = 6, briefed: str = "") -> list:
    steps = plan(SNAPSHOT, PANES, LAUNCHERS)
    for step in steps:
        if step.session_id == briefed:
            step.briefing = "You were cut off while background work you started was still running."
    return steered_first(briefed_first(arrange(mark_steered(steps, STEERS, CUT, limit=limit), room)))


def _agents(steps: list) -> list[tuple[str, str]]:
    return [(step.session_id, step.action) for step in steps if step.action in ("relaunch", "type")]


def test_the_sessions_steered_last_start_first_the_last_steered_first() -> None:
    """2026-12-03: by activity, the session steered at 12:47 started 48th of 48, at 14:15."""
    steps = _ordered()
    assert [sid for sid, _ in _agents(steps)][:4] == ["ade6a83d", "c06e9b53", "3c023080", "6af891a5"]
    assert [step.wave for step in steps[:4]] == ["first"] * 4
    assert steps[0].steered_at == CUT - 0.7 * HOUR and steps[0].steer_source == "history"


def test_the_rest_keep_their_order_by_activity_behind_the_first_wave() -> None:
    rest = [sid for sid, _ in _agents(_ordered())][4:]
    assert rest == ["823b9193", "0f8d10bb"]  # oldest activity first, as before
    by_sid = {step.session_id: step for step in _ordered()}
    assert by_sid["0f8d10bb"].steered_at and not by_sid["0f8d10bb"].wave  # its steer is logged, not ranked


def test_the_first_wave_is_capped() -> None:
    steps = _ordered(limit=2)
    assert [step.session_id for step in steps if step.wave] == ["ade6a83d", "c06e9b53"]


def test_a_session_cut_off_waits_behind_the_first_wave_unless_it_is_in_it_where_it_starts_first() -> None:
    agents = [sid for sid, _ in _agents(_ordered(briefed="823b9193"))]
    assert agents[:5] == ["ade6a83d", "c06e9b53", "3c023080", "6af891a5", "823b9193"]
    # In the first wave, the one that was working starts before the idle ones (Guillaume, 2026-12-14, #1285).
    steps = _ordered(briefed="c06e9b53")
    assert [sid for sid, _ in _agents(steps)][:2] == ["c06e9b53", "ade6a83d"]
    assert steps[0].briefing  # it keeps its briefing


def test_memory_is_kept_for_the_first_wave() -> None:
    """Room for two: the two steered last start, though four others were more recently active."""
    assert _agents(_ordered(room=2, limit=2))[:2] == [("ade6a83d", "relaunch"), ("c06e9b53", "relaunch")]
    assert {action for _, action in _agents(_ordered(room=2, limit=2))[2:]} == {"type"}


def test_no_steer_leaves_the_order_as_it_was() -> None:
    steps = plan(SNAPSHOT, PANES, LAUNCHERS)
    before = [s.session_id for s in briefed_first(arrange(plan(SNAPSHOT, PANES, LAUNCHERS), 100))]
    after = [s.session_id for s in steered_first(briefed_first(arrange(mark_steered(steps, {}, CUT), 100)))]
    assert after == before


def test_one_draft_per_address_its_newest_and_the_older_ones_are_skipped_at_once() -> None:
    """jgwill/Miadi#1156: three drafts for one pane plan one step, carrying the newest text. On 2026-12-03
    13:37 up to 7 drafts sat at one address, each after the first waiting 30 s: 26 minutes."""
    drafts = [_draft("old", "mctgo-a", "mctgo t8 a 'one'", 1.0), _draft("newest", "mctgo-a", "mctgo t8 a 'three'", 3.0),
              _draft("middle", "mctgo-a", "mctgo t8 a 'two'", 2.0), _draft("gone1", "missing", "ls", 1.0),
              _draft("gone2", "missing", "ls -la", 2.0), _draft("b", "mctgo-b", "echo b", 1.0)]
    panes = {("mctgo-a", 0, 0): _pane("mctgo-a"), ("mctgo-b", 0, 0): _pane("mctgo-b")}
    steps = {step.session_id: step for step in plan_drafts(drafts, panes)}
    assert (steps["newest"].action, steps["newest"].command) == ("draft", "mctgo t8 a 'three'")
    assert steps["b"].action == "draft"
    for older in ("old", "middle"):
        assert (steps[older].action, steps[older].reason) == ("skip", SUPERSEDED)
    assert steps["gone2"].create == "session" and steps["gone1"].action == "skip" and not steps["gone1"].create


def test_a_superseded_draft_never_waits_for_a_prompt() -> None:
    drafts = [_draft(str(i), "mctgo-a", f"line {i}", float(i)) for i in range(7)]
    steps = plan_drafts(drafts, {("mctgo-a", 0, 0): _pane("mctgo-a")})
    waits: list[str] = []
    slept: list[float] = []

    def prompt_ready(pane_id: str) -> bool:
        waits.append(pane_id)
        return True

    typed: list[str] = []
    done = execute(steps, settle=0, send=lambda *a: None, paste=lambda pane_id, text: typed.append(text),
                   prompt_ready=prompt_ready, current_command=lambda pane_id: "bash", sleep=slept.append)
    assert waits == ["%mctgo-a"] and typed == ["line 6"]
    assert [step.done for step in done] == ["skipped"] * 6 + ["typed: draft"]
    assert slept == [0]  # the settle before the first step, and no other


def test_older_drafts_are_dismissed_only_where_the_newest_was_typed() -> None:
    drafts = [_draft("older", "mctgo-a", "first words", 1.0), _draft("newest", "mctgo-a", "last words", 2.0),
              _draft("older-b", "mctgo-b", "b1", 1.0), _draft("newest-b", "mctgo-b", "b2", 2.0)]
    steps = plan_drafts(drafts, {("mctgo-a", 0, 0): _pane("mctgo-a"), ("mctgo-b", 0, 0): _pane("mctgo-b")})
    by_id = {step.session_id: step for step in steps}
    by_id["newest"].done = "typed: draft"
    by_id["newest-b"].done = "skipped: the prompt already holds text"
    assert [step.session_id for step in superseded_typed(steps)] == ["older"]


def test_the_dry_run_shows_the_first_wave_before_the_drafts_with_its_reasons(tmp_path: Path, monkeypatch) -> None:
    started = CUT + 74
    monkeypatch.setattr(agent_restore, "tmux_server", lambda: ("/tmp/tmux-test/default", started))
    monkeypatch.setattr(agent_restore, "current_panes", lambda: {**PANES, ("mctgo-a", 0, 0): _pane("mctgo-a")})
    monkeypatch.setattr(agent_restore, "snapshot_before", lambda *a, **k: SNAPSHOT)
    monkeypatch.setattr(agent_restore, "resurrect_last_save", lambda: None)
    monkeypatch.setattr(agent_restore, "interrupted", lambda started: {})
    monkeypatch.setattr(agent_restore, "memory_available", lambda: 64 * 1024**3)
    monkeypatch.setattr(agent_restore, "waiting", lambda store, started: [
        _draft("d1", "mctgo-a", "mctgo t8 a 'x'", 1.0), _draft("d2", "mctgo-a", "mctgo t8 a 'x'", 2.0)])
    said: list[str] = []
    steps = agent_restore.restore(tmp_path, tmp_path / "index.sqlite3", lambda: LAUNCHERS, dry_run=True,
                                  steers_of=lambda before: STEERS, messages_of=lambda before: STEERS, echo=said.append)
    kinds = [(step.kind, step.action, step.session_id) for step in steps if step.action != "note"]
    assert kinds[:4] == [("claude", "relaunch", sid) for sid in ("ade6a83d", "c06e9b53", "3c023080", "6af891a5")]
    assert kinds[4:6] == [("draft", "skip", "d1"), ("draft", "draft", "d2")]
    assert any(line.startswith("4 steered by a person in the 24 h before the cut come back first") for line in said)
    first = json.loads(next(line for line in said if line.startswith("{")))
    assert (first["session_id"], first["wave"], first["steer_source"]) == ("ade6a83d", "first", "history")


def test_a_relaunch_tmux_did_not_take_in_time_gets_a_second_try() -> None:
    """2026-12-03 14:14: send-keys timed out after 5 s on a loaded machine and the session steered that
    morning stayed at its prompt for the rest of the day."""
    import subprocess

    steps = [step for step in plan(SNAPSHOT, PANES, LAUNCHERS) if step.session_id in ("3c023080", "ade6a83d")]
    sent: list[tuple[str, str, bool]] = []
    timeouts = {"%t1-tide-reboot": 1}

    def send(pane_id: str, command: str, enter: bool) -> None:
        if timeouts.get(pane_id):
            timeouts[pane_id] -= 1
            raise subprocess.TimeoutExpired(["tmux", "send-keys"], 5.0)
        sent.append((pane_id, command, enter))

    done = execute(steps, settle=0, send=send, current_command=lambda pane_id: "bash", holds=lambda p, t: False,
                   available=lambda: 64 * 1024**3, sleep=lambda s: None)
    by_sid = {step.session_id: step.done for step in done}
    assert by_sid == {"ade6a83d": "relaunched", "3c023080": "relaunched: second try"}
    assert sent[-1][0] == "%t1-tide-reboot" and sent[-1][1].endswith("--resume 3c023080") and sent[-1][2]


def test_a_second_try_only_presses_enter_when_the_command_is_already_typed() -> None:
    import subprocess

    steps = [step for step in plan(SNAPSHOT, PANES, LAUNCHERS) if step.session_id == "3c023080"]
    sent: list[tuple[str, bool]] = []
    first = [True]

    def send(pane_id: str, command: str, enter: bool) -> None:
        if first[0]:
            first[0] = False
            raise subprocess.TimeoutExpired(["tmux", "send-keys"], 5.0)
        sent.append((command, enter))

    execute(steps, settle=0, send=send, current_command=lambda pane_id: "bash", holds=lambda p, t: True,
            available=lambda: 64 * 1024**3, sleep=lambda s: None)
    assert sent == [("", True)]
