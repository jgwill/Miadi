# Ref: jgwill/Miadi#1285
"""A session tide relaunches comes back past Claude Code's trust prompt, and stays known until it does."""

from __future__ import annotations

from pathlib import Path

from tide_runtime.agent_return import accept_trust_prompts, add_dir_prompt, folder_prompt
from tide_runtime.pane_agents import (
    PaneAgentResolver,
    claude_add_dirs,
    claude_from_command_line,
    claude_session_of,
    process_children,
)

from tests.test_pane_agents import _fake_proc, _session_file

SESSION = "7a6da0f1-e807-422e-bff4-8b24a0c8c401"
ARGV = ["claude", "--plugin-dir", "/kit/claude/miadi-chronicle-episode-kit", "--add-dir",
        "/workspace/repos/jgwill/medicine-wheel", "-n", "t8-coaia", "--dangerously-skip-permissions",
        "--resume", SESSION]

# Claude Code 2.1.346 on gaia, 2026-12-14: jgi's coaia session after its 01:53 relaunch.
ADD_DIR_SCREEN = """(jgtsd) jgi@gaia:/a/src/coaia-narrative$ claude --plugin-dir /kit --add-dir /workspace/repos/jgwill/medicine-wheel --resume 7a6da0f1
────────────────────────────────────────────────────────────────────────────────
 Adding a new directory:
 /workspace/repos/jgwill/medicine-wheel
 This session hasn't worked here before. Is this a directory you created or one
 you trust?
 Claude Code'll be able to read, edit, and execute files here. Its skills,
 commands, and agents load and can run commands, and so can the git settings of
 its repository. Your answer holds for this session.
 Security guide
 ❯ No, start without it
   Yes, add it
 enter to confirm · esc to exit
"""
YES_CHOSEN = ADD_DIR_SCREEN.replace(" ❯ No, start without it\n   Yes, add it",
                                    "   No, start without it\n ❯ Yes, add it")
FOLDER_SCREEN = """ Accessing workspace:
 /a/src/coaia-narrative
 Quick safety check: Is this a project you created or one you trust?
 ❯ 1. Yes, I trust this folder
   2. No, exit
 Enter to confirm · Esc to cancel
"""


def test_a_claude_command_line_names_the_session_it_opens() -> None:
    assert claude_session_of(ARGV) == SESSION
    assert claude_session_of(["claude", f"--resume={SESSION}"]) == SESSION
    assert claude_session_of(["claude", "-r", SESSION]) == SESSION
    assert claude_session_of(["claude", "--session-id", SESSION]) == SESSION
    assert claude_session_of(["claude", "--resume", "--model", "opus"]) == ""  # the picker
    assert claude_session_of(["claude"]) == ""


def test_add_dir_takes_every_directory_up_to_the_next_flag() -> None:
    assert claude_add_dirs(["claude", "--add-dir", "/a/", "/b", "--resume", "x", "--add-dir=/c"]) == ["/a", "/b", "/c"]
    assert claude_add_dirs(ARGV) == ["/workspace/repos/jgwill/medicine-wheel"]


def test_a_relaunched_claude_waiting_at_a_prompt_is_a_running_agent(tmp_path: Path) -> None:
    """No ~/.claude/sessions/<pid>.json and no binding line while it waits: its command line names it."""
    proc = _fake_proc(tmp_path / "proc", {
        100: (1, "bash", ["bash"], {}),
        200: (100, "claude", ARGV, {"MIADI_LAUNCH_ALIAS": "claudeissue"}),
    })
    (proc / "200" / "cwd").symlink_to(tmp_path)
    agent = claude_from_command_line(100, process_children(proc), proc)
    assert agent is not None
    assert (agent["kind"], agent["state"], agent["session_id"], agent["name"]) == ("claude", "running", SESSION, "t8-coaia")
    assert agent["argv"] == ARGV and agent["launch_alias"] == "claudeissue"

    resolver = PaneAgentResolver(sessions_dir=tmp_path / "sessions", binding_records={}, proc=proc, notes={},
                                 account={})
    found = resolver.agent_for(100, "t8-coaia", 1, 0)
    assert found is not None and found["session_id"] == SESSION and found["state"] == "running"


def test_a_registered_claude_still_answers_from_its_session_file(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {
        100: (1, "bash", ["bash"], {}),
        200: (100, "claude", ARGV, {}),
    })
    sessions = tmp_path / "sessions"
    _session_file(sessions, 200, sessionId="forked-0000")
    resolver = PaneAgentResolver(sessions_dir=sessions, binding_records={}, proc=proc, notes={}, account={})
    assert resolver.agent_for(100, "t8-coaia", 1, 0)["session_id"] == "forked-0000"


def test_a_claude_without_a_session_on_its_line_is_not_guessed(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {100: (1, "bash", ["bash"], {}), 200: (100, "claude", ["claude"], {})})
    assert claude_from_command_line(100, process_children(proc), proc) is None


def test_the_prompts_are_read_from_the_foot_of_the_screen() -> None:
    assert add_dir_prompt(ADD_DIR_SCREEN) == "/workspace/repos/jgwill/medicine-wheel"
    assert add_dir_prompt("❯ \n") is None
    assert folder_prompt(FOLDER_SCREEN)
    assert not folder_prompt(ADD_DIR_SCREEN)


class _Pane:
    """One pane whose screen moves as keys are pressed."""

    def __init__(self, screens: list[str]) -> None:
        self.screens, self.keys = screens, []

    def screen(self, pane: str) -> str:
        return self.screens[0]

    def key(self, pane: str, key: str) -> None:
        self.keys.append(key)
        if key == "Down" and self.screens[0] == ADD_DIR_SCREEN:
            self.screens[0] = YES_CHOSEN
        elif key == "Enter":
            self.screens[0] = "❯ \n"


def _answer(pane: _Pane, argv: list[str], cwd: str = "/a/src/coaia-narrative", **kw):
    return accept_trust_prompts(panes=lambda: [("%12", "t8-coaia")], screen_of=pane.screen,
                                claude_of=lambda p: (argv, cwd), key=pane.key, own="%1",
                                sleep=lambda s: None, **kw)


def test_the_directory_its_own_line_adds_is_trusted() -> None:
    pane = _Pane([ADD_DIR_SCREEN])
    assert _answer(pane, ARGV) == [("%12", "t8-coaia", "/workspace/repos/jgwill/medicine-wheel")]
    assert pane.keys == ["Down", "Enter"]
    assert pane.screens[0] == "❯ \n"


def test_a_directory_its_line_does_not_name_is_left_for_a_person() -> None:
    pane = _Pane([ADD_DIR_SCREEN])
    argv = [arg for arg in ARGV if arg not in ("--add-dir", "/workspace/repos/jgwill/medicine-wheel")]
    assert _answer(pane, argv) == []
    assert pane.keys == []


def test_a_line_that_opens_no_session_is_left_for_a_person() -> None:
    pane = _Pane([ADD_DIR_SCREEN])
    assert _answer(pane, ["claude", "--add-dir", "/workspace/repos/jgwill/medicine-wheel"]) == []
    assert pane.keys == []


def test_no_enter_when_the_choice_did_not_reach_the_yes() -> None:
    pane = _Pane([ADD_DIR_SCREEN])
    pane.key = lambda p, k: pane.keys.append(k)  # the screen never moves
    assert _answer(pane, ARGV) == []
    assert pane.keys == ["Down"]


def test_dry_presses_nothing() -> None:
    pane = _Pane([ADD_DIR_SCREEN])
    assert _answer(pane, ARGV, dry=True) == [("%12", "t8-coaia", "/workspace/repos/jgwill/medicine-wheel")]
    assert pane.keys == []


def test_the_folder_a_resumed_session_runs_in_is_trusted() -> None:
    pane = _Pane([FOLDER_SCREEN])
    assert _answer(pane, ARGV) == [("%12", "t8-coaia", "/a/src/coaia-narrative")]
    assert pane.keys == ["Enter"]
    new = _Pane([FOLDER_SCREEN])
    assert _answer(new, ["claude", "--session-id", SESSION]) == []  # a new session: a person's answer
