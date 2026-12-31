"""Proofs for the one-time scheduler, including a real disposable tmux server."""
import json
import shlex
import subprocess
import sys
import threading
import time
from dataclasses import replace
from datetime import datetime, timezone
from pathlib import Path

import pytest
from click.testing import CliRunner

from tide_runtime import scheduled_prompt as prompt
from tide_runtime.schedule import ACTIONS, Schedule, due_time
from tide_runtime.schedule_cli import schedule

FIXTURES = Path(__file__).parent / "fixtures" / "schedule"


@pytest.mark.parametrize(("name", "status"), [
    ("clear", 0), ("answered-narrow", 0), ("composing", 1), ("busy-narrow", 2),
])
def test_factory_guard(name, status):
    with (FIXTURES / (name + ".txt")).open() as source:
        assert subprocess.run(["bash", prompt.GUARD, "-", "--quiet"], stdin=source).returncode == status


def test_worker_race_and_crash(tmp_path, monkeypatch):
    entered, release = threading.Event(), threading.Event()
    calls = []

    def crash(pane, payload):
        calls.append(pane)
        entered.set()
        assert release.wait(5)
        raise SystemExit()

    action = replace(ACTIONS["deliver_prompt"], prepare=lambda _: ("%9", ""), cursor=lambda _: None, send=crash)
    monkeypatch.setitem(ACTIONS, "deliver_prompt", action)
    queue = Schedule(tmp_path)
    job = queue.add("deliver_prompt", {}, 0)

    def run():
        with pytest.raises(SystemExit):
            queue.tick()

    thread = threading.Thread(target=run)
    thread.start()
    try:
        assert entered.wait(5)
        Schedule(tmp_path).tick()
        for operation in ("edit", "cancel", "delete"):
            with pytest.raises(ValueError):
                queue.change(job, operation)
    finally:
        release.set()
        thread.join(5)
    Schedule(tmp_path).tick()
    assert queue.show(job)["status"] == "uncertain"
    assert calls == ["%9"]


@pytest.mark.parametrize("operation", ["edit", "cancel", "delete"])
def test_change_wins_before_claim(tmp_path, monkeypatch, operation):
    queue = Schedule(tmp_path)
    job = queue.add("deliver_prompt", {}, 0)

    def prepare(_):
        queue.change(job, operation, due=time.time() + 3600)
        return "%1", ""

    monkeypatch.setitem(ACTIONS, "deliver_prompt", replace(ACTIONS["deliver_prompt"],
        prepare=prepare, cursor=lambda _: None, send=lambda *_: pytest.fail("stale job sent")))
    queue.tick()
    if operation == "delete":
        assert queue.list(True) == []
    else:
        assert queue.show(job)["status"] == ("cancelled" if operation == "cancel" else "pending")


def test_local_dst(monkeypatch):
    with monkeypatch.context() as env:
        env.setenv("TZ", "America/Toronto")
        time.tzset()
        try:
            for value in ["2026-11-01 01:30", "2026-03-08 02:30"]:
                with pytest.raises(ValueError):
                    due_time(value)
            assert due_time("2026-11-01T01:30-05:00") - due_time("2026-11-01T01:30-04:00") == 3600
        finally:
            env.undo()
            time.tzset()


def test_named_agent_delivery(tmp_path, monkeypatch):
    """Real tmux and binding reader; disposable agent echoes input to its receipt file."""
    # TMUX selects our private server for *every* Tide helper, even from another tmux client.
    socket = tmp_path / "s"
    monkeypatch.setenv("TMUX", f"{socket},0,0")
    monkeypatch.setenv("MIADI_HOME", str(tmp_path / "state"))
    monkeypatch.setenv("CLAUDE_SESSIONDATA_ROOT", str(tmp_path / "capture"))
    target = {"agent": "claude", "session_id": "schedule-test"}
    capture = prompt.capture_path({"target": target})
    capture.parent.mkdir(parents=True)
    message = "Investigate the first question.\nThen report what changed."
    script = tmp_path / "claude"
    script.write_text("""import os, sys, tty, json
from pathlib import Path
tty.setraw(0)
os.write(1, b'\\x1b[?2004h')
os.write(1, Path(sys.argv[1]).read_bytes().replace(b'\\n', b'\\r\\n'))
data = b''
while True:
    data += os.read(0, 65536)
    if data.endswith(b'\\x1b[201~\\r'):
        text = data.split(b'\\x1b[200~')[-1][:-7].replace(b'\\r', b'\\n').decode()
        with open(sys.argv[2], 'a') as out:
            print(json.dumps({'prompt': text}), file=out)
        data = b''
""")
    args = [sys.executable, str(script), str(FIXTURES / "clear.txt"), str(capture)]
    tmux = ["tmux", "-S", str(socket)]
    subprocess.run([*tmux, "-f", "/dev/null", "new-session", "-d", "-x", "120",
                    "-s", "writing-desk", "exec " + shlex.join(args)], check=True)
    try:
        pane, pid = subprocess.check_output([*tmux, "display-message", "-p",
                                             "#{pane_id} #{pane_pid}"], text=True).split()
        line = dict(target, event="session.start", pid=int(pid), at=datetime.now(timezone.utc).isoformat(),
                    tmux=dict(session="writing-desk", pane=0, window=0, pane_id=pane, socket=str(socket)))
        # Respect the tmux installation's configured base indices.
        indices = subprocess.check_output([*tmux, "display-message", "-p", "#{window_index} #{pane_index}"],
                                          text=True).split()
        line["tmux"].update(window=int(indices[0]), pane=int(indices[1]))
        bindings = prompt.bindings_path()
        bindings.parent.mkdir(parents=True)
        bindings.write_text(json.dumps(line) + "\n")
        file = tmp_path / "instructions"
        file.write_text(message)
        cli = CliRunner()
        def invoke(*args):
            result = cli.invoke(schedule, args)
            assert result.exit_code == 0, (result.output, result.exception)
            return result.output
        job = invoke("add", "--session", "writing-desk", "--at", "2099-01-01", "--file", str(file)).split()[0]
        file.unlink()
        queue = Schedule()
        queue.tick()
        assert not capture.exists()
        assert job in invoke("list")
        invoke("edit", job, "--at", "2020-01-01")
        # A replacement binding must not receive the saved instruction.
        bindings.write_text(json.dumps(dict(line, session_id="other")) + "\n")
        queue.tick()
        assert queue.show(job)["status"] == "pending"
        bindings.write_text(json.dumps(line) + "\n")
        for _ in range(40):
            queue.tick()
            if queue.show(job)["status"] == "received":
                break
            time.sleep(0.05)
        assert json.loads(invoke("show", job))["status"] == "received"
        assert [json.loads(s)["prompt"] for s in capture.read_text().splitlines()] == [message]
        second = invoke("add", "--session", "writing-desk", "--at", "2099-01-01",
                        "--file", str(FIXTURES / "clear.txt")).split()[0]
        invoke("cancel", second)
        assert second not in invoke("list")
        invoke("delete", second)
        assert second not in invoke("list", "--all")
    finally:
        subprocess.run([*tmux, "kill-session", "-t", "=writing-desk"], check=True)


@pytest.mark.parametrize(("code", "reason"), [(1, "composing"), (2, "busy"), (3, "no pane")])
def test_worker_waits_for_guard(tmp_path, monkeypatch, code, reason):
    recipient = prompt.Recipient("writing", "claude", "sid", "%9")
    monkeypatch.setattr(prompt, "recipients", lambda: [recipient])
    monkeypatch.setattr(subprocess, "run", lambda *a, **kw: subprocess.CompletedProcess([], code))
    monkeypatch.setattr(prompt, "_question_open", lambda pane: False)
    queue = Schedule(tmp_path)
    job = queue.add("deliver_prompt", {"target": prompt.bind("writing"), "text": "prompt"}, 0)
    queue.tick()
    item = queue.show(job)
    assert (item["status"], item["reason"]) == ("pending", reason)


@pytest.mark.asyncio
async def test_daemon_picks_up_owed_job(tmp_path, monkeypatch):
    import asyncio
    from tide_runtime.daemon import NavigatorDaemon

    monkeypatch.setenv("MIADI_HOME", str(tmp_path))
    queue = Schedule()
    job = queue.add("deliver_prompt", {}, 0)
    monkeypatch.setitem(ACTIONS, "deliver_prompt", replace(ACTIONS["deliver_prompt"],
        prepare=lambda _: (None, "busy")))
    task = asyncio.create_task(NavigatorDaemon()._run_schedule())
    try:
        async with asyncio.timeout(5):
            while not (queue.directory / "heartbeat").exists():
                await asyncio.sleep(0.01)
        assert queue.show(job)["reason"] == "busy"
    finally:
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task
