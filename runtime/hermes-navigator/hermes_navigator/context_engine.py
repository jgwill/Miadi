# Ref: jgwill/Miadi#265
"""
Context Engine — R2 of Hermes Navigator.

Always-on background collector. Phase 1: TerminalCollector (tmux panes).
Phase 2: EditorCollector. BrowserCollector: deferred.
"""

from __future__ import annotations

import asyncio
import json
import os
import re
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path

from hermes_navigator.models import ContextSnapshot, TerminalContext
from hermes_navigator.paths import get_config_dir
from hermes_navigator.universe_detector import UniverseDetector

_ANSI_ESCAPE = re.compile(r"\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])")
_PROMPT_PATTERNS = re.compile(r"^[\$❯%#>]\s+")
_LOG_MAX_BYTES = 10 * 1024 * 1024  # 10 MB before rotation


def _strip_ansi(text: str) -> str:
    return _ANSI_ESCAPE.sub("", text)


def _extract_commands(scrollback: str, limit: int = 20) -> list[str]:
    """Extract command lines from tmux pane scrollback."""
    commands: list[str] = []
    for line in reversed(scrollback.splitlines()):
        clean = _strip_ansi(line).strip()
        if _PROMPT_PATTERNS.match(clean):
            cmd = _PROMPT_PATTERNS.sub("", clean).strip()
            if cmd:
                commands.append(cmd)
        if len(commands) >= limit:
            break
    return list(reversed(commands))


def _parse_since(since: str) -> datetime | None:
    """Parse a relative time string like '30m', '2h', '1d' into a UTC cutoff datetime."""
    m = re.fullmatch(r"(\d+)([mhd])", since.strip())
    if not m:
        return None
    value, unit = int(m.group(1)), m.group(2)
    delta = {"m": timedelta(minutes=value), "h": timedelta(hours=value), "d": timedelta(days=value)}[unit]
    return datetime.now(timezone.utc) - delta


def _snapshot_before_cutoff(snapshot: "ContextSnapshot", cutoff: datetime) -> bool:
    """Return True if snapshot.timestamp is earlier than the cutoff."""
    ts_str = snapshot.timestamp
    if not ts_str:
        return True
    try:
        ts = datetime.fromisoformat(ts_str)
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        return ts < cutoff
    except ValueError:
        return True


def _dict_to_snapshot(raw: dict) -> "ContextSnapshot":
    """Deserialize a snapshot dict (from JSON) back to a ContextSnapshot."""
    terminals = [
        TerminalContext(
            pid=t["pid"],
            cwd=t["cwd"],
            tmux_pane=t["tmux_pane"],
            universe_id=t.get("universe_id"),
            universe_confidence=t.get("universe_confidence", 0),
            recent_commands=t.get("recent_commands", []),
            is_active=t.get("is_active", False),
            captured_at=t.get("captured_at", ""),
        )
        for t in raw.get("terminals", [])
    ]
    return ContextSnapshot(
        snapshot_id=raw.get("snapshot_id", ""),
        timestamp=raw.get("timestamp", ""),
        terminals=terminals,
        universe_summary=raw.get("universe_summary", {}),
    )


class ContextEngine:
    """
    Collects and stores environment context snapshots.

    Phase 1 scope: TerminalCollector (tmux pane polling) only.
    EditorCollector and BrowserCollector are Phase 2+.
    """

    def __init__(
        self,
        detector: UniverseDetector,
        store_path: Path | None = None,
    ) -> None:
        self._detector = detector
        self._store_path = store_path or (get_config_dir() / "context")
        self._store_path.mkdir(parents=True, exist_ok=True)
        self._latest_snapshot: ContextSnapshot | None = None

    # ------------------------------------------------------------------
    # Terminal collection
    # ------------------------------------------------------------------

    def get_recent_commands(self, pane_id: str, limit: int = 20) -> list[str]:
        """Return recent commands from a tmux pane's scrollback."""
        try:
            result = subprocess.run(
                ["tmux", "capture-pane", "-p", "-t", pane_id, "-S", f"-{limit * 3}"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            return _extract_commands(result.stdout, limit)
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
            return []

    def _get_pane_info(self, pane_id: str) -> dict | None:
        """Get pid, cwd, and is_active for a pane."""
        try:
            result = subprocess.run(
                [
                    "tmux", "display-message", "-p", "-t", pane_id,
                    "#{pane_pid}|#{pane_current_path}|#{pane_active}",
                ],
                capture_output=True,
                text=True,
                timeout=3,
            )
            parts = result.stdout.strip().split("|")
            if len(parts) < 3:
                return None
            pid_str, cwd, active = parts[0], parts[1], parts[2]
            return {
                "pid": int(pid_str) if pid_str.isdigit() else -1,
                "cwd": cwd,
                "is_active": active == "1",
            }
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError, ValueError):
            return None

    def collect_terminal_snapshot(self) -> list[TerminalContext]:
        """Collect current state of all tmux panes."""
        try:
            result = subprocess.run(
                ["tmux", "list-panes", "-a", "-F", "#{pane_id}"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            pane_ids = [p.strip() for p in result.stdout.splitlines() if p.strip()]
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
            return []

        terminals: list[TerminalContext] = []
        captured_at = datetime.now(timezone.utc).isoformat()

        for pane_id in pane_ids:
            info = self._get_pane_info(pane_id)
            if not info:
                continue

            match = self._detector.detect(
                cwd=info["cwd"],
                tmux_pane=pane_id,
            )

            terminals.append(
                TerminalContext(
                    pid=info["pid"],
                    cwd=info["cwd"],
                    tmux_pane=pane_id,
                    universe_id=match.universe_id if match else None,
                    universe_confidence=match.confidence if match else 0,
                    recent_commands=self.get_recent_commands(pane_id),
                    is_active=info["is_active"],
                    captured_at=captured_at,
                )
            )

        return terminals

    def take_snapshot(self) -> ContextSnapshot:
        """Full environment snapshot."""
        terminals = self.collect_terminal_snapshot()

        universe_summary: dict[str, int] = {}
        for t in terminals:
            key = t.universe_id or "unknown"
            universe_summary[key] = universe_summary.get(key, 0) + 1

        snapshot = ContextSnapshot(
            terminals=terminals,
            universe_summary=universe_summary,
        )
        self._latest_snapshot = snapshot
        self._persist_snapshot(snapshot)
        return snapshot

    def _persist_snapshot(self, snapshot: ContextSnapshot) -> None:
        """Write snapshot to latest.json (atomic) and append to log.ndjson (with size-based rotation)."""
        latest = self._store_path / "latest.json"
        log = self._store_path / "log.ndjson"

        data = snapshot.to_dict()

        # Atomic write: write to a temp file then rename into place so readers
        # never see a partial write of latest.json.
        tmp = latest.with_suffix(".json.tmp")
        try:
            with tmp.open("w") as fh:
                json.dump(data, fh, indent=2)
                fh.flush()
                os.fsync(fh.fileno())
            tmp.replace(latest)
        except OSError:
            # Fall back to direct write if rename fails (cross-device edge case)
            with latest.open("w") as fh:
                json.dump(data, fh, indent=2)
            try:
                tmp.unlink(missing_ok=True)
            except OSError:
                pass

        # Rotate log if it exceeds the size limit before appending
        if log.exists() and log.stat().st_size >= _LOG_MAX_BYTES:
            rotated = self._store_path / "log.ndjson.1"
            log.rename(rotated)

        with log.open("a") as fh:
            fh.write(json.dumps(data) + "\n")

    # ------------------------------------------------------------------
    # Query API
    # ------------------------------------------------------------------

    def get_context(
        self,
        universe_id: str | None = None,
        since: str | None = None,
    ) -> ContextSnapshot:
        """
        Return the latest snapshot, optionally filtered.

        ``universe_id``: if set, only terminals in that universe are returned.
        ``since``: relative time string like "30m", "2h", "1d". If the cached
            snapshot is older than this window, the NDJSON log is scanned for the
            most-recent snapshot within the window.
        """
        cutoff: datetime | None = _parse_since(since) if since else None
        snapshot = self._latest_snapshot

        if snapshot is None or (cutoff and _snapshot_before_cutoff(snapshot, cutoff)):
            # Try to satisfy the request from disk
            latest = self._store_path / "latest.json"
            if latest.exists():
                with latest.open() as fh:
                    raw = json.load(fh)
                snapshot = _dict_to_snapshot(raw)

        # If latest.json is still too old, scan the NDJSON log
        if cutoff and snapshot is not None and _snapshot_before_cutoff(snapshot, cutoff):
            from_log = self._scan_log_since(cutoff)
            if from_log is not None:
                snapshot = from_log

        if snapshot is None:
            snapshot = ContextSnapshot()

        if universe_id:
            return snapshot.for_universe(universe_id)

        return snapshot

    def _scan_log_since(self, cutoff: datetime) -> ContextSnapshot | None:
        """Return the most-recent snapshot from log.ndjson that is >= cutoff."""
        log = self._store_path / "log.ndjson"
        if not log.exists():
            return None
        best: ContextSnapshot | None = None
        try:
            with log.open() as fh:
                for line in fh:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        raw = json.loads(line)
                    except json.JSONDecodeError:
                        continue
                    ts_str = raw.get("timestamp", "")
                    if not ts_str:
                        continue
                    try:
                        ts = datetime.fromisoformat(ts_str)
                        if ts.tzinfo is None:
                            ts = ts.replace(tzinfo=timezone.utc)
                    except ValueError:
                        continue
                    if ts >= cutoff:
                        best = _dict_to_snapshot(raw)
        except OSError:
            pass
        return best

    # ------------------------------------------------------------------
    # Continuous collection
    # ------------------------------------------------------------------

    async def start_continuous(self, interval: float = 5.0) -> None:
        """Background polling loop. Runs until task is cancelled."""
        while True:
            try:
                self.take_snapshot()
            except Exception as exc:  # noqa: BLE001
                import sys
                print(f"[context_engine] collection error: {exc}", file=sys.stderr)
            await asyncio.sleep(interval)
