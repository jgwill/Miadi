# Ref: jgwill/Miadi#265
"""Tests for ContextEngine — snapshot serialization and since-filter."""

from __future__ import annotations

import json
import threading
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import pytest

from tide_runtime import context_engine
from tide_runtime.context_engine import (
    ContextEngine,
    _dict_to_snapshot,
    _parse_since,
    _snapshot_before_cutoff,
)
from tide_runtime.models import ContextSnapshot, TerminalContext, WindowEvent
from tide_runtime.domain_detector import DomainDetector


class StubDesktopObserver:
    def __init__(self, windows: list[WindowEvent]) -> None:
        self._windows = windows

    def enumerate_windows(self) -> list[WindowEvent]:
        return self._windows


@pytest.fixture
def engine(tmp_path):
    # DomainDetector with no domains configured
    det = DomainDetector(tmp_path / "domains.yml")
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
        domain_id="miadi",
        domain_confidence=80,
        recent_commands=["git status"],
        is_active=True,
    )
    snap = ContextSnapshot(terminals=[terminal], domain_summary={"miadi": 1})
    engine._persist_snapshot(snap)

    # Read back from latest.json
    latest = tmp_path / "ctx" / "latest.json"
    assert latest.exists()
    with latest.open() as fh:
        raw = json.load(fh)

    assert raw["domain_summary"]["miadi"] == 1
    assert raw["terminals"][0]["tmux_pane"] == "%1"
    assert raw["terminals"][0]["domain_id"] == "miadi"


def test_snapshot_persists_desktop_windows(tmp_path) -> None:
    repo = tmp_path / "Miadi"
    repo.mkdir()
    (tmp_path / "domains.yml").write_text(
        f"domains:\n  - name: miadi\n    roots:\n      - {repo}\n"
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
        detector=DomainDetector(tmp_path / "domains.yml"),
        store_path=tmp_path / "ctx",
        desktop_observer=observer,
    )

    snap = engine.take_snapshot()

    assert snap.desktop_windows[0].domain_id == "miadi"
    assert snap.domain_summary["miadi"] == 1
    latest = json.loads((tmp_path / "ctx" / "latest.json").read_text())
    assert latest["desktop_windows"][0]["window_id"] == "0x1"
    assert latest["desktop_windows"][0]["domain_id"] == "miadi"


def test_get_context_domain_filters_desktop_windows(tmp_path) -> None:
    miadi = tmp_path / "Miadi"
    other = tmp_path / "Other"
    miadi.mkdir()
    other.mkdir()
    (tmp_path / "domains.yml").write_text(
        f"domains:\n  - name: miadi\n    roots:\n      - {miadi}\n"
    )
    observer = StubDesktopObserver(
        [
            WindowEvent(window_id="0x1", app="terminal", cwd=str(miadi)),
            WindowEvent(window_id="0x2", app="terminal", cwd=str(other)),
        ]
    )
    engine = ContextEngine(
        detector=DomainDetector(tmp_path / "domains.yml"),
        store_path=tmp_path / "ctx",
        desktop_observer=observer,
    )

    engine.take_snapshot()
    snap = engine.get_context(domain_id="miadi")

    assert [w.window_id for w in snap.desktop_windows] == ["0x1"]
    assert snap.domain_summary == {"miadi": 1}


def test_desktop_observation_permission_error_degrades_to_empty(tmp_path) -> None:
    class FailingObserver:
        def enumerate_windows(self) -> list[WindowEvent]:
            raise PermissionError("blocked")

    engine = ContextEngine(
        detector=DomainDetector(tmp_path / "domains.yml"),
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
    from tide_runtime.context_engine import _LOG_MAX_BYTES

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
                domain_id="miadi",
                domain_confidence=90,
                recent_commands=["pytest tests/test_context_engine.py"],
                is_active=True,
            )
        ],
        domain_summary={"miadi": 1},
    )
    engine._persist_snapshot(ContextSnapshot(snapshot_id="snap-before"))
    engine._persist_snapshot(target)

    (tmp_path / "ctx" / "log.ndjson").unlink()
    reloaded = ContextEngine(
        detector=DomainDetector(tmp_path / "domains.yml"),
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
                domain_id="aureon",
                domain_confidence=85,
            )
        ],
        domain_summary={"aureon": 1},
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


# ---------------------------------------------------------------------------
# Pane identity — session_name / window_name
#
# Ref: jgwill/Miadi#300. A pane id is an ADDRESS, not a name. The cockpit
# rendered "%22" three times over and the operator had to guess which session
# each row belonged to. tmux knows both names; these tests pin that they are
# collected on the round-trip that already runs, survive serialization, and
# degrade to "" rather than taking a pane down with them.
# ---------------------------------------------------------------------------


class _FakeCompleted:
    def __init__(self, stdout: str) -> None:
        self.stdout = stdout
        self.returncode = 0


def test_get_pane_info_reads_session_and_window_names(engine: ContextEngine) -> None:
    with patch("tide_runtime.context_engine.subprocess.run") as run:
        run.return_value = _FakeCompleted("4321|/a/src/Miadi-18|1|2|0|ironsilk|cockpit\n")
        info = engine._get_pane_info("%22")

    assert info == {
        "pid": 4321,
        "cwd": "/a/src/Miadi-18",
        "is_active": True,
        "window_index": 2,
        "pane_index": 0,
        "session_name": "ironsilk",
        "window_name": "cockpit",
    }
    # One tmux round-trip, not two: the names ride the format string that was
    # already being asked for. This assertion is the whole cost argument.
    assert run.call_count == 1
    fmt = run.call_args[0][0][-1]
    assert "#{session_name}" in fmt and "#{window_name}" in fmt
    assert "#{window_index}" in fmt and "#{pane_index}" in fmt


def test_get_pane_info_keeps_a_window_name_containing_the_separator(
    engine: ContextEngine,
) -> None:
    """Window names are user-set and may contain '|' — maxsplit keeps it whole."""
    with patch("tide_runtime.context_engine.subprocess.run") as run:
        run.return_value = _FakeCompleted("7|/tmp|0|1|3|miadi|build | watch\n")
        info = engine._get_pane_info("%23")

    assert info is not None
    assert info["session_name"] == "miadi"
    assert info["window_name"] == "build | watch"
    assert (info["window_index"], info["pane_index"]) == (1, 3)


def test_get_pane_info_degrades_when_names_are_absent(engine: ContextEngine) -> None:
    """A tmux too old for these formats still yields a usable pane."""
    with patch("tide_runtime.context_engine.subprocess.run") as run:
        run.return_value = _FakeCompleted("99|/srv/miadi|0\n")
        info = engine._get_pane_info("%24")

    assert info is not None
    assert info["pid"] == 99
    assert info["session_name"] == ""
    assert info["window_name"] == ""


def test_snapshot_serializes_pane_titles() -> None:
    snap = ContextSnapshot(
        snapshot_id="snap-titled",
        timestamp=datetime.now(timezone.utc).isoformat(),
        terminals=[
            TerminalContext(
                pid=4321,
                cwd="/a/src/Miadi-18",
                tmux_pane="%22",
                session_name="ironsilk",
                window_name="cockpit",
                domain_id="miadi",
                domain_confidence=70,
            )
        ],
        domain_summary={"miadi": 1},
    )

    payload = snap.to_dict()
    assert payload["terminals"][0]["session_name"] == "ironsilk"
    assert payload["terminals"][0]["window_name"] == "cockpit"

    # Round-trip through the on-disk shape the daemon reloads from.
    restored = _dict_to_snapshot(json.loads(json.dumps(payload)))
    assert restored.terminals[0].session_name == "ironsilk"
    assert restored.terminals[0].window_name == "cockpit"


def test_snapshot_restores_untitled_panes_from_older_snapshots() -> None:
    """A snapshot written before these fields existed must still load."""
    restored = _dict_to_snapshot(
        {
            "snapshot_id": "snap-legacy",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "terminals": [
                {
                    "pid": 1,
                    "cwd": "/a/src/Miadi-18",
                    "tmux_pane": "%22",
                    "domain_id": None,
                    "domain_confidence": 0,
                }
            ],
        }
    )
    assert restored.terminals[0].session_name == ""
    assert restored.terminals[0].window_name == ""


def test_collect_terminal_snapshot_survives_a_tmux_with_no_panes(
    engine: ContextEngine,
) -> None:
    """tmux installed, server not running — a normal state, not a failure.

    `tmux list-panes -a` prints nothing when no server is up, which is every
    host before its first session. `ThreadPoolExecutor(max_workers=0)` raises,
    so without the guard this took `tide context` and the daemon poll down.
    """
    with patch("tide_runtime.context_engine.subprocess.run") as run:
        run.return_value = _FakeCompleted("")
        assert engine.collect_terminal_snapshot() == []


def test_collect_terminal_snapshot_ignores_blank_lines_from_tmux(
    engine: ContextEngine,
) -> None:
    """Whitespace-only output is the same "no panes" state, not one blank pane."""
    with patch("tide_runtime.context_engine.subprocess.run") as run:
        run.return_value = _FakeCompleted("\n  \n\n")
        assert engine.collect_terminal_snapshot() == []


def test_a_wake_takes_the_snapshot_at_once_instead_of_at_the_interval(tmp_path) -> None:
    """jgwill/Miadi#1082: the daemon runs at a 60 s interval; a session a draft started must not wait for it."""
    import asyncio
    import time

    engine = ContextEngine.__new__(ContextEngine)
    taken: list[float] = []
    engine.take_snapshot = lambda: taken.append(time.monotonic())  # type: ignore[method-assign]
    wake_file = tmp_path / "context-wake"

    async def scenario() -> None:
        wake = asyncio.Event()
        task = asyncio.create_task(engine.start_continuous(60.0, wake=wake, wake_file=wake_file))
        await asyncio.sleep(0.2)
        assert len(taken) == 1
        wake.set()  # a draft was sent or started
        await asyncio.sleep(1.3)
        assert len(taken) == 2
        wake_file.touch()  # tmux: a session was created or closed
        await asyncio.sleep(1.3)
        assert len(taken) == 3
        await asyncio.sleep(1.2)
        assert len(taken) == 3, "no wake, no snapshot before the interval"
        task.cancel()

    asyncio.run(scenario())


def test_the_snapshot_leaves_the_event_loop_free_while_it_runs() -> None:
    """A snapshot of 8 to 11 s held the daemon's socket for that long (gaia, 2026-11-22)."""
    import asyncio
    import time

    engine = ContextEngine.__new__(ContextEngine)
    engine.take_snapshot = lambda: time.sleep(0.6)  # type: ignore[method-assign]

    async def scenario() -> float:
        started = time.monotonic()
        task = asyncio.create_task(engine.start_continuous(60.0, wake=asyncio.Event()))
        await asyncio.sleep(0.05)  # the snapshot starts here
        await asyncio.sleep(0.05)  # the socket's turn, during the snapshot
        waited = time.monotonic() - started
        task.cancel()
        return waited

    assert asyncio.run(scenario()) < 0.3


_LISTED = "%1|101|/work/a|1|0|0|alpha|bash\n%2|102|/work/b|1|0|0|beta|bash\n"


def _busy(engine: ContextEngine, monkeypatch, collect) -> list[TerminalContext]:
    monkeypatch.setattr(context_engine, "COLLECT_DEADLINE_SECONDS", 0.2)
    monkeypatch.setattr(engine, "_build_agent_resolver", lambda: None)
    monkeypatch.setattr(engine, "_collect_pane", collect)
    with patch("tide_runtime.context_engine.subprocess.run") as run:
        run.return_value = _FakeCompleted(_LISTED)
        return engine.collect_terminal_snapshot()


def test_a_pane_that_is_late_or_unreadable_stays_in_the_snapshot(engine: ContextEngine, monkeypatch) -> None:
    """jgwill/Miadi#1312: a pane left out reads as a session someone closed."""
    late = threading.Event()

    def collect(pane_id, captured_at, info=None):
        if pane_id == "%1":
            late.wait(5)
        raise OSError("busy")

    try:
        terminals = _busy(engine, monkeypatch, collect)
    finally:
        late.set()
    assert [(t.session_name, t.window_index, t.pane_index, t.cwd) for t in terminals] == [
        ("alpha", 0, 0, "/work/a"), ("beta", 0, 0, "/work/b")]


def test_an_unread_pane_keeps_the_agent_last_seen_in_the_same_shell(engine: ContextEngine, monkeypatch) -> None:
    agent = {"kind": "claude", "state": "running", "session_id": "s1"}
    engine._latest_snapshot = ContextSnapshot(terminals=[
        TerminalContext(pid=101, cwd="/old", tmux_pane="%1", session_name="before-rename", agent=agent),
        TerminalContext(pid=999, cwd="/work/b", tmux_pane="%2", session_name="beta", agent=agent)])

    def collect(pane_id, captured_at, info=None):
        raise OSError("busy")

    first, second = _busy(engine, monkeypatch, collect)
    assert (first.session_name, first.cwd, first.agent) == ("alpha", "/work/a", agent)
    assert second.agent is None, "another shell in that pane: nothing is known of its agent"
