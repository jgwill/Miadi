# Ref: jgwill/Miadi#1319
"""A long draft through reboot after reboot, on real tmux servers with real shells."""

from __future__ import annotations

import os
import shutil
import signal
import subprocess
import threading
import time
from pathlib import Path

import pytest

from tide_runtime.agent_restore import restore_drafts
from tide_runtime.draft_whole import check, place
from tide_runtime.pane_drafts import DraftStore, observe
from tide_runtime.shell_line import SCRIPT

PS1 = "(base) mia@gaia:/a/src/Miadi-18$ "
NAME = "mctgo-2612180733-t8-a-long-primer"
LINE = (f'mctgo T8 {NAME} "' + " ".join(f"word{i} of a primer that runs on, with {i * 7} things in it;" for i in range(62))
        + " é🧠 and its end.  ")
PASTED = LINE[:500] + "\nsecond line of a paste\n\n> quoted\n" + LINE[500:]

pytestmark = pytest.mark.skipif(not shutil.which("tmux") or not shutil.which("bash"), reason="no tmux or bash here")


class Host:
    """A machine: one account, its tide state, and a tmux server that a reboot takes."""

    def __init__(self, folder: Path, monkeypatch, *, answers: bool) -> None:
        self.state = folder / "home" / ".miadi" / "navigator"
        self.state.mkdir(parents=True)
        (folder / "tmux").mkdir()
        for name in ("TMUX", "TMUX_PANE", "MIADI_HOME"):
            monkeypatch.delenv(name, raising=False)
        monkeypatch.setenv("TMUX_TMPDIR", str(folder / "tmux"))
        monkeypatch.setenv("HOME", str(folder / "home"))
        self.rc = folder / "rc"
        # A login shell that prints a banner and is slow to its prompt, as gaia's are at boot.
        self.rc.write_text(f"PS1='{PS1}'\nHISTFILE=\n" + (f"source {SCRIPT}\n" if answers else "")
                           + "printf '\\nInquiries functions loaded\\n| |\\\\/| | |/ _` |\\n'; sleep 0.4\n")

    def tmux(self, *args: str, text: str | None = None) -> str:
        return subprocess.run(["tmux", *args], input=text, text=True, capture_output=True, timeout=10).stdout

    def boot(self, width: int, height: int) -> None:
        before = self.tmux("display-message", "-p", "#{start_time}").strip()
        if before:
            self.tmux("kill-server")
            while time.time() < int(before) + 1.05:  # tmux counts a server's start in whole seconds
                time.sleep(0.05)
        subprocess.run(["tmux", "-f", "/dev/null", "new-session", "-d", "-s", NAME, "-x", str(width), "-y", str(height),
                        f"bash --noprofile --rcfile {self.rc} -i"], check=True)
        self.tmux("set-option", "-g", "window-size", "manual")

    def resize(self, width: int, height: int) -> None:
        self.tmux("resize-window", "-t", f"={NAME}:", "-x", str(width), "-y", str(height))
        self.settle()

    def settle(self) -> str:
        last, same = None, 0
        for _ in range(200):
            now = self.tmux("capture-pane", "-p", "-t", f"={NAME}:")
            same = same + 1 if now == last and now.strip() else 0
            if same >= 4:
                break
            last = now
            time.sleep(0.02)
        return last or ""

    def look(self) -> list[str]:
        observe(DraftStore(self.state))
        return [draft.text for draft in DraftStore(self.state).read() if draft.state in {"typing", "parked", "restored"}]


@pytest.fixture
def host(tmp_path_factory, monkeypatch):
    made: list[Host] = []

    def make(answers: bool = True) -> Host:
        made.append(Host(tmp_path_factory.mktemp("host"), monkeypatch, answers=answers))
        return made[-1]

    yield make
    for one in made:
        one.tmux("kill-server")


@pytest.mark.parametrize("words", [LINE, PASTED], ids=["long", "pasted"])
def test_a_draft_is_the_same_after_every_reboot_whatever_device_looked_at_it(host, words: str) -> None:
    machine = host()
    machine.boot(120, 34)
    time.sleep(0.6)
    machine.tmux("load-buffer", "-b", "w", "-", text=words)
    machine.tmux("paste-buffer", "-p", "-b", "w", "-t", f"={NAME}:")
    machine.settle()
    assert machine.look() == [words]
    for width, height in ((57, 31), (200, 50), (44, 20), (120, 34)):
        machine.resize(width, height)  # a phone, then a desk, looked at it
        assert machine.look() == [words]
        machine.resize(117, 16)
        assert machine.look() == [words]
        machine.boot(width, height)
        steps = restore_drafts(machine.state, echo=lambda line: None)
        assert [step.done for step in steps] == ["typed: draft, verified"]
        assert machine.look() == [words]
        assert [row["verdict"] for row in check(DraftStore(machine.state))] == ["verified"]
    (draft,) = DraftStore(machine.state).read()
    assert draft.restores == 4 and draft.version == 1  # one draft, one version: nothing was misread on the way


def test_a_shell_that_cannot_answer_never_gives_the_draft_a_worse_version(host) -> None:
    machine = host(answers=False)
    machine.boot(120, 34)
    time.sleep(0.6)
    machine.tmux("load-buffer", "-b", "w", "-", text=LINE)
    machine.tmux("paste-buffer", "-p", "-b", "w", "-t", f"={NAME}:")
    machine.settle()
    first = machine.look()
    assert ["".join(text.split()) for text in first] == ["".join(LINE.split())]
    for width, height in ((57, 31), (44, 20), (120, 34)):
        machine.resize(width, height)
        assert machine.look() == first
        machine.boot(width, height)
        (step,) = restore_drafts(machine.state, echo=lambda line: None)
        assert step.done.startswith("typed: draft")
        assert machine.look() == first


def test_words_typed_before_the_restore_are_left_and_the_draft_waits(host) -> None:
    machine = host()
    machine.boot(120, 34)
    time.sleep(0.6)
    machine.tmux("load-buffer", "-b", "w", "-", text=LINE)
    machine.tmux("paste-buffer", "-p", "-b", "w", "-t", f"={NAME}:")
    machine.settle()
    assert machine.look() == [LINE]
    machine.boot(57, 31)
    time.sleep(0.6)
    machine.tmux("send-keys", "-t", f"={NAME}:", "-l", "ls what I was typing")
    machine.settle()
    (step,) = restore_drafts(machine.state, echo=lambda line: None)
    assert step.done == "skipped: the prompt already holds text"
    assert "ls what I was typing" in machine.settle()
    assert LINE in [draft.text for draft in DraftStore(machine.state).read()]


@pytest.mark.parametrize("stopped", [0.5, 2.6, 5.2, 14.0])
def test_a_shell_the_machine_holds_up_gets_the_words_once(host, stopped: float) -> None:
    """Held up for longer than a question waits (2 s), for two questions, and for all of them."""
    machine = host()
    machine.boot(120, 34)
    time.sleep(0.6)
    machine.settle()
    pid = int(machine.tmux("display-message", "-p", "-t", f"={NAME}:", "#{pane_pid}"))
    os.kill(pid, signal.SIGSTOP)
    timer = threading.Timer(stopped, os.kill, (pid, signal.SIGCONT))
    timer.start()
    try:
        how = place(DraftStore(machine.state), machine.tmux("display-message", "-p", "-t", f"={NAME}:", "#{pane_id}").strip(),
                    LINE, waiting_of=lambda pid: True)
    finally:
        timer.join()
    machine.settle()
    time.sleep(0.5)
    missed = machine.state / "drafts" / "lines" / f"{pid}.missed"
    missed.unlink(missing_ok=True)
    assert machine.look() == [LINE]
    if stopped < 5:
        assert how == "verified"
