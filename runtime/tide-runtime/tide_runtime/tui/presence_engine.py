# Ref: jgwill/Miadi#265
"""Presence engine for the Tide Studio Presence Rail — pure Python, no Textual.

The Shore attention model in code: two channels that never fight — **hue = where**
(medicine-wheel domain), **glyph = who-state** (lifecycle status). This module owns
the *state* of the rail (transition detection, Studio-local acknowledgement, urgency
queue) so the Textual layer can stay a thin renderer.

herdr 0.7.0 never push-emits `done`; it surfaces only via poll+diff of `agent list`.
So the engine diffs consecutive `list_agents` snapshots per pane and derives the
finished-but-unlooked-at signal itself. All state is keyed by `pane_id`, never by
`agent`, because multiple rows share `agent:"claude"` on different panes.
"""

from __future__ import annotations

from dataclasses import dataclass, replace

from tide_runtime.herdr import HerdrAgent, sort_agents_by_urgency

# glyph = who-state; a tide-phase progression from the Shore spec.
STATUS_GLYPH = {
    "blocked": "◆",
    "done": "●",
    "working": "◓",
    "idle": "◦",
    "unknown": "∅",
}
STATUS_COLOR = {
    "blocked": "#d8452f",
    "done": "#c78912",
    "working": "#3f8f5e",
    "idle": "#7d8b88",
    "unknown": "#5f7671",
}
# hue = where; medicine-wheel domain, an orthogonal channel to the glyph.
DIRECTION_HUE = {
    "east": "#e8a02d",
    "north": "#7fa9d8",
    "west": "#3f8f5e",
    "south": "#c0402f",
    "center": "#8a6cc0",
}


def glyph_for(status: str) -> str:
    """Status glyph; an unknown status renders as the greyed void glyph."""
    return STATUS_GLYPH.get(status, "∅")


def color_for(status: str) -> str:
    """Status colour; an unknown status falls back to the unknown hue."""
    return STATUS_COLOR.get(status, STATUS_COLOR["unknown"])


def hue_for_direction(direction: str | None) -> str | None:
    """Domain hue for a medicine-wheel direction; None for absent/unrecognized."""
    if not direction:
        return None
    return DIRECTION_HUE.get(direction)


@dataclass(frozen=True)
class Transition:
    """One pane crossing into a new effective status, emitted by a poll."""

    pane_id: str
    to_status: str  # effective status after the transition
    agent: HerdrAgent


class PresenceEngine:
    """Diff consecutive herdr snapshots into presence transitions + a claim queue.

    Studio-local memory only — herdr has no `ack` verb, so `done→idle` on look is
    tracked here and never written back to the multiplexer.
    """

    def __init__(self) -> None:
        # Last raw agent_status seen per pane; None-absent means "not seen yet".
        self._prev: dict[str, str] = {}
        # Panes whose done episode has not been looked at (unread badge).
        self._unlooked_done: set[str] = set()
        # Panes whose done episode the human already looked at (locally cleared).
        self._acked_done: set[str] = set()
        # Blocked panes whose CLAIM the human acknowledged without answering —
        # dropped from tally/claim_queue until a fresh blocked episode re-arms.
        self._dismissed_blocked: set[str] = set()

    def poll(self, agents: list[HerdrAgent]) -> list[Transition]:
        """Ingest a snapshot; return transitions since the previous poll.

        Panes with `pane_id` None are invisible to the engine — no state, no
        transitions. Panes seen last poll but absent now are purged entirely.
        """
        transitions: list[Transition] = []
        seen: set[str] = set()

        for agent in agents:
            pane_id = agent.pane_id
            if pane_id is None:
                continue
            seen.add(pane_id)
            cur = agent.agent_status
            prev = self._prev.get(pane_id)

            # A dismissal holds only for the SAME blocked episode. A fresh
            # blocked (prev != "blocked") re-arms; leaving blocked drops it.
            if cur != "blocked" or prev != "blocked":
                self._dismissed_blocked.discard(pane_id)

            if cur == "done":
                if prev != "done":
                    # Fresh done episode — a new unread badge.
                    self._unlooked_done.add(pane_id)
                    self._acked_done.discard(pane_id)
                    transitions.append(Transition(pane_id, "done", agent))
                # prev == "done": steady done — never re-fire, keep the buckets.
            else:
                # Left done (or never was) — any done memory for this pane is stale.
                self._unlooked_done.discard(pane_id)
                self._acked_done.discard(pane_id)
                if prev is not None and prev != cur:
                    transitions.append(Transition(pane_id, cur, agent))

            self._prev[pane_id] = cur

        # A pane gone from the herd forgets all its presence state.
        for pane_id in set(self._prev) - seen:
            del self._prev[pane_id]
            self._unlooked_done.discard(pane_id)
            self._acked_done.discard(pane_id)
            self._dismissed_blocked.discard(pane_id)

        return transitions

    def acknowledge(self, pane_id: str) -> bool:
        """Look at a done pane: move it unlooked→acked. True only if it was unlooked."""
        if pane_id in self._unlooked_done:
            self._unlooked_done.discard(pane_id)
            self._acked_done.add(pane_id)
            return True
        return False

    def dismiss(self, pane_id: str) -> bool:
        """Rail-local acknowledgement of a blocked CLAIM without answering it.

        True only when the pane is currently blocked. Glyph stays ◆ (honest);
        the claim drops from tally + claim_queue until a fresh blocked transition
        re-arms.
        """
        if self._prev.get(pane_id) == "blocked":
            self._dismissed_blocked.add(pane_id)
            return True
        return False

    def effective_status(self, agent: HerdrAgent) -> str:
        """Raw status, except an acked-done pane reads as idle (self-cleared)."""
        if agent.pane_id in self._acked_done and agent.agent_status == "done":
            return "idle"
        return agent.agent_status

    def tally(self, agents: list[HerdrAgent]) -> tuple[int, int]:
        """(# blocked, # unlooked-done) over effective statuses; None panes excluded."""
        blocked = 0
        unlooked_done = 0
        for agent in agents:
            if agent.pane_id is None:
                continue
            status = self.effective_status(agent)
            if status == "blocked":
                # A dismissed blocked claim is honestly still blocked, but the
                # human already saw it — it no longer counts toward the tally.
                if agent.pane_id not in self._dismissed_blocked:
                    blocked += 1
            elif status == "done":
                unlooked_done += 1
        return blocked, unlooked_done

    def claim_queue(self, agents: list[HerdrAgent]) -> list[str]:
        """Pane ids claiming the human, urgency-first: blocked, then done-unlooked.

        Ordering rides herdr's own `sort_agents_by_urgency`, but fed the *effective*
        status so acked dones (now idle) drop out of the queue.
        """
        effective = [
            replace(agent, agent_status=self.effective_status(agent))
            for agent in agents
            if agent.pane_id is not None
        ]
        ordered = sort_agents_by_urgency(effective)
        return [
            a.pane_id
            for a in ordered
            if a.agent_status in ("blocked", "done")
            and not (a.agent_status == "blocked" and a.pane_id in self._dismissed_blocked)
        ]
