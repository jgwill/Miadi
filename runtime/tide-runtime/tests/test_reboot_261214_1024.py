"""The reboot of 2026-12-14 10:24 on gaia (jgwill/Miadi#1287).

episode-587-mia-companion came back in the first wave at 10:31, in window 1, which the restore had
created in the background: the session kept showing the idle bash of window 0, and the person read it as
not restored. The tmux save then remembered window 0, so each restore since 06:51 did the same, for
episode-590-mia-companion and t8-companion-quiet-restore-2612061835 too. And a seat that a prompt a person
scheduled waits for came back only if it also happened to be among the six steered last.
"""

from __future__ import annotations

from tide_runtime import agent_restore
from tide_runtime.agent_restore import (SCHEDULED, RestoreStep, arrange, briefed_first, execute, mark_duties,
                                        mark_scheduled, mark_steered, park_cold, plan, quiet, scheduled_prompts,
                                        steered_first, tmux_show_agent)
from tide_runtime.duties import Duty
from tide_runtime.steering import Steer

from tests.test_returning_tide import CUT, HOUR, LAUNCHERS, PANES, SNAPSHOT, STEERS

DAY = 86400.0


def _job(sid: str, due: float, kind: str = "deliver_prompt", status: str = "pending") -> dict:
    return {"kind": kind, "status": status, "due": due,
            "payload": {"target": {"session": "s", "session_id": sid, "pane": "%1"}, "text": "hello"}}


def _planned(prompts: dict[str, float], *, duties: dict | None = None, limit: int = 2,
             messages: dict | None = None, briefing: str = "") -> tuple[list[RestoreStep], list, list, list]:
    steps = plan(SNAPSHOT, PANES, LAUNCHERS)
    for step in steps:
        step.briefing = briefing
    mark_duties(steps, duties or {})
    awaited = mark_scheduled(steps, prompts, CUT)
    mark_steered(steps, STEERS, CUT, limit=limit)
    parked = park_cold(steps, messages or {}, CUT, days=7.0 if messages is not None else 0.0)
    silent = quiet(steps)
    return steered_first(briefed_first(arrange(steps, 100))), awaited, parked, silent


def test_only_a_persons_pending_prompt_counts_and_its_earliest_due() -> None:
    jobs = [_job("823b9193", CUT + 2 * HOUR), _job("823b9193", CUT + 0.3 * HOUR),
            _job("0f8d10bb", CUT + HOUR, kind="continue_after_limit"),
            _job("3c023080", CUT + HOUR, status="received"), _job("", CUT + HOUR)]
    assert scheduled_prompts(jobs) == {"823b9193": CUT + 0.3 * HOUR}


def test_a_seat_a_scheduled_prompt_waits_for_leads_before_the_first_wave_and_takes_no_place_in_it() -> None:
    # The companion was steered by no one in the 24 h before the cut; a prompt for it falls due 18 min after.
    steps, awaited, _, _ = _planned({"823b9193": CUT + 0.3 * HOUR})
    assert [step.session_id for step in awaited] == ["823b9193"]
    order = [step.session_id for step in steps if step.action == "relaunch"]
    assert order[:3] == ["823b9193", "ade6a83d", "c06e9b53"]  # then the two steered last: the limit is whole
    by_sid = {step.session_id: step for step in steps}
    assert by_sid["823b9193"].wave == SCHEDULED and by_sid["ade6a83d"].wave == "first"


def test_the_soonest_due_comes_first_and_a_duty_still_leads() -> None:
    prompts = {"823b9193": CUT + 3 * HOUR, "0f8d10bb": CUT - 0.5 * HOUR, "6af891a5": CUT + HOUR}
    steps, awaited, _, _ = _planned(prompts, duties={"6af891a5": Duty(key="watch", session_id="6af891a5")})
    assert [step.session_id for step in awaited] == ["0f8d10bb", "823b9193"]  # overdue first; the duty is not
    order = [step.session_id for step in steps if step.action == "relaunch"]
    assert order[:3] == ["6af891a5", "0f8d10bb", "823b9193"]


def test_a_prompt_due_more_than_a_day_after_the_cut_changes_nothing() -> None:
    steps, awaited, _, _ = _planned({"823b9193": CUT + 1.5 * DAY})
    assert awaited == [] and {step.session_id: step for step in steps}["823b9193"].wave == ""


def test_a_seat_a_scheduled_prompt_waits_for_is_never_parked_nor_silent() -> None:
    cold = {"ade6a83d": Steer(CUT - 0.7 * HOUR, "history"), "0f8d10bb": Steer(CUT - 9 * DAY, "history")}
    steps, _, parked, silent = _planned({"0f8d10bb": CUT + HOUR}, messages=cold, briefing="You were cut off.")
    by_sid = {step.session_id: step for step in steps}
    assert by_sid["0f8d10bb"].action == "relaunch" and by_sid["0f8d10bb"].briefing == "You were cut off."
    assert "0f8d10bb" not in {step.session_id for step in parked + silent}


def _step(pane_id: str) -> RestoreStep:
    return RestoreStep(action="relaunch", session="episode-587-mia-companion", window=1, pane=0,
                       session_id=pane_id, name="", state="running", command="claude --resume x",
                       pane_id=pane_id)


def test_every_agent_relaunched_is_shown_and_one_held_at_the_memory_floor_is_not() -> None:
    shown: list[str] = []
    memory = iter([64, 1, 1])
    execute([_step("%17"), _step("%18")], pace=0, settle=0, memory_floor=16, agent_memory=100,
            available=lambda: next(memory), current_command=lambda pane_id: "bash",
            send=lambda *a: None, sleep=lambda s: None, show=shown.append)
    assert shown == ["%17"]


def _fake_tmux(active: str, shown: str, calls: list[tuple[str, ...]]):
    def tmux(*args: str, timeout: float = 5.0) -> str:
        calls.append(args)
        if args[0] == "display-message":
            return {"#{window_active}": active, "#{session_id}": "$4"}[args[-1]] + "\n"
        if args[0] == "list-panes":
            assert args[2] == "$4:"
            return shown
        return ""
    return tmux


def test_the_session_shows_the_agent_window_when_its_shown_window_is_an_idle_shell(monkeypatch) -> None:
    calls: list[tuple[str, ...]] = []
    monkeypatch.setattr(agent_restore, "_tmux", _fake_tmux("0", "bash\n", calls))
    tmux_show_agent("%17")
    assert calls[-1] == ("select-window", "-t", "%17")


def test_a_window_where_something_runs_stays_shown(monkeypatch) -> None:
    calls: list[tuple[str, ...]] = []
    monkeypatch.setattr(agent_restore, "_tmux", _fake_tmux("0", "bash\nvim\n", calls))
    tmux_show_agent("%17")
    assert not any(call[0] == "select-window" for call in calls)


def test_an_agent_window_already_shown_is_left_alone(monkeypatch) -> None:
    calls: list[tuple[str, ...]] = []
    monkeypatch.setattr(agent_restore, "_tmux", _fake_tmux("1", "bash\n", calls))
    tmux_show_agent("%17")
    assert calls == [("display-message", "-p", "-t", "%17", "#{window_active}")]


def test_tmux_failing_never_stops_the_restore(monkeypatch) -> None:
    def broken(*args: str, timeout: float = 5.0) -> str:
        raise RuntimeError("no server")
    monkeypatch.setattr(agent_restore, "_tmux", broken)
    tmux_show_agent("%17")
