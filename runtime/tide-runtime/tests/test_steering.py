# Ref: jgwill/Miadi#1183, jgwill/miadi-orchestration-kit#180
"""When a person last steered each session, read from Claude Code's history and the steering ledger."""

from __future__ import annotations

import json
from pathlib import Path

from tide_runtime.steering import (BRIEFED_WINDOW, Steer, by_machine, from_history, from_ledger, last_steers,
                                   record_briefing, tail_lines)

BEFORE = 1796322773.0  # the tmux server of 2026-12-03 13:32:53 EST


def _history(sid: str, at: float, display: str = "go on") -> str:
    return json.dumps({"display": display, "pastedContents": {}, "timestamp": int(at * 1000),
                       "project": "/a/src/Miadi-18", "sessionId": sid})


def _prompt(sid: str, at: float) -> str:
    return json.dumps({"at_ms": int(at * 1000), "event": "prompt.submit", "source": "claude-hook",
                       "session_id": sid, "prompt_chars": 12})


def test_the_history_keeps_each_sessions_last_prompt_before_the_cut() -> None:
    lines = [_history("a", BEFORE - 3600), _history("a", BEFORE - 600), _history("b", BEFORE - 7200),
             _history("a", BEFORE + 60), "not json", json.dumps(["a list"]), _history("", BEFORE - 10)]
    assert from_history(lines, BEFORE) == {"a": BEFORE - 600, "b": BEFORE - 7200}


def test_a_restore_briefing_in_the_history_is_not_a_steer() -> None:
    """2026-12-03: the 10:38 restore briefed six companions at 11:00, and Claude Code kept each briefing
    in its history like a typed prompt. Read as steers, they outranked the sessions Guillaume worked in."""
    lines = [_history("companion", BEFORE - 9000, "write the scene"),
             _history("companion", BEFORE - 9000 + 3600,
                      "You were cut off while background work you started was still running. It ended."),
             _history("planner", BEFORE - 100, "/plan You were cut off while writing a plan. Finish it."),
             _history("idle", BEFORE - 100, "/plan"),
             _history("note", BEFORE - 100, "<task-notification>done</task-notification>"),
             _history("peer", BEFORE - 100, "<cross-session-message from=x>hi</cross-session-message>")]
    assert from_history(lines, BEFORE) == {"companion": BEFORE - 9000}


def test_machine_prompts_are_named_by_their_opening() -> None:
    assert by_machine("You were cut off in the middle of your work. Check the live state")
    assert by_machine("  /plan")
    assert by_machine("gaia powered off while you were working on my request of 2026-10-07")
    assert not by_machine("You were right about the plan")
    assert not by_machine("/plan the next reboot")


def test_the_ledger_drops_the_prompt_nearest_a_briefing_and_keeps_the_person_s() -> None:
    lines = [_prompt("s", BEFORE - 5000),  # the person
             json.dumps({"at_ms": int((BEFORE - 1000) * 1000), "event": "briefing", "source": "tide-restore",
                         "session_id": "s"}),
             _prompt("s", BEFORE - 1000 + 40),  # the briefing, as the hook saw it 40 s later
             _prompt("t", BEFORE - 300), _prompt("t", BEFORE + 5)]
    assert from_ledger(lines, BEFORE) == {"s": BEFORE - 5000, "t": BEFORE - 300}


def test_a_prompt_long_after_a_briefing_is_the_person_s_again() -> None:
    lines = [json.dumps({"at_ms": int((BEFORE - 9000) * 1000), "source": "tide-restore", "session_id": "s"}),
             _prompt("s", BEFORE - 9000 + 20), _prompt("s", BEFORE - 9000 + BRIEFED_WINDOW + 60)]
    assert from_ledger(lines, BEFORE) == {"s": BEFORE - 9000 + BRIEFED_WINDOW + 60}


def test_both_records_are_read_and_the_later_steer_wins(tmp_path: Path) -> None:
    history, ledger = tmp_path / "history.jsonl", tmp_path / "steering.jsonl"
    history.write_text("\n".join([_history("a", BEFORE - 600), _history("b", BEFORE - 50)]) + "\n")
    ledger.write_text("\n".join([_prompt("a", BEFORE - 30), _prompt("b", BEFORE - 900), _prompt("c", BEFORE - 9)]) + "\n")
    assert last_steers(BEFORE, history=history, ledger=ledger) == {
        "a": Steer(BEFORE - 30, "ledger"), "b": Steer(BEFORE - 50, "history"), "c": Steer(BEFORE - 9, "ledger")}


def test_missing_records_are_no_steers(tmp_path: Path) -> None:
    assert last_steers(BEFORE, history=tmp_path / "none", ledger=tmp_path / "none-either") == {}


def test_the_tail_drops_its_cut_first_line(tmp_path: Path) -> None:
    path = tmp_path / "h.jsonl"
    path.write_text("first line that is long\nsecond\nthird\n")
    assert tail_lines(path, max_bytes=13) == ["third"]
    assert tail_lines(path) == ["first line that is long", "second", "third"]


def test_a_recorded_briefing_hides_the_prompt_it_caused(tmp_path: Path) -> None:
    ledger = tmp_path / "data" / "steering.jsonl"
    record_briefing("s", "t1:0.0", at=BEFORE - 1000, ledger=ledger)
    with ledger.open("a") as handle:
        handle.write(_prompt("s", BEFORE - 1000 + 15) + "\n")
    line = json.loads(ledger.read_text().splitlines()[0])
    assert (line["source"], line["event"], line["session_id"], line["tmux"]) == ("tide-restore", "briefing", "s", "t1:0.0")
    assert last_steers(BEFORE, history=tmp_path / "none", ledger=ledger) == {}


def test_a_ledger_that_cannot_be_written_costs_nothing(tmp_path: Path) -> None:
    blocked = tmp_path / "file"
    blocked.write_text("")
    record_briefing("s", "t1:0.0", at=BEFORE, ledger=blocked / "data" / "steering.jsonl")
