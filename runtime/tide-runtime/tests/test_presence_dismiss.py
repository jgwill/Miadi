# Ref: jgwill/Miadi#265
"""Tests for the Presence engine dismiss seam — rail-local blocked acknowledgement.

Plain pytest, no Textual, no live herdr. `dismiss` drops a blocked claim from the
tally and claim queue WITHOUT altering effective_status: the pane stays honestly
blocked (glyph ◆), it just no longer nags until a fresh blocked episode re-arms.
"""

from __future__ import annotations

from tide_runtime.herdr import HerdrAgent
from tide_runtime.tui.presence_engine import PresenceEngine, glyph_for


def _agent(status: str, pane_id: str = "w1:p1", name: str = "claude") -> HerdrAgent:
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


def test_dismiss_drops_blocked_from_tally_and_claim_queue() -> None:
    engine = PresenceEngine()
    agents = [_agent("blocked", pane_id="w1:pB"), _agent("done", pane_id="w1:pD")]
    engine.poll(agents)
    assert engine.tally(agents) == (1, 1)
    assert engine.claim_queue(agents) == ["w1:pB", "w1:pD"]

    assert engine.dismiss("w1:pB") is True
    # the blocked claim drops; the done claim is untouched
    assert engine.tally(agents) == (0, 1)
    assert engine.claim_queue(agents) == ["w1:pD"]


def test_dismiss_keeps_effective_status_and_glyph_honest() -> None:
    engine = PresenceEngine()
    blocked = _agent("blocked", pane_id="w1:pB")
    engine.poll([blocked])
    engine.dismiss("w1:pB")
    # effective_status UNCHANGED — the pane is still truly blocked
    assert engine.effective_status(blocked) == "blocked"
    assert glyph_for(engine.effective_status(blocked)) == "◆"


def test_dismiss_non_blocked_returns_false() -> None:
    engine = PresenceEngine()
    engine.poll([_agent("working", pane_id="w1:pW")])
    assert engine.dismiss("w1:pW") is False
    # an unseen pane cannot be dismissed
    assert engine.dismiss("never-seen") is False


def test_dismiss_done_returns_false() -> None:
    engine = PresenceEngine()
    engine.poll([_agent("done", pane_id="w1:pD")])
    assert engine.dismiss("w1:pD") is False


def test_steady_blocked_stays_dismissed_across_polls() -> None:
    engine = PresenceEngine()
    agents = [_agent("blocked", pane_id="w1:pB")]
    engine.poll(agents)
    engine.dismiss("w1:pB")
    # still the same blocked episode next poll — the dismissal holds
    engine.poll(agents)
    assert engine.tally(agents) == (0, 0)
    assert engine.claim_queue(agents) == []


def test_fresh_blocked_re_arms_after_leaving_blocked() -> None:
    engine = PresenceEngine()
    engine.poll([_agent("blocked", pane_id="w1:pB")])
    engine.dismiss("w1:pB")
    assert engine.claim_queue([_agent("blocked", pane_id="w1:pB")]) == []

    # leaves blocked → working (dismissal dropped)
    engine.poll([_agent("working", pane_id="w1:pB")])
    # returns to blocked → a fresh claim, re-armed
    engine.poll([_agent("blocked", pane_id="w1:pB")])
    assert engine.claim_queue([_agent("blocked", pane_id="w1:pB")]) == ["w1:pB"]
    assert engine.tally([_agent("blocked", pane_id="w1:pB")]) == (1, 0)


def test_dismissed_pane_purged_on_disappearance() -> None:
    engine = PresenceEngine()
    engine.poll([_agent("blocked", pane_id="w1:pB"), _agent("working", pane_id="w1:pW")])
    engine.dismiss("w1:pB")
    assert "w1:pB" in engine._dismissed_blocked

    # pane B vanishes from the herd
    engine.poll([_agent("working", pane_id="w1:pW")])
    assert "w1:pB" not in engine._dismissed_blocked

    # B reappears blocked → a fresh claim, not carried-over dismissed
    engine.poll([_agent("blocked", pane_id="w1:pB"), _agent("working", pane_id="w1:pW")])
    assert engine.claim_queue([_agent("blocked", pane_id="w1:pB")]) == ["w1:pB"]
