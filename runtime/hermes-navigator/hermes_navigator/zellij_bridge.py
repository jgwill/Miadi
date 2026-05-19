# Ref: jgwill/Miadi#265
"""
Zellij Event Bridge — reads ~/.hermes/zellij-events.ndjson and converts
Zellij pane/tab events into UniverseMatch signals for the ContextEngine.

IPC Contract
------------
The Zellij WASM plugin (runtime/hermes-navigator-plugin/) cannot open Unix domain
sockets or write files directly from the WASM sandbox in a portable way.
Instead it calls::

    run_command(["hnavig-zellij-ingest", "<json-line>"], ...)

which runs the ingest script as a **host** process (same user, outside WASM).
The script appends one JSON line to ``~/.hermes/zellij-events.ndjson``.

This bridge tails that file asynchronously and converts each line into a
``UniverseMatch(signal_type="ZELLIJ_EVENT", confidence=85)``, feeding it into
the ContextEngine as a high-confidence substrate signal that sits between
TMUX_NAME (90) and GIT_REMOTE (80) in the detector's priority chain.

Signal confidence table (for reference)::

    EXPLICIT      100
    TMUX_NAME      90
    ZELLIJ_EVENT   85  ← this module
    GIT_REMOTE     80
    PATH_PREFIX    70
    HEURISTIC      50

NDJSON format (one object per line, no trailing comma)::

    {
        "contract_version": "hermes.navigator.zellij.v1",
        "timestamp": "2026-05-19T12:34:56Z",
        "event_type": "PaneUpdate",
        "session_name": "miadi-dev",
        "tab_name": "spec-work",
        "tab_position": 0,
        "pane_id": "terminal:7",
        "pane_title": "editor",
        "cwd": "/usr/local/src/ironsilk",
        "command": ["nvim"],
        "pane_count": 6,
        "tab_count": 2
    }

Usage (daemon wiring)::

    bridge = ZellijEventBridge(detector=detector, context_engine=engine)
    asyncio.create_task(bridge.run_forever())
"""

from __future__ import annotations

import asyncio
import json
import logging
from collections.abc import AsyncGenerator, AsyncIterator
from dataclasses import dataclass, field
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from hermes_navigator.context_engine import ContextEngine
    from hermes_navigator.universe_detector import UniverseDetector

from hermes_navigator.models import UniverseMatch

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

_DEFAULT_EVENTS_FILE = Path.home() / ".hermes" / "zellij-events.ndjson"
_ZELLIJ_EVENT_CONFIDENCE = 85
_ZELLIJ_SIGNAL_TYPE = "ZELLIJ_EVENT"
_CONTRACT_VERSION = "hermes.navigator.zellij.v1"

# How often to poll the file for new lines when no new data arrives (seconds).
_POLL_INTERVAL: float = 0.5

# How many consecutive parse errors to tolerate before warning.
_PARSE_ERROR_WARN_AFTER = 5


# ---------------------------------------------------------------------------
# Data model
# ---------------------------------------------------------------------------


@dataclass
class ZellijEvent:
    """Normalised representation of one line from zellij-events.ndjson.

    Fields are a minimal subset of the plugin's JSON contract.  Unknown fields
    are stored in ``raw`` for forward-compatibility.
    """

    event_type: str
    timestamp: str
    pane_id: str | None = None
    cwd: str | None = None
    tab_name: str | None = None
    session_name: str | None = None
    # Extended fields (present when the plugin serialises them)
    pane_title: str | None = None
    tab_position: int | None = None
    pane_count: int = 0
    tab_count: int = 0
    command: list[str] = field(default_factory=list)
    contract_version: str = _CONTRACT_VERSION
    raw: dict = field(default_factory=dict)


def _parse_event(line: str) -> ZellijEvent | None:
    """Parse a single NDJSON line into a ZellijEvent.

    Returns ``None`` on empty/comment lines. Raises ``ValueError`` on
    malformed JSON so callers can count and log errors.
    """
    line = line.strip()
    if not line or line.startswith("#"):
        return None

    data: dict = json.loads(line)  # may raise json.JSONDecodeError

    focused = data.get("focused_pane") or {}
    return ZellijEvent(
        event_type=data.get("event_type", "Unknown"),
        timestamp=data.get("timestamp", ""),
        pane_id=focused.get("pane_id") or data.get("pane_id"),
        cwd=focused.get("cwd") or data.get("cwd"),
        pane_title=focused.get("title") or data.get("pane_title"),
        tab_name=data.get("tab_name"),
        tab_position=data.get("tab_position"),
        session_name=data.get("session_name"),
        pane_count=data.get("pane_count", 0),
        tab_count=data.get("tab_count", 0),
        command=focused.get("command") or data.get("command") or [],
        contract_version=data.get("contract_version", _CONTRACT_VERSION),
        raw=data,
    )


# ---------------------------------------------------------------------------
# Async generator — file tail
# ---------------------------------------------------------------------------


async def ZellijEventStream(  # noqa: N802  (uppercase because it acts as a factory)
    events_file: Path | None = None,
    poll_interval: float = _POLL_INTERVAL,
) -> AsyncGenerator[ZellijEvent, None]:
    """Async generator that tails ``~/.hermes/zellij-events.ndjson``.

    Yields one :class:`ZellijEvent` per parseable line.  Silently skips blank
    lines.  Logs parse errors without aborting; after
    ``_PARSE_ERROR_WARN_AFTER`` consecutive errors it emits a WARNING.

    The generator runs until the calling task is cancelled (``asyncio.sleep``
    is the cancellation point).

    Example::

        async for event in ZellijEventStream():
            match = to_universe_match(event, detector)
            if match:
                print(match)
    """
    path = events_file or _DEFAULT_EVENTS_FILE

    consecutive_errors = 0

    while True:
        if not path.exists():
            logger.debug("zellij_bridge: %s not found, waiting...", path)
            await asyncio.sleep(poll_interval * 4)
            continue

        try:
            with path.open("r", encoding="utf-8", errors="replace") as fh:
                # Seek to the end — we only care about new events.
                fh.seek(0, 2)

                while True:
                    line = fh.readline()
                    if not line:
                        await asyncio.sleep(poll_interval)
                        continue

                    try:
                        event = _parse_event(line)
                    except (json.JSONDecodeError, KeyError, TypeError) as exc:
                        consecutive_errors += 1
                        if consecutive_errors >= _PARSE_ERROR_WARN_AFTER:
                            logger.warning(
                                "zellij_bridge: %d consecutive parse errors "
                                "(last: %s), line=%r",
                                consecutive_errors,
                                exc,
                                line[:120],
                            )
                        continue

                    consecutive_errors = 0
                    if event is not None:
                        yield event

        except OSError as exc:
            logger.warning("zellij_bridge: cannot read %s: %s", path, exc)
            await asyncio.sleep(poll_interval * 8)


# ---------------------------------------------------------------------------
# Conversion
# ---------------------------------------------------------------------------


def to_universe_match(
    event: ZellijEvent,
    detector: UniverseDetector,
) -> UniverseMatch | None:
    """Convert a :class:`ZellijEvent` into a :class:`UniverseMatch` signal.

    Detection priority within a single event:

    1. ``cwd`` — passed to ``UniverseDetector.detect()`` which runs GIT_REMOTE
       then PATH_PREFIX against the loaded universe registry.
    2. ``session_name`` / ``tab_name`` — alias matching against universe names
       and tmux_pattern globs if cwd yields no result.

    Returns a fresh :class:`UniverseMatch` with ``signal_type="ZELLIJ_EVENT"``
    and ``confidence=85``, or ``None`` if no universe can be resolved.

    .. note::
        This function deliberately avoids populating ``tmux_pane`` — Zellij
        pane IDs are not tmux IDs and must not be conflated.
    """
    if not event.cwd and not event.session_name and not event.tab_name:
        return None

    base: UniverseMatch | None = None

    # 1. Try cwd via the existing detector chain (GIT_REMOTE + PATH_PREFIX)
    if event.cwd:
        base = detector.detect(cwd=event.cwd, env={})

    # 2. Fall back to session/tab name alias matching
    if base is None and (event.session_name or event.tab_name):
        base = _match_from_names(
            detector, event.session_name, event.tab_name
        )

    if base is None:
        return None

    source_detail = (
        f"zellij session={event.session_name!r} "
        f"tab={event.tab_name!r} "
        f"pane={event.pane_id!r} "
        f"cwd={event.cwd!r}"
    )

    return UniverseMatch(
        universe_id=base.universe_id,
        confidence=_ZELLIJ_EVENT_CONFIDENCE,
        signal_type=_ZELLIJ_SIGNAL_TYPE,
        source_detail=source_detail,
    )


def _match_from_names(
    detector: UniverseDetector,
    session_name: str | None,
    tab_name: str | None,
) -> UniverseMatch | None:
    """Try to match a universe by session/tab name alias."""
    import fnmatch

    for universe in detector.universes:
        for candidate in filter(None, [session_name, tab_name]):
            # Direct name/alias match
            if universe.matches_alias(candidate):
                return UniverseMatch(
                    universe_id=universe.name,
                    confidence=_ZELLIJ_EVENT_CONFIDENCE,
                    signal_type=_ZELLIJ_SIGNAL_TYPE,
                    source_detail=(
                        f"zellij name alias: candidate={candidate!r} "
                        f"matched universe={universe.name!r}"
                    ),
                )
            # tmux_pattern glob match (reused for Zellij session names)
            if universe.tmux_pattern and fnmatch.fnmatch(
                candidate, universe.tmux_pattern
            ):
                return UniverseMatch(
                    universe_id=universe.name,
                    confidence=_ZELLIJ_EVENT_CONFIDENCE,
                    signal_type=_ZELLIJ_SIGNAL_TYPE,
                    source_detail=(
                        f"zellij name glob: candidate={candidate!r} "
                        f"pattern={universe.tmux_pattern!r}"
                    ),
                )
    return None


# ---------------------------------------------------------------------------
# Bridge class — daemon integration point
# ---------------------------------------------------------------------------


class ZellijEventBridge:
    """High-level bridge wired into the Navigator daemon task tree.

    Wraps :func:`ZellijEventStream`, converts each event with
    :func:`to_universe_match`, and calls
    ``context_engine.ingest_external_match`` when a match is resolved.

    Example daemon wiring::

        bridge = ZellijEventBridge(
            detector=universe_detector,
            context_engine=context_engine,
        )
        asyncio.create_task(bridge.run_forever())
    """

    def __init__(
        self,
        detector: UniverseDetector,
        context_engine: ContextEngine,
        events_file: Path | None = None,
        poll_interval: float = _POLL_INTERVAL,
    ) -> None:
        self._detector = detector
        self._context_engine = context_engine
        self._events_file = events_file
        self._poll_interval = poll_interval

    async def run_forever(self) -> None:
        """Consume events forever (run as a daemon asyncio task).

        Cancels cleanly when the task is cancelled.
        """
        logger.info(
            "zellij_bridge: starting event stream from %s",
            self._events_file or _DEFAULT_EVENTS_FILE,
        )
        async for event in ZellijEventStream(
            events_file=self._events_file,
            poll_interval=self._poll_interval,
        ):
            match = to_universe_match(event, self._detector)
            if match is None:
                logger.debug(
                    "zellij_bridge: no universe resolved for event "
                    "type=%s session=%r tab=%r cwd=%r",
                    event.event_type,
                    event.session_name,
                    event.tab_name,
                    event.cwd,
                )
                continue

            surface_id = (
                f"zellij:{event.session_name}:{event.tab_position}:{event.pane_id}"
            )
            logger.debug(
                "zellij_bridge: matched universe=%r confidence=%d surface=%s",
                match.universe_id,
                match.confidence,
                surface_id,
            )

            # ContextEngine.ingest_external_match is a Phase 2 seam.
            # If the method does not yet exist, log and continue gracefully.
            ingest = getattr(self._context_engine, "ingest_external_match", None)
            if callable(ingest):
                try:
                    ingest(
                        source="zellij",
                        surface_id=surface_id,
                        match=match,
                        metadata=event.raw,
                    )
                except Exception as exc:  # noqa: BLE001
                    logger.warning(
                        "zellij_bridge: ingest_external_match raised %s", exc
                    )
            else:
                logger.debug(
                    "zellij_bridge: ContextEngine.ingest_external_match not "
                    "available yet (Phase 2); match universe=%r noted",
                    match.universe_id,
                )
