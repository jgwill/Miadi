# Ref: jgwill/Miadi#265
"""
Context Engine — R2 of Tide Runtime.

Always-on background collector. Phase 1: TerminalCollector (tmux panes)
plus read-only desktop window observation. Phase 2: EditorCollector.
BrowserCollector: deferred.
"""

from __future__ import annotations

import asyncio
import json
import os
import re
import sqlite3
import subprocess
from concurrent.futures import ThreadPoolExecutor, wait
from dataclasses import replace
from datetime import datetime, timedelta, timezone
from pathlib import Path

from tide_runtime.account import local_account
from tide_runtime.desktop_observer import DesktopObserver
from tide_runtime.models import ContextSnapshot, TerminalContext, WindowEvent
from tide_runtime.pane_agents import PaneAgentResolver
from tide_runtime.paths import get_config_dir
from tide_runtime.secret_sanitizer import sanitize_secrets
from tide_runtime.domain_detector import DomainDetector

_ANSI_ESCAPE = re.compile(r"\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])")
_PROMPT_PATTERNS = re.compile(r"^[\$❯%#>]\s+")
_LOG_MAX_BYTES = 10 * 1024 * 1024  # 10 MB before rotation
_INDEX_SCHEMA = """
CREATE TABLE IF NOT EXISTS context_snapshots (
    snapshot_id     TEXT PRIMARY KEY,
    timestamp       TEXT NOT NULL,
    timestamp_epoch REAL NOT NULL,
    payload         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_context_snapshots_timestamp_epoch
    ON context_snapshots(timestamp_epoch);
"""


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


def _parse_timestamp(timestamp: str) -> datetime | None:
    """Parse a snapshot timestamp as an aware UTC datetime."""
    if not timestamp:
        return None
    try:
        ts = datetime.fromisoformat(timestamp)
    except ValueError:
        return None
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return ts.astimezone(timezone.utc)


def _timestamp_epoch(timestamp: str) -> float:
    """Return a sortable epoch for snapshot index queries."""
    ts = _parse_timestamp(timestamp)
    if ts is None:
        return 0.0
    return ts.timestamp()


def _snapshot_before_cutoff(snapshot: "ContextSnapshot", cutoff: datetime) -> bool:
    """Return True if snapshot.timestamp is earlier than the cutoff."""
    ts = _parse_timestamp(snapshot.timestamp)
    if ts is None:
        return True
    return ts < cutoff


def _dict_to_snapshot(raw: dict) -> "ContextSnapshot":
    """Deserialize a snapshot dict (from JSON) back to a ContextSnapshot."""
    terminals = [
        TerminalContext(
            pid=t["pid"],
            cwd=t["cwd"],
            tmux_pane=t["tmux_pane"],
            # Snapshots written before these fields existed simply lack them.
            session_name=t.get("session_name", ""),
            window_name=t.get("window_name", ""),
            window_index=t.get("window_index"),
            pane_index=t.get("pane_index"),
            agent=t.get("agent"),
            tool=t.get("tool"),
            account=t.get("account"),
            domain_id=t.get("domain_id"),
            domain_confidence=t.get("domain_confidence", 0),
            recent_commands=t.get("recent_commands", []),
            is_active=t.get("is_active", False),
            captured_at=t.get("captured_at", ""),
        )
        for t in raw.get("terminals", [])
    ]
    desktop_windows = [
        WindowEvent(
            timestamp=w.get("timestamp", ""),
            window_id=w.get("window_id", ""),
            app=w.get("app", ""),
            title=w.get("title", ""),
            pid=w.get("pid", 0),
            cwd=w.get("cwd"),
            repo_root=w.get("repo_root"),
            domain_id=w.get("domain_id"),
            domain_confidence=w.get("domain_confidence", 0),
            activity_id=w.get("activity_id"),
            desktop_id=w.get("desktop_id"),
            focus_state=w.get("focus_state", "background"),
            context_confidence=w.get("context_confidence", 0),
        )
        for w in raw.get("desktop_windows", [])
    ]
    return ContextSnapshot(
        snapshot_id=raw.get("snapshot_id", ""),
        timestamp=raw.get("timestamp", ""),
        terminals=terminals,
        desktop_windows=desktop_windows,
        domain_summary=raw.get("domain_summary", {}),
    )


COLLECT_DEADLINE_SECONDS = 12.0  # how long one snapshot waits for the details of its panes
_PANE_INFO_FORMAT = ("#{pane_pid}|#{pane_current_path}|#{pane_active}"
                     "|#{window_index}|#{pane_index}|#{session_name}|#{window_name}")


class ContextEngine:
    """
    Collects and stores environment context snapshots.

    Phase 1 scope: tmux pane polling plus DesktopObserver window snapshots.
    EditorCollector and BrowserCollector are Phase 2+.
    """

    def __init__(
        self,
        detector: DomainDetector,
        store_path: Path | None = None,
        desktop_observer: DesktopObserver | None = None,
    ) -> None:
        self._detector = detector
        self._store_path = store_path or (get_config_dir() / "context")
        self._store_path.mkdir(parents=True, exist_ok=True)
        self._desktop_observer = desktop_observer or DesktopObserver()
        self._latest_snapshot: ContextSnapshot | None = None
        self._agent_resolver: PaneAgentResolver | None = None
        # The account every pane this engine reads belongs to: tmux answers for this
        # process's own server (jgwill/Miadi#1162).
        self._account = local_account()

    @property
    def _index_path(self) -> Path:
        return self._store_path / "snapshots.sqlite3"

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
                timeout=1,
            )
            return _extract_commands(sanitize_secrets(result.stdout), limit)
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
            return []

    def _get_pane_info(self, pane_id: str) -> dict | None:
        """Get pid, cwd, is_active, and the session/window names for a pane.

        The two names are appended to the format string this call ALREADY makes,
        so they cost nothing: one tmux round-trip per pane before, one after.
        They are the only human-readable identity a pane has — the cockpit used
        to render a bare "%42" and leave the operator guessing which of several
        identical rows to open.

        `maxsplit=6` matters: a window name is user-set and may itself contain
        "|", and it is the LAST field, so capping the split lets it keep any
        separator it carries instead of losing everything after the first one.

        The window and pane indexes ride the same round-trip. They are the address a
        restore finds again, because tmux renumbers pane ids every time its server
        starts (jgwill/Miadi#691).
        """
        try:
            result = subprocess.run(
                ["tmux", "display-message", "-p", "-t", pane_id, _PANE_INFO_FORMAT],
                capture_output=True,
                text=True,
                timeout=1,
            )
            return self._parse_pane_info(result.stdout)
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError, ValueError):
            return None

    @staticmethod
    def _parse_pane_info(line: str) -> dict | None:
        parts = line.strip().split("|", 6)
        if len(parts) < 3:
            return None
        pid_str, cwd, active = parts[0], parts[1], parts[2]
        return {
            "pid": int(pid_str) if pid_str.isdigit() else -1,
            "cwd": cwd,
            "is_active": active == "1",
            # A tmux too old to know these formats, or a truncated reply,
            # degrades to "" rather than failing the whole pane — a pane
            # without a title is still a pane worth showing.
            "window_index": int(parts[3]) if len(parts) > 3 and parts[3].isdigit() else None,
            "pane_index": int(parts[4]) if len(parts) > 4 and parts[4].isdigit() else None,
            "session_name": parts[5] if len(parts) > 5 else "",
            "window_name": parts[6] if len(parts) > 6 else "",
        }

    def _last_seen(self, pane_id: str, pid: int) -> TerminalContext | None:
        """What the previous snapshot of this daemon held for the same pane and shell."""
        for terminal in self._latest_snapshot.terminals if self._latest_snapshot else []:
            if terminal.tmux_pane == pane_id and terminal.pid == pid:
                return terminal
        return None

    def _unread_pane(self, pane_id: str, info: dict, captured_at: str) -> TerminalContext:
        """A pane tmux lists whose details could not be read: its address now, the rest as last seen.

        A pane left out reads as a session someone closed and an agent that ended. Between 2026-12-14 and
        2026-12-17 live sessions were missing from 15 snapshots of a busy gaia (jgwill/Miadi#1312)."""
        last = self._last_seen(pane_id, info["pid"])
        if last is not None:
            return replace(last, **info)
        return TerminalContext(tmux_pane=pane_id, account=self._account, captured_at=captured_at, **info)

    def _collect_pane(self, pane_id: str, captured_at: str, info: dict | None = None) -> TerminalContext | None:
        """Collect context for a single pane (runs in thread pool)."""
        info = info or self._get_pane_info(pane_id)
        if not info:
            return None
        match = self._detector.detect(cwd=info["cwd"], tmux_pane=pane_id)
        resolver = self._agent_resolver
        last = self._last_seen(pane_id, info["pid"])
        agent, tool = (last.agent, last.tool) if last is not None else (None, None)  # kept when unreadable
        if resolver is not None:
            try:
                agent = resolver.agent_for(
                    info["pid"], info.get("session_name", ""),
                    info.get("window_index"), info.get("pane_index"),
                )
            except Exception:  # an agent that cannot be read costs neither the pane nor what was known of it
                pass
            try:
                tool = resolver.tool_for(info.get("session_name", ""), info.get("window_index"), info.get("pane_index"))
            except Exception:
                pass
        return TerminalContext(
            pid=info["pid"],
            cwd=info["cwd"],
            tmux_pane=pane_id,
            session_name=info.get("session_name", ""),
            window_name=info.get("window_name", ""),
            window_index=info.get("window_index"),
            pane_index=info.get("pane_index"),
            agent=agent,
            tool=tool,
            account=self._account,
            domain_id=match.domain_id if match else None,
            domain_confidence=match.confidence if match else 0,
            recent_commands=self.get_recent_commands(pane_id),
            is_active=info["is_active"],
            captured_at=captured_at,
        )

    def _build_agent_resolver(self) -> PaneAgentResolver | None:
        """One resolver per collection: the process tree and the binding lines, read once."""
        try:
            result = subprocess.run(
                ["tmux", "display-message", "-p", "#{socket_path}|#{start_time}"],
                capture_output=True,
                text=True,
                timeout=2,
            )
            socket_path, _, start = result.stdout.strip().partition("|")
            return PaneAgentResolver(socket_path, float(start or 0), account=self._account)
        except Exception:
            return None

    def collect_terminal_snapshot(self) -> list[TerminalContext]:
        """Every pane tmux lists, its details read in parallel.

        One ``list-panes`` gives each pane's address, so a pane whose details are late or unreadable is
        still in the snapshot (``_unread_pane``)."""
        try:
            result = subprocess.run(
                ["tmux", "list-panes", "-a", "-F", "#{pane_id}|" + _PANE_INFO_FORMAT],
                capture_output=True,
                text=True,
                timeout=5,
            )
            listed = [line.strip().partition("|") for line in result.stdout.splitlines() if line.strip()]
            panes = {pane_id: self._parse_pane_info(rest) for pane_id, _, rest in listed}
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
            return []

        # No panes is a NORMAL state, not a failure: tmux is installed but its
        # server is not running, which is every host before the first session is
        # created. `ThreadPoolExecutor(max_workers=0)` raises ValueError, so
        # without this guard "no sessions yet" crashed the whole collection and
        # took `tide context` and the daemon poll down with it.
        if not panes:
            return []

        captured_at = datetime.now(timezone.utc).isoformat()
        self._agent_resolver = self._build_agent_resolver()

        pool = ThreadPoolExecutor(max_workers=min(len(panes), 64))
        try:
            futures = {pane_id: pool.submit(self._collect_pane, pane_id, captured_at, info)
                       for pane_id, info in panes.items()}
            wait(futures.values(), timeout=COLLECT_DEADLINE_SECONDS)
        finally:
            pool.shutdown(wait=False, cancel_futures=True)  # a late pane ends on its own commands' timeouts
        terminals: list[TerminalContext] = []
        for pane_id, future in futures.items():
            terminal = None
            if future.done() and not future.cancelled() and future.exception() is None:
                terminal = future.result()
            info = panes[pane_id]
            if terminal is None and info is not None:
                terminal = self._unread_pane(pane_id, info, captured_at)
            if terminal is not None:
                terminals.append(terminal)
        return terminals

    def collect_desktop_snapshot(self) -> list[WindowEvent]:
        """Collect current desktop windows and attach domain matches."""
        try:
            windows = self._desktop_observer.enumerate_windows()
        except (OSError, PermissionError):
            return []

        for window in windows:
            path = window.repo_root or window.cwd
            if not path:
                continue
            try:
                match = self._detector.detect(cwd=path)
            except (OSError, PermissionError):
                continue
            if match:
                window.domain_id = match.domain_id
                window.domain_confidence = match.confidence
        return windows

    def take_snapshot(self) -> ContextSnapshot:
        """Full environment snapshot."""
        terminals = self.collect_terminal_snapshot()
        desktop_windows = self.collect_desktop_snapshot()

        domain_summary: dict[str, int] = {}
        for t in terminals:
            key = t.domain_id or "unknown"
            domain_summary[key] = domain_summary.get(key, 0) + 1
        for w in desktop_windows:
            key = w.domain_id or "unknown"
            domain_summary[key] = domain_summary.get(key, 0) + 1

        snapshot = ContextSnapshot(
            terminals=terminals,
            desktop_windows=desktop_windows,
            domain_summary=domain_summary,
        )
        self._latest_snapshot = snapshot
        self._persist_snapshot(snapshot)
        return snapshot

    def _persist_snapshot(self, snapshot: ContextSnapshot) -> None:
        """Write snapshot to latest.json (atomic) and append to log.ndjson (with size-based rotation)."""
        latest = self._store_path / "latest.json"
        log = self._store_path / "log.ndjson"

        data = snapshot.to_dict()
        payload = json.dumps(data)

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
            fh.write(payload + "\n")

        self._index_snapshot(data, payload)

    def _index_snapshot(self, data: dict, payload: str) -> None:
        """Record a durable snapshot lookup by id and timestamp."""
        snapshot_id = data.get("snapshot_id")
        timestamp = data.get("timestamp")
        if not snapshot_id or not timestamp:
            return

        try:
            with sqlite3.connect(self._index_path) as conn:
                conn.executescript(_INDEX_SCHEMA)
                conn.execute(
                    """
                    INSERT OR REPLACE INTO context_snapshots
                        (snapshot_id, timestamp, timestamp_epoch, payload)
                    VALUES (?, ?, ?, ?)
                    """,
                    (
                        snapshot_id,
                        timestamp,
                        _timestamp_epoch(timestamp),
                        payload,
                    ),
                )
                self._prune_index(conn)
        except (OSError, sqlite3.Error):
            # latest.json and log.ndjson remain the authoritative write path.
            # Index failures should degrade lookup, not collection.
            return

    def _prune_index(self, conn: sqlite3.Connection) -> None:
        """Bound the snapshot index, because nothing else ever did.

        This index is append-only and had no retention of any kind. Measured on a
        live host 2026-07-30: 16 KB per snapshot at a 60s interval is 23 MB/day
        and 8.4 GB/year, and the store found there had reached **4.2 GiB** at the
        older 15s interval — a list of open terminals, kept forever, that nobody
        went looking for until they were looking for something else.

        Two bounds, and the floor is the one that matters. Age alone would empty
        the index the first time the daemon woke after a fortnight off, deleting
        the snapshots it had just written; so the newest ``keep_min`` rows survive
        whatever the dates say. Defaults hold roughly a week at 60s.

            TIDE_INDEX_KEEP_DAYS   default 7    · 0 disables pruning entirely
            TIDE_INDEX_KEEP_MIN    default 200  · never fewer than this many rows

        Deliberately no VACUUM here: it takes an exclusive lock and rewrites the
        file, which is not something a collector should do inside a tick. Freed
        pages are reused by subsequent inserts, so the file stops growing without
        ever pausing collection. Reclaiming the space on disk is a maintenance
        job's business — scripts/ops/tide-store-prune.sh in the platform repo.
        """
        try:
            keep_days = float(os.environ.get("TIDE_INDEX_KEEP_DAYS", "7"))
            keep_min = int(os.environ.get("TIDE_INDEX_KEEP_MIN", "200"))
        except ValueError:
            keep_days, keep_min = 7.0, 200
        if keep_days <= 0:
            return

        cutoff = datetime.now(timezone.utc).timestamp() - keep_days * 86400
        conn.execute(
            """
            DELETE FROM context_snapshots
             WHERE timestamp_epoch < ?
               AND snapshot_id NOT IN (
                   SELECT snapshot_id FROM context_snapshots
                    ORDER BY timestamp_epoch DESC
                    LIMIT ?)
            """,
            (cutoff, keep_min),
        )

    def _snapshot_from_index_payload(self, payload: str) -> ContextSnapshot | None:
        try:
            raw = json.loads(payload)
        except json.JSONDecodeError:
            return None
        return _dict_to_snapshot(raw)

    def get_snapshot(
        self,
        snapshot_id: str,
        domain_id: str | None = None,
    ) -> ContextSnapshot | None:
        """
        Resolve a persisted snapshot by id without scanning log.ndjson.

        This is the stable lookup surface for session continuity flows that store
        snapshot ids in ``NamedSession.context_refs``.
        """
        if not snapshot_id:
            return None

        snapshot: ContextSnapshot | None = None
        row = None
        if self._index_path.exists():
            try:
                with sqlite3.connect(self._index_path) as conn:
                    conn.executescript(_INDEX_SCHEMA)
                    row = conn.execute(
                        """
                        SELECT payload FROM context_snapshots
                        WHERE snapshot_id = ?
                        """,
                        (snapshot_id,),
                    ).fetchone()
            except (OSError, sqlite3.Error):
                row = None

        if row is not None:
            snapshot = self._snapshot_from_index_payload(row[0])

        if snapshot is None:
            latest = self._store_path / "latest.json"
            if latest.exists():
                try:
                    with latest.open() as fh:
                        raw = json.load(fh)
                except (OSError, json.JSONDecodeError):
                    raw = {}
                if raw.get("snapshot_id") == snapshot_id:
                    snapshot = _dict_to_snapshot(raw)

        if snapshot is None:
            return None
        if domain_id:
            return snapshot.for_domain(domain_id)
        return snapshot

    # ------------------------------------------------------------------
    # Query API
    # ------------------------------------------------------------------

    def get_context(
        self,
        domain_id: str | None = None,
        since: str | None = None,
    ) -> ContextSnapshot:
        """
        Return the latest snapshot, optionally filtered.

        ``domain_id``: if set, only terminals in that domain are returned.
        ``since``: relative time string like "30m", "2h", "1d". If the cached
            snapshot is older than this window, the snapshot index is queried
            before falling back to log.ndjson.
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

        # If latest.json is missing or still too old, query the index before
        # falling back to the linear NDJSON path used by pre-index stores.
        if cutoff and (snapshot is None or _snapshot_before_cutoff(snapshot, cutoff)):
            from_index = self._get_latest_snapshot_since_from_index(cutoff)
            if from_index is not None:
                snapshot = from_index
            else:
                from_log = self._scan_log_since(cutoff)
                if from_log is not None:
                    snapshot = from_log

        if snapshot is None:
            snapshot = ContextSnapshot()

        if domain_id:
            return snapshot.for_domain(domain_id)

        return snapshot

    def _get_latest_snapshot_since_from_index(
        self, cutoff: datetime
    ) -> ContextSnapshot | None:
        """Return the most-recent indexed snapshot at or after cutoff."""
        if not self._index_path.exists():
            return None

        try:
            with sqlite3.connect(self._index_path) as conn:
                conn.executescript(_INDEX_SCHEMA)
                row = conn.execute(
                    """
                    SELECT payload FROM context_snapshots
                    WHERE timestamp_epoch >= ?
                    ORDER BY timestamp_epoch DESC, snapshot_id DESC
                    LIMIT 1
                    """,
                    (cutoff.astimezone(timezone.utc).timestamp(),),
                ).fetchone()
        except (OSError, sqlite3.Error):
            return None

        if row is None:
            return None
        return self._snapshot_from_index_payload(row[0])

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
                    ts = _parse_timestamp(ts_str)
                    if ts is None:
                        continue
                    if ts >= cutoff:
                        best = _dict_to_snapshot(raw)
        except OSError:
            pass
        return best

    # ------------------------------------------------------------------
    # Continuous collection
    # ------------------------------------------------------------------

    async def start_continuous(self, interval: float = 5.0, wake: asyncio.Event | None = None,
                               wake_file: Path | None = None) -> None:
        """Background polling loop. Runs until task is cancelled.

        With ``wake`` or ``wake_file``, a snapshot is also taken within a second of ``wake`` being
        set or ``wake_file`` being touched, and never twice in the same second. The daemon sets
        ``wake`` when a draft is sent or starts its session, and tmux touches ``wake_file`` when a
        session is created or closed: a session a draft started is listed in seconds, not at the
        next interval (60 s on gaia, jgwill/Miadi#1082).

        The snapshot runs in a worker thread: with 228 panes it takes 8 to 11 s on gaia, and in the
        event loop it held the daemon's socket and its drafts observation for that long. It only
        replaces ``_latest_snapshot`` when done, and each write opens its own sqlite connection."""
        import time

        while True:
            looked = time.time()
            try:
                await asyncio.to_thread(self.take_snapshot)
            except Exception as exc:  # noqa: BLE001
                import sys
                print(f"[context_engine] collection error: {exc}", file=sys.stderr)
            if wake is None and wake_file is None:
                await asyncio.sleep(interval)
                continue
            for _ in range(max(int(interval), 1)):
                await asyncio.sleep(1.0)
                if wake is not None and wake.is_set():
                    wake.clear()
                    break
                if wake_file is not None:
                    try:
                        if wake_file.stat().st_mtime > looked:
                            break
                    except OSError:
                        pass

    def ingest_external_match(self, match: "DomainMatch") -> None:
        """Accept a DomainMatch from an external source (e.g. Zellij bridge).

        Phase 2 seam: the match is merged into the live context snapshot.
        Currently a stub — Phase 2 will integrate with _update_snapshot().
        # Ref: jgwill/Miadi#265
        """
        # Phase 2: merge match into live snapshot
        # For now, emit a debug log so the bridge call is not silent
        import logging

        logging.getLogger(__name__).debug(
            "ingest_external_match: source=%s confidence=%s",
            getattr(match, "source", "unknown"),
            getattr(match, "confidence", "?"),
        )
