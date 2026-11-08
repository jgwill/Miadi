# Ref: jgwill/Miadi#265
"""Tests for the Presence Rail engine — poll+diff, ack, tally, claim queue.

Mirrors tests/test_herdr.py style: plain pytest, HerdrAgent lists built directly,
no live herdr and no Textual. The engine is the pure-Python state layer under the
Tide Studio Presence Rail.
"""

from __future__ import annotations

from tide_runtime.herdr import HerdrAgent
from tide_runtime.tui.presence_engine import (
    DIRECTION_HUE,
    STATUS_COLOR,
    STATUS_GLYPH,
    PresenceEngine,
    Transition,
    color_for,
    glyph_for,
    hue_for_direction,
)


def _agent(status: str, pane_id: str | None = "w1:p1", name: str = "claude") -> HerdrAgent:
    return HerdrAgent(
        agent=name,
        agent_status=status,
        workspace_id="w1",
        tab_id="w1:t1",
        pane_id=pane_id,
        cwd="/x",
        focused=False,
        terminal_id=None,
        label=None,
    )


# --- helpers -----------------------------------------------------------------


def test_glyph_for_known_and_default() -> None:
    assert glyph_for("blocked") == "◆"
    assert glyph_for("done") == "●"
    assert glyph_for("working") == "◓"
    assert glyph_for("idle") == "◦"
    assert glyph_for("unknown") == "∅"
    assert glyph_for("wat") == "∅"
    assert STATUS_GLYPH["done"] == "●"


def test_color_for_known_and_default() -> None:
    assert color_for("blocked") == "#d8452f"
    assert color_for("done") == STATUS_COLOR["done"]
    assert color_for("wat") == STATUS_COLOR["unknown"]


def test_hue_for_direction() -> None:
    assert hue_for_direction("east") == "#e8a02d"
    assert hue_for_direction("center") == DIRECTION_HUE["center"]
    assert hue_for_direction(None) is None
    assert hue_for_direction("") is None
    assert hue_for_direction("nowhere") is None


# --- poll / diff -------------------------------------------------------------


def test_first_poll_working_emits_nothing() -> None:
    # No prior state to transition from — non-done panes are silent on first poll.
    engine = PresenceEngine()
    transitions = engine.poll([_agent("working")])
    assert transitions == []


def test_first_poll_done_emits_transition() -> None:
    # prev is None (!= "done"), so a done pane fires on the very first poll.
    engine = PresenceEngine()
    transitions = engine.poll([_agent("done")])
    assert len(transitions) == 1
    assert transitions[0] == Transition("w1:p1", "done", _agent("done"))
    assert transitions[0].to_status == "done"


def test_idle_working_blocked_done_progression() -> None:
    engine = PresenceEngine()

    assert engine.poll([_agent("idle")]) == []  # first poll, silent

    t = engine.poll([_agent("working")])
    assert [(x.pane_id, x.to_status) for x in t] == [("w1:p1", "working")]

    t = engine.poll([_agent("blocked")])
    assert [(x.pane_id, x.to_status) for x in t] == [("w1:p1", "blocked")]

    t = engine.poll([_agent("done")])
    assert [(x.pane_id, x.to_status) for x in t] == [("w1:p1", "done")]


def test_steady_done_does_not_reemit() -> None:
    # herdr 0.7.0 keeps reporting done; poll+diff must fire it exactly once.
    engine = PresenceEngine()
    assert len(engine.poll([_agent("done")])) == 1
    assert engine.poll([_agent("done")]) == []
    assert engine.poll([_agent("done")]) == []
    # still an unlooked badge the whole time
    assert engine.tally([_agent("done")]) == (0, 1)


def test_transition_carries_agent() -> None:
    engine = PresenceEngine()
    engine.poll([_agent("idle")])
    agent = _agent("blocked")
    t = engine.poll([agent])
    assert t[0].agent is agent


# --- pane_id collision -------------------------------------------------------


def test_pane_id_collision_tracked_independently() -> None:
    # Two rows both agent:"claude" on different panes must not share state.
    a = _agent("done", pane_id="w1:pA", name="claude")
    b = _agent("working", pane_id="w1:pB", name="claude")
    engine = PresenceEngine()

    t = engine.poll([a, b])
    # pane A fires done on first poll; pane B (working) stays silent
    assert [(x.pane_id, x.to_status) for x in t] == [("w1:pA", "done")]

    # ack only pane A; pane B untouched
    assert engine.acknowledge("w1:pA") is True
    assert engine.effective_status(a) == "idle"
    assert engine.effective_status(b) == "working"

    # now pane B finishes → its own fresh done episode
    t = engine.poll([a, _agent("done", pane_id="w1:pB", name="claude")])
    assert [(x.pane_id, x.to_status) for x in t] == [("w1:pB", "done")]
    # A stayed acked (steady done), B is now the sole unlooked one
    assert engine.tally([a, _agent("done", pane_id="w1:pB")]) == (0, 1)


# --- acknowledge / effective_status ------------------------------------------


def test_acknowledge_moves_done_to_idle_and_decrements_tally() -> None:
    engine = PresenceEngine()
    done = _agent("done")
    engine.poll([done])
    assert engine.tally([done]) == (0, 1)

    assert engine.acknowledge("w1:p1") is True
    assert engine.effective_status(done) == "idle"
    assert engine.tally([done]) == (0, 0)


def test_acknowledge_returns_false_when_not_unlooked() -> None:
    engine = PresenceEngine()
    # never seen / not done
    assert engine.acknowledge("w1:p1") is False
    engine.poll([_agent("working")])
    assert engine.acknowledge("w1:p1") is False
    # double-ack: second time it's no longer unlooked
    engine.poll([_agent("done")])
    assert engine.acknowledge("w1:p1") is True
    assert engine.acknowledge("w1:p1") is False


def test_effective_status_only_rewrites_acked_done() -> None:
    engine = PresenceEngine()
    engine.poll([_agent("done")])
    engine.acknowledge("w1:p1")
    # acked pane still raw-done → reads idle
    assert engine.effective_status(_agent("done")) == "idle"
    # but if the same acked pane's raw status is anything else, no rewrite
    assert engine.effective_status(_agent("working")) == "working"


def test_acked_done_that_leaves_and_returns_rebadges() -> None:
    engine = PresenceEngine()
    engine.poll([_agent("done")])
    engine.acknowledge("w1:p1")
    assert engine.effective_status(_agent("done")) == "idle"

    # leaves done → working: emits, drops the ack memory
    t = engine.poll([_agent("working")])
    assert [(x.pane_id, x.to_status) for x in t] == [("w1:p1", "working")]

    # returns to done → a NEW episode, unlooked again
    t = engine.poll([_agent("done")])
    assert [(x.pane_id, x.to_status) for x in t] == [("w1:p1", "done")]
    assert engine.effective_status(_agent("done")) == "done"
    assert engine.tally([_agent("done")]) == (0, 1)


# --- purge on disappearance --------------------------------------------------


def test_disappeared_pane_is_purged() -> None:
    engine = PresenceEngine()
    engine.poll([_agent("done", pane_id="w1:pA"), _agent("working", pane_id="w1:pB")])
    engine.acknowledge("w1:pA")

    # pane A vanishes from the herd
    engine.poll([_agent("working", pane_id="w1:pB")])
    assert "w1:pA" not in engine._prev
    assert "w1:pA" not in engine._unlooked_done
    assert "w1:pA" not in engine._acked_done

    # A reappears as done → treated as a first-sighting fresh episode
    t = engine.poll([_agent("done", pane_id="w1:pA"), _agent("working", pane_id="w1:pB")])
    assert [(x.pane_id, x.to_status) for x in t] == [("w1:pA", "done")]


# --- pane_id None ------------------------------------------------------------


def test_pane_id_none_is_skipped_entirely() -> None:
    engine = PresenceEngine()
    # None-pane agents produce no transitions and no state
    assert engine.poll([_agent("done", pane_id=None), _agent("blocked", pane_id=None)]) == []
    assert engine._prev == {}
    assert engine._unlooked_done == set()
    # and they don't count in tally / claim_queue
    assert engine.tally([_agent("done", pane_id=None), _agent("blocked", pane_id=None)]) == (0, 0)
    assert engine.claim_queue([_agent("blocked", pane_id=None)]) == []


# --- tally -------------------------------------------------------------------


def test_tally_counts_effective_statuses() -> None:
    engine = PresenceEngine()
    agents = [
        _agent("blocked", pane_id="w1:pA"),
        _agent("blocked", pane_id="w1:pB"),
        _agent("done", pane_id="w1:pC"),
        _agent("working", pane_id="w1:pD"),
        _agent("idle", pane_id="w1:pE"),
    ]
    engine.poll(agents)
    assert engine.tally(agents) == (2, 1)

    # acking the done drops the unlooked count
    engine.acknowledge("w1:pC")
    assert engine.tally(agents) == (2, 0)


# --- claim_queue -------------------------------------------------------------


def test_claim_queue_orders_blocked_then_done_unlooked() -> None:
    engine = PresenceEngine()
    agents = [
        _agent("idle", pane_id="w1:pI"),
        _agent("done", pane_id="w1:pD1"),
        _agent("working", pane_id="w1:pW"),
        _agent("blocked", pane_id="w1:pB"),
        _agent("done", pane_id="w1:pD2"),
    ]
    engine.poll(agents)
    # blocked first, then done in stable input order; working/idle excluded
    assert engine.claim_queue(agents) == ["w1:pB", "w1:pD1", "w1:pD2"]


def test_claim_queue_excludes_acked_done() -> None:
    engine = PresenceEngine()
    agents = [
        _agent("blocked", pane_id="w1:pB"),
        _agent("done", pane_id="w1:pD1"),
        _agent("done", pane_id="w1:pD2"),
    ]
    engine.poll(agents)
    engine.acknowledge("w1:pD1")  # now effectively idle
    assert engine.claim_queue(agents) == ["w1:pB", "w1:pD2"]


def test_claim_queue_empty_when_all_calm() -> None:
    engine = PresenceEngine()
    agents = [_agent("working", pane_id="w1:pW"), _agent("idle", pane_id="w1:pI")]
    engine.poll(agents)
    assert engine.claim_queue(agents) == []
