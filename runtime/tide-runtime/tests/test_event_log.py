# Ref: jgwill/Miadi#265
"""Tests for the Focus Pane event log — per-pane, newest-first, bounded ring.

Plain pytest, no Textual, no live herdr. The log is the pure-Python trail the
Focus Pane renders for a selected pane.
"""

from __future__ import annotations

from datetime import datetime, timezone

from tide_runtime.herdr import HerdrAgent
from tide_runtime.tui.event_log import EventLog, EventLogEntry
from tide_runtime.tui.presence_engine import Transition


def _agent(status: str = "blocked", pane_id: str = "w1:p1") -> HerdrAgent:
    return HerdrAgent(
        agent="claude",
        agent_status=status,
        workspace_id="w1",
        tab_id="w1:t1",
        pane_id=pane_id,
        cwd="/x",
        focused=False,
        terminal_id=None,
        label=None,
    )


# --- record ------------------------------------------------------------------


def test_record_returns_entry_with_tz_aware_default_clock() -> None:
    log = EventLog()
    entry = log.record("w1:p1", "working")
    assert isinstance(entry, EventLogEntry)
    assert entry.pane_id == "w1:p1"
    assert entry.kind == "working"
    assert entry.detail == ""
    # default clock is tz-aware UTC
    assert entry.ts.tzinfo is not None


def test_events_newest_first() -> None:
    log = EventLog()
    log.record("w1:p1", "idle")
    log.record("w1:p1", "working")
    log.record("w1:p1", "blocked")
    assert [e.kind for e in log.events("w1:p1")] == ["blocked", "working", "idle"]


def test_events_limit_takes_newest() -> None:
    log = EventLog()
    for i in range(20):
        log.record("w1:p1", "working", detail=str(i))
    got = log.events("w1:p1", limit=5)
    assert [e.detail for e in got] == ["19", "18", "17", "16", "15"]


def test_per_pane_isolation() -> None:
    log = EventLog()
    log.record("w1:pA", "blocked")
    log.record("w1:pB", "done")
    assert [e.kind for e in log.events("w1:pA")] == ["blocked"]
    assert [e.kind for e in log.events("w1:pB")] == ["done"]


def test_ring_cap_drops_oldest_per_pane() -> None:
    log = EventLog(cap=3)
    for i in range(5):
        log.record("w1:p1", "working", detail=str(i))
    # only the last 3 survive, newest-first
    assert [e.detail for e in log.events("w1:p1", limit=10)] == ["4", "3", "2"]


def test_unknown_pane_returns_empty() -> None:
    log = EventLog()
    assert log.events("never-seen") == []


def test_forget_drops_pane() -> None:
    log = EventLog()
    log.record("w1:p1", "done")
    log.forget("w1:p1")
    assert log.events("w1:p1") == []
    # forgetting an unknown pane is a no-op, never an error
    log.forget("nope")


# --- record_transition -------------------------------------------------------


def test_record_transition_maps_kind_from_to_status() -> None:
    log = EventLog()
    entry = log.record_transition(Transition("w1:p1", "done", _agent("done")))
    assert entry.kind == "done"
    assert entry.detail == ""


def test_record_transition_blocked_gets_human_input_detail() -> None:
    log = EventLog()
    entry = log.record_transition(Transition("w1:p1", "blocked", _agent("blocked")))
    assert entry.kind == "blocked"
    assert entry.detail == "human_input_required (blocked)"


def test_record_transition_lands_in_events() -> None:
    log = EventLog()
    log.record_transition(Transition("w1:pB", "working", _agent("working", "w1:pB")))
    log.record_transition(Transition("w1:pB", "blocked", _agent("blocked", "w1:pB")))
    kinds = [e.kind for e in log.events("w1:pB")]
    assert kinds == ["blocked", "working"]


# --- injected clock ----------------------------------------------------------


def test_injected_clock_pins_timestamps() -> None:
    fixed = datetime(2026, 7, 21, 12, 0, 0, tzinfo=timezone.utc)
    log = EventLog(clock=lambda: fixed)
    entry = log.record("w1:p1", "idle")
    assert entry.ts == fixed


def test_explicit_ts_overrides_clock() -> None:
    fixed = datetime(2026, 7, 21, 12, 0, 0, tzinfo=timezone.utc)
    stamp = datetime(2000, 1, 1, tzinfo=timezone.utc)
    log = EventLog(clock=lambda: fixed)
    entry = log.record("w1:p1", "idle", ts=stamp)
    assert entry.ts == stamp
