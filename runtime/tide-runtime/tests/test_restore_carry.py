# Ref: jgwill/Miadi#1183
"""A restore cut short by a second crash is carried by the next boot, and a session cut at work that no
restore brought back comes back through `tide agents return` once the boot restore is over.

On 2026-12-04 gaia went down at 07:28 with 60 agents running and again at 07:36, while its restore was
typing drafts. The 07:37 restore read the 07:36 snapshot, which held no agent, and brought nothing back."""

from __future__ import annotations

import json
import os
import sqlite3
from dataclasses import replace
from datetime import datetime, timezone
from pathlib import Path

import pytest

from tide_runtime import agent_restore
from tide_runtime.agent_restore import (carry, previous_restore, relaunched_since, restore_state_path,
                                        write_restore_state)
from tide_runtime.agent_return import boot_restore_over, cut_while_up, left_by_restore
from tide_runtime.steering import Steer

from tests.test_agent_return import AFTER, BEFORE, SERVER, look, marker
from tests.test_returning_tide import CUT, LAUNCHERS, PANES, SNAPSHOT, _draft

BOOT1 = CUT + 4 * 60  # gaia comes back
CUT2 = BOOT1 + 8 * 60  # and goes down again while that restore types drafts
BOOT2 = CUT2 + 60
DAY = 86400.0


def _iso(epoch: float) -> str:
    return datetime.fromtimestamp(epoch, timezone.utc).isoformat()


def _shell(terminal: dict) -> dict:
    return {**terminal, "agent": None}


# The snapshot just before the second crash: tmux-resurrect's panes, no agent started yet.
HALF = {"timestamp": _iso(CUT2 - 30), "terminals": [_shell(t) for t in SNAPSHOT["terminals"]]}
LIVE = {t["session_name"] for t in SNAPSHOT["terminals"]}


def _sids(snapshot: dict) -> list[str]:
    return [t["agent"]["session_id"] for t in snapshot["terminals"] if isinstance(t.get("agent"), dict)]


def test_carry_brings_back_every_agent_the_cut_restore_never_reached() -> None:
    merged, carried = carry(SNAPSHOT, HALF, live_sessions=LIVE, relaunched={})
    assert len(carried) == 6
    assert sorted(_sids(merged)) == sorted(_sids(SNAPSHOT))
    assert len(merged["terminals"]) == 6, "each carried agent takes its own pane's place"
    assert merged["timestamp"] == HALF["timestamp"], "the cut is the newer snapshot's"


def test_carry_leaves_a_session_that_runs_now_in_another_pane() -> None:
    _, carried = carry(SNAPSHOT, HALF, live_sessions=LIVE, relaunched={}, running_now={"3c023080"})
    assert "3c023080" not in [t["agent"]["session_id"] for t in carried] and len(carried) == 5


def test_carry_leaves_what_runs_what_was_closed_and_what_came_back_and_ended() -> None:
    by_name = {t["session_name"]: t for t in SNAPSHOT["terminals"]}
    newer_at = CUT2 - 30
    newer = {"timestamp": _iso(newer_at), "terminals": [
        by_name["t3-code-mia-with-ava"],  # runs again: nothing to carry
        {**by_name["f1-t6-mailing"], "agent": {"kind": "claude", "session_id": "another"}},  # its pane is taken
        _shell(by_name["t8-dmdf-spec-upgrade"]),
        _shell(by_name["t1-tide-reboot"]),
    ]}
    live = LIVE - {"episode-580-companion"}  # closed by someone since
    relaunched = {"0f8d10bb": newer_at - 300,  # came back long enough before newer to be seen: it ended
                  "3c023080": newer_at - 30}  # came back just before: newer could not see it yet
    merged, carried = carry(SNAPSHOT, newer, live_sessions=live, relaunched=relaunched)
    assert [t["session_name"] for t in carried] == ["t1-tide-reboot", "t8-cockpit-minuit"]
    assert sorted(_sids(merged)) == ["3c023080", "6af891a5", "ade6a83d", "another"]


def test_relaunched_since_reads_relaunches_and_starts_only(tmp_path: Path) -> None:
    logs = tmp_path / "restore"
    logs.mkdir()
    rows = [{"at": _iso(BOOT1 + 60), "session_id": "a", "done": "relaunched"},
            {"at": _iso(BOOT1 + 70), "session_id": "b", "done": "typed: draft"},
            {"at": _iso(BOOT1 + 80), "session_id": "c", "done": "started: claude"},
            {"at": _iso(CUT - 60), "session_id": "d", "done": "relaunched"}]
    (logs / "agents-261204-073319.jsonl").write_text("".join(json.dumps(r) + "\n" for r in rows))
    found = relaunched_since(logs, CUT)
    assert sorted(found) == ["a", "c"] and found["a"] == BOOT1 + 60


def _stub(monkeypatch, *, started: float, snapshots, drafts=()) -> None:
    monkeypatch.setattr(agent_restore, "tmux_server", lambda: ("/tmp/tmux-test/default", started))
    monkeypatch.setattr(agent_restore, "current_panes", lambda: dict(PANES))
    monkeypatch.setattr(agent_restore, "snapshot_before", lambda path, before, *a, **k: snapshots(before))
    monkeypatch.setattr(agent_restore, "resurrect_last_save", lambda: None)
    monkeypatch.setattr(agent_restore, "interrupted", lambda started: {})
    monkeypatch.setattr(agent_restore, "memory_available", lambda: 64 * 1024**3)
    monkeypatch.setattr(agent_restore, "waiting", lambda store, started: list(drafts))
    monkeypatch.setattr(agent_restore, "brief", lambda steps, works, **k: steps)
    monkeypatch.setattr(agent_restore, "agents_now", lambda started, **kwargs: [])


def _dry(tmp_path: Path, **kwargs) -> tuple[list[str], list[dict]]:
    said: list[str] = []
    agent_restore.restore(tmp_path, tmp_path / "index.sqlite3", lambda: LAUNCHERS, dry_run=True, duties=[],
                          steers_of=lambda before: {}, cold_days=0, echo=said.append, **kwargs)
    return said, [json.loads(line) for line in said if line.startswith("{")]


def _before_the_second_boot(before: float) -> dict:
    return SNAPSHOT if before <= CUT + 2 else HALF


def test_a_second_crash_carries_the_restore_it_cut(tmp_path: Path, monkeypatch) -> None:
    _stub(monkeypatch, started=BOOT2, snapshots=_before_the_second_boot)
    write_restore_state(restore_state_path(tmp_path, BOOT1), {
        "server_started": BOOT1, "snapshot": CUT, "base": CUT, "begun_at": BOOT1 + 30, "finished_at": None})
    said, steps = _dry(tmp_path)
    assert any("did not finish" in line for line in said), said
    assert any(line.startswith("6 agents of snapshot") for line in said), said
    assert sorted(s["session_id"] for s in steps if s["action"] == "relaunch") == sorted(_sids(SNAPSHOT))


def test_a_finished_restore_is_not_carried(tmp_path: Path, monkeypatch) -> None:
    _stub(monkeypatch, started=BOOT2, snapshots=_before_the_second_boot)
    write_restore_state(restore_state_path(tmp_path, BOOT1), {
        "server_started": BOOT1, "snapshot": CUT, "base": CUT, "begun_at": BOOT1 + 30, "finished_at": BOOT1 + 600})
    said, steps = _dry(tmp_path)
    assert any("records no agent" in line for line in said), said
    assert not any(s["action"] == "relaunch" for s in steps)


def test_a_startup_blocked_agent_survives_a_finished_pass_and_sparse_snapshot(tmp_path: Path, monkeypatch) -> None:
    # Gaia 2026-12-13: flatpak was the foreground command during login shell startup (Miadi#1276).
    base = time_now()
    prior, later = base - 600, base - 30
    key = ("t1-tide-reboot", 0, 0)
    terminal = next(t for t in SNAPSHOT["terminals"] if t["session_name"] == key[0])
    original = {"timestamp": _iso(prior - 60), "terminals": [terminal]}
    sparse = {"timestamp": _iso(later - 60), "terminals": [_shell(terminal)]}
    _stub(monkeypatch, started=prior, snapshots=lambda before: original)
    busy = {key: replace(PANES[key], command="flatpak")}
    monkeypatch.setattr(agent_restore, "current_panes", lambda: busy)
    monkeypatch.setattr(agent_restore, "wait_for_startup", lambda panes, blocked: panes)
    monkeypatch.setattr(agent_restore, "watch_for_limit", lambda *a, **k: None)
    opts = {"duties": [], "cold_days": 0, "steers_of": lambda before: {}, "echo": lambda line: None}

    steps = agent_restore.restore(tmp_path, tmp_path / "index.sqlite3", lambda: LAUNCHERS, **opts)
    state = json.loads(restore_state_path(tmp_path, prior).read_text())
    assert steps[0].done == "skipped" and "flatpak" in steps[0].reason
    assert state["finished_at"] and _sids({"terminals": state["pending"]}) == ["3c023080"]

    _stub(monkeypatch, started=later, snapshots=lambda before: sparse)
    _, retry = _dry(tmp_path)
    assert [(step["action"], step["session_id"]) for step in retry] == [("relaunch", "3c023080")]

    monkeypatch.setattr(agent_restore, "current_panes", lambda: {k: p for k, p in PANES.items() if k != key})
    _, retry = _dry(tmp_path)
    assert retry == [], "a missing pane is not recreated by carrying a prior blocked candidate"


def test_login_startup_is_rechecked_before_the_plan(monkeypatch) -> None:
    key = ("t1-tide-reboot", 0, 0)
    panes = {key: PANES[key]}
    monkeypatch.setattr(agent_restore, "current_panes", lambda: panes)
    monkeypatch.setattr(agent_restore.time, "sleep", lambda duration: None)
    busy = {key: replace(PANES[key], command="flatpak")}
    assert agent_restore.wait_for_startup(busy, {key}) == panes


def test_a_chain_keeps_the_first_base(tmp_path: Path, monkeypatch) -> None:
    _stub(monkeypatch, started=time_now() - 5, snapshots=lambda before: None)
    write_restore_state(restore_state_path(tmp_path, BOOT1), {
        "server_started": BOOT1, "snapshot": CUT2 - 30, "base": CUT, "begun_at": BOOT1 + 30, "finished_at": None})
    assert previous_restore(tmp_path, BOOT2)["base"] == CUT


# gaia, 2026-12-17: the 10:01 server went down at 10:02 with 4 of its 21 sessions back, before any state was written.
def _part_way(monkeypatch, tmp_path: Path, *, saved: float, sessions: list[str]) -> None:
    save = tmp_path / "tmux_resurrect_20261216T212537.txt"
    save.write_text("".join(f"pane\t{name}\t0\t1\t:*\t0\t \t:/work/{name}\t1\tbash\t:\n" for name in sessions))
    os.utime(save, (saved, saved))
    part = {"timestamp": _iso(CUT2 - 30), "terminals": [_shell(SNAPSHOT["terminals"][0])]}
    _stub(monkeypatch, started=BOOT2, snapshots=lambda before: SNAPSHOT if before <= BOOT1 else part)
    monkeypatch.setattr(agent_restore, "resurrect_last_save", lambda: save)


REAL_SNAPSHOT_BEFORE = agent_restore.snapshot_before


def _index(tmp_path: Path, *snapshots: dict) -> None:
    with sqlite3.connect(tmp_path / "index.sqlite3") as conn:
        conn.execute("CREATE TABLE context_snapshots (snapshot_id TEXT, timestamp TEXT, timestamp_epoch REAL, payload TEXT)")
        conn.executemany("INSERT INTO context_snapshots VALUES (?, ?, ?, ?)", [
            (str(i), s["timestamp"], datetime.fromisoformat(s["timestamp"]).timestamp(), json.dumps(s))
            for i, s in enumerate(snapshots)])


def _began(tmp_path: Path, server: float) -> None:
    (tmp_path / "restore").mkdir(exist_ok=True)
    (tmp_path / "restore" / f"tmux-restore-{int(server)}.started").write_text("1\n")


def test_a_boot_cut_while_tmux_made_its_sessions_closes_none_and_is_carried(tmp_path: Path, monkeypatch) -> None:
    _part_way(monkeypatch, tmp_path, saved=CUT - 300, sessions=sorted(LIVE))
    said, steps = _dry(tmp_path)
    assert [s["session"] for s in steps if s["action"] == "close"] == [], "never seen back, so never closed"
    assert any("were never back when tide last looked: kept" in line for line in said), said
    _began(tmp_path, BOOT1)
    _began(tmp_path, BOOT2)  # this server's own marker says nothing about itself
    said, steps = _dry(tmp_path)
    assert any("went down before its sessions were all back" in line for line in said), said
    assert [s["session"] for s in steps if s["action"] == "close"] == []
    assert sorted(s["session_id"] for s in steps if s["action"] == "relaunch") == sorted(_sids(SNAPSHOT))


def test_a_restore_cut_after_it_wrote_its_state_closes_none(tmp_path: Path, monkeypatch) -> None:
    _part_way(monkeypatch, tmp_path, saved=CUT - 300, sessions=sorted(LIVE))
    _began(tmp_path, BOOT1)
    write_restore_state(restore_state_path(tmp_path, BOOT1), {
        "server_started": BOOT1, "snapshot": CUT, "base": CUT, "begun_at": BOOT1 + 30, "finished_at": None})
    _, steps = _dry(tmp_path)
    assert [s["session"] for s in steps if s["action"] == "close"] == []


def test_a_session_closed_before_the_cut_boot_is_still_closed(tmp_path: Path, monkeypatch) -> None:
    gone = next(iter(sorted(LIVE)))
    _part_way(monkeypatch, tmp_path, saved=CUT - 300, sessions=sorted(LIVE))
    whole = {**SNAPSHOT, "terminals": [t for t in SNAPSHOT["terminals"] if t["session_name"] != gone]}
    part = {"timestamp": _iso(CUT2 - 30), "terminals": [_shell(whole["terminals"][0])]}
    monkeypatch.setattr(agent_restore, "snapshot_before", lambda path, before, *a, **k: whole if before <= BOOT1 else part)
    _began(tmp_path, BOOT1)
    _index(tmp_path, {**SNAPSHOT, "timestamp": _iso(CUT - 120)})  # alive two minutes before
    _, steps = _dry(tmp_path)
    assert {s["session"] for s in steps if s["action"] == "close"} == {gone}


@pytest.mark.parametrize("trace", ["marker", "state", "none"])
@pytest.mark.parametrize("back", range(len(SNAPSHOT["terminals"]) + 1))
def test_a_boot_cut_at_any_point_loses_no_session(tmp_path: Path, monkeypatch, back: int, trace: str) -> None:
    """Whatever the crash left behind: 0 to all panes back, with the marker, the state, or no trace at all."""
    _part_way(monkeypatch, tmp_path, saved=CUT - 300, sessions=sorted(LIVE))
    whole = {**SNAPSHOT, "terminals": [{**t, "tmux_pane": f"%{i}", "pid": 100 + i} for i, t in enumerate(SNAPSHOT["terminals"])]}
    part = {"timestamp": _iso(CUT2 - 30), "terminals": [  # another server: the same pane ids, other shells
        {**_shell(t), "pid": t["pid"] + 5000} for t in whole["terminals"][:back]]}
    _index(tmp_path, whole, *([part] if back else []))
    monkeypatch.setattr(agent_restore, "snapshot_before", REAL_SNAPSHOT_BEFORE)
    if trace != "none":
        _began(tmp_path, BOOT1)
    if trace == "state":
        write_restore_state(restore_state_path(tmp_path, BOOT1), {
            "server_started": BOOT1, "snapshot": CUT, "base": CUT, "begun_at": BOOT1 + 30, "finished_at": None})
    _, steps = _dry(tmp_path)
    assert [s["session"] for s in steps if s["action"] == "close"] == []
    if trace != "none":
        assert sorted(s["session_id"] for s in steps if s["action"] == "relaunch") == sorted(_sids(SNAPSHOT))


def test_a_save_made_under_the_unfinished_server_is_judged_by_its_own_snapshot(tmp_path: Path) -> None:
    save = tmp_path / "save.txt"
    save.write_text("")
    newer, older = {"timestamp": "n"}, {"timestamp": "o"}
    os.utime(save, (BOOT1 + 60, BOOT1 + 60))
    assert agent_restore.closing_evidence(newer, older, save, BOOT1) is newer
    os.utime(save, (BOOT1 - 60, BOOT1 - 60))
    assert agent_restore.closing_evidence(newer, older, save, BOOT1) is older
    assert agent_restore.closing_evidence(newer, None, save, BOOT1) == {}, "no whole snapshot: nothing is judged"
    assert agent_restore.closing_evidence(newer, older, save, 0.0) is newer


def time_now() -> float:
    import time
    return time.time()


def test_a_restore_records_its_state_and_its_end(tmp_path: Path, monkeypatch) -> None:
    started = time_now() - 5
    _stub(monkeypatch, started=started, snapshots=lambda before: None)
    agent_restore.restore(tmp_path, tmp_path / "index.sqlite3", lambda: LAUNCHERS, duties=[],
                          steers_of=lambda before: {}, echo=lambda line: None)
    state = json.loads(restore_state_path(tmp_path, started).read_text())
    assert state["server_started"] == started and state["finished_at"] >= state["begun_at"]
    assert oct(restore_state_path(tmp_path, started).stat().st_mode & 0o777) == "0o600"


def test_the_catch_up_brings_back_the_agents_and_types_no_draft(tmp_path: Path, monkeypatch) -> None:
    started = CUT + 12 * 3600  # the evening's server, whose own restore found one agent
    _stub(monkeypatch, started=started,
          snapshots=lambda before: SNAPSHOT if before <= CUT + 2 else HALF,
          drafts=[_draft("d1", "t1-tide-reboot", "an unsent draft", CUT - 60)])
    said, steps = _dry(tmp_path, base_before=CUT + 1)
    assert any(line.startswith("6 agents of snapshot") for line in said), said
    assert not any(s["kind"] == "draft" for s in steps)
    assert sorted(s["session_id"] for s in steps if s["action"] == "relaunch") == sorted(_sids(SNAPSHOT))


def test_the_return_reads_the_markers_a_restore_left_once_it_is_over(tmp_path: Path) -> None:
    marker(tmp_path, "too-old", "1970-01-04T00:00:00Z")  # 8 days before SERVER + 60
    marker(tmp_path, "left", BEFORE)
    marker(tmp_path, "new", AFTER)
    working = tmp_path / "working"
    assert [w.session_id for w in left_by_restore(SERVER, now=SERVER + 600, directory=working)] == ["left"]
    assert [w.session_id for w in cut_while_up(SERVER, working)] == ["new"]
    spoken = {"left": Steer(SERVER - 3600, "history")}
    assert [w.session_id for w in left_by_restore(SERVER, now=SERVER + 600, directory=working, messages=spoken)] == ["left"]
    assert left_by_restore(SERVER, now=SERVER + 600, directory=working, messages={}) == [], "no message: kept down"


def test_the_boot_restore_is_over_when_it_finished_or_can_no_longer_run(tmp_path: Path) -> None:
    started = 2_000_000.0
    assert not boot_restore_over(tmp_path, started, now=started + 100, running=lambda: False)
    assert boot_restore_over(tmp_path, started, now=started + 3600, running=lambda: False)
    assert not boot_restore_over(tmp_path, started, now=started + 3600, running=lambda: True)
    write_restore_state(restore_state_path(tmp_path, started), {"server_started": started, "finished_at": None})
    assert not boot_restore_over(tmp_path, started, now=started + 100, running=lambda: True)
    write_restore_state(restore_state_path(tmp_path, started), {"server_started": started, "finished_at": started + 90})
    assert boot_restore_over(tmp_path, started, now=started + 100, running=lambda: True)


def test_a_session_a_restore_left_comes_back_with_its_own_reason(tmp_path: Path) -> None:
    work = marker(tmp_path, "9e4af8f3", BEFORE)
    look(tmp_path, [work], now=SERVER + 300)
    r = look(tmp_path, [work], now=SERVER + 360)[0][0]
    assert r.action == "return" and "before this tmux server" in r.reason
    assert r.briefing.startswith("You were cut off while working on my request")


def test_a_catch_up_relaunch_never_types_over_text_at_the_prompt() -> None:
    from tide_runtime.agent_restore import execute, plan
    steps = [step for step in plan(SNAPSHOT, PANES, LAUNCHERS) if step.action == "relaunch"][:2]
    sent: list[str] = []
    held_pane = steps[0].pane_id
    done = execute(steps, available=lambda: 64 * 1024**3, send=lambda pane, text, enter: sent.append(pane),
                   current_command=lambda pane: "bash", sleep=lambda s: None,
                   relaunch_prompt=lambda pane: pane != held_pane)
    assert [step.done for step in done] == ["skipped: the shell prompt is not empty and ready", "relaunched"]
    assert sent == [steps[1].pane_id]
