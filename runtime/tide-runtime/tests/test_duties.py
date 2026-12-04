# Ref: jgwill/Miadi#1183
"""Standing duties: bound by exact id, back before the first wave, told their instruction, and never
answering for the person."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from click.testing import CliRunner

from tide_runtime import agent_restore
from tide_runtime.agent_restore import arrange, briefed_first, mark_duties, mark_steered, plan, steered_first
from tide_runtime.duties import (DUTY_OPENING, Duty, DutyStore, add, briefing_for, change, enabled_here, remove)
from tide_runtime.launchers import strip_resume_flags
from tide_runtime.steering import by_machine

from tests.test_returning_tide import CUT, LAUNCHERS, PANES, SNAPSHOT, STEERS, _pane, _terminal

MAIL = "c06e9b53"
MAIL_WATCH = Duty(key="mail-watch", session_id=MAIL, purpose="the factory mail watch",
                  instruction="Check that your mail watch\nis running; start it again if not.", host="")


def _bindings(tmp_path: Path, *records: dict) -> Path:
    path = tmp_path / "terminal_bindings.jsonl"
    path.write_text("".join(json.dumps(record) + "\n" for record in records))
    return path


def _ordered(duties: dict, room: int = 100, limit: int = 6, snapshot: dict = SNAPSHOT) -> list:
    steps = plan(snapshot, PANES, LAUNCHERS)
    mark_duties(steps, duties)
    return steered_first(briefed_first(arrange(mark_steered(steps, STEERS, CUT, limit=limit), room)))


def _agents(steps: list) -> list[str]:
    return [step.session_id for step in steps if step.action in ("relaunch", "type")]


def test_a_duty_comes_back_before_the_first_wave_though_nobody_steered_it() -> None:
    quiet = {"timestamp": SNAPSHOT["timestamp"],
             "terminals": SNAPSHOT["terminals"] + [_terminal("f1-t6-mailing-watch", "mailonly", CUT - 30 * 3600)]}
    PANES[("f1-t6-mailing-watch", 0, 0)] = _pane("f1-t6-mailing-watch")
    try:
        steps = _ordered({"mailonly": Duty(key="mail-watch", session_id="mailonly")}, snapshot=quiet)
    finally:
        del PANES[("f1-t6-mailing-watch", 0, 0)]
    assert _agents(steps)[:5] == ["mailonly", "ade6a83d", "c06e9b53", "3c023080", "6af891a5"]
    assert (steps[0].wave, steps[0].duty) == ("duty", "mail-watch")
    assert steps[0].briefing.startswith(DUTY_OPENING + '"mail-watch". ')


def test_a_duty_takes_no_place_in_the_first_wave() -> None:
    steps = _ordered({MAIL: MAIL_WATCH}, limit=2)
    assert [(s.session_id, s.wave) for s in steps if s.wave] == [
        (MAIL, "duty"), ("ade6a83d", "first"), ("3c023080", "first")]


def test_memory_is_kept_for_a_duty_first() -> None:
    steps = _ordered({"823b9193": Duty(key="companion", session_id="823b9193")}, room=1, limit=2)
    assert [(s.session_id, s.action) for s in steps if s.action in ("relaunch", "type")][0] == ("823b9193", "relaunch")
    assert {s.action for s in steps if s.session_id != "823b9193" and s.kind == "claude"} == {"type"}


def test_the_duty_instruction_comes_first_and_keeps_what_the_restore_would_have_said() -> None:
    background = ('You were cut off while background work you started was still running: "Wait for the next mail '
                  'after uid 328". It ended with the machine.')
    text = briefing_for(MAIL_WATCH, background)
    assert text == (f'{DUTY_OPENING}"mail-watch" (the factory mail watch). Check that your mail watch is running; '
                    f"start it again if not. {background}")
    assert "\n" not in text
    assert briefing_for(MAIL_WATCH, "").endswith("start it again if not.")
    assert "keeping the instructions" in briefing_for(Duty(key="k", session_id="s"), "")


@pytest.mark.parametrize("waiting", [
    "You were cut off while your plan was waiting for my answer. I never answered it.",
    "/plan You were cut off while your question was waiting for my answer.",
    "You were cut off while writing a plan. Finish it and present it with ExitPlanMode.",
    "You were cut off while the plan you serve was waiting for my answer.",
    "/plan",
])
def test_a_decision_waiting_for_the_person_is_never_answered_by_a_duty(waiting: str) -> None:
    assert briefing_for(MAIL_WATCH, waiting) == waiting


def test_a_duty_briefing_is_a_briefing_everywhere() -> None:
    """It is stripped from the command line at the next restore, and never read as a person's steer."""
    text = briefing_for(MAIL_WATCH, "")
    assert by_machine(text)
    assert strip_resume_flags(["--model", "opus", text]) == ["--model", "opus"]


def test_a_duty_whose_session_had_exited_is_not_started_and_says_why() -> None:
    exited = {"timestamp": SNAPSHOT["timestamp"], "terminals": [_terminal("t8-cockpit-minuit", "6af891a5", CUT)]}
    exited["terminals"][0]["agent"]["state"] = "exited"
    steps = plan(exited, PANES, LAUNCHERS)
    missing = mark_duties(steps, {"6af891a5": Duty(key="cockpit", session_id="6af891a5"),
                                  "gone": Duty(key="gone", session_id="gone")})
    assert (steps[0].action, steps[0].duty, steps[0].wave) == ("note", "cockpit", "")
    assert "had exited before the cut" in steps[0].reason and "tide agents resume" in steps[0].reason
    assert [duty.key for duty in missing] == ["gone"]


def test_a_paused_duty_or_one_of_another_host_is_not_restored_here() -> None:
    duties = [Duty(key="a", session_id="1"), Duty(key="b", session_id="2", enabled=False),
              Duty(key="c", session_id="3", host="ilex"), Duty(key="d", session_id="4", host="gaia")]
    assert sorted(enabled_here(duties, host="gaia")) == ["1", "4"]


def test_add_binds_by_exact_id_and_refuses_a_prefix(tmp_path: Path) -> None:
    bindings = _bindings(tmp_path, {"session_id": "c06e9b53-88c1", "event": "session.start", "agent": "claude",
                                    "host": "gaia", "name": {"name": "f1-t6-mailing-and-prep-atelier-jerry"}})
    store = DutyStore(tmp_path)
    with pytest.raises(LookupError):
        add(store, "mail-watch", "c06e9b53", bindings=bindings)
    duty = add(store, "mail-watch", "c06e9b53-88c1", purpose="the mail\nwatch", bindings=bindings, by="mia")
    assert (duty.name, duty.host, duty.agent, duty.purpose, duty.added_by) == (
        "f1-t6-mailing-and-prep-atelier-jerry", "gaia", "claude", "the mail watch", "mia")
    assert [d.session_id for d in store.read()] == ["c06e9b53-88c1"]
    assert oct(store.path.stat().st_mode & 0o777) == "0o600"
    with pytest.raises(ValueError):
        add(store, "mail-watch", "c06e9b53-88c1", bindings=bindings)


def test_pause_enable_rebind_and_remove(tmp_path: Path) -> None:
    bindings = _bindings(tmp_path, {"session_id": "old-1", "agent": "claude", "name": "watch"},
                         {"session_id": "new-2", "agent": "claude", "name": {"name": "watch-follow-up"}})
    store = DutyStore(tmp_path)
    add(store, "mail-watch", "old-1", bindings=bindings)
    assert change(store, "mail-watch", enabled=False).enabled is False
    assert enabled_here(store.read()) == {}
    duty = change(store, "mail-watch", enabled=True, session_id="new-2", bindings=bindings, by="mia")
    assert (duty.session_id, duty.name, duty.rebinds[0]["from"], duty.rebinds[0]["to"]) == (
        "new-2", "watch-follow-up", "old-1", "new-2")
    with pytest.raises(LookupError):
        change(store, "mail-watch", session_id="new", bindings=bindings)
    with pytest.raises(KeyError):
        change(store, "nobody", enabled=False)
    remove(store, "mail-watch")
    assert store.read() == []


def test_the_restore_reports_duties_it_cannot_bring_back(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr(agent_restore, "tmux_server", lambda: ("/tmp/tmux-test/default", CUT + 74))
    monkeypatch.setattr(agent_restore, "current_panes", lambda: dict(PANES))
    monkeypatch.setattr(agent_restore, "snapshot_before", lambda *a, **k: SNAPSHOT)
    monkeypatch.setattr(agent_restore, "resurrect_last_save", lambda: None)
    monkeypatch.setattr(agent_restore, "interrupted", lambda started: {})
    monkeypatch.setattr(agent_restore, "memory_available", lambda: 64 * 1024**3)
    monkeypatch.setattr(agent_restore, "waiting", lambda store, started: [])
    said: list[str] = []
    steps = agent_restore.restore(tmp_path, tmp_path / "index.sqlite3", lambda: LAUNCHERS, dry_run=True,
                                  steers_of=lambda before: STEERS, messages_of=lambda before: STEERS, cold_days=0,
                                  echo=said.append, duties=[MAIL_WATCH, Duty(key="lost", session_id="nowhere", name="old-watch")])
    assert [s.session_id for s in steps if s.action == "relaunch"][0] == MAIL
    assert "1 standing duties come back before everything else: mail-watch (f1-t6-mailing)" in said
    assert any(line.startswith("standing duty lost: not restored") and "nowhere (old-watch)" in line for line in said)
    first = json.loads(next(line for line in said if line.startswith("{")))
    assert (first["duty"], first["wave"], first["briefing"].startswith("<briefing ")) == ("mail-watch", "duty", True)


def test_the_restore_reads_the_duties_of_its_state_root(tmp_path: Path, monkeypatch) -> None:
    store = DutyStore(tmp_path)
    with store.locked() as duties:
        duties.append(Duty(key="mail-watch", session_id=MAIL))
    monkeypatch.setattr(agent_restore, "tmux_server", lambda: ("/tmp/tmux-test/default", CUT + 74))
    monkeypatch.setattr(agent_restore, "current_panes", lambda: dict(PANES))
    monkeypatch.setattr(agent_restore, "snapshot_before", lambda *a, **k: None)
    monkeypatch.setattr(agent_restore, "waiting", lambda store, started: [])
    said: list[str] = []
    agent_restore.restore(tmp_path, tmp_path / "index.sqlite3", lambda: LAUNCHERS, dry_run=True, echo=said.append)
    assert any(line.startswith("standing duty mail-watch: not restored, no snapshot names") for line in said)


def test_the_cli_adds_lists_and_pauses_a_duty(tmp_path: Path, monkeypatch) -> None:
    from tide_runtime.cli import main

    root = tmp_path / "sessiondata"
    (root / "data").mkdir(parents=True)
    (root / "data" / "terminal_bindings.jsonl").write_text(json.dumps(
        {"session_id": "c06e9b53-88c1-4d0b", "agent": "claude", "host": "gaia", "name": {"name": "f1-t6-mailing"}}) + "\n")
    (tmp_path / "home" / "restore").mkdir(parents=True)
    (tmp_path / "home" / "restore" / "agents-261203-133744.jsonl").write_text(json.dumps(
        {"at": "2026-12-03T19:07:59+00:00", "session_id": "c06e9b53-88c1-4d0b", "done": "relaunched"}) + "\n")
    monkeypatch.setenv("MIADI_HOME", str(tmp_path / "home"))
    monkeypatch.setenv("CLAUDE_SESSIONDATA_ROOT", str(root))
    runner = CliRunner()
    result = runner.invoke(main, ["agents", "duty", "add", "mail-watch", "--session", "c06e9b53",
                                  "--purpose", "the factory mail watch"])
    assert result.exit_code != 0 and "full id" in result.output
    result = runner.invoke(main, ["agents", "duty", "add", "mail-watch", "--session", "c06e9b53-88c1-4d0b",
                                  "--purpose", "the factory mail watch"])
    assert result.exit_code == 0, result.output
    listed = runner.invoke(main, ["agents", "duty", "list"]).output
    assert "mail-watch" in listed and "f1-t6-mailing" in listed and "the factory mail watch" in listed
    assert "last restore: relaunched at 2026-12-03T19:07:59Z (agents-261203-133744.jsonl)" in listed
    assert "paused" in runner.invoke(main, ["agents", "duty", "pause", "mail-watch"]).output
    assert runner.invoke(main, ["agents", "duty", "remove", "nobody"]).exit_code != 0
