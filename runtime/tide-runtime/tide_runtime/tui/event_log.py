# Ref: jgwill/Miadi#265
"""Per-pane event ring for the Tide Studio Focus Pane — pure Python, no Textual.

The Presence Rail answers *who claims the human now*; this log answers *what just
happened to one pane* — a short, newest-first trail of status transitions the
Focus Pane renders when a pane is selected. State is keyed by `pane_id` (never
`agent`), mirroring PresenceEngine, and each pane keeps a bounded ring so the log
never grows without limit.

The clock is injectable so tests pin timestamps; the default is tz-aware UTC.
`record_transition` is the one place the blocked→`human_input_required`
approximation lives (a Level-C override seam): herdr 0.7.0 reports `blocked`
without a reason, so the log annotates the claim rather than inventing a cause.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Callable, Deque, Dict, Optional

from tide_runtime.tui.presence_engine import Transition


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


@dataclass(frozen=True)
class EventLogEntry:
    """One recorded pane event — a status `kind` at a tz-aware UTC instant."""

    ts: datetime
    pane_id: str
    kind: str  # "blocked"|"done"|"working"|"idle"|"unknown" now; richer later
    detail: str = ""


class EventLog:
    """Bounded, per-pane, newest-first ring of pane status events.

    Each pane gets its own ``deque(maxlen=cap)``; recording past the cap silently
    drops that pane's oldest event. The clock is injectable for deterministic
    tests — default is ``datetime.now(timezone.utc)``.
    """

    def __init__(self, cap: int = 50, clock: Optional[Callable[[], datetime]] = None) -> None:
        self._cap = cap
        self._clock = clock or _utcnow
        self._by_pane: Dict[str, Deque[EventLogEntry]] = {}

    def record(
        self,
        pane_id: str,
        kind: str,
        detail: str = "",
        ts: Optional[datetime] = None,
    ) -> EventLogEntry:
        """Append an event for `pane_id`; return the stored entry."""
        entry = EventLogEntry(
            ts=ts or self._clock(),
            pane_id=pane_id,
            kind=kind,
            detail=detail,
        )
        ring = self._by_pane.get(pane_id)
        if ring is None:
            ring = deque(maxlen=self._cap)
            self._by_pane[pane_id] = ring
        ring.append(entry)
        return entry

    def record_transition(
        self,
        transition: Transition,
        ts: Optional[datetime] = None,
    ) -> EventLogEntry:
        """Record a PresenceEngine transition; blocked gains a human-input detail.

        The blocked→`human_input_required` approximation lives here and only
        here — the Level-C override seam. herdr 0.7.0 surfaces `blocked` with no
        reason, so the log names the claim without inventing its cause.
        """
        detail = (
            "human_input_required (blocked)" if transition.to_status == "blocked" else ""
        )
        return self.record(transition.pane_id, transition.to_status, detail=detail, ts=ts)

    def events(self, pane_id: str, limit: int = 8) -> list[EventLogEntry]:
        """Newest-first events for `pane_id` (up to `limit`); unknown pane → []."""
        ring = self._by_pane.get(pane_id)
        if ring is None:
            return []
        return list(reversed(ring))[:limit]

    def forget(self, pane_id: str) -> None:
        """Drop all events for a pane (e.g. it was purged from the herd)."""
        self._by_pane.pop(pane_id, None)
