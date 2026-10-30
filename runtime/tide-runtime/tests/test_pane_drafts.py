# Ref: jgwill/Miadi#691, jgwill/gaia#90
"""The unsent line at a shell prompt: read from the screen, kept, typed back after a restore."""

from __future__ import annotations

import hashlib
import json
import stat

from tide_runtime.agent_restore import PaneNow, execute, plan_drafts, shown
from tide_runtime.pane_drafts import (DraftStore, PaneView, draft_from_screen, mark_restored, observe,
                                      prompt_pattern, ran_on_screen, team_target, wait_for_prompt,
                                      waiting)

PROMPT = prompt_pattern()
P = "(base) mia@gaia:/a/src/Miadi-18$ "
MCTGO = " mctgo T5 t5-tide-multi-user-support-registration-in miadi-factory-$(tlid min) '@packages/tide @app/tide/"
STARTED = 1793000000.0


def _view(pane_id: str = "%1", command: str = "bash", in_view: bool = True, session: str = "mctgo-2610300833") -> PaneView:
    return PaneView(session, 0, 0, pane_id, command, "/a/src/Miadi-18", in_view)


def _observe(store: DraftStore, screens: dict[str, str], panes: dict[str, PaneView], now: float, **kw) -> list[dict]:
    return observe(store, server_started=kw.pop("started", STARTED), panes=panes,
                   read_screen=lambda pane_id, lines: screens[pane_id], now=now, prompt=PROMPT, **kw)


def test_the_draft_is_the_text_after_the_last_prompt() -> None:
    screen = f"banner\n{P}ls\nfile\n{P}{MCTGO}\n\n\n"
    assert draft_from_screen(screen, PROMPT) == MCTGO


def test_an_empty_prompt_is_an_empty_draft_and_output_after_a_prompt_is_no_prompt() -> None:
    assert draft_from_screen(f"{P}ls\nfile\n{P}\n", PROMPT) == ""
    assert draft_from_screen(f"{P}sleep 9\nstill running\n", PROMPT) is None
    assert draft_from_screen("no prompt here\n", PROMPT) is None


def test_continuation_lines_from_an_open_quote_join_the_draft() -> None:
    screen = f"{P}mctgo T1 t1-x 'first line\n> second line\n> \n"
    assert draft_from_screen(screen, PROMPT) == "mctgo T1 t1-x 'first line\nsecond line\n"


def test_a_root_prompt_and_a_plain_one_match() -> None:
    assert draft_from_screen("root@gaia:/etc# vi hosts\n", PROMPT) == "vi hosts"
    assert draft_from_screen("jgi@hu:~$ git push\n", PROMPT) == "git push"


def test_mctgo_names_its_team_and_session_past_its_options() -> None:
    assert team_target(MCTGO) == {"command": "mctgo", "team": "T5",
                                  "session": "t5-tide-multi-user-support-registration-in"}
    assert team_target("mctgo -a --mission p.v2 --authorized-by G T1 t1-x 'go'")["session"] == "t1-x"
    assert team_target("git status") is None


def test_a_draft_opens_typing_then_parks_when_idle_or_out_of_view(tmp_path) -> None:
    store = DraftStore(tmp_path, instance="gaia")
    screens = {"%1": f"{P}{MCTGO}\n"}
    events = _observe(store, screens, {"%1": _view()}, now=1000.0)
    assert [e["event_type"] for e in events] == ["tide.draft.opened"]
    (draft,) = store.read()
    assert draft.state == "typing" and draft.text == MCTGO and draft.kind == "mctgo"

    screens["%1"] = f"{P}{MCTGO} more\n"
    assert _observe(store, screens, {"%1": _view()}, now=1060.0) == []
    events = _observe(store, screens, {"%1": _view()}, now=1200.0)
    assert [(e["event_type"], e["payload"]["reason"]) for e in events] == [("tide.draft.parked", "idle")]

    screens["%1"] = f"{P}{MCTGO} more words\n"
    assert [e["event_type"] for e in _observe(store, screens, {"%1": _view()}, now=1210.0)] == ["tide.draft.resumed"]
    events = _observe(store, screens, {"%1": _view(in_view=False)}, now=1220.0)
    assert [(e["event_type"], e["payload"]["reason"]) for e in events] == [("tide.draft.parked", "out of view")]


def test_events_carry_labels_and_never_the_words(tmp_path) -> None:
    store = DraftStore(tmp_path, instance="gaia")
    (event,) = _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1000.0)
    line = (tmp_path / "drafts" / "events.jsonl").read_text()
    assert "tlid" not in line and "@packages" not in line
    assert event["privacy"] == {"classification": "internal", "content_included": False}
    assert event["source"]["kind"] == "terminal" and event["actor"]["kind"] == "local-user"
    assert event["payload"]["target_team"] == "T5" and event["payload"]["chars"] == len(MCTGO)
    assert event["subject"]["id"] == event["correlation_id"]
    for name in ("drafts.json", "events.jsonl"):
        assert stat.S_IMODE((tmp_path / "drafts" / name).stat().st_mode) == 0o600


def test_enter_closes_the_draft_as_sent_and_erasing_it_as_cleared(tmp_path) -> None:
    store = DraftStore(tmp_path)
    _observe(store, {"%1": f"{P}echo hi\n", "%2": f"{P}rm -rf build\n"}, {"%1": _view("%1"), "%2": _view("%2")}, now=1.0)
    events = _observe(store, {"%1": f"{P}echo hi\nhi\n{P}\n", "%2": f"{P}\n"},
                      {"%1": _view("%1"), "%2": _view("%2")}, now=2.0)
    assert sorted(e["event_type"] for e in events) == ["tide.draft.cleared", "tide.draft.sent"]
    assert waiting(store, STARTED + 1) == []


def test_a_program_in_the_pane_means_the_draft_was_sent_and_a_closed_pane_abandons_it(tmp_path) -> None:
    store = DraftStore(tmp_path)
    _observe(store, {"%1": f"{P}mct new T1 x\n", "%2": f"{P}draft\n"}, {"%1": _view("%1"), "%2": _view("%2")}, now=1.0)
    events = _observe(store, {}, {"%1": _view("%1", command="node")}, now=2.0)
    assert sorted((e["event_type"], e["payload"].get("reason")) for e in events) == [
        ("tide.draft.abandoned", "its pane closed"), ("tide.draft.sent", "the pane runs node")]


def test_drafts_of_an_earlier_server_wait_untouched_for_the_restore(tmp_path) -> None:
    store = DraftStore(tmp_path)
    _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1.0)
    later = STARTED + 500
    # After the reboot the pane at that address shows an empty prompt: the old draft is not closed.
    assert _observe(store, {"%9": f"{P}\n"}, {"%9": _view("%9")}, now=2.0, started=later) == []
    (draft,) = waiting(store, later)
    events = mark_restored(store, [(draft.id, "%9", "mctgo-2610300833", 0, 0)], later, now=3.0)
    assert events[0]["event_type"] == "tide.draft.restored" and events[0]["subject"]["id"] == f"draft:{draft.id}"
    assert waiting(store, later) == []
    (moved,) = store.read()
    assert (moved.id, moved.pane_id, moved.server_started, moved.restores) == (draft.id, "%9", later, 1)


def test_the_restore_types_drafts_without_enter_and_never_logs_their_words(tmp_path) -> None:
    store = DraftStore(tmp_path)
    panes_before = {"%1": _view("%1", session="here"), "%2": _view("%2", session="gone"),
                    "%3": PaneView("gone", 1, 0, "%3", "bash", "/w", True), "%4": _view("%4", session="busy")}
    _observe(store, {p: f"{P}draft {p}\n" for p in panes_before}, panes_before, now=1.0)
    drafts = waiting(store, STARTED + 1)
    panes_now = {("here", 0, 0): PaneNow("here", 0, 0, "%11", "bash", "/w"),
                 ("busy", 0, 0): PaneNow("busy", 0, 0, "%14", "claude", "/w")}
    steps = {s.command: s for s in plan_drafts(drafts, panes_now)}
    assert steps["draft %1"].pane_id == "%11"
    assert {steps["draft %2"].create, steps["draft %3"].create} == {"session", "window"}
    assert steps["draft %4"].action == "skip"
    assert "draft %1" not in json.dumps(shown(steps["draft %1"]))

    sent: list[tuple[str, str, bool]] = []
    done = execute([steps["draft %1"]], send=lambda pane, text, enter: sent.append((pane, text, enter)),
                   current_command=lambda pane: "bash", prompt_ready=lambda pane: True, sleep=lambda s: None)
    assert sent == [("%11", "draft %1", False)] and done[0].done == "typed: draft"


def test_typing_waits_for_an_empty_prompt_past_the_saved_screen() -> None:
    screens = iter([f"{P}{MCTGO}\n", "banner\n", f"{P}{MCTGO}\nbanner\n{P}\n"])
    ticks = iter(range(100))
    assert wait_for_prompt("%1", read_screen=lambda pane, lines: next(screens), prompt=PROMPT,
                           sleep=lambda s: None, clock=lambda: next(ticks))
    assert not wait_for_prompt("%1", timeout=3, read_screen=lambda pane, lines: "banner\n", prompt=PROMPT,
                               sleep=lambda s: None, clock=lambda: next(ticks))


def test_the_digest_is_keyed_with_a_secret_of_this_host(tmp_path) -> None:
    store = DraftStore(tmp_path)
    assert store.digest("mctgo T1 x") == DraftStore(tmp_path).digest("mctgo T1 x")
    assert store.digest("mctgo T1 x") != hashlib.sha256(b"mctgo T1 x").hexdigest()[:16]
    assert store.digest("mctgo T1 x") != DraftStore(tmp_path / "other").digest("mctgo T1 x")
    assert stat.S_IMODE((tmp_path / "drafts" / ".key").stat().st_mode) == 0o600


def test_a_sent_mctgo_draft_is_started_once_its_session_runs_an_agent(tmp_path) -> None:
    store = DraftStore(tmp_path)
    _observe(store, {"%1": f"{P}{MCTGO}'\n"}, {"%1": _view()}, now=1.0)
    (sent,) = _observe(store, {}, {"%1": _view(command="node")}, now=2.0, agent_for=lambda view: None)
    target = "t5-tide-multi-user-support-registration-in"
    seat = PaneView(target, 0, 0, "%7", "claude", "/w", False, pane_pid=42)
    agents = {"%7": {"kind": "claude", "state": "running", "session_id": "abc-123"}}
    panes = {"%1": _view(), "%7": seat}
    screens = {"%1": f"{P}\n", "%7": f"{P}\n"}
    assert _observe(store, screens, {"%1": _view(), "%7": PaneView(target, 0, 0, "%7", "bash", "/w", False)},
                    now=3.0, agent_for=lambda view: None) == []
    (started,) = _observe(store, screens, panes, now=4.0, agent_for=lambda view: agents.get(view.pane_id))
    assert started["event_type"] == "tide.draft.started"
    assert started["causation_id"] == sent["id"] and started["payload"]["session_id"] == "abc-123"
    assert started["subject"] == sent["subject"]
    assert _observe(store, screens, panes, now=5.0, agent_for=lambda view: agents.get(view.pane_id)) == []
