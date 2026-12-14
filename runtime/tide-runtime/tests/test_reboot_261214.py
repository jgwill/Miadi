"""The reboot of 2026-12-14 06:50 on gaia (jgwill/Miadi#1285).

jgi's draft of Dec 13 was skipped by the restore because the pane's login shell still ran its startup
(flatpak) at load 60, and the observer opened it a second time from the screen tmux restored, appended
the shell's warnings and banner to it, and called it sent when the shell cleared the screen. And 27 idle
agents relaunched as soon as the first wave had, while a seat cut off mid-turn was finishing its turn.
"""

from __future__ import annotations

from tide_runtime.agent_restore import (PaneNow, RestoreStep, execute, plan_drafts, run_steps, steered_first,
                                        working)
from tide_runtime.pane_drafts import Draft, DraftStore, PaneView, from_saved_screen, observe, prompt_pattern, waiting

PROMPT = prompt_pattern()
P = "(Miadi-46) jgi@gaia:/a/src/Miadi-18$ "
DRAFT = 'mctgo T8 t8-miette-plan-insight-tide-quotas-and-relation-2612130958 "interpret the plan in'
BANNER = "warning: could not open directory 'sessions/': Permission denied\n  `'---'   `--'  `\"\n"
STARTED = 1797230885.0
LATER = 1797249184.0
SESSION = "mctgo-2612130958-t8-miette-plan-insight-tide-quotas-and-relation-2612130958"


def _view(pane_id: str, command: str = "bash") -> PaneView:
    return PaneView(SESSION, 0, 0, pane_id, command, "/a/src/Miadi-18", False)


def _observe(store: DraftStore, screen: str, pane_id: str, now: float, started: float) -> list[dict]:
    return observe(store, server_started=started, panes={pane_id: _view(pane_id)},
                   read_screen=lambda pane, lines: screen, now=now, prompt=PROMPT,
                   session_id_of=lambda view: "")


def test_the_screen_tmux_restored_is_not_a_new_draft_nor_one_that_was_sent(tmp_path) -> None:
    store = DraftStore(tmp_path)
    _observe(store, f"{P}{DRAFT}\n", "%1", now=1.0, started=STARTED)
    (carried,) = waiting(store, LATER)
    # 06:53: the restored screen shows the old prompt and the draft; 06:55: the new shell prints below it.
    assert _observe(store, f"{P}{DRAFT}\n", "%12", now=2.0, started=LATER) == []
    assert _observe(store, f"{P}{DRAFT}\n{BANNER}", "%12", now=3.0, started=LATER) == []
    # 06:58: the shell clears the screen; nothing was opened, so nothing is called sent.
    assert _observe(store, f"{P}\n", "%12", now=4.0, started=LATER) == []
    assert [d.id for d in waiting(store, LATER)] == [carried.id]
    # A person typing something else at that prompt is a draft.
    events = _observe(store, f"{P}ls -la\n", "%12", now=5.0, started=LATER)
    assert [e["event_type"] for e in events][:1] == ["tide.draft.opened"]


def test_from_saved_screen_reads_the_old_draft_with_what_the_shell_printed_below_it() -> None:
    assert from_saved_screen(DRAFT, DRAFT)
    assert from_saved_screen(f"{DRAFT}\n{BANNER}", DRAFT + "  ")
    assert not from_saved_screen("ls -la", DRAFT)
    assert not from_saved_screen(DRAFT, "")


def test_a_draft_waits_for_a_shell_still_starting_and_skips_an_agent() -> None:
    panes = {(SESSION, 0, 0): PaneNow(SESSION, 0, 0, "%12", "flatpak", "/w"),
             ("busy", 0, 0): PaneNow("busy", 0, 0, "%14", "claude", "/w")}
    starting = Draft(id="7a400ad91a2e", text=DRAFT, state="parked", server_started=STARTED, pane_id="%1",
                     session=SESSION, window=0, pane=0, cwd="/w", in_view=False, opened_at=1.0, changed_at=1.0,
                     seen_at=1.0)
    agent = Draft(id="401f8b028cae", text="claude --resume x", state="parked", server_started=STARTED,
                  pane_id="%2", session="busy", window=0, pane=0, cwd="/w", in_view=False, opened_at=1.0,
                  changed_at=1.0, seen_at=1.0)
    steps = {s.session_id: s for s in plan_drafts([starting, agent], panes)}
    assert steps["7a400ad91a2e"].action == "draft" and steps["7a400ad91a2e"].pane_id == "%12"
    assert steps["401f8b028cae"].action == "skip" and steps["401f8b028cae"].reason == "the pane runs claude"

    commands = iter(["flatpak", "flatpak", "flatpak", "bash"])
    ticks = iter(range(1000))
    sent: list[tuple[str, str]] = []
    done = execute([steps["7a400ad91a2e"]], settle=0, paste=lambda pane, text: sent.append((pane, text)),
                   current_command=lambda pane: next(commands), prompt_ready=lambda pane: True,
                   sleep=lambda s: None, clock=lambda: next(ticks))
    assert sent == [("%12", DRAFT)] and done[0].done == "typed: draft"

    # A pane that never comes back to a shell is left once the shared wait is over.
    ticks = iter(range(0, 10000, 50))
    left = execute([plan_drafts([starting], panes)[0]], settle=0, paste=lambda pane, text: sent.append((pane, text)),
                   current_command=lambda pane: "flatpak", prompt_ready=lambda pane: True,
                   sleep=lambda s: None, clock=lambda: next(ticks))
    assert left[0].done == "skipped: the pane runs flatpak" and len(sent) == 1


def _step(sid: str, *, status: str = "idle", wave: str = "", briefing: str = "", steered: float = 0.0) -> RestoreStep:
    step = RestoreStep(action="relaunch", session=f"s-{sid}", window=0, pane=0, session_id=sid, name=sid,
                       state="running", command=f"claude --resume {sid}", kind="claude")
    step.status, step.wave, step.briefing, step.steered_at = status, wave, briefing, steered
    return step


def test_working_is_a_duty_a_session_cut_off_or_one_busy_at_the_snapshot() -> None:
    assert working(_step("a", wave="duty"))
    assert working(_step("b", briefing="You were cut off while ..."))
    assert working(_step("c", status="busy")) and working(_step("d", status="shell"))
    assert not working(_step("e")) and not working(_step("f", briefing="/plan"))
    held = _step("g")
    held.held = "You were cut off ..."
    assert working(held)


def test_in_the_first_wave_the_ones_working_start_first() -> None:
    steps = [_step("idle-recent", wave="first", steered=200.0), _step("cut", wave="first", status="busy", steered=100.0)]
    assert [s.session_id for s in steered_first(steps)] == ["cut", "idle-recent"]


def test_idle_agents_wait_once_the_working_ones_started(tmp_path) -> None:
    lead = _step("lead", wave="first", steered=100.0)
    busy = _step("busy", status="busy")
    idle1, idle2 = _step("idle1"), _step("idle2")
    parts: list[list[str]] = []
    slept: list[float] = []
    echoed: list[str] = []

    def run_part(part: list[RestoreStep]) -> list[RestoreStep]:
        parts.append([s.session_id for s in part])
        for step in part:
            step.done = "relaunched"
        return part

    run_steps([lead, idle1, busy, idle2], tmp_path, DraftStore(tmp_path), LATER, echo=echoed.append,
              idle_delay=300.0, sleep=slept.append, run_part=run_part)
    assert parts == [["lead"], ["busy"], ["idle1", "idle2"]]
    assert slept == [300.0]
    assert echoed[0].startswith("2 agents idle at the cut wait 300 s, so the 1 that were working")


def test_no_wait_when_none_was_working_or_the_delay_is_zero(tmp_path) -> None:
    for steps, delay in (([_step("lead", wave="first"), _step("idle1")], 300.0),
                         ([_step("busy", status="busy"), _step("idle1")], 0.0)):
        slept: list[float] = []
        run_steps(steps, tmp_path, DraftStore(tmp_path), LATER, echo=lambda line: None, idle_delay=delay,
                  sleep=slept.append, run_part=lambda part: [setattr(s, "done", "relaunched") or s for s in part])
        assert slept == []
