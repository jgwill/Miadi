# Ref: jgwill/Miadi#1319
"""The shell hands its unsent line over, exactly, whatever the screen shows of it."""

from __future__ import annotations

import os
import shutil
import stat
import subprocess
import time
from pathlib import Path

import pytest

from tide_runtime import shell_line
from tide_runtime.pane_drafts import draft_from_screen, prompt_pattern
from tide_runtime.shell_line import SCRIPT, answers, ask, lines_dir, prune

PS1 = "(base) mia@gaia:/a/src/Miadi-18$ "
LONG = ('mctgo T8 t8-the-long-one-2612180922 "'
        + " ".join(f"word{i} of a primer that runs on, with {i * 7} things in it;" for i in range(62)) + " and its end.")
PASTED = LONG[:400] + "\nsecond line, with a prompt copied in it " + PS1 + "ls\n" + LONG[400:700] + '" é🧠 \\x'
SIZES = [(120, 34), (57, 31), (117, 16), (200, 50), (57, 31), (44, 20), (120, 34)]

pytestmark = pytest.mark.skipif(not shutil.which("tmux") or not shutil.which("bash"), reason="no tmux or bash here")


class Lab:
    """A tmux server of its own, with no configuration, and bash with only the hand-over loaded."""

    def __init__(self, folder: Path) -> None:
        self.folder, self.home = folder, folder / "home"
        self.home.mkdir(parents=True)
        self.lines = lines_dir(self.home / ".miadi" / "navigator" / "drafts")
        self.env = {k: v for k, v in os.environ.items() if k not in ("TMUX", "TMUX_PANE", "MIADI_HOME", "HISTFILE")}
        self.env["HOME"] = str(self.home)
        self.rc = folder / "rc"
        self.rc.write_text(f"PS1='{PS1}'\nHISTFILE=\nsource {SCRIPT}\n")

    def __call__(self, *args: str, text: str | None = None) -> str:
        done = subprocess.run(["tmux", "-S", str(self.folder / "s"), "-f", "/dev/null", *args], input=text, text=True,
                              capture_output=True, env=self.env, timeout=10)
        return done.stdout

    def start(self, command: str = "", width: int = 80, height: int = 24) -> int:
        self("kill-server")
        self("new-session", "-d", "-s", "a", "-x", str(width), "-y", str(height),
             command or f"bash --noprofile --rcfile {self.rc} -i")
        self("set-option", "-g", "window-size", "manual")
        self.settle()
        return self.pid()

    def pid(self) -> int:
        return int(self("display-message", "-p", "-t", "a:", "#{pane_pid}").strip())

    def screen(self) -> str:
        return self("capture-pane", "-p", "-J", "-S", "-200", "-t", "a:")

    def settle(self) -> str:
        last, same = None, 0
        for _ in range(200):
            now = self.screen()
            same = same + 1 if now == last and now.strip() else 0
            if same >= 3:
                return now
            last = now
            time.sleep(0.02)
        return last or ""

    def paste(self, words: str) -> None:
        self("load-buffer", "-b", "w", "-", text=words)
        self("paste-buffer", "-p", "-b", "w", "-t", "a:")
        self.settle()

    def ask(self, **kw) -> str | None:
        return ask(self.lines, self.pid(), lambda *keys: self("send-keys", "-t", "a:", "-H", *keys), **kw)


@pytest.fixture
def lab(tmp_path_factory):
    made = Lab(tmp_path_factory.mktemp("lab"))
    yield made
    made("kill-server")


@pytest.mark.parametrize("mode", ["emacs", "vi"])
@pytest.mark.parametrize("words", [LONG, PASTED, "ls -la  foo", ""], ids=["long", "pasted", "short", "empty"])
def test_the_line_is_exact_at_every_size_where_the_screen_is_not(lab: Lab, mode: str, words: str) -> None:
    lab.rc.write_text(lab.rc.read_text() + f"set -o {mode}\n")
    lab.start()
    lab.paste(words)
    if mode == "vi":  # command mode, the cursor off the end of the line
        lab("send-keys", "-t", "a:", "Escape")
        time.sleep(0.6)
    misread = 0
    for width, height in SIZES:
        lab("resize-window", "-t", "a:", "-x", str(width), "-y", str(height))
        screen = lab.settle()
        misread += draft_from_screen(screen, prompt_pattern()) != words
        assert lab.ask() == words
        assert lab.ask() == words
    if words is LONG:
        assert misread  # what this replaces: the same unchanged line, read from the screen


def test_a_repaint_draws_the_line_once(lab: Lab) -> None:
    lab.start()
    lab.paste(LONG)
    for width, height in SIZES:
        lab("resize-window", "-t", "a:", "-x", str(width), "-y", str(height))
        lab.settle()
        assert lab.ask(repaint=True) == LONG
        shown = "".join(lab.settle().split())
        if height * width > len(LONG) + 200:  # the whole line fits: it is on the screen once, after one prompt
            visible = "".join(lab("capture-pane", "-p", "-J", "-t", "a:").split())
            assert visible == "".join((PS1 + LONG).split())
        assert "".join(LONG.split())[-200:] in shown


def test_the_question_leaves_the_shell_as_it_was(lab: Lab) -> None:
    lab.start()
    lab("send-keys", "-t", "a:", "(exit 7)", "Enter")
    lab.settle()
    lab("send-keys", "-t", "a:", 'echo "status $? ${PIPESTATUS[0]} history $HISTCMD"')
    lab.settle()
    before = lab("display-message", "-p", "-t", "a:", "#{cursor_x} #{cursor_y} #{history_size}")
    screen = lab.settle()
    assert lab.ask() == 'echo "status $? ${PIPESTATUS[0]} history $HISTCMD"'
    assert lab.settle() == screen
    assert lab("display-message", "-p", "-t", "a:", "#{cursor_x} #{cursor_y} #{history_size}") == before
    lab("send-keys", "-t", "a:", "Enter")
    assert "status 7 7 history 2" in lab.settle()


def test_the_key_alone_does_nothing_and_leaves_no_file(lab: Lab) -> None:
    pid = lab.start()
    lab.paste("echo kept")
    screen = lab.settle()
    lab("send-keys", "-t", "a:", "-H", "18", "1e")
    assert lab.settle() == screen
    assert [path.name for path in lab.lines.iterdir()] == [f"{pid}.shell"]


def test_the_words_are_private_and_deleted_once_read(lab: Lab) -> None:
    pid = lab.start()
    lab.paste("export TOKEN=secret")
    assert stat.S_IMODE(lab.lines.stat().st_mode) == 0o700
    seen: list[int] = []

    def send(*keys: str) -> None:
        seen.append(stat.S_IMODE((lab.lines / f"{pid}.line").stat().st_mode))
        lab("send-keys", "-t", "a:", "-H", *keys)

    assert ask(lab.lines, pid, send) == "export TOKEN=secret"
    assert seen == [0o600]
    assert [path.name for path in lab.lines.iterdir()] == [f"{pid}.shell"]
    lab.lines.chmod(0o755)
    assert ask(lab.lines, pid, send) is None and len(seen) == 1  # a folder others can open is not used


def test_only_the_process_that_said_so_is_asked(lab: Lab) -> None:
    pid = lab.start()
    assert answers(lab.lines, pid)
    assert not answers(lab.lines, os.getpid())
    said = lab.lines / f"{pid}.shell"
    (lab.lines / f"{os.getpid()}.shell").write_text(said.read_text())  # a pid used again: another start time
    assert not answers(lab.lines, os.getpid())
    start, _, boot = said.read_text().strip().partition(" ")
    said.write_text(f"{start} another-{boot}\n")  # the same numbers on an earlier boot
    assert not answers(lab.lines, pid)
    assert prune(lab.lines) == 2 and list(lab.lines.iterdir()) == []


def test_a_shell_that_stops_answering_is_not_asked_for_ever(lab: Lab) -> None:
    pid = lab.start()
    sent: list[tuple[str, ...]] = []
    for _ in range(5):
        assert ask(lab.lines, pid, lambda *keys: sent.append(keys), timeout=0.02) is None
    assert len(sent) == shell_line.MISSES
    missed = lab.lines / f"{pid}.missed"
    os.utime(missed, (time.time() - shell_line.ASK_AGAIN_SECONDS - 1,) * 2)
    lab.paste("echo back")
    assert lab.ask() == "echo back"  # an answer clears what was missed
    assert not (lab.lines / f"{pid}.missed").exists()


def test_it_loads_only_in_an_interactive_bash_inside_tmux(lab: Lab, tmp_path: Path) -> None:
    for command in (["bash", "--noprofile", "--norc", "-c", f"source {SCRIPT}; echo $?"],
                    ["bash", "--noprofile", "--norc", "-ic", f"source {SCRIPT}; echo $?"]):
        env = {**lab.env, "HOME": str(tmp_path)}
        done = subprocess.run(command, env=env, capture_output=True, text=True, stdin=subprocess.DEVNULL)
        assert done.stdout.strip() == "0"
    assert not (tmp_path / ".miadi").exists()


def test_strict_shell_options_do_not_break_it(lab: Lab) -> None:
    lab.rc.write_text(f"PS1='{PS1}'\nset -u -o noclobber\nIFS=:\nsource {SCRIPT}\nsource {SCRIPT}\n")
    lab.start()
    lab.paste("echo one two")
    assert lab.ask() == "echo one two"
    assert lab.ask() == "echo one two"


@pytest.mark.parametrize("mode", ["emacs", "vi"])
@pytest.mark.parametrize("words", [LONG, PASTED, "ls  # é🧠 "], ids=["long", "pasted", "wide"])
def test_words_given_back_are_the_line_and_run_nothing(lab: Lab, mode: str, words: str) -> None:
    lab.rc.write_text(lab.rc.read_text() + f"set -o {mode}\n")
    lab.start(width=57, height=31)
    lab.paste("what was there before")
    assert lab.ask(put=words, repaint=True) == words
    lab.settle()
    assert lab.ask() == words
    lab("send-keys", "-t", "a:", "-l", "Z")  # the person goes on from the end of the line
    lab.settle()
    assert lab.ask() == words + "Z"
    assert lab("display-message", "-p", "-t", "a:", "#{pane_current_command}").strip() == "bash"
    assert not any(path.suffix == ".put" for path in lab.lines.iterdir())


def test_a_person_typing_is_seen_by_their_keys(lab: Lab, tmp_path: Path) -> None:
    from tide_runtime.pane_drafts import PaneView
    from tide_runtime.shell_line import QUIET_SECONDS, Shells

    pid = lab.start()
    lab("set-option", "-g", "window-size", "latest")
    view = PaneView("a", 0, 0, "%0", "bash", "/w", True, pane_pid=pid)
    shells = Shells(lab.lines.parent, lab)
    assert shells.can(view) and not shells.typing(view)  # no client: nobody can be typing
    outer = ["tmux", "-S", str(tmp_path / "outer"), "-f", "/dev/null"]
    try:
        subprocess.run([*outer, "new-session", "-d", "-x", "70", "-y", "20",
                        f"env -u TMUX tmux -S {lab.folder / 's'} attach -t a"], env=lab.env, check=True)
        end = time.monotonic() + 5
        while not lab("list-clients") and time.monotonic() < end:
            time.sleep(0.05)
        assert shells.typing(view)  # just arrived
        time.sleep(QUIET_SECONDS + 1.1)
        assert not shells.typing(view)
        subprocess.run([*outer, "send-keys", "-l", "echo typed"], env=lab.env, check=True)
        lab.settle()
        assert shells.typing(view)
        time.sleep(QUIET_SECONDS + 1.1)
        assert not shells.typing(view) and shells.ask(view) == "echo typed"
        assert not shells.can(PaneView("a", 0, 0, "%0", "bash", "/w", True, pane_pid=pid, keys_elsewhere=True))
    finally:
        subprocess.run([*outer, "kill-server"], env=lab.env, capture_output=True)
