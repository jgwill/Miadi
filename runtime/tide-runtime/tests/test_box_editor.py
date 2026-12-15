# Ref: jgwill/Miadi#1287
"""The whole text of an agent's input box, when the screen folds a paste or scrolls rows out of sight."""

from __future__ import annotations

import json
import os
from pathlib import Path
import subprocess

import pytest

from tide_runtime import box_editor
from tide_runtime.pane_drafts import DraftStore, PaneView, agent_box, folded_box, observe

RULE = "─" * 40
FURNITURE = "  ⏵⏵ bypass permissions on"


def _screen(*rows: str, over: str = RULE, under: str = RULE) -> str:
    return "\n".join(["● Done.", over, *rows, under, FURNITURE]) + "\n"


SCROLLED = _screen("  row 31 typed here", "  row 32 typed here", over="─── ↑ 30 more " + "─" * 26)


def test_a_box_that_shows_part_of_its_words_is_folded_and_never_read_as_whole() -> None:
    pasted = _screen("❯\xa0Look at [Pasted text #1 +44 lines] and", "  tell me")
    assert agent_box(pasted) is None
    assert folded_box(pasted) == ("Look at [Pasted text #1 +44 lines] and\ntell me",) * 2
    assert agent_box(SCROLLED) is None
    assert folded_box(SCROLLED) == ("↑ 30 more\nrow 31 typed here\nrow 32 typed here", "row 31 typed here\nrow 32 typed here")
    below = _screen("❯\xa0row 1", "  row 2", under="─── ↓ 43 more " + "─" * 26)
    assert agent_box(below) is None, "its first rows alone were read as the whole"
    assert folded_box(below) == ("↓ 43 more\nrow 1\nrow 2", "row 1\nrow 2")
    assert folded_box(_screen("❯\xa0plain words")) is None
    assert folded_box(_screen("❯ 1. Yes", "  2. [Pasted text #1]")) is None  # a menu
    assert folded_box("no box\n") is None


def test_the_text_handed_over_must_hold_what_the_box_shows() -> None:
    assert box_editor.holds("Look at line 1\nline 2 and\ntell me", "Look at [Pasted text #1 +1 lines] and\ntell me")
    assert box_editor.holds("see  this", "[Pasted text #1]")
    assert not box_editor.holds("# The plan", "Look at [Pasted text #1 +1 lines]")
    assert not box_editor.holds("tell me then Look at", "Look at [Pasted text #2] tell me")


def test_on_names_the_editor_and_off_puts_the_settings_back(tmp_path: Path) -> None:
    settings, root = tmp_path / "settings.json", tmp_path / "box-editor"
    settings.write_text(json.dumps({"model": "opus", "env": {"A": "1"}}))
    settings.chmod(0o640)
    assert box_editor.on_since(root, settings) is None
    box_editor.turn_on(root, settings, environ={"VISUAL": "emacs -nw"}, now=100.0)
    written = json.loads(settings.read_text())
    assert written == {"model": "opus", "env": {"A": "1", "VISUAL": str(root / "editor.sh")}}
    assert settings.stat().st_mode & 0o777 == 0o640
    assert box_editor.on_since(root, settings) == 100.0
    box_editor.turn_on(root, settings, environ={"VISUAL": str(root / "editor.sh")}, now=200.0)
    assert box_editor.on_since(root, settings) == 100.0, "on again changes neither the moment nor the person's editor"
    assert "person='emacs -nw'" in (root / "editor.sh").read_text()
    assert box_editor.turn_off(root, settings) is True
    assert json.loads(settings.read_text()) == {"model": "opus", "env": {"A": "1"}}
    assert box_editor.turn_off(root, settings) is False
    settings.write_text("{ not json")
    with pytest.raises(ValueError, match="nothing was changed"):
        box_editor.turn_on(root, settings, environ={})
    assert settings.read_text() == "{ not json"


def _script(tmp_path: Path, person: str = "") -> Path:
    root = tmp_path / "box-editor"
    box_editor.turn_on(root, tmp_path / "settings.json", environ={"VISUAL": person} if person else {}, now=1.0)
    return root


def test_the_editor_copies_the_box_for_tide_and_opens_the_persons_editor_otherwise(tmp_path: Path) -> None:
    opened = tmp_path / "opened"
    mine = tmp_path / "mine.sh"
    mine.write_text(f'#!/bin/sh\necho "$@" >> {opened}\n')
    mine.chmod(0o755)
    root, prompt = _script(tmp_path, f"{mine} --wait"), tmp_path / "claude-prompt-1.md"
    prompt.write_text("the whole text\nof the box")
    env = {"PATH": os.environ["PATH"], "TMUX": "/tmp/tmux-1/default,4242,7", "TMUX_PANE": "%9"}

    def run(**more: str) -> None:
        subprocess.run([str(root / "editor.sh"), str(prompt)], env={**env, **more}, check=True)

    now = int(subprocess.run(["date", "+%s"], capture_output=True, text=True, check=True).stdout)
    (root / "4242-9.ask").write_text(f"{now}\n")
    run()
    assert (root / "4242-9.txt").read_text() == "the whole text\nof the box"
    assert (root / "4242-9.txt").stat().st_mode & 0o077 == 0
    assert not (root / "4242-9.ask").exists() and not opened.exists()
    run()  # nobody asked: the person pressed Ctrl-G
    assert opened.read_text() == f"--wait {prompt}\n"
    (root / "4242-9.ask").write_text(f"{now - 60}\n")  # asked by a tide that was stopped meanwhile
    run()
    assert opened.read_text().count("--wait") == 2
    (root / "4242-9.ask").write_text(f"{now}\n")
    run(TMUX_PANE="%8")  # another pane's
    assert opened.read_text().count("--wait") == 3


class Tmux:
    """Answers as the server 4242, and as the agent's editor when Ctrl-G is pressed."""

    def __init__(self, root: Path, text: str | None, mode: str = "0") -> None:
        self.root, self.text, self.mode, self.keys = root, text, mode, 0

    def __call__(self, *args: str) -> str:
        if args[0] == "display-message":
            return f"4242 {self.mode}\n"
        assert args == ("send-keys", "-t", "%9", "C-g")
        self.keys += 1
        assert (self.root / "4242-9.ask").exists()
        if self.text is not None:
            (self.root / "4242-9.txt").write_text(self.text)
        return ""


def _whole(root: Path, tmux: Tmux, at: float, shown: str = "[Pasted text #1 +44 lines]", born: float = 50.0) -> str | None:
    return box_editor.read_whole("%9", shown, shown, agent_pid=7, tmux=tmux, root=root, since=lambda: 10.0,
                                 started=lambda pid: born, now=lambda: at, sleep=lambda seconds: None)


def test_the_key_is_pressed_once_when_the_box_has_been_still(tmp_path: Path) -> None:
    tmux = Tmux(tmp_path, "line 1\nline 2")
    assert _whole(tmp_path, tmux, 100.0) is None, "first look"
    assert _whole(tmp_path, tmux, 102.0) is None and tmux.keys == 0, "still being written"
    assert _whole(tmp_path, tmux, 106.0) == "line 1\nline 2"
    assert _whole(tmp_path, tmux, 107.0) is None and tmux.keys == 1, "asked once while it shows the same"
    assert not list(tmp_path.glob("4242-9.*"))
    assert _whole(tmp_path, tmux, 108.0, shown="[Pasted text #2 +3 lines]") is None and tmux.keys == 1


def test_no_key_reaches_an_agent_that_would_open_the_persons_editor_or_a_pane_scrolled_back(tmp_path: Path) -> None:
    for tmux, born in ((Tmux(tmp_path, "x"), 9.0), (Tmux(tmp_path, "x", mode="1"), 50.0)):
        assert _whole(tmp_path, tmux, 100.0, born=born) is None
        assert _whole(tmp_path, tmux, 200.0, born=born) is None
        assert tmux.keys == 0


def test_no_answer_and_another_text_are_not_the_box(tmp_path: Path) -> None:
    for name, text in (("silent", None), ("plan", "# A plan")):
        root = tmp_path / name
        root.mkdir()
        tmux = Tmux(root, text)
        assert _whole(root, tmux, 100.0, shown="Look at [Pasted text #1]") is None
        assert _whole(root, tmux, 110.0, shown="Look at [Pasted text #1]") is None
        assert _whole(root, tmux, 120.0, shown="Look at [Pasted text #1]") is None
        assert tmux.keys == 1 and not list(root.glob("4242-9.*"))


def test_a_process_start_is_read_from_proc() -> None:
    started = box_editor.process_started(os.getpid())
    assert started is not None and 0 < started
    assert box_editor.process_started(2 ** 22 + 1) is None


def test_the_draft_holds_the_whole_text_and_not_the_placeholder(tmp_path: Path) -> None:
    store, view = DraftStore(tmp_path), PaneView("t1-x", 0, 0, "%1", "claude", "/w", True, pane_pid=42)
    box: list = ["Look at", None]
    whole: list = [None, "Look at line 1\nline 2"]
    asked: list = []

    def look(now: float) -> list[str]:
        events = observe(store, server_started=1.0, panes={"%1": view}, now=now, read_screen=lambda pane, lines: "",
                         read_box=lambda pane: box[0], read_folded=lambda pane: box[1],
                         read_whole=lambda pane, shown, words: asked.append(shown) or whole[0],
                         agent_session_of=lambda pane: "agent-sid", read_team=lambda session: None)
        return [event["event_type"].rsplit(".", 1)[1] for event in events]

    assert look(1.0) == ["opened"]
    box[:] = [None, ("Look at [Pasted text #1 +1 lines]",) * 2]
    look(2.0)
    assert store.read()[0].text == "Look at", "not readable yet: what is known stays"
    whole.pop(0)
    look(3.0)
    look(4.0)
    (draft,) = store.read()
    assert draft.text == "Look at line 1\nline 2" and len(asked) == 2, "asked again only when the box changes"
    box[:] = ["Look at that", None]
    look(5.0)
    (draft,) = store.read()
    assert (draft.text, draft.box_shown) == ("Look at that", "")


def test_a_very_long_text_is_pasted_whole() -> None:
    from tide_runtime.agent_restore import BOX_TYPED_MAX, type_into_box

    sent: list[tuple[str, ...]] = []
    text = "a line;\n" * (BOX_TYPED_MAX // 8 + 10)
    type_into_box("%9", text, send=lambda *args: sent.append(args), sleep=lambda seconds: None)
    assert "".join(args[-1] for args in sent if args[0] == "set-buffer") == text
    assert "-a" not in sent[0] and all("-a" in args for args in sent[1:-1])
    assert sent[-1] == ("paste-buffer", "-p", "-d", "-r", "-b", "tide-box-9", "-t", "%9")
