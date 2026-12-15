"""The lead pass (jgwill/Miadi#1287).

On 2026-12-14 tmux-resurrect made gaia's 121 sessions from 10:25:06 to 10:28:38 and finished at 10:30:43.
Only then did `tide agents restore` start any agent: episode-587-mia-companion's pane was back at 10:25:16
and its agent came back at 10:31. `tide agents restore --lead`, started beside resurrect, brings back the
duties, the seats a scheduled prompt waits for and the first wave as soon as each pane is back, and the
restore of the post-restore hook skips them.
"""

from __future__ import annotations

import json
import time
from pathlib import Path

from tide_runtime import agent_restore
from tide_runtime.agent_restore import PaneNow, RestoreStep, lead_paths, lead_ready, read_lead, restore_lead
from tide_runtime.pane_drafts import Draft, DraftStore, waiting

from tests.test_returning_tide import CUT, HOUR, LAUNCHERS, PANES, SNAPSHOT, STEERS


class Clock:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.now += seconds


def _stub(monkeypatch) -> None:
    monkeypatch.setattr(agent_restore, "snapshot_before", lambda path, before, *a, **k: SNAPSHOT)
    monkeypatch.setattr(agent_restore, "interrupted", lambda started: {})
    monkeypatch.setattr(agent_restore, "brief", lambda steps, works, **k: steps)
    monkeypatch.setattr(agent_restore, "seconds_asleep", lambda: 0.0)
    monkeypatch.setattr(agent_restore, "watch_for_limit", lambda done, since, **k: 0)


def _lead(tmp_path: Path, panes_at, *, started: float, clock: Clock, ready=lambda pane, seen, now: True,
          pace: float = 0.0, on_sleep=None, **kwargs) -> tuple[list[str], list[str]]:
    ran: list[str] = []
    said: list[str] = []

    def run(steps, **kw):
        for step in steps:
            step.done = "relaunched"
            ran.append(step.session_id)
        return steps

    def sleep(seconds: float) -> None:
        clock.sleep(seconds)
        if on_sleep is not None:
            on_sleep(clock.now)

    restore_lead(tmp_path, tmp_path / "index.sqlite3", lambda: LAUNCHERS, duties=[], steers_of=lambda before: STEERS,
                 first_wave=2, pace=pace, wait=60, poll=2, panes_of=lambda: panes_at(clock.now), ready=ready,
                 run=run, available=lambda: 64 * 1024**3, server=lambda: ("/tmp/tmux-test/default", started),
                 sleep=sleep, clock=clock, echo=said.append, **kwargs)
    return ran, said


def test_the_lead_comes_back_as_its_panes_come_back_the_scheduled_seat_first(tmp_path: Path, monkeypatch) -> None:
    _stub(monkeypatch)
    started, clock = time.time() - 10, Clock()
    # resurrect makes the panes over time: none at first, the steered ones at 4 s, the companion at 8 s.
    order = {"t3-code-mia-with-ava": 4, "f1-t6-mailing": 4, "episode-580-companion": 8}

    def panes_at(now: float) -> dict:
        return {key: pane for key, pane in PANES.items() if now >= order.get(key[0], 99)}

    ran, said = _lead(tmp_path, panes_at, started=started, clock=clock,
                      scheduled_of=lambda: {"823b9193": CUT + 0.3 * HOUR})
    assert ran == ["ade6a83d", "c06e9b53", "823b9193"]  # each when its pane was back
    assert said[0].startswith("lead pass: 3 come back as soon as their pane is back")
    assert said[0].index("episode-580-companion") < said[0].index("t3-code-mia-with-ava")  # the plan's order
    assert [entry["session_id"] for entry in read_lead(tmp_path, started)] == ran
    record, _ = lead_paths(tmp_path, started)
    assert json.loads(record.read_text())["finished_at"]


def test_unsent_words_are_back_in_the_box_as_soon_as_their_agent_is(tmp_path: Path, monkeypatch) -> None:
    """2026-12-15: episode-587's agent was back at 04:00 and its unsent words were tried at 04:13, after the
    whole restore, when its person was already writing in the box."""
    _stub(monkeypatch)
    started, clock = time.time() - 10, Clock()
    draft = lambda id, sid: Draft(id=id, text="half a question", state="parked", server_started=started - 900,  # noqa: E731
                                  pane_id="%1", session="s", window=0, pane=0, cwd="/w", in_view=False, opened_at=1.0,
                                  changed_at=1.0, seen_at=1.0, box="claude", agent_session_id=sid)
    store = DraftStore(tmp_path)
    with store.locked() as drafts:
        drafts += [draft("mine", "ade6a83d"), draft("other", "not-in-the-lead")]
    tried: list[tuple[float, list[str]]] = []

    def boxes(store_, started_, due, *, wait, trust):
        tried.append((clock.now, [d.id for d in due]))
        done = "typed: agent draft" if clock.now >= 6 else agent_restore.AGENT_NOT_BACK  # it draws its box at 6 s
        return [RestoreStep(action="agent-draft", session="s", window=0, pane=0, session_id=d.id, name="claude",
                            state="parked", command=d.text, kind="draft", done=done) for d in due]

    ran, said = _lead(tmp_path, lambda now: dict(PANES), started=started, clock=clock, type_boxes=boxes)
    assert ran == ["ade6a83d", "c06e9b53"]
    assert {tuple(ids) for _, ids in tried} == {("mine",)}  # the other is the full restore's
    assert tried[-1][0] == 6 and clock.now == 6  # nothing waits once the words are back
    assert any(line.startswith("typed: agent draft") for line in said)


def test_a_box_that_never_shows_does_not_hold_the_lead(tmp_path: Path, monkeypatch) -> None:
    _stub(monkeypatch)
    started, clock = time.time() - 10, Clock()
    store = DraftStore(tmp_path)
    with store.locked() as drafts:
        drafts.append(Draft(id="mine", text="q", state="parked", server_started=started - 900, pane_id="%1", session="s",
                            window=0, pane=0, cwd="/w", in_view=False, opened_at=1.0, changed_at=1.0, seen_at=1.0,
                            box="claude", agent_session_id="ade6a83d"))
    never = lambda store_, started_, due, **k: [RestoreStep(  # noqa: E731
        action="agent-draft", session="s", window=0, pane=0, session_id=d.id, name="claude", state="parked",
        command=d.text, kind="draft", done=agent_restore.AGENT_NOT_BACK) for d in due]
    _lead(tmp_path, lambda now: dict(PANES), started=started, clock=clock, type_boxes=never)
    assert clock.now <= agent_restore.FIRST_WAVE_BOX_WAIT + 4
    assert [d.id for d in waiting(store, started)] == ["mine"]  # left to the full restore


def test_a_pane_not_ready_is_waited_for_and_the_pace_holds(tmp_path: Path, monkeypatch) -> None:
    _stub(monkeypatch)
    started, clock = time.time() - 10, Clock()
    ran, _ = _lead(tmp_path, lambda now: dict(PANES), started=started, clock=clock, pace=10,
                   ready=lambda pane, seen, now: now >= 6)
    assert ran == ["ade6a83d", "c06e9b53"]
    assert clock.now >= 16  # the second waited the pace after the first


def test_the_lead_stops_when_the_full_restore_begins(tmp_path: Path, monkeypatch) -> None:
    _stub(monkeypatch)
    started, clock = time.time() - 10, Clock()
    marker = tmp_path / "restore" / f"agents-{int(started)}.done"

    def begin(now: float) -> None:
        if now >= 4:
            marker.parent.mkdir(parents=True, exist_ok=True)
            marker.write_text("x")

    ran, said = _lead(tmp_path, lambda now: {}, started=started, clock=clock, on_sleep=begin)
    assert ran == [] and clock.now < 10
    assert said[-1] == "lead pass: 0 relaunched; left to the restore: t3-code-mia-with-ava, f1-t6-mailing"


def test_the_lead_runs_once_per_tmux_server_and_never_after_the_restore_began(tmp_path: Path, monkeypatch) -> None:
    _stub(monkeypatch)
    started, clock = time.time() - 10, Clock()
    _lead(tmp_path, lambda now: dict(PANES), started=started, clock=clock)
    ran, said = _lead(tmp_path, lambda now: dict(PANES), started=started, clock=clock)
    assert ran == [] and said == ["lead pass: already run for this tmux server"]
    later = time.time() - 5
    (tmp_path / "restore" / f"agents-{int(later)}.done").write_text("x")
    ran, said = _lead(tmp_path, lambda now: dict(PANES), started=later, clock=clock)
    assert ran == [] and said == ["lead pass: the restore of this tmux server has begun; nothing to lead"]


def test_a_pane_is_ready_once_its_shell_waits_at_an_empty_prompt() -> None:
    pane = PaneNow("s", 0, 0, "%1", "bash", "/w", pane_pid=42)
    idle: dict[str, float] = {}

    def ready(now: float, prompt=True, waiting=True, of=pane) -> bool:
        return lead_ready(of, idle, now, prompt_of=lambda pane_id: prompt, waiting_of=lambda pid: waiting)

    assert not ready(0)  # first seen waiting: it has to hold
    assert ready(2)
    assert not ready(3, prompt=False)  # text at the prompt
    assert ready(4, prompt=None)  # a prompt tide cannot read, from a shell that waits
    assert not ready(5, waiting=False) and not ready(6)  # still in its startup files: the wait starts over
    assert ready(8)
    assert not ready(9, of=PaneNow("s", 0, 0, "%1", "sh", "/w", pane_pid=42))
    assert not ready(9, of=PaneNow("s", 0, 0, "%2", "cat", "/w", pane_pid=43))


def test_the_full_restore_skips_what_the_lead_relaunched_and_keeps_the_first_wave_whole(tmp_path: Path,
                                                                                       monkeypatch) -> None:
    started = CUT + 60
    monkeypatch.setattr(agent_restore, "tmux_server", lambda: ("/tmp/tmux-test/default", started))
    monkeypatch.setattr(agent_restore, "current_panes", lambda: dict(PANES))
    monkeypatch.setattr(agent_restore, "snapshot_before", lambda path, before, *a, **k: SNAPSHOT)
    monkeypatch.setattr(agent_restore, "resurrect_last_save", lambda: None)
    monkeypatch.setattr(agent_restore, "interrupted", lambda started: {})
    monkeypatch.setattr(agent_restore, "memory_available", lambda: 64 * 1024**3)
    monkeypatch.setattr(agent_restore, "waiting", lambda store, started: [])
    monkeypatch.setattr(agent_restore, "brief", lambda steps, works, **k: steps)
    monkeypatch.setattr(agent_restore, "agents_now", lambda started, **kwargs: [])
    record, _ = lead_paths(tmp_path, started)
    record.parent.mkdir(parents=True)
    record.write_text(json.dumps({"relaunched": [
        {"session_id": "ade6a83d", "session": "t3-code-mia-with-ava", "window": 0, "pane": 0, "pane_id": "%9",
         "wave": "first"}]}))
    said: list[str] = []
    agent_restore.restore(tmp_path, tmp_path / "index.sqlite3", lambda: LAUNCHERS, dry_run=True, duties=[],
                          steers_of=lambda before: STEERS, first_wave=2, cold_days=0, echo=said.append,
                          scheduled_of=lambda: {})
    steps = {step["session_id"]: step for step in map(json.loads, (line for line in said if line.startswith("{")))}
    assert steps["ade6a83d"]["action"] == "skip" and "lead pass" in steps["ade6a83d"]["reason"]
    assert [sid for sid, step in steps.items() if step["wave"] == "first"] == ["c06e9b53"]  # 2 in all, not 3
    assert said[0] == "1 came back in the lead pass, as soon as their pane was back: t3-code-mia-with-ava:0.0"
    lead = agent_restore.pending_terminals(SNAPSHOT, [agent_restore.RestoreStep(
        action="skip", session="t3-code-mia-with-ava", window=0, pane=0, session_id="ade6a83d", name="",
        state="running", command="claude", pane_id="%9", reason=steps["ade6a83d"]["reason"], done="skipped")], CUT)
    assert lead == []  # not kept for the next restore as an agent its pane blocked
