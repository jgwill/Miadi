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
from hermes_navigator.models import ContextSnapshot, TerminalContext
from hermes_navigator.universe_detector import UniverseDetector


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
