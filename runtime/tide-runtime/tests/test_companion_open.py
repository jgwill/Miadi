# Ref: jgwill/Miadi#714
"""Tests for `tide companion open`: a seat opened, re-armed or archived for an episode.

The reference case is the hand-run start of Episode 339's seat on 2026-10-03
(~/workspace/.mino/briefs/261003-714-phase0-manual-start.md).
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
import yaml
from click.testing import CliRunner

from tide_runtime import companion
from tide_runtime.cli import main
from tide_runtime.companion import (
    ARCHIVE_CREATE,
    ARCHIVE_REFUSED,
    CREATE,
    CREATE_RESUMED,
    REARM_ELSEWHERE,
    REARM_LISTENER,
    REARM_LISTENING,
    REARM_RELAUNCH,
    SEATS,
    CompanionSeat,
    Waiter,
    build_companion_plan,
    build_starter_prompt,
    execute_companion_plan,
    last_seat_agent,
    listener_presence,
    resolve_conversation,
    resolve_episode,
)
from tide_runtime.tmux_session import tmux_session_exists

LISTEN = companion.SEATS["mia"].listener

FOLDER = "2026-08-25-episode-339-relation-to-mia-on-mobile-devops"
ROOT_CEREMONY = "3ebb6644-60a7-482f-9a24-a75b3831ccb3"


def _note(vessel: Path, ceremony: str, through: str, at: str = "2026-12-03T17:27:57.166Z") -> None:
    """A ceremony's notes.md, as Miadi's doors write it."""
    folder = vessel / "ceremonies" / ceremony
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "notes.md").write_text(
        f"# Ceremony {ceremony} — talking circle, east\n\n**Episode:** miadi-chronicle://339\n"
        f"**Opened:** {at} by Grace through {through}\n"
        "**Circle:** Episode 339 Root Circle (<miadi-circle:circle:1796318877213:itgzuc>)\n")


def _chronicle(tmp_path: Path, *, root_ceremony: bool = True) -> Path:
    root = tmp_path / "chronicle"
    vessel = root / FOLDER
    vessel.mkdir(parents=True)
    (vessel / "episode.yaml").write_text(yaml.safe_dump({
        "number": 339,
        "title": "Relation to Mia on mobile devops",
        "goal": "William and Mia work together from his phone",
        "references": ["jgwill/Miadi#714"],
    }))
    if root_ceremony:
        _note(vessel, ROOT_CEREMONY, f"miadi:/api/chronicle/episodes/{FOLDER}/circle")
    # A folder made by hand, without a manifest, shares the number and does not count.
    (root / "2026-08-20-episode-339-handmade").mkdir()
    return root


def _episode(tmp_path: Path):
    return resolve_episode("339", _chronicle(tmp_path))


class FakeTmux:
    """Records every tmux call; sessions and panes are what the test says they are."""

    def __init__(self, sessions: dict[str, dict] | None = None, screen: str = "") -> None:
        self.sessions = dict(sessions or {})
        self.calls: list[tuple[str, ...]] = []
        self.screen = screen

    def exists(self, name: str) -> bool:
        return name in self.sessions

    def first_pane(self, name: str):
        return self.sessions.get(name)

    def check(self, *args: str) -> None:
        self.calls.append(args)
        if args[0] == "new-session":
            self.sessions[args[args.index("-s") + 1]] = {
                "pane_id": "%900", "pane_pid": 4242, "command": "bash", "window": 0, "pane": 0,
            }
        if args[0] == "rename-session":
            old = args[args.index("-t") + 1].lstrip("=")
            self.sessions[args[-1]] = self.sessions.pop(old)

    def capture(self, pane_id: str, lines: int = 40) -> str:
        return self.screen

    def typed(self) -> list[str]:
        return [call[-1] for call in self.calls if call[0] == "send-keys" and "-l" in call]


def _statuses(*statuses):
    """An agent_of that answers each poll with the next status (None = no agent yet)."""
    queue = list(statuses)

    def agent_of(pane_pid: int):
        status = queue.pop(0) if len(queue) > 1 else queue[0]
        if status is None:
            return None
        return {"state": "running", "status": status, "session_id": "a1b2c3d4-0000", "launch_alias": "x"}

    return agent_of


def _waiter(tmux, agent_of):
    clock = {"t": 0.0}

    def sleep(seconds: float) -> None:
        clock["t"] += seconds

    return Waiter(tmux, agent_of, sleep=sleep, clock=lambda: clock["t"])


def _plan(tmp_path: Path, tmux, **kwargs):
    kwargs.setdefault("last_seat", lambda session, folder: None)
    return build_companion_plan(
        _episode(tmp_path), SEATS["mia"], tmux=tmux,
        last_commit=lambda path: "abc1234 2026-10-03 ep339: a take",
        wheel=lambda folder: "registered",
        **kwargs,
    )


# ---------------------------------------------------------------------------
# seat and episode
# ---------------------------------------------------------------------------


def test_mia_seat_names_the_session_as_the_issue_asks() -> None:
    assert SEATS["mia"].session_name(339) == "episode-339-mia-companion"
    assert SEATS["mia"].launcher == "miacompanionyolo"
    # By its full name: the short one is unknown to a seat whose suggestion list has not loaded (jgwill/Miadi#1197).
    for one in SEATS.values():
        assert one.listener == f"/{one.plugin}:{one.key}-listen"


def test_another_seat_is_an_entry_not_a_command(tmp_path: Path) -> None:
    mino = CompanionSeat(key="mino", launcher="minocompanionyolo", plugin="mino-companion",
                         listener="/mino-listen", session_pattern="episode-{number}-{seat}-companion",
                         presence_dir=lambda: tmp_path)
    plan = build_companion_plan(_episode(tmp_path), mino, tmux=FakeTmux(), last_seat=lambda session, folder: None,
                                last_commit=lambda p: "", wheel=lambda f: "registered")
    assert plan.session == "episode-339-mino-companion"
    assert plan.launch.startswith("minocompanionyolo -n episode-339-mino-companion")


def test_resolve_episode_takes_number_ep_form_and_path(tmp_path: Path) -> None:
    root = _chronicle(tmp_path)
    by_number = resolve_episode("339", root)
    assert by_number.folder == FOLDER
    assert by_number.title == "Relation to Mia on mobile devops"
    assert by_number.references == ["jgwill/Miadi#714"]
    assert resolve_episode("ep339", root).folder == FOLDER
    assert resolve_episode(str(root / FOLDER), root).folder == FOLDER


def test_resolve_episode_refuses_ambiguous_and_missing(tmp_path: Path) -> None:
    root = _chronicle(tmp_path)
    twin = root / "2026-09-01-episode-339-twin"
    twin.mkdir()
    (twin / "episode.yaml").write_text("number: 339\n")
    with pytest.raises(ValueError, match="ambiguous"):
        resolve_episode("339", root)
    with pytest.raises(ValueError, match="no episode 41"):
        resolve_episode("41", root)


def test_starter_prompt_is_one_line_with_the_episode_address(tmp_path: Path) -> None:
    brief = tmp_path / "brief.md"
    prompt = build_starter_prompt(_episode(tmp_path), SEATS["mia"], last_commit="abc1234 2026-10-03 x",
                                  wheel="registered", brief=brief)
    assert "\n" not in prompt
    assert "Episode 339" in prompt
    assert "miadi-chronicle://339" in prompt
    assert f"Read {brief} whole first" in prompt
    assert "Wheel: registered." in prompt


# ---------------------------------------------------------------------------
# plans
# ---------------------------------------------------------------------------


def test_plan_creates_when_no_session_has_the_exact_name(tmp_path: Path) -> None:
    extra = tmp_path / "code"
    extra.mkdir()
    plan = _plan(tmp_path, FakeTmux(), add_dirs=[extra])
    assert plan.state == CREATE
    assert plan.launch == f"miacompanionyolo -n episode-339-mia-companion --add-dir {extra}"
    assert plan.commands[0].startswith("tmux new-session -d -s episode-339-mia-companion -c ")
    assert "exec bash -i" in plan.commands[0]


def _existing(command: str = "claude") -> FakeTmux:
    return FakeTmux({"episode-339-mia-companion": {
        "pane_id": "%85", "pane_pid": 77, "command": command, "window": 0, "pane": 0}})


def test_plan_does_nothing_when_the_seat_already_listens(tmp_path: Path) -> None:
    plan = _plan(tmp_path, _existing(), agent_of=_statuses("busy"),
                 presence=lambda seat, episode, pane_pid: {"state": "listening", "pid": 5})
    assert plan.state == REARM_LISTENING
    assert plan.acts is False
    assert plan.commands == []


def test_plan_starts_the_listener_when_the_seat_runs_without_one(tmp_path: Path) -> None:
    plan = _plan(tmp_path, _existing(), agent_of=_statuses("idle"),
                 presence=lambda seat, episode, pane_pid: {"state": "no"})
    assert plan.state == REARM_LISTENER
    assert LISTEN in plan.commands[-1]


def test_plan_refuses_a_second_listener_on_the_same_episode(tmp_path: Path) -> None:
    plan = _plan(tmp_path, _existing(), agent_of=_statuses("idle"),
                 presence=lambda seat, episode, pane_pid: {"state": "elsewhere", "pid": 5})
    assert plan.state == REARM_ELSEWHERE
    assert plan.acts is False


def test_plan_relaunches_with_resume_when_the_pane_holds_only_a_shell(tmp_path: Path) -> None:
    plan = _plan(tmp_path, _existing("bash"), agent_of=lambda pid: None,
                 last_agent=lambda s, w, p: {"state": "exited", "session_id": "4ae4c17d-73ac"})
    assert plan.state == REARM_RELAUNCH
    assert plan.launch == "miacompanionyolo --resume 4ae4c17d-73ac -n episode-339-mia-companion"


# --- the seat's last session, when its tmux session or its agent is gone (Episode 590, take 261215050101)

PREVIOUS = {"kind": "claude", "state": "exited", "session_id": "b17c7db0-724b", "code_mode": True,
            "argv": ["claude", "--plugin-dir", "/kit", "--model", "claude-opus-5-5"]}


def test_plan_brings_back_the_companion_that_knows_the_episode(tmp_path: Path) -> None:
    extra = tmp_path / "code"
    extra.mkdir()
    previous = {**PREVIOUS, "argv": [*PREVIOUS["argv"], "--add-dir", str(extra), str(tmp_path / "gone")]}
    asked = []
    plan = _plan(tmp_path, FakeTmux(), last_seat=lambda *args: asked.append(args) or previous)
    assert asked == [("episode-339-mia-companion", plan.episode.path)]
    assert plan.state == CREATE_RESUMED
    assert plan.acts
    assert plan.launch == (
        "export CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1; miacompanionyolo --resume b17c7db0-724b "
        f"-n episode-339-mia-companion --model claude-opus-5-5 --add-dir {extra}; "
        "unset CLAUDE_CODE_EXPERIMENTAL_CODE_MODE")
    assert "--resume b17c7db0-724b" in plan.commands[0]
    assert not any("starter prompt" in command for command in plan.commands)


def test_a_brief_and_an_archive_open_a_new_companion(tmp_path: Path) -> None:
    brief = tmp_path / "brief.md"
    brief.write_text("a mission")
    assert _plan(tmp_path, FakeTmux(), brief=brief, last_seat=lambda *args: PREVIOUS).state == CREATE
    assert _plan(tmp_path / "again", FakeTmux(), archive=True, last_seat=lambda *args: PREVIOUS).state == CREATE


def test_a_shell_left_by_a_reboot_gets_its_companion_back(tmp_path: Path) -> None:
    plan = _plan(tmp_path, _existing("bash"), agent_of=lambda pid: None, last_agent=lambda s, w, p: None,
                 last_seat=lambda *args: PREVIOUS)
    assert plan.state == REARM_RELAUNCH
    assert plan.launch.startswith("export CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1; miacompanionyolo --resume b17c7db0-724b ")


def test_a_resumed_companion_listens_and_gets_no_starter_prompt(tmp_path: Path) -> None:
    tmux = FakeTmux()
    plan = _plan(tmp_path, tmux, last_seat=lambda *args: PREVIOUS)
    agent_of = _statuses(None, "idle", "busy", "shell")
    result = execute_companion_plan(plan, tmux=tmux, agent_of=agent_of, waiter=_waiter(tmux, agent_of),
                                    presence=_listens_once_typed(tmux))
    assert tmux.calls[0][0] == "new-session"
    assert tmux.typed() == [LISTEN]
    assert result.warnings == []


def test_words_left_unsent_in_the_seats_shell_are_not_typed_over(tmp_path: Path) -> None:
    tmux = _existing("bash")
    plan = _plan(tmp_path, tmux, agent_of=lambda pid: None, last_agent=lambda s, w, p: None,
                 last_seat=lambda *args: PREVIOUS)
    agent_of = _statuses("idle")
    result = execute_companion_plan(plan, tmux=tmux, agent_of=agent_of, waiter=_waiter(tmux, agent_of),
                                    prompt_of=lambda pane_id: False)
    assert tmux.typed() == []
    assert "holds unsent words" in result.warnings[0]


def test_last_seat_agent_reads_the_last_binding_line_whatever_the_tmux_server(tmp_path: Path) -> None:
    session, folder = "episode-339-mia-companion", "/srv/ep/2026-339"
    project = tmp_path / ".claude" / "projects" / "-srv-ep-2026-339"
    project.mkdir(parents=True)

    def line(session_id: str, name: str = session, agent: str = "claude") -> str:
        return json.dumps({"at": "2026-12-15T10:00:00Z", "event": "session.start", "agent": agent,
                           "session_id": session_id, "argv": ["claude", "--model", "claude-opus-5-5"],
                           "tmux": {"socket": "/tmp/gone", "session": name, "window": 3, "pane": 0}})

    bindings = tmp_path / "terminal_bindings.jsonl"
    bindings.write_text("\n".join([line("older"), line("seat"), line("other", "episode-33-mia-companion"),
                                   line("codex", agent="codex"), "not json " + session]) + "\n")

    def found(**kwargs):
        return last_seat_agent(session, folder, path=bindings, home=tmp_path,
                               **{"elsewhere": lambda session_id: None, **kwargs})

    assert found() is None, "its transcript is gone: --resume would find nothing"
    (project / "seat.jsonl").write_text("{}\n")
    assert found()["session_id"] == "seat"
    assert found()["argv"][-1] == "claude-opus-5-5"
    assert found(elsewhere=lambda session_id: 42) is None, "it runs in the seat --archive renamed"


def test_a_seat_that_ran_in_another_account_is_not_resumed_and_opening_does_not_stop(tmp_path: Path) -> None:
    """Its transcript is in a home this account may not enter, where stat itself is refused
    (jgwill/miadi-orchestration-kit#291)."""
    session, folder = "episode-339-mia-companion", str(tmp_path / "episode")
    transcript = "/home/other/.claude/projects/-episode/seat.jsonl"
    bindings = tmp_path / "terminal_bindings.jsonl"
    bindings.write_text(json.dumps({"session_id": "seat", "cwd": folder, "transcript_path": transcript, "argv": ["claude"],
                                    "tmux": {"session": session, "window": 0, "pane": 0}}) + "\n")
    real = Path.is_file

    def is_file(path: Path, *args, **kwargs) -> bool:
        if str(path) == transcript:
            raise PermissionError(13, "Permission denied", transcript)
        return real(path, *args, **kwargs)

    with patch.object(Path, "is_file", is_file):
        assert last_seat_agent(session, folder, path=bindings, home=tmp_path, elsewhere=lambda session_id: None) is None


def test_another_agents_line_in_the_seats_pane_is_not_the_seat(tmp_path: Path) -> None:
    """Episode 587, 2026-12-16: the reader of the session inventory signed the pane of the seat that had closed."""
    session, folder = "episode-339-2612161103-orpheus-companion", tmp_path / ("deep-" * 45)
    folder.mkdir()
    kept = tmp_path / "projects" / "a-name-claude-code-shortened" / "seat.jsonl"
    kept.parent.mkdir(parents=True)
    kept.write_text("{}\n")
    reader = kept.with_name("reader.jsonl")
    reader.write_text("{}\n")
    tmux = {"session": session, "window": 0, "pane": 0}
    lines = [{"session_id": "seat", "cwd": str(folder), "transcript_path": str(kept), "tmux": tmux, "argv": ["claude"]},
             {"session_id": "reader", "cwd": str(tmp_path), "transcript_path": str(reader), "tmux": tmux, "argv": []}]
    bindings = tmp_path / "terminal_bindings.jsonl"
    bindings.write_text("".join(json.dumps(line) + "\n" for line in lines))

    def seat_agent(*args):
        return last_seat_agent(session, str(folder), path=bindings, home=tmp_path, elsewhere=lambda session_id: None)

    assert seat_agent()["session_id"] == "seat"
    plan = _plan(tmp_path, _existing("bash"), agent_of=lambda pid: None, last_seat=seat_agent,
                 last_agent=lambda *args: {"session_id": "reader", "cwd": str(tmp_path / "workspace"), "argv": []})
    assert plan.state == REARM_RELAUNCH
    assert "--resume seat" in plan.launch


def test_plan_refuses_to_archive_a_seat_that_still_listens(tmp_path: Path) -> None:
    plan = _plan(tmp_path, _existing(), archive=True, agent_of=_statuses("shell"),
                 presence=lambda seat, episode, pane_pid: {"state": "listening", "pid": 5})
    assert plan.state == ARCHIVE_REFUSED
    assert plan.acts is False


def test_plan_archives_only_when_asked(tmp_path: Path) -> None:
    plan = _plan(tmp_path, _existing("bash"), archive=True, agent_of=lambda pid: None,
                 now=datetime(2026, 10, 3, 18, 45))
    assert plan.state == ARCHIVE_CREATE
    assert plan.archive_name == "episode-339-mia-companion-arch-2610031845"
    assert plan.commands[0] == ("tmux rename-session -t =episode-339-mia-companion "
                                "episode-339-mia-companion-arch-2610031845")


# ---------------------------------------------------------------------------
# execution
# ---------------------------------------------------------------------------


def _listens_once_typed(tmux: FakeTmux):
    """The listener heartbeat appears from this pane only after /mia-listen was typed."""
    return lambda seat, episode, pane_pid: {"state": "listening" if LISTEN in tmux.typed() else "no"}


def test_create_types_nothing_before_the_prompt_is_ready(tmp_path: Path) -> None:
    tmux = FakeTmux(screen="1 MCP server failed · /mcp")
    plan = _plan(tmp_path, tmux)
    # no agent yet, then idle (ready); /mia-listen turn: busy, then "shell" (listener in background);
    # starter prompt: busy
    agent_of = _statuses(None, None, "idle", "busy", "shell", "busy")
    result = execute_companion_plan(plan, tmux=tmux, agent_of=agent_of, waiter=_waiter(tmux, agent_of),
                                    presence=_listens_once_typed(tmux))

    assert tmux.calls[0][0] == "new-session"
    assert tmux.calls[0][-1].startswith("bash -ic ")
    assert tmux.typed() == [LISTEN, plan.starter_prompt]
    assert [step["step"] for step in result.steps] == [
        "created", "ready", "listener sent", "listening", "starter prompt sent"]
    assert result.steps[-1]["delivered"] is True
    assert result.agent_session_id == "a1b2c3d4-0000"
    assert result.warnings == ["1 MCP server failed at start (run /mcp in the seat to see which)"]


def test_queued_listener_is_awaited_until_its_heartbeat_comes_from_the_pane(tmp_path: Path) -> None:
    """2026-10-03, episode 550: /mia-listen typed at ready waited 30s in the seat's queue."""
    tmux = FakeTmux()
    plan = _plan(tmp_path, tmux)
    agent_of = _statuses("idle", "idle", "idle", "idle", "busy", "shell", "shell", "busy")
    beats = iter([{"state": "no"}] * 4 + [{"state": "listening"}] * 10)
    result = execute_companion_plan(plan, tmux=tmux, agent_of=agent_of, waiter=_waiter(tmux, agent_of),
                                    presence=lambda seat, episode, pane_pid: next(beats))
    assert tmux.typed() == [LISTEN, plan.starter_prompt]
    assert "listening" in [step["step"] for step in result.steps]
    assert result.warnings == []


def test_create_stops_when_the_seat_never_becomes_ready(tmp_path: Path) -> None:
    tmux = FakeTmux()
    plan = _plan(tmp_path, tmux)
    agent_of = _statuses(None)
    result = execute_companion_plan(plan, tmux=tmux, agent_of=agent_of, waiter=_waiter(tmux, agent_of),
                                    ready_timeout=30)
    assert tmux.typed() == []
    assert "did not report idle within 30s" in result.warnings[0]


def test_rearm_waits_for_the_seat_to_finish_its_turn_before_typing(tmp_path: Path) -> None:
    tmux = _existing()
    plan = _plan(tmp_path, tmux, agent_of=_statuses("busy"),
                 presence=lambda seat, episode, pane_pid: {"state": "no"})
    agent_of = _statuses("busy", "busy", "shell", "busy", "shell")
    result = execute_companion_plan(plan, tmux=tmux, agent_of=agent_of, waiter=_waiter(tmux, agent_of),
                                    presence=_listens_once_typed(tmux))
    assert tmux.typed() == [LISTEN]
    assert [step["step"] for step in result.steps] == ["idle", "listener sent", "listening"]
    assert result.warnings == []


def test_archive_renames_then_creates_under_the_exact_name(tmp_path: Path) -> None:
    tmux = _existing("bash")
    plan = _plan(tmp_path, tmux, archive=True, agent_of=lambda pid: None, now=datetime(2026, 10, 3, 18, 45))
    agent_of = _statuses("idle", "busy", "shell", "busy")
    execute_companion_plan(plan, tmux=tmux, agent_of=agent_of, waiter=_waiter(tmux, agent_of),
                           presence=_listens_once_typed(tmux))
    assert tmux.calls[0] == ("rename-session", "-t", "=episode-339-mia-companion",
                             "episode-339-mia-companion-arch-2610031845")
    assert tmux.calls[1][0] == "new-session"
    assert set(tmux.sessions) == {"episode-339-mia-companion", "episode-339-mia-companion-arch-2610031845"}


def test_nothing_happens_when_the_seat_already_listens(tmp_path: Path) -> None:
    tmux = _existing()
    plan = _plan(tmp_path, tmux, agent_of=_statuses("idle"),
                 presence=lambda seat, episode, pane_pid: {"state": "answering"})
    result = execute_companion_plan(plan, tmux=tmux, agent_of=_statuses("idle"))
    assert tmux.calls == []
    assert result.steps[0]["step"] == "nothing to do"


# ---------------------------------------------------------------------------
# listener presence
# ---------------------------------------------------------------------------


def _beat(tmp_path: Path, **fields) -> CompanionSeat:
    (tmp_path / f"{FOLDER}.listening.json").write_text(json.dumps(fields))
    return CompanionSeat(key="mia", launcher="miacompanionyolo", plugin="p", listener=LISTEN,
                         session_pattern="episode-{number}-{seat}-companion", presence_dir=lambda: tmp_path)


def test_presence_reads_the_heartbeat_and_its_age(tmp_path: Path) -> None:
    episode = _episode(tmp_path)
    now = datetime.now(timezone.utc)
    seat = _beat(tmp_path, state="listening", pid=os.getpid(), at=now.isoformat())
    assert listener_presence(seat, episode, None)["state"] == "listening"
    assert listener_presence(seat, episode, None, now=now.timestamp() + 600)["state"] == "no"


def test_presence_says_elsewhere_when_the_listener_is_not_in_this_pane(tmp_path: Path) -> None:
    episode = _episode(tmp_path)
    seat = _beat(tmp_path, state="listening", pid=os.getpid(), at=datetime.now(timezone.utc).isoformat())
    assert listener_presence(seat, episode, 999_999_999)["state"] == "elsewhere"


# ---------------------------------------------------------------------------
# tmux exact names and the CLI
# ---------------------------------------------------------------------------


def test_tmux_session_exists_matches_the_exact_name_only() -> None:
    with patch("tide_runtime.tmux_session.subprocess.run",
               return_value=MagicMock(returncode=1)) as run:
        tmux_session_exists("episode-339-mia-companion")
    assert run.call_args.args[0] == ["tmux", "has-session", "-t", "=episode-339-mia-companion"]


def test_cli_companion_open_dry_run_changes_nothing(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path / "state"))
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(_chronicle(tmp_path)))
    with patch.object(companion.Tmux, "exists", return_value=False), \
         patch.object(companion.Tmux, "check") as check, \
         patch.object(companion, "_wheel_state", return_value="registered"), \
         patch.object(companion, "_last_commit", return_value="abc1234 2026-10-03 x"):
        result = CliRunner().invoke(main, ["companion", "open", "--episode", "339", "--format", "json"])
    assert result.exit_code == 0, result.output
    payload = json.loads(result.output)
    assert payload["state"] == CREATE
    assert payload["session"] == "episode-339-mia-companion"
    assert payload["seat"]["key"] == "mia"
    check.assert_not_called()


def test_cli_companion_open_run_requires_controller_mode(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path / "state"))
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(_chronicle(tmp_path)))
    with patch.object(companion.Tmux, "exists", return_value=False), \
         patch.object(companion.Tmux, "check") as check, \
         patch.object(companion, "_wheel_state", return_value="registered"), \
         patch.object(companion, "_last_commit", return_value=""):
        result = CliRunner().invoke(main, ["companion", "open", "--episode", "339", "--run"])
    assert result.exit_code == 2
    assert "ACTIVE_CONTROLLER" in result.output
    check.assert_not_called()


def test_cli_companion_open_run_refusal_exits_4_and_writes_nothing(tmp_path: Path, monkeypatch) -> None:
    state = tmp_path / "state"
    state.mkdir()
    monkeypatch.setenv("MIADI_HOME", str(state))
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(_chronicle(tmp_path)))
    monkeypatch.setenv("TIDE_ALLOW_NON_INTERACTIVE_RUN", "1")
    (state / "config.yml").write_text(yaml.safe_dump({"mode": "controller", "controller": {
        "ttl_minutes": 0, "enabled_at": datetime.now(timezone.utc).isoformat(), "persist_across_restart": True}}))
    pane = {"pane_id": "%85", "pane_pid": 77, "command": "claude", "window": 0, "pane": 0}
    with patch.object(companion.Tmux, "exists", return_value=True), \
         patch.object(companion.Tmux, "first_pane", return_value=pane), \
         patch.object(companion.Tmux, "check") as check, \
         patch.object(companion, "pane_agent", return_value={"state": "running", "status": "shell"}), \
         patch.object(companion, "listener_presence", return_value={"state": "listening", "pid": 5}), \
         patch.object(companion, "_wheel_state", return_value="registered"), \
         patch.object(companion, "_last_commit", return_value=""):
        result = CliRunner().invoke(main, ["companion", "open", "--episode", "339", "--archive", "--run"])
    assert result.exit_code == 4, result.output
    assert "archive refused" in result.output
    check.assert_not_called()
    assert not (state / "sessions.db").exists()


def test_a_seat_opens_on_a_model_and_in_code_mode_when_asked(tmp_path: Path) -> None:
    """jgwill/Miadi#1082: the cockpit and the episode room open Mia on Fable 5.2 in Code Mode."""
    plan = _plan(tmp_path, FakeTmux(), model="claude-fable-5-2", code_mode=True)
    assert plan.state == CREATE
    assert plan.launch == ("export CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1; "
                           "miacompanionyolo -n episode-339-mia-companion --model claude-fable-5-2; "
                           "unset CLAUDE_CODE_EXPERIMENTAL_CODE_MODE")
    assert "--model claude-fable-5-2" in plan.commands[0] and "CODE_MODE=1" in plan.commands[0]
    (tmp_path / "again").mkdir()
    (tmp_path / "plain").mkdir()
    relaunch = _plan(tmp_path / "again", _existing("bash"), agent_of=lambda pid: None, model="claude-fable-5-2",
                     last_agent=lambda s, w, p: {"state": "exited", "session_id": "4ae4c17d-73ac"})
    assert relaunch.launch == "miacompanionyolo --resume 4ae4c17d-73ac -n episode-339-mia-companion --model claude-fable-5-2"
    assert _plan(tmp_path / "plain", FakeTmux()).launch == "miacompanionyolo -n episode-339-mia-companion"


def test_a_model_is_an_id_never_text_a_shell_would_run() -> None:
    from tide_runtime.companion import validate_model
    assert validate_model("claude-fable-5-2") == "claude-fable-5-2"
    assert validate_model("") is None and validate_model(None) is None
    for bad in ("claude-fable-5-2; rm -rf ~", "$(id)", "fable", "claude-Fable-5-2", "claude-fable-5-2 --x"):
        with pytest.raises(ValueError):
            validate_model(bad)


def test_the_cli_refuses_a_model_that_is_not_an_id(tmp_path: Path) -> None:
    result = CliRunner().invoke(main, ["companion", "open", "--episode", "339", "--model", "x; id"])
    assert result.exit_code == 2 and "not a model id" in result.output


# --- a further conversation in an episode (Episode 587, jgwill/miadi-orchestration-kit) ----------------

CEREMONY = "7f0c1a52-0a37-4a5e-9a39-3d8a4a1f2b11"


def _conversation(tmp_path: Path, name: str = "2612161004-mia") -> Path:
    folder = _chronicle(tmp_path) / FOLDER / "ceremonies" / CEREMONY / "companion" / name
    folder.mkdir(parents=True)
    (folder / "conversation.json").write_text(json.dumps({"people": [{"name": "Grace"}]}))
    return folder


def _conversation_plan(episode, tmux):
    return build_companion_plan(episode, SEATS["mia"], tmux=tmux, agent_of=lambda pid: None,
                                last_seat=lambda session, folder: None,
                                last_commit=lambda path: "", wheel=lambda folder: "registered")


def test_another_persons_conversation_gets_a_seat_beside_the_episodes(tmp_path: Path) -> None:
    folder = _conversation(tmp_path)
    place = resolve_conversation(str(folder), SEATS["mia"])
    assert (place.number, place.folder, place.path) == (339, FOLDER, str(folder))
    assert (place.conversation, place.ceremony, place.person) == ("2612161004-mia", CEREMONY, "Grace")

    own = {"pane_id": "%1", "pane_pid": 1, "command": "claude", "window": 0, "pane": 0}
    plan = _conversation_plan(place, FakeTmux({"episode-339-mia-companion": own}))
    assert (plan.state, plan.session) == (CREATE, "episode-339-2612161004-mia-companion")
    assert f"-c {folder}" in plan.commands[0]
    assert "for Grace's conversation in Episode 339" in plan.starter_prompt
    assert f"Ceremony: {CEREMONY}." in plan.starter_prompt
    assert "then tell Grace in two lines" in plan.starter_prompt and "William in two" not in plan.starter_prompt
    assert "Vessel:" not in plan.starter_prompt and "\n" not in plan.starter_prompt


def test_each_conversation_has_its_own_listener_state(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_MIA_COMPANION_STATE_DIR", str(tmp_path))
    place = resolve_conversation(str(_conversation(tmp_path)), SEATS["mia"])
    beat = {"state": "answering", "at": datetime.now(timezone.utc).isoformat(), "pid": 1}
    (tmp_path / f"{CEREMONY}.2612161004-mia.listening.json").write_text(json.dumps(beat))
    assert listener_presence(SEATS["mia"], place, None)["state"] == "answering"
    assert listener_presence(SEATS["mia"], resolve_episode(str(Path(place.path).parents[3])), None)["state"] == "no"


def test_a_folder_that_is_no_conversation_is_refused(tmp_path: Path) -> None:
    folder = _conversation(tmp_path)
    with pytest.raises(ValueError, match="not a conversation's folder"):
        resolve_conversation(str(folder.parent), SEATS["mia"])
    (folder / "conversation.json").unlink()
    with pytest.raises(ValueError, match="no conversation.json"):
        resolve_conversation(str(folder), SEATS["mia"])
    with pytest.raises(ValueError, match="with orpheus, not with mia"):
        resolve_conversation(str(folder.parent / "2612161004-orpheus"), SEATS["mia"])


def test_a_conversation_about_a_composition_has_a_seat_and_no_episode(tmp_path: Path, monkeypatch) -> None:
    root = _chronicle(tmp_path)
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(root))
    monkeypatch.setenv("MIADI_MIA_COMPANION_STATE_DIR", str(tmp_path))
    piece = root.parent / "miadi-studio" / "aureon" / "op.4-bells"
    folder = piece / "companion" / "2612161004-orpheus"
    folder.mkdir(parents=True)
    (folder / "conversation.json").write_text(json.dumps({"people": [{"name": "Grace"}]}))
    ref = "miadi-studio/aureon/op.4-bells/companion/2612161004-orpheus"
    with pytest.raises(ValueError, match="no composition.json"):
        resolve_conversation(ref, SEATS["orpheus"])
    (piece / "composition.json").write_text(json.dumps({"title": "Bells"}))
    place = resolve_conversation(ref, SEATS["orpheus"])
    assert place == resolve_conversation(str(folder), SEATS["orpheus"])
    assert (place.number, place.composition, place.title, place.path) == (None, "aureon/op.4-bells", "Bells", str(folder))
    beat = {"state": "answering", "at": datetime.now(timezone.utc).isoformat(), "pid": 1}
    (tmp_path / "composition.aureon.op.4-bells.2612161004-orpheus.listening.json").write_text(json.dumps(beat))
    assert listener_presence(SEATS["orpheus"], place, None)["state"] == "answering"

    with patch("tide_runtime.companion.Tmux", return_value=FakeTmux()), \
            patch("tide_runtime.companion._wheel_state", side_effect=AssertionError("the wheel is not asked")), \
            patch("tide_runtime.companion.last_seat_agent", return_value=None):
        opened = CliRunner().invoke(main, ["companion", "open", "--conversation", ref, "--seat", "orpheus", "--format", "json"])
        shown = CliRunner().invoke(main, ["companion", "open", "--conversation", ref, "--seat", "orpheus"])
    assert opened.exit_code == 0, opened.output
    plan = json.loads(opened.output)
    assert plan["session"] == "composition-aureon-op-4-bells-2612161004-orpheus-companion"
    prompt = plan["starter_prompt"]
    assert "for Grace's conversation about the composition \"Bells\" (aureon/op.4-bells)" in prompt
    assert f"The composition is at {piece}" in prompt and "Tell Grace in two lines" in prompt
    assert "Episode" not in prompt and "None" not in prompt and "\n" not in prompt
    assert "composition: aureon/op.4-bells" in shown.output and "episode:" not in shown.output


def test_orpheus_has_a_seat_in_a_conversation_only(tmp_path: Path, monkeypatch) -> None:
    folder = _conversation(tmp_path, "2612161004-orpheus")
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(tmp_path / "chronicle"))
    with patch("tide_runtime.companion.Tmux", return_value=FakeTmux()), \
            patch("tide_runtime.companion._wheel_state", return_value="registered"), \
            patch("tide_runtime.companion.last_seat_agent", return_value=None):
        opened = CliRunner().invoke(main, ["companion", "open", "--conversation", str(folder), "--seat", "orpheus", "--format", "json"])
        as_mia = CliRunner().invoke(main, ["companion", "open", "--conversation", str(folder)])
        own = CliRunner().invoke(main, ["companion", "open", "--episode", "339", "--seat", "orpheus"])
    assert opened.exit_code == 0, opened.output
    plan = json.loads(opened.output)
    assert plan["session"] == "episode-339-2612161004-orpheus-companion"
    assert plan["launch"].startswith("orpheuscompanionyolo -n episode-339-2612161004-orpheus-companion")
    assert "orpheus companion seat for Grace's conversation" in plan["starter_prompt"]
    assert as_mia.exit_code == 2 and "with orpheus, not with mia" in as_mia.output
    # On the episode it goes to its root ceremony, where no conversation with Orpheus is open yet.
    assert own.exit_code == 2 and "name who talks in a new one with --person" in " ".join(own.output.split())


def test_cli_opens_a_conversation_or_an_episode_never_both(tmp_path: Path, monkeypatch) -> None:
    folder = _conversation(tmp_path)
    root = tmp_path / "chronicle"
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(root))
    ref = str(folder.relative_to(root))
    with patch("tide_runtime.companion.Tmux", return_value=FakeTmux()), \
            patch("tide_runtime.companion._wheel_state", return_value="registered"), \
            patch("tide_runtime.companion.last_seat_agent", return_value=None):
        result = CliRunner().invoke(main, ["companion", "open", "--conversation", ref, "--format", "json"])
        both = CliRunner().invoke(main, ["companion", "open", "--conversation", ref, "--episode", "339"])
        neither = CliRunner().invoke(main, ["companion", "open"])
    assert result.exit_code == 0, result.output
    payload = json.loads(result.output)
    assert payload["session"] == "episode-339-2612161004-mia-companion"
    assert payload["source_command"].startswith(f"tide companion open --conversation {ref}")
    assert (both.exit_code, neither.exit_code) == (2, 2)


# --- the ceremony a seat takes its place in (jgwill/Miadi#1197) ----------------------------------------

OTHER = "0409055d-b576-445e-bde7-c0870b912f2b"


def _open(*args: str, tmux=None, listed=None, **patches):
    """``tide companion open --episode 339 …`` with a tmux and a wheel the test holds."""
    with patch("tide_runtime.companion.Tmux", return_value=tmux or FakeTmux()), \
            patch("tide_runtime.companion._wheel_state", return_value="registered"), \
            patch("tide_runtime.companion._last_commit", return_value=""), \
            patch("tide_runtime.companion._wheel_ceremonies", return_value=listed) as wheel, \
            patch("tide_runtime.companion.last_seat_agent", return_value=None):
        result = CliRunner().invoke(main, ["companion", "open", "--episode", "339", *args])
    result.wheel = wheel
    return result


def _controller(tmp_path: Path, monkeypatch) -> None:
    state = tmp_path / "state"
    state.mkdir()
    monkeypatch.setenv("MIADI_HOME", str(state))
    monkeypatch.setenv("TIDE_ALLOW_NON_INTERACTIVE_RUN", "1")
    (state / "config.yml").write_text(yaml.safe_dump({"mode": "controller", "controller": {
        "ttl_minutes": 0, "enabled_at": datetime.now(timezone.utc).isoformat(), "persist_across_restart": True}}))


def test_a_seat_opens_on_the_episodes_root_ceremony(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(_chronicle(tmp_path)))
    result = _open("--format", "json")
    assert result.exit_code == 0, result.output
    plan = json.loads(result.output)
    assert plan["ceremony"] == {"id": ROOT_CEREMONY, "root": True, "named": False,
                                "circle": "circle:1796318877213:itgzuc"}
    assert plan["participation"] == {"held": True}
    # A rule placed it there, not its launch: the seat's own hook finds the root ceremony again.
    assert plan["session"] == "episode-339-mia-companion" and "CEREMONY" not in plan["launch"]
    assert ROOT_CEREMONY in plan["starter_prompt"]
    result.wheel.assert_not_called()  # the vessel says it


def test_a_ceremony_named_is_told_to_the_seat(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(_chronicle(tmp_path)))
    result = _open("--ceremony", f"miadi-ceremony://{ROOT_CEREMONY}", "--code-mode", "--format", "json")
    plan = json.loads(result.output)
    assert plan["ceremony"]["named"] is True and plan["ceremony"]["root"] is True
    assert plan["launch"] == (
        f"export MIADI_MIA_COMPANION_CEREMONY={ROOT_CEREMONY}; export CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1; "
        "miacompanionyolo -n episode-339-mia-companion; "
        "unset CLAUDE_CODE_EXPERIMENTAL_CODE_MODE; unset MIADI_MIA_COMPANION_CEREMONY")
    assert f"--ceremony miadi-ceremony://{ROOT_CEREMONY}" in plan["source_command"]
    for bad in ("x; id", "3ebb6644", "../../etc"):
        refused = _open("--ceremony", bad)
        assert refused.exit_code == 2 and "not a ceremony's id" in refused.output


def test_an_episode_without_a_root_ceremony_opens_no_seat(tmp_path: Path, monkeypatch) -> None:
    root = _chronicle(tmp_path, root_ceremony=False)
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(root))
    _note(root / FOLDER, OTHER, f"miadi:/api/chronicle/episodes/{FOLDER}/reviews")  # a ceremony, not the root one
    _controller(tmp_path, monkeypatch)
    tmux = FakeTmux()
    planned = json.loads(_open("--format", "json", listed=[], tmux=tmux).output)
    assert planned["state"] == companion.NO_ROOT_CEREMONY and planned["commands"] == []
    assert "Episode 339 has no root ceremony" in planned["refusal"] and planned["ceremony"] is None
    run = _open("--run", "--format", "json", listed=[], tmux=tmux)
    assert run.exit_code == 4 and json.loads(run.output)["executed"] is False
    assert tmux.calls == []
    silent = _open(listed=None, tmux=tmux)
    assert "the medicine wheel did not answer" in " ".join(silent.output.split())


def test_a_companion_that_listens_is_said_to_be_there_without_a_root_ceremony(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(_chronicle(tmp_path, root_ceremony=False)))
    with patch.object(companion, "pane_agent", return_value={"state": "running", "status": "shell"}), \
            patch.object(companion, "listener_presence", return_value={"state": "listening", "pid": 5}):
        plan = json.loads(_open("--format", "json", listed=[], tmux=_existing()).output)
    assert plan["state"] == REARM_LISTENING and plan["refusal"] == ""


def test_the_wheel_is_asked_when_the_vessel_does_not_name_the_root_ceremony(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(_chronicle(tmp_path, root_ceremony=False)))
    listed = [{"id": OTHER, "source": "miadi:/api/circles/circle:1:a/ceremonies", "timestamp": "2026-12-01"},
              {"id": ROOT_CEREMONY, "source": f"miadi:/api/chronicle/episodes/{FOLDER}/circle",
               "timestamp": "2026-12-03", "circle_id": "circle:1:a"}]
    plan = json.loads(_open("--format", "json", listed=listed).output)
    assert plan["ceremony"] == {"id": ROOT_CEREMONY, "root": True, "named": False, "circle": "circle:1:a"}
    elsewhere = _open("--ceremony", CEREMONY, listed=listed)
    assert elsewhere.exit_code == 2 and f"no ceremony {CEREMONY} in Episode 339" in " ".join(elsewhere.output.split())


def test_another_ceremony_starts_a_conversation_and_finds_it_again(tmp_path: Path, monkeypatch) -> None:
    root = _chronicle(tmp_path)
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(root))
    _controller(tmp_path, monkeypatch)
    _note(root / FOLDER, OTHER, "miadi:/api/circles/circle:1796318877213:itgzuc/ceremonies")
    held = root / FOLDER / "ceremonies" / OTHER / "companion"

    unnamed = _open("--ceremony", OTHER)
    assert unnamed.exit_code == 2 and "--person" in unnamed.output
    planned = json.loads(_open("--ceremony", OTHER, "--person", "Grace", "--format", "json").output)
    assert planned["state"] == CREATE and planned["episode"]["starts"] is True
    assert planned["commands"][0].startswith("write ") and "Grace talks with mia" in planned["commands"][0]
    assert not held.exists()  # a plan writes nothing

    with patch.object(companion, "Waiter", lambda tmux, agent_of: _waiter(tmux, _statuses("idle", "idle", "busy"))), \
            patch.object(companion, "listener_presence", return_value={"state": "listening"}):
        ran = _open("--ceremony", OTHER, "--person", "Grace", "--run", "--format", "json")
    assert ran.exit_code == 0, ran.output
    payload = json.loads(ran.output)
    folder = Path(payload["episode"]["path"])
    assert folder.parent == held and payload["session"] == f"episode-339-{folder.name[:10]}-mia-companion"
    assert "MIADI_MIA_COMPANION_CEREMONY" not in payload["launch"]  # its folder names its ceremony
    record = json.loads((folder / "conversation.json").read_text())
    assert record["schema"] == "miadi.companion-conversation.v1" and record["id"] == folder.name
    assert record["companion"] == "mia" and record["people"] == [{"name": "Grace"}]
    assert record["room"] == {"kind": "episode", "episode": FOLDER, "ceremony": OTHER}

    again = json.loads(_open("--ceremony", OTHER, "--person", "grace", "--format", "json").output)
    assert again["episode"]["path"] == str(folder) and again["episode"]["starts"] is False
    assert json.loads(_open("--ceremony", OTHER, "--format", "json").output)["episode"]["path"] == str(folder)
    # Someone else holds their own, and a closed one is not opened again.
    assert json.loads(_open("--ceremony", OTHER, "--person", "Ada", "--format", "json").output)["episode"]["starts"]
    (folder / "conversation.json").write_text(json.dumps({**record, "closed_at": "2026-12-22T00:00:00Z"}))
    assert json.loads(_open("--ceremony", OTHER, "--person", "Grace", "--format", "json").output)["episode"]["starts"]


def test_orpheus_is_opened_in_its_own_name_and_says_it_takes_no_participation(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(_chronicle(tmp_path)))
    monkeypatch.delenv("MIADI_ORPHEUS_PERSON", raising=False)
    monkeypatch.setenv("MIADI_ETC", str(tmp_path / "no-etc"))
    plan = json.loads(_open("--seat", "orpheus", "--person", "Grace", "--format", "json").output)
    assert plan["ceremony"]["id"] == ROOT_CEREMONY and plan["episode"]["starts"] is True
    assert plan["session"].endswith("-orpheus-companion") and "orpheuscompanionyolo" in plan["launch"]
    assert plan["participation"]["held"] is False
    assert "Orpheus has no node on the medicine wheel" in plan["participation"]["why"]
    assert "participation: none." in _open("--seat", "orpheus", "--person", "Grace").output


@pytest.mark.parametrize("where", ["environment", "miadi.env"])
def test_orpheus_takes_part_under_its_own_name_once_the_host_names_its_node(tmp_path: Path, monkeypatch, where: str) -> None:
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(_chronicle(tmp_path)))
    monkeypatch.delenv("MIADI_ORPHEUS_PERSON", raising=False)
    monkeypatch.setenv("MIADI_ETC", str(tmp_path))
    if where == "environment":
        monkeypatch.setenv("MIADI_ORPHEUS_PERSON", "node:agent:1:fixture")
    else:
        # A server that was started before the value was set reads it from the file.
        (tmp_path / "miadi.env").write_text('MIADI_OTHER=x\nMIADI_ORPHEUS_PERSON="node:agent:1:fixture"\n')
    plan = json.loads(_open("--seat", "orpheus", "--person", "Grace", "--format", "json").output)
    assert plan["participation"] == {"held": True, "as": "Orpheus"} and plan["seat"]["on_the_wheel"] is True
    said = _open("--seat", "orpheus", "--person", "Grace").output
    assert "participation: Orpheus takes part in the ceremony under its own name" in said and "no node" not in said


def test_a_conversations_folder_says_its_ceremony_itself(tmp_path: Path, monkeypatch) -> None:
    folder = _conversation(tmp_path)
    monkeypatch.setenv("MIADI_CHRONICLE_ROOT", str(tmp_path / "chronicle"))
    result = CliRunner().invoke(main, ["companion", "open", "--conversation", str(folder), "--ceremony", CEREMONY])
    assert result.exit_code == 2 and "go with --episode" in " ".join(result.output.split())
