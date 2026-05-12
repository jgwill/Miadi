# Ref: jgwill/Miadi#265
"""Tests for ContextEngine — snapshot serialization and since-filter."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import pytest

from hermes_navigator.context_engine import (
    ContextEngine,
    _parse_since,
    _snapshot_before_cutoff,
)
from hermes_navigator.models import ContextSnapshot, TerminalContext, WindowEvent
from hermes_navigator.universe_detector import UniverseDetector


class StubDesktopObserver:
    def __init__(self, windows: list[WindowEvent]) -> None:
        self._windows = windows

    def enumerate_windows(self) -> list[WindowEvent]:
        return self._windows


@pytest.fixture
def engine(tmp_path):
    # UniverseDetector with no universes configured
    det = UniverseDetector(tmp_path / "universes.yml")
    return ContextEngine(detector=det, store_path=tmp_path / "ctx")


# ---------------------------------------------------------------------------
# _parse_since
# ---------------------------------------------------------------------------


def test_parse_since_minutes() -> None:
    cutoff = _parse_since("30m")
    assert cutoff is not None
    delta = datetime.now(timezone.utc) - cutoff
    assert 29 <= delta.total_seconds() / 60 <= 31


def test_parse_since_hours() -> None:
    cutoff = _parse_since("2h")
    assert cutoff is not None
    delta = datetime.now(timezone.utc) - cutoff
    assert 1.9 * 3600 <= delta.total_seconds() <= 2.1 * 3600


def test_parse_since_days() -> None:
    cutoff = _parse_since("1d")
    assert cutoff is not None
    delta = datetime.now(timezone.utc) - cutoff
    assert 0.9 * 86400 <= delta.total_seconds() <= 1.1 * 86400


def test_parse_since_invalid_returns_none() -> None:
    assert _parse_since("invalid") is None
    assert _parse_since("30x") is None
    assert _parse_since("") is None


# ---------------------------------------------------------------------------
# _snapshot_before_cutoff
# ---------------------------------------------------------------------------


def test_snapshot_before_cutoff_old_snapshot() -> None:
    old_ts = (datetime.now(timezone.utc) - timedelta(hours=2)).isoformat()
    snap = ContextSnapshot(timestamp=old_ts)
    cutoff = datetime.now(timezone.utc) - timedelta(hours=1)
    assert _snapshot_before_cutoff(snap, cutoff) is True


def test_snapshot_before_cutoff_recent_snapshot() -> None:
    recent_ts = datetime.now(timezone.utc).isoformat()
    snap = ContextSnapshot(timestamp=recent_ts)
    cutoff = datetime.now(timezone.utc) - timedelta(hours=1)
    assert _snapshot_before_cutoff(snap, cutoff) is False


# ---------------------------------------------------------------------------
# Snapshot serialization round-trip
# ---------------------------------------------------------------------------


def test_snapshot_to_dict_round_trip(engine: ContextEngine, tmp_path) -> None:
    terminal = TerminalContext(
        pid=1234,
        cwd="/home/user/src",
        tmux_pane="%1",
        universe_id="miadi",
        universe_confidence=80,
        recent_commands=["git status"],
        is_active=True,
    )
    snap = ContextSnapshot(terminals=[terminal], universe_summary={"miadi": 1})
    engine._persist_snapshot(snap)

    # Read back from latest.json
    latest = tmp_path / "ctx" / "latest.json"
    assert latest.exists()
    with latest.open() as fh:
        raw = json.load(fh)

    assert raw["universe_summary"]["miadi"] == 1
    assert raw["terminals"][0]["tmux_pane"] == "%1"
    assert raw["terminals"][0]["universe_id"] == "miadi"


def test_snapshot_persists_desktop_windows(tmp_path) -> None:
    repo = tmp_path / "Miadi"
    repo.mkdir()
    (tmp_path / "universes.yml").write_text(
        f"universes:\n  - name: miadi\n    roots:\n      - {repo}\n"
    )
    observer = StubDesktopObserver(
        [
            WindowEvent(
                window_id="0x1",
                app="terminal",
                title="mia@gaia: Miadi",
                pid=123,
                cwd=str(repo),
                repo_root=str(repo),
                focus_state="focused",
            )
        ]
    )
    engine = ContextEngine(
        detector=UniverseDetector(tmp_path / "universes.yml"),
        store_path=tmp_path / "ctx",
        desktop_observer=observer,
    )

    snap = engine.take_snapshot()

    assert snap.desktop_windows[0].universe_id == "miadi"
    assert snap.universe_summary["miadi"] == 1
    latest = json.loads((tmp_path / "ctx" / "latest.json").read_text())
    assert latest["desktop_windows"][0]["window_id"] == "0x1"
    assert latest["desktop_windows"][0]["universe_id"] == "miadi"


def test_get_context_universe_filters_desktop_windows(tmp_path) -> None:
    miadi = tmp_path / "Miadi"
    other = tmp_path / "Other"
    miadi.mkdir()
    other.mkdir()
    (tmp_path / "universes.yml").write_text(
        f"universes:\n  - name: miadi\n    roots:\n      - {miadi}\n"
    )
    observer = StubDesktopObserver(
        [
            WindowEvent(window_id="0x1", app="terminal", cwd=str(miadi)),
            WindowEvent(window_id="0x2", app="terminal", cwd=str(other)),
        ]
    )
    engine = ContextEngine(
        detector=UniverseDetector(tmp_path / "universes.yml"),
        store_path=tmp_path / "ctx",
        desktop_observer=observer,
    )

    engine.take_snapshot()
    snap = engine.get_context(universe_id="miadi")

    assert [w.window_id for w in snap.desktop_windows] == ["0x1"]
    assert snap.universe_summary == {"miadi": 1}


def test_desktop_observation_permission_error_degrades_to_empty(tmp_path) -> None:
    class FailingObserver:
        def enumerate_windows(self) -> list[WindowEvent]:
            raise PermissionError("blocked")

    engine = ContextEngine(
        detector=UniverseDetector(tmp_path / "universes.yml"),
        store_path=tmp_path / "ctx",
        desktop_observer=FailingObserver(),
    )

    snap = engine.take_snapshot()

    assert snap.desktop_windows == []


def test_log_ndjson_appended(engine: ContextEngine, tmp_path) -> None:
    snap = ContextSnapshot()
    engine._persist_snapshot(snap)
    engine._persist_snapshot(snap)

    log = tmp_path / "ctx" / "log.ndjson"
    assert log.exists()
    lines = [l.strip() for l in log.read_text().splitlines() if l.strip()]
    assert len(lines) == 2


def test_log_rotation_on_size(engine: ContextEngine, tmp_path) -> None:
    from hermes_navigator.context_engine import _LOG_MAX_BYTES

    log = tmp_path / "ctx" / "log.ndjson"
    log.parent.mkdir(parents=True, exist_ok=True)
    # Pre-fill log to exceed the rotation threshold
    log.write_bytes(b"x" * (_LOG_MAX_BYTES + 1))

    snap = ContextSnapshot()
    engine._persist_snapshot(snap)

    rotated = tmp_path / "ctx" / "log.ndjson.1"
    assert rotated.exists()
    # New log should only contain the freshly appended entry
    lines = [l.strip() for l in log.read_text().splitlines() if l.strip()]
    assert len(lines) == 1


# ---------------------------------------------------------------------------
# Indexed snapshot retrieval
# ---------------------------------------------------------------------------


def test_get_snapshot_uses_durable_index_without_log(
    engine: ContextEngine, tmp_path
) -> None:
    target = ContextSnapshot(
        snapshot_id="snap-target",
        timestamp=(datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat(),
        terminals=[
            TerminalContext(
                pid=1234,
                cwd="/home/user/miadi",
                tmux_pane="%7",
                universe_id="miadi",
                universe_confidence=90,
                recent_commands=["pytest tests/test_context_engine.py"],
                is_active=True,
            )
        ],
        universe_summary={"miadi": 1},
    )
    engine._persist_snapshot(ContextSnapshot(snapshot_id="snap-before"))
    engine._persist_snapshot(target)

    (tmp_path / "ctx" / "log.ndjson").unlink()
    reloaded = ContextEngine(
        detector=UniverseDetector(tmp_path / "universes.yml"),
        store_path=tmp_path / "ctx",
    )

    snapshot = reloaded.get_snapshot("snap-target")

    assert snapshot is not None
    assert snapshot.snapshot_id == "snap-target"
    assert snapshot.terminals[0].tmux_pane == "%7"
    assert snapshot.terminals[0].recent_commands == [
        "pytest tests/test_context_engine.py"
    ]


def test_get_context_since_can_use_index_when_log_missing(
    engine: ContextEngine, tmp_path
) -> None:
    old = ContextSnapshot(
        snapshot_id="snap-old",
        timestamp=(datetime.now(timezone.utc) - timedelta(hours=2)).isoformat(),
    )
    recent = ContextSnapshot(
        snapshot_id="snap-recent",
        timestamp=(datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat(),
        terminals=[
            TerminalContext(
                pid=4321,
                cwd="/home/user/aureon",
                tmux_pane="%9",
                universe_id="aureon",
                universe_confidence=85,
            )
        ],
        universe_summary={"aureon": 1},
    )
    engine._persist_snapshot(recent)
    engine._persist_snapshot(old)
    engine._latest_snapshot = old

    (tmp_path / "ctx" / "log.ndjson").unlink()

    snapshot = engine.get_context(since="1h")

    assert snapshot.snapshot_id == "snap-recent"
    assert snapshot.terminals[0].tmux_pane == "%9"


# ---------------------------------------------------------------------------
# get_context with since
# ---------------------------------------------------------------------------


def test_get_context_with_since_uses_in_memory(engine: ContextEngine) -> None:
    """When in-memory snapshot is recent enough, since does not scan disk."""
    recent_ts = datetime.now(timezone.utc).isoformat()
    engine._latest_snapshot = ContextSnapshot(timestamp=recent_ts)
    snap = engine.get_context(since="1h")
    assert snap.timestamp == recent_ts


def test_get_context_empty_returns_empty_snapshot(engine: ContextEngine) -> None:
    snap = engine.get_context()
    assert snap is not None
    assert snap.terminals == []
