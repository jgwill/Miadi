"""The restore of 2026-12-14 20:24 on gaia (jgwill/Miadi#1299).

The login shells of the restored panes ran .bashrc for one to three minutes under boot load. The lead pass
typed `claude --resume` into five of jgi's panes 20 s after it first saw them, before their prompt: three
shells ran the line minutes late, t1-screenwalk lost it to a program its .bashrc ran, and the lead record
named all five as relaunched, so the full restore skipped them. A relaunch is now typed into a shell that
waits at its prompt, and counted only once its agent runs in the pane.
"""

from __future__ import annotations

import json
import time
from pathlib import Path

from tide_runtime import agent_restore
from tide_runtime.agent_restore import (STAYS_SECONDS, RestoreStep, confirm_started, execute, read_lead, relaunched_since,
                                        retype_relaunch, shell_waiting)

from tests.test_restore_lead import Clock, _lead, _stub
from tests.test_returning_tide import PANES


def _proc(tmp_path: Path, pid: int = 4100, *, state: str = "S", pgrp: int = 4100, tpgid: int = 4100,
          wchan: str | None = "do_select", children: str = "") -> Path:
    proc = tmp_path / "proc"
    task = proc / str(pid) / "task" / str(pid)
    task.mkdir(parents=True, exist_ok=True)
    # pid (comm) state ppid pgrp session tty_nr tpgid ...
    (proc / str(pid) / "stat").write_text(f"{pid} (bash) {state} 4000 {pgrp} {pgrp} 34816 {tpgid} 4194560 0 0\n")
    if wchan is not None:
        (proc / str(pid) / "wchan").write_text(wchan)
    (task / "children").write_text(children)
    return proc


def test_a_shell_waits_when_it_sleeps_on_its_terminal_with_no_child(tmp_path: Path) -> None:
    assert shell_waiting(4100, _proc(tmp_path / "a"))
    assert shell_waiting(4100, _proc(tmp_path / "b", wchan="0"))  # a kernel that hides wchan
    assert shell_waiting(4100, _proc(tmp_path / "c", wchan="n_tty_read"))
    assert not shell_waiting(4100, _proc(tmp_path / "d", children="4207 "))  # .bashrc runs conda, git
    assert not shell_waiting(4100, _proc(tmp_path / "e", state="R"))  # bash reads its startup files
    assert not shell_waiting(4100, _proc(tmp_path / "f", tpgid=4207))  # a job holds the terminal
    assert not shell_waiting(4100, _proc(tmp_path / "g", wchan="pipe_read"))
    assert not shell_waiting(4100, tmp_path / "none") and not shell_waiting(0, _proc(tmp_path / "h"))


def _step(pane_id: str = "%13", session_id: str = "a40f1e5a", done: str = "relaunched") -> RestoreStep:
    return RestoreStep(action="relaunch", session="t1-screenwalk", window=0, pane=0, session_id=session_id,
                       name="", state="running", command=f"claude --resume {session_id}", pane_id=pane_id,
                       done=done)


def _confirm(steps, commands, *, waits=lambda pane_id: True, retype=None, wait: float = 20.0):
    clock, recorded, shown, typed = Clock(), [], [], []

    def retyped(step: RestoreStep) -> str:
        typed.append(step.pane_id)
        return retype(step) if retype else "retyped"

    confirm_started(steps, current_command=lambda pane_id: commands(pane_id, clock.now), shell_waits=waits,
                    retype=retyped, record=lambda step: recorded.append((step.pane_id, step.done)),
                    show=shown.append, sleep=clock.sleep, clock=clock, wait=wait)
    return clock, recorded, shown, typed


def test_an_agent_that_runs_in_its_pane_is_confirmed_without_typing_again() -> None:
    step = _step()
    clock, recorded, _, typed = _confirm([step], lambda pane_id, now: "claude" if now >= 1 else "bash")
    assert step.done == "relaunched" and typed == [] and recorded == []
    assert clock.now < 2 + STAYS_SECONDS


def test_an_agent_that_shows_refuses_its_command_line_and_ends_is_not_counted_as_back() -> None:
    # codex on 2026-12-25: "Cannot confirm --add-dir in the current workspace before resuming."
    step, other = _step(), _step("%14", "b51f2f6b")
    _, recorded, _, typed = _confirm([step, other], lambda pane_id, now: "claude" if pane_id == "%14" or now < 2 else "bash")
    assert typed == [] and other.done == "relaunched"
    assert step.done == "failed: the agent ended as it started"
    assert recorded == [("%13", "failed: the agent ended as it started")]


def test_a_line_the_shell_lost_is_typed_once_more_and_counted_when_the_agent_runs() -> None:
    step = _step()
    started_at: list[float] = []

    def commands(pane_id: str, now: float) -> str:
        return "claude" if started_at and now >= started_at[0] + 1 else "bash"

    clock = Clock()

    def retype(s: RestoreStep) -> str:
        started_at.append(20.0)
        return "retyped"

    _, recorded, shown, typed = _confirm([step], commands, retype=retype)
    assert typed == ["%13"] and shown == ["%13"]
    assert step.done == "relaunched: retyped" and recorded == [("%13", "relaunched: retyped")]


def test_an_agent_that_never_runs_ends_failed_after_one_more_try() -> None:
    step = _step()
    _, recorded, _, typed = _confirm([step], lambda pane_id, now: "bash")
    assert typed == ["%13"]
    assert step.done == "failed: the agent did not start"
    assert recorded == [("%13", "relaunched: retyped"), ("%13", "failed: the agent did not start")]


def test_a_shell_still_busy_is_not_typed_into_and_fails_when_nothing_ran() -> None:
    step = _step()
    _, recorded, _, typed = _confirm([step], lambda pane_id, now: "bash", waits=lambda pane_id: False)
    assert typed == [] and step.done == "failed: the agent did not start"
    assert recorded == [("%13", "failed: the agent did not start")]


def test_a_retype_enters_the_line_at_the_prompt_types_on_an_empty_one_and_leaves_someone_elses_text() -> None:
    sent: list[tuple[str, str, bool]] = []

    def retype(prompt, screen: str) -> str:
        return retype_relaunch(_step(), prompt_of=lambda pane_id: prompt, screen=lambda pane_id: screen,
                               send=lambda pane_id, text, enter: sent.append((pane_id, text, enter)))

    assert retype(True, "jgi@gaia:~$ ") == "retyped" and sent[-1] == ("%13", "claude --resume a40f1e5a", True)
    assert retype(False, "jgi@gaia:~$ claude --resume a40f1e5a") == "entered" and sent[-1] == ("%13", "", True)
    count = len(sent)
    assert retype(False, "jgi@gaia:~$ git status") == "" and len(sent) == count
    # the 20:29 screen: the line echoed above the banner, an empty prompt last
    assert retype(None, "claude --resume a40f1e5a\nbanner\n$ ") == "retyped"


def test_execute_types_a_relaunch_once_its_shell_waits_and_confirms_it() -> None:
    clock, events = Clock(), []
    step = _step(done="")
    step.command = "claude --resume a40f1e5a"

    def send(pane_id: str, text: str, enter: bool) -> None:
        events.append((round(clock.now, 1), "send", text))

    def command(pane_id: str) -> str:
        return "claude" if any(kind == "send" for _, kind, _ in events) else "bash"

    execute([step], settle=0.0, available=lambda: 64 * 1024**3, send=send, current_command=command,
            shell_waits=lambda pane_id: clock.now >= 30, sleep=clock.sleep, clock=clock, record=lambda s: None)
    assert events and events[0][0] >= 31.5  # after the shell waited for 1.5 s
    assert step.done == "relaunched"


def test_execute_waits_out_a_program_the_shell_startup_runs_instead_of_skipping() -> None:
    clock = Clock()
    step = _step(done="")
    sent: list[str] = []

    def command(pane_id: str) -> str:
        if sent:
            return "claude"
        return "flatpak" if clock.now < 5 else "bash"

    execute([step], settle=0.0, available=lambda: 64 * 1024**3, current_command=command,
            send=lambda pane_id, text, enter: sent.append(text), shell_waits=lambda pane_id: clock.now >= 6,
            sleep=clock.sleep, clock=clock, record=lambda s: None)
    assert step.done == "relaunched" and sent


def test_the_lead_records_only_the_agents_that_started_and_leaves_the_rest_to_the_restore(tmp_path: Path,
                                                                                          monkeypatch) -> None:
    _stub(monkeypatch)
    started, clock = time.time() - 10, Clock()

    def run(steps, **kw):
        assert kw.get("shell_waits") is agent_restore.pane_shell_waiting
        for step in steps:
            step.done = "failed: the agent did not start" if step.session_id == "ade6a83d" else "relaunched"
        return steps

    said: list[str] = []
    agent_restore.restore_lead(tmp_path, tmp_path / "index.sqlite3", lambda: [], duties=[], first_wave=2,
                               steers_of=lambda before: __import__("tests.test_returning_tide",
                                                                   fromlist=["STEERS"]).STEERS,
                               pace=0.0, wait=60, poll=2, panes_of=lambda: dict(PANES),
                               ready=lambda pane, idle, now: True, run=run, available=lambda: 64 * 1024**3,
                               server=lambda: ("/tmp/tmux-test/default", started), sleep=clock.sleep, clock=clock,
                               echo=said.append)
    assert [entry["session_id"] for entry in read_lead(tmp_path, started)] == ["c06e9b53"]
    assert said[-1] == "lead pass: 1 relaunched; left to the restore: t3-code-mia-with-ava"


def test_a_relaunch_that_failed_after_it_was_typed_is_not_counted_as_back(tmp_path: Path) -> None:
    log = tmp_path / "agents-261214-202852.jsonl"
    lines = [{"at": "2026-12-15T01:29:20+00:00", "session_id": "a40f1e5a", "done": "relaunched"},
             {"at": "2026-12-15T01:29:40+00:00", "session_id": "a40f1e5a", "done": "failed: the agent did not start"},
             {"at": "2026-12-15T01:29:34+00:00", "session_id": "e8ae6fbe", "done": "relaunched"},
             {"at": "2026-12-15T01:29:50+00:00", "session_id": "e8ae6fbe", "done": "relaunched: retyped"}]
    log.write_text("".join(json.dumps(line) + "\n" for line in lines))
    assert set(relaunched_since(tmp_path, 0)) == {"e8ae6fbe"}
