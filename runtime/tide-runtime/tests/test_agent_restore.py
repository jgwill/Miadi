# Ref: jgwill/Miadi#691
"""After tmux restored its panes: relaunch running agents, type the command for exited ones."""

from __future__ import annotations

import json
import shutil
import sqlite3
import subprocess
import tempfile
import time
from pathlib import Path

import os

import pytest

from tide_runtime.agent_restore import (PaneNow, arrange, claim, closures, execute, pane_holds, plan, room_for_agents,
                                         snapshot_before, tmux_send)
from tide_runtime.launchers import Launcher

LAUNCHERS = [Launcher("claudeyolo", ("claude",), ("--dangerously-skip-permissions",))]


def _terminal(session: str, window: int, pane: int, state: str, sid: str, updated: float = 0.0) -> dict:
    return {"session_name": session, "window_index": window, "pane_index": pane, "cwd": f"/work/{session}",
            "agent": {"kind": "claude", "state": state, "session_id": sid, "name": sid,
                      "argv": ["claude", "--dangerously-skip-permissions"], "updated_at": updated,
                      "cwd": f"/work/{session}"}}


def _pane(session: str, window: int, pane: int, command: str = "bash") -> PaneNow:
    return PaneNow(session, window, pane, f"%{window}{pane}", command, f"/work/{session}")


def test_plan_notes_exited_agents_first_then_relaunches_the_most_recent_first() -> None:
    snapshot = {"terminals": [
        _terminal("a", 0, 0, "running", "older", updated=1790500000000),
        _terminal("b", 0, 0, "exited", "done"),
        _terminal("c", 0, 0, "running", "newer", updated=1790600000000),
        {"session_name": "d", "window_index": 0, "pane_index": 0, "agent": None},
    ]}
    panes = {(p.session, p.window, p.pane): p for p in [_pane("a", 0, 0), _pane("b", 0, 0), _pane("c", 0, 0)]}
    steps = plan(snapshot, panes, LAUNCHERS)
    assert [(s.action, s.session_id) for s in steps] == [
        ("note", "done"), ("relaunch", "newer"), ("relaunch", "older")]
    assert steps[1].command == "claudeyolo --resume newer"
    assert steps[1].pane_id == "%00"


def test_plan_recreates_missing_panes_and_leaves_busy_ones_alone() -> None:
    snapshot = {"terminals": [
        _terminal("gone", 0, 0, "running", "s1"),
        _terminal("here", 1, 0, "running", "s2"),
        _terminal("busy", 0, 0, "running", "s3"),
    ]}
    panes = {(p.session, p.window, p.pane): p for p in [_pane("here", 0, 0), _pane("busy", 0, 0, "nvim")]}
    by_sid = {s.session_id: s for s in plan(snapshot, panes, LAUNCHERS)}
    assert by_sid["s1"].create == "session"
    assert by_sid["s2"].create == "window"
    assert by_sid["s3"].action == "skip" and "nvim" in by_sid["s3"].reason


def test_old_snapshots_without_indexes_or_agents_plan_nothing() -> None:
    snapshot = {"terminals": [{"session_name": "a", "tmux_pane": "%1", "cwd": "/a"}]}
    assert plan(snapshot, {}, LAUNCHERS) == []


def test_execute_paces_relaunches_types_past_the_memory_floor_and_starts_no_exited_agent() -> None:
    snapshot = {"terminals": [
        _terminal("a", 0, 0, "running", "first", updated=3),
        _terminal("b", 0, 0, "running", "second", updated=2),
        _terminal("c", 0, 0, "exited", "third"),
    ]}
    panes = {(p.session, p.window, p.pane): p for p in [_pane("a", 0, 0), _pane("b", 0, 0), _pane("c", 0, 0)]}
    steps = plan(snapshot, panes, LAUNCHERS)
    sent: list[tuple[str, str, bool]] = []
    noted: list[tuple[str, dict]] = []
    slept: list[float] = []
    memory = iter([32 * 1024**3, 8 * 1024**3, 8 * 1024**3])
    execute(steps, pace=10, memory_floor=16 * 1024**3, settle=2,
            available=lambda: next(memory), send=lambda p, c, e: sent.append((p, c, e)),
            note=lambda p, n: noted.append((p, json.loads(n))),
            create=lambda step: "%new", current_command=lambda pane: "bash", sleep=slept.append)
    assert sent == [("%00", "claudeyolo --resume first", True),
                    ("%00", "claudeyolo --resume second", False)]
    assert noted == [("%00", {"kind": "claude", "state": "exited", "session_id": "third", "name": "third",
                              "cwd": "/work/c", "command": "claudeyolo --resume third"})]
    assert [s.done for s in steps] == ["noted", "relaunched", "typed: memory floor"]
    assert slept == [2, 10]


def test_execute_leaves_a_pane_that_started_something_since_the_plan() -> None:
    steps = plan({"terminals": [_terminal("a", 0, 0, "running", "s1")]}, {("a", 0, 0): _pane("a", 0, 0)}, LAUNCHERS)
    sent: list = []
    execute(steps, settle=0, available=lambda: 64 * 1024**3, send=lambda p, c, e: sent.append(c),
            current_command=lambda pane: "claude", sleep=lambda s: None)
    assert sent == []
    assert steps[0].done == "skipped: the pane runs claude"


def test_only_one_restore_runs_per_tmux_server_start(tmp_path: Path) -> None:
    marker = tmp_path / "restore" / "agents-1790600000.done"
    assert claim(marker) is True
    assert claim(marker) is False


def test_snapshot_before_skips_the_empty_snapshots_taken_while_tmux_was_down(tmp_path: Path) -> None:
    index = tmp_path / "snapshots.sqlite3"
    conn = sqlite3.connect(index)
    conn.execute("CREATE TABLE context_snapshots (snapshot_id TEXT PRIMARY KEY, timestamp TEXT NOT NULL,"
                 " timestamp_epoch REAL NOT NULL, payload TEXT NOT NULL)")
    rows = [(1000.0, [{"session_name": "a"}]), (2000.0, [{"session_name": "b"}]),
            (2200.0, []), (2400.0, []), (3000.0, [{"session_name": "c"}])]
    for n, (epoch, terminals) in enumerate(rows):
        conn.execute("INSERT INTO context_snapshots VALUES (?, ?, ?, ?)",
                     (f"s{n}", str(epoch), epoch, json.dumps({"timestamp": str(epoch), "terminals": terminals})))
    conn.commit()
    conn.close()
    # tmux restarted at 2500: the daemon recorded two empty snapshots after the reboot.
    assert snapshot_before(index, 2500.0)["timestamp"] == "2000.0"
    assert snapshot_before(index, 2500.0, max_age=400) is None
    assert snapshot_before(tmp_path / "missing.sqlite3", 2500.0) is None


def test_plan_resumes_other_kinds_by_their_rule_and_skips_a_kind_without_one() -> None:
    pi = _terminal("pi", 0, 0, "running", "p1")
    pi["agent"].update(kind="pi", argv=["node", "/bin/pi", "--session-dir", "/s", "hello"])
    codex = _terminal("codex", 0, 0, "running", "c1")
    codex["agent"].update(kind="codex", argv=["codex", "-m", "gpt-5.5", "fix the bug"])
    gemini = _terminal("gone", 0, 0, "running", "g1")
    gemini["agent"].update(kind="gemini", argv=["gemini"])
    panes = {("pi", 0, 0): _pane("pi", 0, 0), ("codex", 0, 0): _pane("codex", 0, 0)}
    steps = {s.session_id: s for s in plan({"terminals": [pi, codex, gemini]}, panes, LAUNCHERS)}
    assert (steps["p1"].action, steps["p1"].command) == ("relaunch", "pi --session-dir /s --session p1")
    assert (steps["c1"].action, steps["c1"].command, steps["c1"].how) == ("relaunch", "codex resume -m gpt-5.5 c1", "codex rule")
    assert (steps["g1"].action, steps["g1"].reason, steps["g1"].create) == ("skip", "no resume rule for gemini", "")


def test_a_missing_window_is_created_through_the_session_id_because_a_name_may_hold_colons() -> None:
    name = "mino-261005-staging-episodes-circle:1791110394383:jj1ql8"
    here = PaneNow(name, 0, 0, "%5", "bash", "/work", 0, "$83")
    steps = plan({"terminals": [_terminal(name, 0, 1, "running", "s1")]}, {(name, 0, 0): here}, LAUNCHERS)
    assert (steps[0].create, steps[0].session_ref) == ("window", "$83")


def test_arrange_starts_the_most_recent_that_fit_oldest_of_them_first() -> None:
    # William's session list is ordered by last activity: the last resume must be the session
    # that was active last, and memory goes to the most recent ones (2026-10-07).
    snapshot = {"terminals": [
        _terminal("a", 0, 0, "running", "oldest", updated=1),
        _terminal("b", 0, 0, "running", "middle", updated=2),
        _terminal("c", 0, 0, "running", "newest", updated=3),
        _terminal("d", 0, 0, "exited", "done"),
    ]}
    panes = {(p.session, p.window, p.pane): p for p in [_pane(x, 0, 0) for x in "abcd"]}
    everyone = arrange(plan(snapshot, panes, LAUNCHERS), room=10)
    assert [(s.action, s.session_id) for s in everyone] == [
        ("note", "done"), ("relaunch", "oldest"), ("relaunch", "middle"), ("relaunch", "newest")]
    two = arrange(plan(snapshot, panes, LAUNCHERS), room=2)
    assert [(s.action, s.session_id) for s in two] == [
        ("note", "done"), ("relaunch", "middle"), ("relaunch", "newest"), ("type", "oldest")]
    assert arrange(plan(snapshot, panes, LAUNCHERS), room=0)[1].action == "type"


def test_execute_types_an_arranged_step_without_enter_and_paces_only_relaunches() -> None:
    snapshot = {"terminals": [
        _terminal("a", 0, 0, "running", "old", updated=1),
        _terminal("b", 0, 0, "running", "new", updated=2),
    ]}
    panes = {(p.session, p.window, p.pane): p for p in [_pane("a", 0, 0), _pane("b", 0, 0)]}
    steps = arrange(plan(snapshot, panes, LAUNCHERS), room=1)
    sent: list[tuple[str, bool]] = []
    slept: list[float] = []
    execute(steps, pace=10, settle=0, available=lambda: 64 * 1024**3, holds=lambda pane, text: False,
            send=lambda p, c, e: sent.append((c, e)), current_command=lambda pane: "bash", sleep=slept.append)
    assert sent == [("claudeyolo --resume new", True), ("claudeyolo --resume old", False)]
    assert [s.done for s in steps] == ["relaunched", "typed: memory floor"]
    assert slept == [0]


def _held(names: list[str]) -> list:
    snapshot = {"terminals": [_terminal(name, 0, 0, "running", name, updated=i) for i, name in enumerate(names)]}
    panes = {(name, 0, 0): _pane(name, 0, 0) for name in names}
    return arrange(plan(snapshot, panes, LAUNCHERS), room=0)


def test_agents_held_back_start_at_the_end_while_measured_memory_stays_above_the_floor() -> None:
    gib = 1024**3
    steps = _held(["a", "b", "c"])
    sent: list[tuple[str, bool]] = []
    slept: list[float] = []
    memory = iter([30 * gib, 20 * gib, 16 * gib])
    execute(steps, pace=10, settle=0, memory_floor=16 * gib, agent_memory=gib, available=lambda: next(memory),
            holds=lambda pane, text: True, send=lambda p, c, e: sent.append((c, e)),
            current_command=lambda pane: "bash", sleep=slept.append)
    assert sent[3:] == [("", True), ("", True)]
    assert [s.done for s in steps].count("relaunched") == 2
    assert [s.done for s in steps].count("typed: memory floor") == 1
    assert slept == [0, 10, 10]


def test_a_held_agent_stays_typed_when_its_pane_changed() -> None:
    gib = 1024**3
    for command, held in (("vim", True), ("bash", False)):
        steps = _held(["a"])
        sent: list[tuple[str, bool]] = []
        running = iter(["bash", command])
        execute(steps, settle=0, available=lambda: 64 * gib, holds=lambda pane, text: held,
                send=lambda p, c, e: sent.append((c, e)), current_command=lambda pane: next(running), sleep=lambda s: None)
        assert sent == [("claudeyolo --resume a", False)]
        assert steps[0].done == "typed: memory floor"


@pytest.mark.skipif(not shutil.which("tmux"), reason="no tmux here")
def test_pane_holds_reads_a_wrapped_line_and_enter_runs_what_was_typed(tmp_path: Path, monkeypatch) -> None:
    folder = Path(tempfile.mkdtemp(prefix="tide-held-"))
    monkeypatch.delenv("TMUX", raising=False)
    monkeypatch.delenv("TMUX_PANE", raising=False)
    monkeypatch.setenv("TMUX_TMPDIR", str(folder))
    ran = folder / "ran"
    subprocess.run(["tmux", "-f", "/dev/null", "new-session", "-d", "-s", "held", "-x", "40", "-y", "10", "/bin/sh"], check=True)
    try:
        pane = subprocess.run(["tmux", "display", "-p", "-t", "held", "#{pane_id}"], check=True, capture_output=True, text=True).stdout.strip()
        session_id = "9641541e-8103-47fa-90f0-98e526ac54f7"
        tmux_send(pane, f"touch {ran} # --resume {session_id}", False)
        time.sleep(0.3)
        assert pane_holds(pane, session_id)
        assert not pane_holds(pane, "another-session")
        assert not ran.exists()
        tmux_send(pane, "", True)
        time.sleep(0.5)
        assert ran.exists()
    finally:
        subprocess.run(["tmux", "kill-server"], check=False)
        shutil.rmtree(folder, ignore_errors=True)


def test_room_counts_the_agents_that_fit_above_the_floor() -> None:
    gib, mib = 1024**3, 1024**2
    assert room_for_agents(35 * gib, 16 * gib, 512 * mib) == 38
    assert room_for_agents(10 * gib, 16 * gib, 512 * mib) == 0


def _save(tmp_path: Path, sessions: list[str], at: float) -> Path:
    save = tmp_path / "tmux_resurrect_20261007T220505.txt"
    save.write_text("".join(f"pane\t{name}\t0\t1\t:*\t0\t \t:/work/{name}\t1\tbash\t:\n" for name in sessions)
                    + "window\tkept\t0\t:bash\t1\t:*\tlayout\t:\nstate\tkept\t\n")
    os.utime(save, (at, at))
    return save


def test_closures_name_saved_sessions_the_newer_snapshot_no_longer_names(tmp_path: Path) -> None:
    save = _save(tmp_path, ["kept", "closed", "busy", "old-name"], at=1791425105)
    snapshot = {"timestamp": "2026-10-08T07:38:38+00:00", "terminals": [
        {"session_name": "kept", "window_index": 0, "pane_index": 0, "cwd": "/work/kept", "agent": None},
        {"session_name": "new-name", "window_index": 0, "pane_index": 0, "cwd": "/work/old-name", "agent": None},
    ]}
    panes = {(p.session, p.window, p.pane): p for p in [
        _pane("kept", 0, 0), _pane("closed", 0, 0), _pane("closed", 0, 1), _pane("busy", 0, 0, "nvim"),
        _pane("old-name", 0, 0), _pane("made-at-boot", 0, 0)]}
    steps = {s.session: s for s in closures(snapshot, panes, save)}
    assert sorted(steps) == ["busy", "closed", "old-name"]
    assert steps["closed"].action == "close" and steps["closed"].pane_id == "%00"
    assert steps["busy"].action == "skip" and "nvim" in steps["busy"].reason
    assert steps["old-name"].action == "skip" and "new-name" in steps["old-name"].reason


def test_closures_judge_nothing_when_the_save_is_newer_than_the_snapshot(tmp_path: Path) -> None:
    save = _save(tmp_path, ["closed"], at=1791425105)
    panes = {("closed", 0, 0): _pane("closed", 0, 0)}
    older = {"timestamp": "2026-10-08T01:00:00+00:00", "terminals": [{"session_name": "x", "cwd": "/x"}]}
    assert closures(older, panes, save) == []
    assert closures({"terminals": [{"session_name": "x"}]}, panes, save) == []
    assert closures(older, panes, None) == []


def test_execute_closes_a_session_of_shells_and_leaves_one_that_started_something(tmp_path: Path) -> None:
    save = _save(tmp_path, ["idle", "woken"], at=1791425105)
    snapshot = {"timestamp": "2026-10-08T07:38:38+00:00", "terminals": [{"session_name": "x", "cwd": "/x"}]}
    panes = {(p.session, p.window, p.pane): p for p in [_pane("idle", 0, 0), _pane("woken", 0, 0)]}
    for pane in panes.values():
        pane.session_ref = f"${pane.session}"
    steps = closures(snapshot, panes, save)
    closed: list[str] = []
    execute(steps, settle=0, commands_in_session=lambda t: ["bash"] if t == "$idle" else ["bash", "claude"],
            close=closed.append, sleep=lambda s: None)
    assert closed == ["$idle"]
    assert [s.done for s in steps] == ["closed", "skipped: the session runs claude"]


def test_a_server_that_slept_since_it_started_is_still_young(tmp_path: Path, monkeypatch) -> None:
    """2026-10-25: tmux started at boot, gaia slept 5 hours, and the restore must still run."""
    from tide_runtime import agent_restore

    now = 1792932000.0
    monkeypatch.setattr(agent_restore.time, "time", lambda: now)
    monkeypatch.setattr(agent_restore, "tmux_server", lambda: ("/tmp/tmux-1007/default", now - 17497))
    monkeypatch.setattr(agent_restore, "snapshot_before", lambda *a, **k: None)
    said: list[str] = []
    monkeypatch.setattr(agent_restore, "seconds_asleep", lambda: 17378.0)
    agent_restore.restore(tmp_path, tmp_path / "index.sqlite3", lambda: [], echo=said.append)
    assert not any("nothing restored" in line for line in said)
    assert any("no tide snapshot" in line for line in said)
    said.clear()
    monkeypatch.setattr(agent_restore, "seconds_asleep", lambda: 0.0)
    monkeypatch.setattr(agent_restore, "tmux_server", lambda: ("/tmp/tmux-1007/default", now - 17496))
    agent_restore.restore(tmp_path, tmp_path / "index.sqlite3", lambda: [], echo=said.append)
    assert said == ["tmux started 17496 s ago; nothing restored (use --force)"]


def test_seconds_asleep_is_never_negative() -> None:
    from tide_runtime.agent_restore import seconds_asleep

    assert seconds_asleep() >= 0.0


def test_the_draft_hold_calls_the_drafts_claim_not_the_restore_marker_claim() -> None:
    # 2026-10-31 07:27: the module's claim(marker) hid the imported pane_drafts.claim, and the restore
    # stopped at the first draft with "claim() takes 1 positional argument but 4 were given".
    import inspect
    from tide_runtime import agent_restore, pane_drafts
    assert agent_restore.claim_draft is pane_drafts.claim
    assert list(inspect.signature(agent_restore.claim).parameters) == ["marker"]
    assert "claim_draft(store" in inspect.getsource(agent_restore.run_steps)


def test_a_miadi_chronicle_the_snapshot_saw_is_started_again_in_the_pane_at_its_address() -> None:
    from tide_runtime.agent_restore import plan_tools
    from tide_runtime.pane_agents import tool_note

    command = "miadi-chronicle --env prod --resume"
    snapshot = {"terminals": [
        {"session_name": "t8-x", "window_index": 1, "pane_index": 0, "cwd": "/w", "agent": None,
         "tool": {"kind": "miadi-chronicle", "command": command}},
        {"session_name": "gone", "window_index": 0, "pane_index": 0, "agent": None,
         "tool": {"kind": "miadi-chronicle", "command": command}},
        {"session_name": "busy", "window_index": 0, "pane_index": 0, "agent": None,
         "tool": {"kind": "miadi-chronicle", "command": command}},
        {"session_name": "odd", "window_index": 0, "pane_index": 0, "agent": None,
         "tool": {"kind": "miadi-chronicle", "command": "rm -rf ~ ; miadi-chronicle"}},
        {"session_name": "agent", "window_index": 0, "pane_index": 0, "agent": {"session_id": "s"},
         "tool": {"kind": "miadi-chronicle", "command": command}},
    ]}
    panes = {("t8-x", 1, 0): PaneNow("t8-x", 1, 0, "%7", "bash", "/w"),
             ("busy", 0, 0): PaneNow("busy", 0, 0, "%8", "vim", "/w"),
             ("odd", 0, 0): PaneNow("odd", 0, 0, "%9", "bash", "/w")}
    steps = {s.session: s for s in plan_tools(snapshot, panes)}
    assert set(steps) == {"t8-x", "gone", "busy"}  # an odd command and an agent's pane are never a tool
    assert (steps["t8-x"].action, steps["t8-x"].pane_id, steps["t8-x"].command) == ("tool", "%7", command)
    assert steps["gone"].action == "skip" and "did not bring its pane back" in steps["gone"].reason
    assert steps["busy"].action == "skip" and "vim" in steps["busy"].reason
    sent: list = []
    (done,) = execute([steps["t8-x"]], send=lambda pane, text, enter: sent.append((pane, text, enter)),
                      current_command=lambda pane: "bash", prompt_ready=lambda pane: True, sleep=lambda s: None)
    assert sent == [("%7", command, True)] and done.done == "started: miadi-chronicle"
    assert tool_note({"kind": "miadi-chronicle", "command": command, "session_id": "x"}) is None
    assert tool_note({"kind": "other", "command": "other --resume"}) is None


def test_a_tool_note_travels_in_the_snapshot() -> None:
    from tide_runtime.context_engine import _dict_to_snapshot
    from tide_runtime.models import TerminalContext

    note = {"kind": "miadi-chronicle", "command": "miadi-chronicle --resume"}
    terminal = TerminalContext(pid=1, cwd="/w", tmux_pane="%7", session_name="t8-x", window_index=1, pane_index=0,
                               tool=note)
    from tide_runtime.models import ContextSnapshot
    raw = ContextSnapshot(terminals=[terminal]).to_dict()
    assert raw["terminals"][0]["tool"] == note
    assert _dict_to_snapshot(raw).terminals[0].tool == note


def test_the_line_that_launched_an_agent_is_never_typed_back_under_its_resume() -> None:
    # t5-presession-draft-audience-2610310555: the 957-character line typed at 2026-11-04 10:38 started
    # the agent and stayed open as a draft, because the prompt never came back before the power-off.
    from tide_runtime.agent_restore import RestoreStep, launch_lines
    from tide_runtime.pane_drafts import Draft

    sid = "d7ffa698-340e-4ab0-b9cd-c70f87857486"
    relaunch = RestoreStep(action="relaunch", session="t5", window=0, pane=0, session_id=sid, name="",
                           state="", command=f"claudeissue -n t5 --resume {sid}")

    def draft(text: str, session: str = "t5", box: str = "") -> Draft:
        return Draft(id=f"d-{len(text)}-{session}", text=text, state="parked", server_started=0.0,
                     pane_id="%1", session=session, window=0, pane=0, box=box)

    launched = draft(f"claudeissue -n t5 --resume {sid}")
    elsewhere = draft(f"claude --resume {sid}", session="other")
    same_pane = draft("miadia -n t5")
    persons = draft("git status", session="other")
    in_box = draft("a reply the person had not sent", box="claude")
    found = launch_lines([launched, elsewhere, same_pane, persons, in_box], [relaunch])
    assert found == [launched, elsewhere, same_pane]
    assert launch_lines([persons], [relaunch]) == []
    # An agent that had exited is only noted: a line at its prompt may be the person's next command.
    noted = RestoreStep(action="note", session="t5", window=0, pane=0, session_id=sid, name="", state="",
                        command=f"claudeissue -n t5 --resume {sid}")
    assert launch_lines([launched, same_pane], [noted]) == []
