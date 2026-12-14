# Ref: jgwill/Miadi#691
"""A pid file only blocks the start when it names a running tide daemon."""

from __future__ import annotations

import errno
import os
import subprocess
import sys
import threading
from pathlib import Path

import pytest

from tide_runtime.config import NavigatorConfig
from tide_runtime.daemon import NavigatorDaemon, _is_tide_daemon_process


def _daemon(tmp_path: Path) -> NavigatorDaemon:
    return NavigatorDaemon(NavigatorConfig(
        context_log_path=tmp_path / "context" / "log.ndjson",
        domains_config_path=tmp_path / "domains.yml",
        pid_file_path=tmp_path / "daemon.pid",
        latest_snapshot_path=tmp_path / "context" / "latest.json",
        daemon_socket_path=tmp_path / "daemon.sock",
    ))


def test_a_thread_id_in_the_pid_file_is_stale(tmp_path: Path) -> None:
    """2026-09-28: pid 2216 was a thread of smcraft-bridge, and the daemon refused to start."""
    ready, release = threading.Event(), threading.Event()
    thread_id: list[int] = []

    def worker() -> None:
        thread_id.append(threading.get_native_id())
        ready.set()
        release.wait(5)

    thread = threading.Thread(target=worker)
    thread.start()
    ready.wait(5)
    try:
        assert not _is_tide_daemon_process(thread_id[0])
        daemon = _daemon(tmp_path)
        (tmp_path / "daemon.pid").write_text(str(thread_id[0]))
        daemon._check_single_instance()
        assert not (tmp_path / "daemon.pid").exists()
    finally:
        release.set()
        thread.join()


def test_another_program_of_the_same_user_is_stale(tmp_path: Path) -> None:
    other = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(30)"])
    try:
        daemon = _daemon(tmp_path)
        (tmp_path / "daemon.pid").write_text(str(other.pid))
        daemon._check_single_instance()
        assert not (tmp_path / "daemon.pid").exists()
    finally:
        other.kill()
        other.wait()


def test_a_running_tide_daemon_still_blocks_the_start(tmp_path: Path) -> None:
    fake = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(30)", "tide", "daemon"])
    try:
        assert _is_tide_daemon_process(fake.pid)
        daemon = _daemon(tmp_path)
        (tmp_path / "daemon.pid").write_text(str(fake.pid))
        with pytest.raises(SystemExit):
            daemon._check_single_instance()
        assert (tmp_path / "daemon.pid").exists()
    finally:
        fake.kill()
        fake.wait()


def test_its_own_pid_from_a_previous_run_is_stale(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """2026-10-20: the swarm container restarted, its daemon started at pid 13 again, read 13
    from the pid file the last container left, and refused to start beside itself."""
    import tide_runtime.daemon as daemon_module

    monkeypatch.setattr(daemon_module, "_is_tide_daemon_process", lambda pid: True)
    daemon = _daemon(tmp_path)
    (tmp_path / "daemon.pid").write_text(str(os.getpid()))
    daemon._check_single_instance()
    assert not (tmp_path / "daemon.pid").exists()


def test_pid_reused_by_another_account_is_stale(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    daemon = _daemon(tmp_path)
    pid = os.getpid() + 1
    pid_file = tmp_path / "daemon.pid"
    socket = tmp_path / "daemon.sock"
    pid_file.write_text(str(pid))
    socket.touch()

    def signal_foreign_process(target: int, signal: int) -> None:
        assert (target, signal) == (pid, 0)
        raise PermissionError(errno.EPERM, os.strerror(errno.EPERM))

    monkeypatch.setattr(os, "kill", signal_foreign_process)
    daemon._check_single_instance()
    assert not pid_file.exists()
    assert not socket.exists()
