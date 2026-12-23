# Ref: jgwill/Miadi#265
"""
Navigator Daemon — background process for continuous context collection.

Runs ContextEngine.start_continuous() and exposes a Unix socket API
for CLI commands to query state without re-detecting everything each time.

Protocol (versioned envelope, newline-delimited JSON over Unix domain socket):

Request:
  {
    "contract_version": "miadi.tide.daemon.v2",
    "request_id": "<uuid>",
    "action": "get_context",
    "payload": {"domain": "miadi"}
  }

Backward-compatible: older versioned envelopes and the old minimal shape
{"action": "..."} are still accepted during the v2 migration.

Response:
  {"contract_version": "miadi.tide.daemon.v2", "request_id": "<uuid>",
   "ok": true, "data": {...}}

Error:
  {"contract_version": "miadi.tide.daemon.v2", "request_id": null,
   "ok": false, "error": {"code": "unknown_action", "message": "...", "retryable": false}}
"""

from __future__ import annotations

import asyncio
import json
import os
import signal
import stat
import sys
import time
from pathlib import Path

from tide_runtime.audit import AuditLogger
from tide_runtime import clock
from tide_runtime.schedule import Schedule
from tide_runtime import agent_restore
from tide_runtime import draft_judge
from tide_runtime import limit_watch
from tide_runtime import pane_drafts
from tide_runtime import recovery
from tide_runtime import shell_line
from tide_runtime import subscriptions
from tide_runtime import usage_notices
from tide_runtime.config import NavigatorConfig, load_config, save_config
from tide_runtime.context_engine import ContextEngine
from tide_runtime.models import NavigatorMode
from tide_runtime.domain_detector import DomainDetector
from tide_runtime.paths import get_config_dir

DAEMON_CONTRACT_VERSION = "miadi.tide.daemon.v2"
_CONTRACT_VERSION = DAEMON_CONTRACT_VERSION
_MAX_REQUEST_BYTES = 64 * 1024  # 64 KiB


def _is_tide_daemon_process(pid: int) -> bool:
    """True when ``pid`` is a process, not a thread, and its command line runs a tide daemon.

    A pid file left by a daemon that died with the machine can name a pid that belongs,
    after the reboot, to another program or to a thread of one. On 2026-09-28 pid 2216 was
    a thread of smcraft-bridge: ``os.kill(pid, 0)`` accepts thread ids, the owner was the
    same user, and the daemon refused every start for four and a half hours
    (jgwill/Miadi#691). Without /proc there is nothing to check, and the answer stays True,
    which keeps the previous refuse-to-start behaviour.
    """
    status = Path(f"/proc/{pid}/status")
    try:
        lines = status.read_text().splitlines()
    except OSError:
        return True
    for line in lines:
        if line.startswith("Tgid:"):
            try:
                if int(line.split()[1]) != pid:
                    return False
            except (IndexError, ValueError):
                pass
            break
    try:
        raw = Path(f"/proc/{pid}/cmdline").read_bytes()
    except OSError:
        return True
    words = [Path(part.decode(errors="replace")).name for part in raw.split(b"\0") if part]
    return "daemon" in words and any("tide" in word or "ironsilk" in word for word in words)


def _make_response(request_id: str | None, ok: bool, data: object = None, error: dict | None = None) -> dict:
    resp: dict = {
        "contract_version": _CONTRACT_VERSION,
        "request_id": request_id,
        "ok": ok,
    }
    if ok:
        resp["data"] = data
    else:
        resp["error"] = error or {}
    return resp


def _make_error(request_id: str | None, code: str, message: str, retryable: bool = False) -> dict:
    return _make_response(request_id, ok=False, error={
        "code": code,
        "message": message,
        "retryable": retryable,
    })


class NavigatorDaemon:
    """
    Long-running daemon: collects context continuously and serves CLI queries
    via a Unix domain socket.
    """

    def __init__(self, config: NavigatorConfig | None = None) -> None:
        self._config = config or load_config()
        self._detector = DomainDetector(self._config.domains_config_path)
        self._engine = ContextEngine(
            detector=self._detector,
            store_path=self._config.context_log_path.parent,
        )
        self._audit = AuditLogger()
        # Set when a draft is sent or starts its session: the engine takes its snapshot at once.
        self._context_wake = asyncio.Event()
        # Touched by tmux when a session is created or closed (pane_drafts.SESSION_HOOKS).
        self._context_wake_file = get_config_dir() / "context-wake"

    # ------------------------------------------------------------------
    # PID management — single-instance enforcement
    # ------------------------------------------------------------------

    def _check_single_instance(self) -> None:
        """
        Refuse to start if a live daemon owned by the same user is already running.
        Removes stale PID/socket files and logs the cleanup event.
        """
        pid_file = self._config.pid_file_path
        if not pid_file.exists():
            return

        try:
            existing_pid = int(pid_file.read_text().strip())
        except (ValueError, OSError):
            # Unreadable PID file — treat as stale
            self._cleanup_stale(pid_file)
            return

        # The pid file can name this very process: a container restarted from the same image, or a
        # host after a reboot, starts the daemon at the same pid the file kept from the last run.
        if existing_pid == os.getpid():
            self._cleanup_stale(pid_file)
            return

        # On a shared host a stale PID can be reused by another account after a reboot.
        # Check signalling permission before inspecting the process (jgwill/Miadi#691).
        try:
            os.kill(existing_pid, 0)
        except (ProcessLookupError, PermissionError):
            self._cleanup_stale(pid_file)
            return

        if not _is_tide_daemon_process(existing_pid):
            self._cleanup_stale(pid_file)
            return
        try:
            proc_stat = Path(f"/proc/{existing_pid}/status")
            for line in proc_stat.read_text().splitlines():
                if line.startswith("Uid:"):
                    if int(line.split()[1]) != os.getuid():
                        self._cleanup_stale(pid_file)
                        return
                    break
        except OSError:
            pass

        error = {
            "ok": False,
            "error": {
                "code": "daemon_already_running",
                "pid": existing_pid,
                "socket": str(self._config.daemon_socket_path),
            },
        }
        print(json.dumps(error), file=sys.stderr)
        raise SystemExit(1)

    def _cleanup_stale(self, pid_file: Path) -> None:
        """Remove stale PID + socket files and log the event."""
        self._audit.log_daemon_event("stale_pid_cleanup", pid_file=str(pid_file))
        try:
            pid_file.unlink(missing_ok=True)
        except OSError:
            pass
        try:
            self._config.daemon_socket_path.unlink(missing_ok=True)
        except OSError:
            pass

    def _write_pid(self) -> None:
        pid_file = self._config.pid_file_path
        pid_file.parent.mkdir(parents=True, exist_ok=True)
        # Restrict PID file to owner
        pid_file.write_text(str(os.getpid()))
        try:
            os.chmod(pid_file, 0o600)
        except OSError:
            pass

    def _remove_pid(self) -> None:
        try:
            self._config.pid_file_path.unlink(missing_ok=True)
        except OSError:
            pass

    def _apply_startup_mode_policy(self) -> None:
        """
        Daemon restarts default back to observer unless controller persistence
        was explicitly requested.
        """
        if self._config.mode != NavigatorMode.ACTIVE_CONTROLLER:
            return
        if self._config.persist_controller_across_restart:
            return

        self._config.mode = NavigatorMode.OBSERVER
        self._config.controller_enabled_at = ""
        config_dir = self._config.pid_file_path.parent
        save_config(self._config, config_dir=config_dir)
        AuditLogger(audit_dir=config_dir / "audit").log_mode_disabled(
            via="daemon",
            reason="restart_policy",
        )

    # ------------------------------------------------------------------
    # Socket server
    # ------------------------------------------------------------------

    async def _handle_client(
        self,
        reader: asyncio.StreamReader,
        writer: asyncio.StreamWriter,
    ) -> None:
        """Handle a single CLI connection."""
        try:
            # readuntil reads exactly one newline-terminated request.
            # The stream reader's default buffer limit (64 KiB) caps request size.
            raw = await asyncio.wait_for(reader.readuntil(b"\n"), timeout=5.0)
            if not raw.strip():
                return
            try:
                request = json.loads(raw.decode())
            except (json.JSONDecodeError, UnicodeDecodeError):
                request = {}
            response = await self._dispatch(request)
            writer.write(json.dumps(response).encode() + b"\n")
            await writer.drain()
        except (asyncio.IncompleteReadError, asyncio.LimitOverrunError,
                asyncio.TimeoutError, OSError) as exc:
            print(f"[daemon] client handler error: {exc}", file=sys.stderr)
        finally:
            writer.close()

    async def _dispatch(self, request: dict) -> dict:
        """Route a socket request to the appropriate handler."""
        action = request.get("action", "")
        request_id: str | None = request.get("request_id")
        # Merge top-level and payload keys for socket clients.
        payload: dict = request.get("payload", {})
        merged = {**payload, **{k: v for k, v in request.items()
                                if k not in ("action", "payload", "contract_version", "request_id")}}

        if action == "get_context":
            domain = merged.get("domain")
            snapshot = self._engine.get_context(domain_id=domain)
            return _make_response(request_id, ok=True, data=snapshot.to_dict())

        if action == "ping":
            return _make_response(request_id, ok=True, data="pong")

        if action == "detect":
            cwd = merged.get("cwd")
            pane = merged.get("pane")
            match = self._detector.detect(cwd=cwd, tmux_pane=pane)
            if match:
                return _make_response(request_id, ok=True, data={
                    "domain_id": match.domain_id,
                    "confidence": match.confidence,
                    "signal_type": match.signal_type,
                    "source_detail": match.source_detail,
                })
            return _make_response(request_id, ok=True, data=None)

        # Unknown action — fail closed (per 07-mode-and-safety.spec.md)
        return _make_error(
            request_id,
            code="unknown_action",
            message=f"Unknown action: {action!r}",
            retryable=False,
        )

    async def _start_socket_server(self) -> asyncio.AbstractServer:
        """Start Unix domain socket server with user-only permissions."""
        socket_path = self._config.daemon_socket_path
        socket_path.parent.mkdir(parents=True, exist_ok=True)
        # Protect parent directory (user-only)
        try:
            os.chmod(socket_path.parent, 0o700)
        except OSError:
            pass
        socket_path.unlink(missing_ok=True)

        server = await asyncio.start_unix_server(
            self._handle_client,
            path=str(socket_path),
        )
        # Restrict socket to owner after bind
        try:
            os.chmod(socket_path, 0o600)
        except OSError:
            pass
        return server

    # ------------------------------------------------------------------
    # The clock of delayed resolution (tide_runtime/clock.py)
    # ------------------------------------------------------------------

    async def _run_schedule(self) -> None:
        while True:
            try:
                await asyncio.to_thread(lambda: Schedule().tick())
            except Exception as error:
                self._audit.log_daemon_event("schedule.error", error=type(error).__name__)
            await asyncio.sleep(2)

    async def _run_clock(self) -> None:
        """Tick the clock until cancelled. clock.yml is read again at each tick; a failing tick is logged, never fatal."""
        while True:
            interval = clock.DEFAULT_INTERVAL_SECONDS
            try:
                config = clock.load_clock_config()
                interval = config.interval_seconds
                await asyncio.to_thread(clock.tick, config, log=self._audit.log_daemon_event)
            except Exception as error:
                self._audit.log_daemon_event("clock.error", error=f"{type(error).__name__}: {error}")
            await asyncio.sleep(max(interval, 1.0))

    # ------------------------------------------------------------------
    # The account's subscriptions, and the seats the usage limit stopped (jgwill/Miadi#850)
    # ------------------------------------------------------------------

    async def _run_usage(self, interval: float = 60.0) -> None:
        """Keep subscriptions.json fresh and enrol the seats that wait for a reset. The first look is one
        interval after the start, past a boot's restore. A failing look is logged, never fatal."""
        while True:
            await asyncio.sleep(interval)
            try:
                for session, what in await asyncio.to_thread(limit_watch.look):
                    self._audit.log_daemon_event("limit." + what, session=session)
            except Exception as error:
                self._audit.log_daemon_event("limit.error", error=f"{type(error).__name__}: {error}")
            try:
                data = await asyncio.to_thread(subscriptions.refresh)
                await asyncio.to_thread(usage_notices.tick, data)
            except Exception as error:
                self._audit.log_daemon_event("usage.error", error=f"{type(error).__name__}: {error}")

    # ------------------------------------------------------------------
    # Unsent drafts at shell prompts (tide_runtime/pane_drafts.py)
    # ------------------------------------------------------------------

    async def _run_drafts(self, interval: float = pane_drafts.DEFAULT_INTERVAL_SECONDS) -> None:
        """Observe the drafts until cancelled, more often than snapshots: a crash takes what was typed since."""
        store = pane_drafts.DraftStore(get_config_dir())
        wake = store.root / "wake"
        hooked = pruned = 0.0
        opened: dict[str, float] = {}  # panes a person opened whose noted agent was handled, and when
        looked_at: dict = {}  # which session runs where, for the drafts that wait for an agent
        while True:
            looked = time.time()
            try:
                started = await asyncio.to_thread(pane_drafts.tmux_server_started)
                if started != hooked:  # hooks live on the tmux server and go with it
                    store.root.mkdir(parents=True, exist_ok=True, mode=0o700)
                    await asyncio.to_thread(pane_drafts.install_wake_hooks, wake)
                    await asyncio.to_thread(pane_drafts.install_wake_hooks, self._context_wake_file,
                                            pane_drafts.SESSION_HOOKS, pane_drafts.SESSION_HOOK_INDEX)
                    hooked = started
                events = await asyncio.to_thread(pane_drafts.observe, store, server_started=started)
                if pane_drafts.wakes_context(events):
                    self._context_wake.set()
                await asyncio.to_thread(pane_drafts.due, store, server_started=started)
                await asyncio.to_thread(agent_restore.retype_lost, store, started)
                for step in await asyncio.to_thread(agent_restore.give_back, store, started, looked_at):
                    self._audit.log_daemon_event("drafts.given_back", draft=step.session_id, outcome=step.done,
                                                 pane=f"{step.session}:{step.window}.{step.pane}")
                for item, outcome in await asyncio.to_thread(recovery.open_viewed, store, started, opened):
                    self._audit.log_daemon_event("recovery.viewed", pane=item.address, session_id=item.session_id,
                                                 state=item.state, outcome=outcome)
                if looked - pruned > 3600:
                    await asyncio.to_thread(shell_line.prune, store.shells().folder)
                    pruned = looked
            except Exception as error:
                self._audit.log_daemon_event("drafts.error", error=f"{type(error).__name__}: {error}")
            # Look again at the interval, within a second of a hook touching the wake file, or soon when a
            # person was typing at a prompt: their shell gives its line once they pause (jgwill/Miadi#1319).
            for second in range(max(int(interval), 1)):
                if second >= shell_line.QUIET_SECONDS + 1 and store.shells().waiting:
                    break
                await asyncio.sleep(1.0)
                try:
                    if wake.stat().st_mtime > looked:
                        break
                except OSError:
                    pass

    # ------------------------------------------------------------------
    # The drafts flagged for the factory's judgment (tide_runtime/draft_judge.py)
    # ------------------------------------------------------------------

    async def _run_judge(self, interval: float = 60.0) -> None:
        """Judge the flagged drafts when the timer is on and a look is due. Off until
        `tide drafts judge-timer on`; the switch is read again each minute; a failing look is logged, never fatal."""
        store = pane_drafts.DraftStore(get_config_dir())
        while True:
            try:
                records = await asyncio.to_thread(draft_judge.tick, store)
                if records:
                    self._audit.log_daemon_event("drafts.judged", decisions=[
                        {key: record.get(key) for key in ("id", "draft", "decision", "now", "why", "sent", "unchanged")}
                        for record in records])
            except Exception as error:
                self._audit.log_daemon_event("drafts.judge_error", error=f"{type(error).__name__}: {error}")
            await asyncio.sleep(max(interval, 1.0))

    # ------------------------------------------------------------------
    # Main run loop
    # ------------------------------------------------------------------

    async def run(self, interval: float = 5.0) -> None:
        """Start daemon: check single-instance, write PID, start socket server, run collection loop."""
        self._apply_startup_mode_policy()
        self._check_single_instance()
        self._write_pid()
        self._audit.log_daemon_event("daemon.startup", pid=os.getpid())

        loop = asyncio.get_running_loop()
        shutdown_event = asyncio.Event()

        def _request_shutdown() -> None:
            shutdown_event.set()

        installed_signals: list[int] = []
        for sig in (signal.SIGTERM, signal.SIGINT):
            try:
                loop.add_signal_handler(sig, _request_shutdown)
                installed_signals.append(sig)
            except NotImplementedError:
                pass  # Platform does not support signal handlers on the event loop

        try:
            server = await self._start_socket_server()
            async with server:
                engine_task = asyncio.create_task(
                    self._engine.start_continuous(interval, wake=self._context_wake,
                                                  wake_file=self._context_wake_file)
                )
                server_task = asyncio.create_task(server.serve_forever())
                clock_task = asyncio.create_task(self._run_clock())
                schedule_task = asyncio.create_task(self._run_schedule())
                drafts_task = asyncio.create_task(self._run_drafts())
                judge_task = asyncio.create_task(self._run_judge())
                usage_task = asyncio.create_task(self._run_usage())
                shutdown_task = asyncio.create_task(shutdown_event.wait())

                try:
                    done, _ = await asyncio.wait(
                        {engine_task, server_task, clock_task, schedule_task, drafts_task, judge_task, usage_task, shutdown_task},
                        return_when=asyncio.FIRST_COMPLETED,
                    )
                    # Re-raise unexpected task failures (not triggered by shutdown)
                    if shutdown_task not in done:
                        for task in done:
                            task.result()
                finally:
                    for task in (engine_task, server_task, clock_task, schedule_task, drafts_task, judge_task, usage_task, shutdown_task):
                        if not task.done():
                            task.cancel()
                    await asyncio.gather(
                        engine_task,
                        server_task,
                        clock_task,
                        schedule_task,
                        drafts_task,
                        judge_task,
                        usage_task,
                        shutdown_task,
                        return_exceptions=True,
                    )
        finally:
            for sig in installed_signals:
                loop.remove_signal_handler(sig)
            self._audit.log_daemon_event("daemon.shutdown", pid=os.getpid())
            self._remove_pid()
            self._config.daemon_socket_path.unlink(missing_ok=True)


async def query_daemon(request: dict, socket_path: Path) -> dict | None:
    """
    Send a single JSON request to the running daemon via Unix socket.
    Returns the response dict or None if daemon is unreachable.
    """
    if not socket_path.exists():
        return None
    try:
        reader, writer = await asyncio.wait_for(
            asyncio.open_unix_connection(str(socket_path)),
            timeout=3.0,
        )
        writer.write(json.dumps(request).encode() + b"\n")
        await writer.drain()
        raw = await asyncio.wait_for(reader.readline(), timeout=5.0)
        writer.close()
        return json.loads(raw.decode())
    except (OSError, asyncio.TimeoutError, json.JSONDecodeError):
        return None
