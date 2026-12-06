"""tide agents return: a session cut in the middle of its work while tmux kept running comes back in its pane."""
from __future__ import annotations

import json
from pathlib import Path

from tide_runtime.agent_open import IN_PANE, RESUME, AgentOpenPlan, resume_line
from tide_runtime.agent_return import carry_out, cut_while_up, find_returns
from tide_runtime.interrupted import Turn, Work

SERVER = 1_000_000.0  # the tmux server's start


def marker(tmp_path: Path, sid: str, started: str) -> Work:
    working = tmp_path / "working"
    working.mkdir(exist_ok=True)
    path = working / f"{sid}.json"
    path.write_text(json.dumps({"session_id": sid, "started_at": started, "prompt": "finish the release",
                                "transcript_path": str(tmp_path / f"{sid}.jsonl")}))
    return Work(sid, started, "finish the release", str(tmp_path / f"{sid}.jsonl"), path)


AFTER = "1970-01-12T13:50:00Z"  # 1_000_200 s, after SERVER
BEFORE = "1970-01-12T13:40:00Z"  # 999_600 s, before SERVER

RECORDS = [{"event": "session.start", "at": "1970-01-12T13:30:00Z", "argv": ["claude", "--dangerously-skip-permissions"],
            "tmux": {"session": "gaia-2612040800", "window": 0, "pane": 0}, "session_id": "9e4af8f3"}]


def plan(pane: str = "%16") -> AgentOpenPlan:
    return AgentOpenPlan(session_id="9e4af8f3", state=RESUME, target=IN_PANE, pane_id=pane, cwd="/a",
                         command=["claudeissue", "--resume", "9e4af8f3"], tmux_session="gaia-2612040800")


def look(tmp_path: Path, works, *, now, screen="mia@gaia:/tmp$ ", running=None, idle="%16", records=RECORDS,
         stopped=False, quiet=600.0, the_plan=None):
    return find_returns(
        SERVER, now=now, works=works, records_of=lambda sid: records, find_running=lambda sid: running,
        idle_pane=lambda name, w, p: idle, screen_of=lambda p: screen, plan_of=lambda sid: the_plan or plan(),
        looks=tmp_path / "looks", quiet=lambda path: quiet, turn_of=lambda t: Turn(),
        stopped=lambda t: stopped, seat_of=lambda sid: None)


def test_only_markers_written_after_the_server_started_are_read(tmp_path: Path) -> None:
    marker(tmp_path, "old", BEFORE)
    marker(tmp_path, "new", AFTER)
    assert [w.session_id for w in cut_while_up(SERVER, tmp_path / "working")] == ["new"]


def test_a_cut_session_comes_back_at_the_second_look_at_the_same_idle_screen(tmp_path: Path) -> None:
    work = marker(tmp_path, "9e4af8f3", AFTER)
    first = look(tmp_path, [work], now=SERVER + 300)
    assert first[0][0].action == "wait", "the first look only notes the pane's screen"
    early = look(tmp_path, [work], now=SERVER + 320)
    assert early[0][0].action == "wait", "20 seconds later is too soon"
    second = look(tmp_path, [work], now=SERVER + 360)
    r, _, p = second[0]
    assert r.action == "return" and r.pane_id == "%16"
    assert r.briefing.startswith("You were cut off while working on my request")
    assert "'You were cut off" in resume_line(p) or '"You were cut off' in resume_line(p)


def test_a_person_at_the_prompt_changes_the_screen_and_it_waits_again(tmp_path: Path) -> None:
    work = marker(tmp_path, "9e4af8f3", AFTER)
    look(tmp_path, [work], now=SERVER + 300)
    moved = look(tmp_path, [work], now=SERVER + 400, screen="mia@gaia:/tmp$ cdmiadi\nmia@gaia:/src/Miadi$ ")
    assert moved[0][0].action == "wait"


def test_what_is_never_brought_back(tmp_path: Path) -> None:
    work = marker(tmp_path, "9e4af8f3", AFTER)
    assert look(tmp_path, [work], now=SERVER + 900, running=object())[0][0].reason == "it runs"
    assert look(tmp_path, [work], now=SERVER + 900, stopped=True)[0][0].reason == "the person stopped that reply"
    ended = RECORDS + [{"event": "session.end", "at": "1970-01-12T13:55:00Z"}]
    assert "ended" in look(tmp_path, [work], now=SERVER + 900, records=ended)[0][0].reason
    assert look(tmp_path, [work], now=SERVER + 900, quiet=10)[0][0].action == "wait"
    gone = look(tmp_path, [work], now=SERVER + 900, idle=None)[0][0]
    assert gone.action == "skip" and "left for the person" in gone.reason
    look(tmp_path, [work], now=SERVER + 1000)
    other = look(tmp_path, [work], now=SERVER + 1100, the_plan=plan("%99"))[0][0]
    assert other.action == "skip", "only the pane tide's own open plan names"


def test_carrying_out_moves_the_marker_aside_and_records_it(tmp_path: Path) -> None:
    work = marker(tmp_path, "9e4af8f3", AFTER)
    look(tmp_path, [work], now=SERVER + 300)
    r, w, p = look(tmp_path, [work], now=SERVER + 360)[0]
    ran = []

    def confirm(the_plan, before):
        the_plan.came_back = "running"

    carry_out(r, w, p, run=lambda pl: ran.append(pl), confirm=confirm, screen_of=lambda pane: "$ ",
              ledger=tmp_path / "returned.jsonl", looks=tmp_path / "looks")
    assert ran and r.came_back == "running"
    assert not work.path.exists() and (work.path.parent / "briefed" / work.path.name).exists()
    line = json.loads((tmp_path / "returned.jsonl").read_text().splitlines()[-1])
    assert line["session_id"] == "9e4af8f3" and line["briefing"].startswith("<briefing ")
