# Ref: jgwill/Miadi#1319
"""The unsent line at a shell's prompt, asked of the shell itself.

The words at a prompt are in the shell's memory. The screen only draws them, and a drawing is not the
line: when a pane changes size, readline draws a long line again over its old rows, and what the screen
then holds is the line twice, or cut. tide read that drawing. On 2026-12-19 a draft of 3,050 characters
viewed from a phone was read as 4,703, kept as its newest version, and typed back 16 times, once for
each reboot (draft:f5b09b3112ea). On a private tmux server, resizing alone made the screen's reading of
one unchanged line come out as 2,963, 4,043 and 4,646 characters.

``shell/line.bash`` binds a key in every interactive bash inside tmux. tide writes a question, sends the
key, and bash writes ``READLINE_LINE`` to a file only its user can read. The words are exact whatever
the pane's size, the editing mode or the place of the cursor.

The files are in ``<state>/drafts/lines`` (0700), each named for the shell's pid:

- ``.shell``: this process answers the key. It holds the process's start time and the boot's id, so a
  pid used again by another program is never sent a key it would take for typing.
- ``.ask``: the question, with a nonce. Without it the key does nothing.
- ``.put``: words to set as the line before answering, which is how a restore gives a draft back. The
  shell takes them whole, newlines included, and runs nothing.
- ``.line`` and ``.done``: the answer and its nonce. All of these are deleted as soon as they are read.
- ``.missed``: one byte for each question in a row without an answer. After ``MISSES`` the shell is not
  asked again, and the screen is read as before.
"""

from __future__ import annotations

import os
from pathlib import Path
import secrets
import stat
import subprocess
import time
from typing import Callable

LINES = "lines"
SCRIPT = Path(__file__).parent / "shell" / "line.bash"
KEY = ("18", "1e")  # Ctrl-X Ctrl-^, as send-keys -H takes them
ANSWER_SECONDS = 2.0
MISSES = 3
ASK_AGAIN_SECONDS = 600.0  # a machine loaded by a boot makes every shell slow: it is asked again later
SUFFIXES = (".shell", ".ask", ".put", ".line", ".done", ".missed")


def lines_dir(root: Path) -> Path:
    return root / LINES


def _identity(pid: int, proc: Path) -> str:
    """The process's start time and the boot's id, as line.bash writes them; "" when it is gone."""
    try:
        start = (proc / str(pid) / "stat").read_text().rsplit(")", 1)[1].split()[19]
    except (OSError, IndexError):
        return ""
    try:
        boot = (proc / "sys/kernel/random/boot_id").read_text().strip()
    except OSError:
        boot = ""
    return f"{start} {boot}".strip()


def _private(folder: Path) -> bool:
    try:
        seen = os.lstat(folder)
    except OSError:
        return False
    return stat.S_ISDIR(seen.st_mode) and seen.st_uid == os.getuid() and not seen.st_mode & 0o077


def answers(folder: Path, pid: int, *, proc: Path = Path("/proc")) -> bool:
    """Whether the shell ``pid`` hands its line over: it said so itself, and it is still that process. One
    that missed ``MISSES`` questions in a row is left alone for ``ASK_AGAIN_SECONDS``."""
    if pid <= 0 or not _private(folder):
        return False
    try:
        said = (folder / f"{pid}.shell").read_text().strip()
    except OSError:
        return False
    if not said or said != _identity(pid, proc):
        return False
    try:
        missed = (folder / f"{pid}.missed").stat()
        return missed.st_size < MISSES or time.time() - missed.st_mtime > ASK_AGAIN_SECONDS
    except OSError:
        return True


def _fresh(path: Path, text: str = "") -> None:
    """Write ``path`` anew, readable by its user alone."""
    path.unlink(missing_ok=True)
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as handle:
        handle.write(text.replace("\x00", "").encode(errors="replace"))


def ask(folder: Path, pid: int, send: Callable[..., object], *, repaint: bool = False, put: str | None = None,
        timeout: float = ANSWER_SECONDS, sleep: Callable[[float], None] = time.sleep,
        clock: Callable[[], float] = time.monotonic, proc: Path = Path("/proc")) -> str | None:
    """The line at the prompt of the shell ``pid``, exactly as bash holds it, or None without an answer.

    ``send`` types the key into its pane. ``repaint`` has the shell clear the screen first, as Ctrl-L
    does, so the line is drawn once. ``put`` makes these words the line first, and what is returned is the
    line the shell then holds. The caller has checked that the shell waits at its prompt and that nobody is
    typing there."""
    if not answers(folder, pid, proc=proc):
        return None
    question, given, line, done, missed = (folder / f"{pid}{suffix}"
                                           for suffix in (".ask", ".put", ".line", ".done", ".missed"))
    said = secrets.token_hex(6) + (" put" if put is not None else "") + (" repaint" if repaint else "")
    try:
        done.unlink(missing_ok=True)
        _fresh(line)
        if put is not None:
            _fresh(given, put)
        _fresh(question, said + "\n")
        send(*KEY)
        end, pause = clock() + timeout, 0.004
        while True:
            try:
                if done.read_text().strip() == said:
                    break
            except OSError:
                pass
            if clock() >= end:
                with open(missed, "ab") as handle:
                    handle.write(b".")
                return None
            sleep(pause)
            pause = min(pause * 1.5, 0.05)
        words = line.read_bytes().decode()
        missed.unlink(missing_ok=True)
        return words
    except (OSError, UnicodeDecodeError):
        return None
    finally:
        for path in (question, given, line, done):
            try:
                path.unlink(missing_ok=True)
            except OSError:
                pass


def prune(folder: Path, *, proc: Path = Path("/proc")) -> int:
    """Remove the files of shells that are gone. Returns how many were removed."""
    removed = 0
    if not _private(folder):
        return removed
    living: dict[str, bool] = {}
    for path in folder.iterdir():
        pid, suffix = path.name.partition(".")[0], path.suffix
        if not pid.isdigit() or suffix not in SUFFIXES:
            continue
        if pid not in living:
            try:
                said = (folder / f"{pid}.shell").read_text().strip()
            except OSError:
                said = ""
            living[pid] = bool(said) and said == _identity(int(pid), proc)
        if not living[pid]:
            path.unlink(missing_ok=True)
            removed += 1
    return removed


QUIET_SECONDS = 3  # a person who pressed a key this recently is still typing: tmux counts whole seconds


class Shells:
    """The shells of the running tmux server, as the observer and the restore ask them.

    ``tmux`` runs one tmux command. The cached answers spare a shell the same question while its pane
    shows the same screen: they live as long as this object, the daemon's whole run."""

    def __init__(self, root: Path, tmux: Callable[..., str], *, proc: Path = Path("/proc"),
                 now: Callable[[], float] = time.time) -> None:
        self.folder, self.tmux, self.proc, self.now = lines_dir(root), tmux, proc, now
        self.asked: dict[str, tuple[int, str, str]] = {}  # pane id: shell pid, what its pane showed, its line
        self.drawn: dict[str, tuple[int, str]] = {}  # pane id: shell pid, the size and line it was drawn again for
        self.waiting: set[str] = set()  # panes whose question waits until nobody types there

    def can(self, view: object) -> bool:
        """Whether this pane's shell hands its line over now: a copy mode keeps keys from it, and
        synchronized panes would all get the key."""
        return (getattr(view, "command") == "bash" and not getattr(view, "keys_elsewhere")
                and answers(self.folder, getattr(view, "pane_pid"), proc=self.proc))

    def typing(self, view: object) -> bool:
        """Whether a client on this pane's session pressed a key, or attached, within QUIET_SECONDS."""
        try:
            seen = self.tmux("list-clients", "-t", getattr(view, "pane_id"), "-F", "#{client_activity}").split()
            return any(int(at) > self.now() - QUIET_SECONDS for at in seen)
        except (OSError, RuntimeError, ValueError, subprocess.SubprocessError):
            return True

    def ask(self, view: object, *, repaint: bool = False, put: str | None = None) -> str | None:
        pane_id = getattr(view, "pane_id")
        try:
            return ask(self.folder, getattr(view, "pane_pid"),
                       lambda *keys: self.tmux("send-keys", "-t", pane_id, "-H", *keys),
                       repaint=repaint, put=put, proc=self.proc)
        except (RuntimeError, subprocess.SubprocessError):
            return None
