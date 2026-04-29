# Ref: jgwill/Miadi#265
"""
Navigator Daemon — background process for continuous context collection.

Runs ContextEngine.start_continuous() and exposes a Unix socket API
for CLI commands to query state without re-detecting everything each time.

Protocol: newline-delimited JSON request/response over a Unix domain socket.
Request:  {"action": "get_context", "universe": "miadi"}
Response: {"ok": true, "data": {...}}
"""

from __future__ import annotations

import asyncio
import json
import os
import signal
import sys
from pathlib import Path

from hermes_navigator.config import NavigatorConfig, load_config
from hermes_navigator.context_engine import ContextEngine
from hermes_navigator.universe_detector import UniverseDetector


class NavigatorDaemon:
    """
    Long-running daemon: collects context continuously and serves CLI queries
    via a Unix domain socket.
    """

    def __init__(self, config: NavigatorConfig | None = None) -> None:
        self._config = config or load_config()
        self._detector = UniverseDetector(self._config.universes_config_path)
        self._engine = ContextEngine(
            detector=self._detector,
            store_path=self._config.context_log_path.parent,
        )

    # ------------------------------------------------------------------
    # PID management
    # ------------------------------------------------------------------

    def _write_pid(self) -> None:
        pid_file = self._config.pid_file_path
        pid_file.parent.mkdir(parents=True, exist_ok=True)
        pid_file.write_text(str(os.getpid()))

    def _remove_pid(self) -> None:
        try:
            self._config.pid_file_path.unlink(missing_ok=True)
        except OSError:
            pass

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
            raw = await asyncio.wait_for(reader.readline(), timeout=5.0)
            request = json.loads(raw.decode())
            response = await self._dispatch(request)
            writer.write(json.dumps(response).encode() + b"\n")
            await writer.drain()
        except (json.JSONDecodeError, asyncio.TimeoutError, OSError) as exc:
            print(f"[daemon] client handler error: {exc}", file=sys.stderr)
        finally:
            writer.close()

    async def _dispatch(self, request: dict) -> dict:
        """Route a socket request to the appropriate handler."""
        action = request.get("action", "")

        if action == "get_context":
            universe = request.get("universe")
            snapshot = self._engine.get_context(universe_id=universe)
            return {"ok": True, "data": snapshot.to_dict()}

        if action == "ping":
            return {"ok": True, "data": "pong"}

        if action == "detect":
            cwd = request.get("cwd")
            pane = request.get("pane")
            match = self._detector.detect(cwd=cwd, tmux_pane=pane)
            if match:
                return {
                    "ok": True,
                    "data": {
                        "universe_id": match.universe_id,
                        "confidence": match.confidence,
                        "signal_type": match.signal_type,
                        "source_detail": match.source_detail,
                    },
                }
            return {"ok": True, "data": None}

        return {"ok": False, "error": f"Unknown action: {action!r}"}

    async def _start_socket_server(self) -> asyncio.AbstractServer:
        """Start Unix domain socket server."""
        socket_path = self._config.daemon_socket_path
        socket_path.parent.mkdir(parents=True, exist_ok=True)
        socket_path.unlink(missing_ok=True)

        server = await asyncio.start_unix_server(
            self._handle_client,
            path=str(socket_path),
        )
        return server

    # ------------------------------------------------------------------
    # Main run loop
    # ------------------------------------------------------------------

    async def run(self, interval: float = 5.0) -> None:
        """Start daemon: write PID, start socket server, run collection loop."""
        self._write_pid()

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
                    self._engine.start_continuous(interval)
                )
                server_task = asyncio.create_task(server.serve_forever())
                shutdown_task = asyncio.create_task(shutdown_event.wait())

                try:
                    done, _ = await asyncio.wait(
                        {engine_task, server_task, shutdown_task},
                        return_when=asyncio.FIRST_COMPLETED,
                    )
                    # Re-raise unexpected task failures (not triggered by shutdown)
                    if shutdown_task not in done:
                        for task in done:
                            task.result()
                finally:
                    for task in (engine_task, server_task, shutdown_task):
                        if not task.done():
                            task.cancel()
                    await asyncio.gather(
                        engine_task,
                        server_task,
                        shutdown_task,
                        return_exceptions=True,
                    )
        finally:
            for sig in installed_signals:
                loop.remove_signal_handler(sig)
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
