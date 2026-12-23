# Ref: jgwill/Miadi#1300
"""The input box of Codex: read from its screen, read whole through its editor key, typed back after a restore.

Measured on codex-cli 0.179.0 (gaia, 2026-12-23), on a private tmux server:

- The box is the region between the last two rules of the screen. Its first row opens with ``›``, or ``!``
  for a shell command, and the others are indented by two columns. A row holds the pane's width less three.
- A paste over 1,000 characters shows as ``[Pasted Content N chars]``. A box with rows out of sight shows a dim
  ``↑`` or ``↓`` at the right edge of its first or last row.
- Codex keeps the words in memory until they are sent. Ctrl-G hands them all to the program ``VISUAL`` names, and
  Codex takes that variable from ``$CODEX_HOME/.env``, whichever way it was started (``box_editor``).
- When the editor ends, Codex shows a folded paste unfolded, puts the cursor at the end, and drops the spaces and
  line ends at the end of the text. Keys pressed during about a tenth of a second are lost. An editor that ends
  with an error leaves the box as it was and prints a red line in the conversation. So tide asks only for what
  the screen cannot give, waits longer while a person is there (``patience``), and types back what was dropped.
- While Ctrl-R searches the history the box shows an old prompt: it is not read.
- A bracketed paste of at most 1,000 characters lands in the box as it is, its line ends included. Typed key by
  key, a first ``?`` opens the shortcuts.
- Each picture pasted is written to ``codex-clipboard-<random>.<ext>`` in the temporary folder, and Codex's own log
  (``$CODEX_HOME/logs_*.sqlite``) has a line for it with the process that took it. A restart empties that folder.
- A Codex started with ``--no-alt-screen`` is not read: a restored pane shows the box tmux saved in the same place.
"""

from __future__ import annotations

from dataclasses import dataclass
import json
import os
from pathlib import Path
import re
import shlex
import sqlite3
import subprocess
import time
from typing import Callable
import unicodedata

COMMAND = "codex"
BOX_MARGIN = 3  # the columns of a row that hold no words
PASTE_PIECE = 900  # characters: Codex folds a paste over 1,000
PASTE_GAP = 0.05
SETTLE_SECONDS = 3.0  # how long the box gets to come back after the editor
SEEN_SECONDS = 15.0  # how long a typed text gets to show in the box
PICTURE_TRIES = 30  # a loaded machine starts a Codex slowly
PICTURE_AGAIN_SECONDS = 1.5
PICTURE_SECONDS = 2.0  # between Codex's log line for a picture and the time of its file
AWAY, AT_THE_END, IN_THE_TEXT = 5.0, 20.0, 120.0  # seconds a box must have kept still before it is asked
PICTURE_ENDINGS = (".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".tif", ".tiff", ".heic", ".avif")
FOLDED = re.compile(r"\[Pasted Content \d+ chars\](?: #\d+)?")
IMAGE = re.compile(r"\[Image #(\d+)\]")
_RULE = re.compile(r"^─{10,}\s*$")
_SGR = re.compile(r"\x1b\[([0-9;:]*)m")
_SEARCH = "i-search:"
_BREAKS_AFTER = "-/?!|}–—…"  # Codex may break a row after one of these, with no space there


@dataclass(frozen=True)
class Box:
    """What Codex's screen shows of its box."""

    words: str  # its rows, the row breaks Codex made itself joined
    shown: str  # what is on the screen: it changes when the box does
    partial: bool = False  # a folded paste or rows out of sight: ``words`` is not all the box holds
    guessed: bool = False  # a row is as long as Codex makes it: a line end of the person's looks the same
    at_end: bool = False  # the cursor is right after the last character


def _undim(rows: list[str]) -> list[str]:
    """The rows without colour codes and without dim text, which is a placeholder or an arrow. tmux writes a
    colour once and lets it run on into the next row."""
    out, dim = [], False
    for row in rows:
        kept, at = [], 0
        for match in _SGR.finditer(row):
            if not dim:
                kept.append(row[at:match.start()])
            codes = match.group(1).replace(":", ";").split(";")
            skip = 0
            for index, code in enumerate(codes):
                if skip:
                    skip -= 1
                elif code in {"38", "48", "58"}:  # a colour: its numbers are no attributes
                    skip = 2 if codes[index + 1:index + 2] == ["5"] else 4
                elif code == "2":
                    dim = True
                elif code in {"", "0", "22"}:
                    dim = False
            at = match.end()
        if not dim:
            kept.append(row[at:])
        out.append("".join(kept))
    return out


def _wide(char: str) -> bool:
    return unicodedata.east_asian_width(char) in "WF"


def cells(text: str) -> int:
    return sum(0 if unicodedata.combining(char) else 2 if _wide(char) else 1 for char in text)


def _piece(row: str) -> str:
    """The shortest part of a row Codex would have had to keep together."""
    for index, char in enumerate(row):
        if char == " ":
            return row[:index]
        if _wide(char):
            return row[:index] or char
        if char in _BREAKS_AFTER:
            return row[:index + 1]
    return row


def _joined(rows: list[str], width: int) -> tuple[str, bool]:
    """The words of the rows, and whether a break between two of them had to be guessed. A next row that would
    have fitted on the one before it was begun by the person. The others are taken for Codex's own breaks."""
    text, guessed = rows[0], False
    for before, row in zip(rows, rows[1:]):
        if not before or not row or cells(before) + 1 + cells(_piece(row)) <= width:
            text += "\n" + row
            continue
        guessed = True
        glued = before[-1] in _BREAKS_AFTER or _wide(before[-1]) or _wide(row[0]) or (
            cells(before) >= width and cells(before.split(" ")[-1] + row.split(" ")[0]) > width)
        text += ("" if glued else " ") + row
    return text, guessed


def parse(screen: str, width: int, cursor: tuple[int, int] = (-1, -1)) -> Box | None:
    """The box on a screen (``capture-pane -e``, one line per row), or None when it shows none: a menu, a
    question, the transcript, the history search."""
    lines = screen.split("\n")
    plain = [_SGR.sub("", line) for line in lines]
    rules = [index for index, line in enumerate(plain) if _RULE.match(line)]
    if len(rules) < 2 or rules[-1] - rules[-2] < 2 or any(_SEARCH in row for row in plain[rules[-1] + 1:]):
        return None
    top, under = rules[-2] + 1, rules[-1]
    region = [row.rstrip() for row in _undim(lines[top:under])]
    first = region[0]
    if first[:1] not in {"›", "!"} or first[1:2] not in {"", " "}:
        return None
    if any(row and not row.startswith("  ") for row in region[1:]):
        return None
    arrows = [mark for mark, row, bare in (("↑", plain[top], first), ("↓", plain[under - 1], region[-1]))
              if row.rstrip().endswith(mark) and not bare.endswith(mark)]
    rows = [first[2:]] + [row[2:] for row in region[1:]]
    words, guessed = _joined(rows, width - BOX_MARGIN)
    if first[0] == "!":
        words = "!" + words
    column, row = cursor
    at_end = "↓" not in arrows and row == under - 1 and column == 2 + cells(rows[-1])
    return Box(words, "\n".join([*arrows, *region]), bool(arrows or FOLDED.search(words)), guessed, at_end)


def _tmux(*args: str, timeout: float = 5.0) -> str:
    result = subprocess.run(["tmux", *args], capture_output=True, text=True, timeout=timeout)
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip() or f"tmux {args[0]} failed")
    return result.stdout


def read(pane_id: str, *, run: Callable[..., str] = _tmux) -> Box | None:
    """The box of the Codex in a pane. None until it draws on a screen of its own: a restored pane first
    shows the one tmux saved, the old box on it."""
    rows = run("capture-pane", "-p", "-e", "-t", pane_id, ";", "display-message", "-p", "-t", pane_id,
               "#{alternate_on} #{pane_width} #{cursor_x} #{cursor_y}").rstrip("\n").split("\n")
    alternate, width, column, row = (int(value or 0) for value in rows.pop().split(" "))
    return parse("\n".join(rows), width, (column, row)) if alternate else None


def words(pane_id: str) -> str | None:
    """What the box shows of its text: "" when it is empty, None when there is no box to read."""
    box = read(pane_id)
    return None if box is None else box.words


def _squashed(text: str) -> str:
    return re.sub(r"\s+", "", text)


def shows(box: Box, text: str) -> bool:
    """Whether the box can hold ``text``: all its words when it shows them all, else the part it shows."""
    from tide_runtime.box_editor import holds

    return holds(text, box.words) if box.partial else _squashed(box.words) == _squashed(text)


def part_of(box: Box, text: str) -> bool:
    """The box shows a part of ``text`` and nothing else."""
    seen = _squashed(box.words)
    return bool(seen) and len(seen) < len(_squashed(text)) and seen in _squashed(text)


def pid_in(pane_pid: int, children: dict[int, list[int]] | None = None, proc: Path = Path("/proc")) -> int | None:
    """The Codex a person sees in a pane: the first process below its shell that is the program itself, not the
    interpreter that starts it. Codex's log names this one."""
    from tide_runtime.pane_agents import process_children

    children, frontier = process_children(proc) if children is None else children, [pane_pid]
    for _ in range(7):
        for pid in frontier:
            try:
                name = Path(os.readlink(proc / str(pid) / "exe").removesuffix(" (deleted)")).name
            except OSError:
                continue
            if name == COMMAND:
                return pid
        frontier = [child for parent in frontier for child in sorted(children.get(parent, []))]
    return None


def patience(box: Box, in_view: bool) -> float:
    """How long the box must have kept still before tide asks for its whole text. Asking moves the cursor to the
    end and loses a key pressed at that moment."""
    if not in_view:
        return AWAY
    return AT_THE_END if box.partial and box.at_end else IN_THE_TEXT


def _back(pane_id: str, run: Callable[..., str], sleep: Callable[[float], None]) -> Box | None:
    """The box once Codex has drawn it again after the editor, the same in two looks."""
    last: Box | None = None
    for _ in range(int(SETTLE_SECONDS / 0.1)):
        sleep(0.1)
        box = read(pane_id, run=run)
        if box is not None and last is not None and box.shown == last.shown and not FOLDED.search(box.words):
            return box
        last = box
    return last


def ask(pane_id: str, box: Box, *, pane_pid: int, in_view: bool, run: Callable[..., str] = _tmux,
        paste: Callable[[str, str], None] | None = None, sleep: Callable[[float], None] = time.sleep,
        pid_of: Callable[[int], int | None] = pid_in, **asking: object) -> tuple[str, str] | None:
    """The whole text of the box, through Codex's editor key, and what the box shows after it. None when it is
    not the moment, or this Codex does not have tide's editor."""
    from tide_runtime import box_editor

    pid = pid_of(pane_pid)
    asking.setdefault("since", lambda: box_editor.codex_on_since(env=home_of(pid) / ".env"))
    text = box_editor.read_whole(pane_id, box.shown, box.words, agent_pid=pid, tmux=run, sleep=sleep,
                                 quiet=patience(box, in_view), **asking)  # type: ignore[arg-type]
    if text is None:
        return None
    after = _back(pane_id, run, sleep)
    end = text[len(text.rstrip()):]
    if end and after is not None and after.at_end:  # Codex dropped them: the next word would join the last
        (paste or paste_text)(pane_id, end)
        after = _back(pane_id, run, sleep)
    return text, after.shown if after is not None else ""


# ---------------------------------------------------------------------------
# Typing back
# ---------------------------------------------------------------------------


def _paste(pane_id: str, piece: str) -> None:
    buffer = f"tide-codex-{pane_id.lstrip('%')}"
    subprocess.run(["tmux", "load-buffer", "-b", buffer, "-"], input=piece, text=True, check=True,
                   capture_output=True, timeout=5)
    _tmux("paste-buffer", "-p", "-r", "-d", "-b", buffer, "-t", pane_id)


def _pieces(text: str) -> list[str]:
    """The text in pastes Codex does not fold. The path of a picture alone in one would become the picture."""
    pieces = [text[at:at + PASTE_PIECE] for at in range(0, len(text), PASTE_PIECE)]
    found: list[str] = []
    for piece in pieces:
        if "\n" not in piece.strip() and piece.strip().strip("'\"").lower().endswith(PICTURE_ENDINGS):
            half = max(len(piece.rstrip()) - 3, 1)
            found += [piece[:half], piece[half:]]
        else:
            found.append(piece)
    return found


def paste_text(pane_id: str, text: str, *, paste: Callable[[str, str], None] = _paste,
               sleep: Callable[[float], None] = time.sleep) -> None:
    """Put words into the box as they are, never with Enter."""
    for piece in _pieces(text):
        paste(pane_id, piece)
        sleep(PASTE_GAP)


def _erase(pane_id: str, characters: int) -> None:
    _tmux("send-keys", "-t", pane_id, "-N", str(characters), "BSpace")


def paste_picture(pane_id: str, path: Path, *, paste: Callable[[str, str], None] = _paste,
                  look: Callable[[str], Box | None] = read, sleep: Callable[[float], None] = time.sleep,
                  erase: Callable[[str, int], None] = _erase, tries: int = PICTURE_TRIES) -> bool:
    """Paste a picture by its path and wait until the box names it. Codex adds a space after it.

    For about two seconds after it draws its box, a Codex that starts takes the path for words. They are taken
    out again and the path is pasted once more."""
    def shown() -> tuple[int, str]:
        box = look(pane_id)
        return (len(IMAGE.findall(box.words)), _squashed(box.words)) if box is not None else (0, "")

    before = shown()[0]
    for _ in range(tries):
        paste(pane_id, str(path))
        for _ in range(40):
            sleep(0.25)
            pictures, seen = shown()
            if pictures > before:
                return True
            if _squashed(str(path)) in seen:
                erase(pane_id, len(str(path)))
                sleep(PICTURE_AGAIN_SECONDS)
                break
        else:
            return False
    return False


def type_back(pane_id: str, text: str, images: dict[str, Path], *, words: Callable[[str, str], None] = paste_text,
              picture: Callable[[str, Path], bool] = paste_picture,
              key: Callable[[str, str], None] = lambda pane_id, name: _tmux("send-keys", "-t", pane_id, name) and None,
              ) -> None:
    """Type words back with the pictures that were among them. A picture tide has no copy of says so."""
    parts = IMAGE.split(text)  # words, a picture's number, words, ...
    for at, part in enumerate(parts):
        if at % 2 == 0:
            if part:
                words(pane_id, part)
        elif part in images and picture(pane_id, images[part]):
            if parts[at + 1].startswith(" "):
                parts[at + 1] = parts[at + 1][1:]
            else:
                key(pane_id, "BSpace")
        else:
            words(pane_id, f"[Image #{part}: lost at the restart]")


def arrived(pane_id: str, text: str, *, look: Callable[[str], Box | None] = read,
            sleep: Callable[[float], None] = time.sleep) -> bool:
    """Whether the box shows the words typed into it. Codex can take seconds to draw a long text."""
    text = re.sub(r"\[Image #\d+[^\]]*\]", "", text)
    for _ in range(int(SEEN_SECONDS / 0.5)):
        box = look(pane_id)
        if box is not None and shows(Box(re.sub(r"\[Image #\d+[^\]]*\]", "", box.words), "", box.partial), text):
            return True
        sleep(0.5)
    return False


# ---------------------------------------------------------------------------
# What Codex keeps on disk
# ---------------------------------------------------------------------------


def home_of(pid: int | None = None, proc: Path = Path("/proc")) -> Path:
    from tide_runtime.pane_agents import _environ_value

    named = _environ_value(pid, "CODEX_HOME", proc) if pid else ""
    return Path(named or os.environ.get("CODEX_HOME") or Path.home() / ".codex")


def last_prompt(session_id: str, sessions_dir: Path | None = None) -> tuple[str, float] | None:
    """The last prompt sent in a Codex session and when, from the end of its rollout."""
    from tide_runtime.codex_rollout import codex_rollout_path
    from tide_runtime.pane_agents import _epoch

    path = codex_rollout_path(session_id, sessions_dir=sessions_dir) if session_id else None
    if path is None:
        return None
    with path.open("rb") as handle:
        handle.seek(max(0, path.stat().st_size - 512 * 1024))
        tail = handle.read().decode("utf-8", "replace").splitlines()
    for line in reversed(tail):
        try:
            entry = json.loads(line)
        except ValueError:
            continue
        payload = entry.get("payload") if isinstance(entry, dict) and entry.get("type") == "event_msg" else None
        if not isinstance(payload, dict):
            continue
        item = payload.get("item") if payload.get("type") == "item_completed" else None
        if isinstance(item, dict) and item.get("type") == "UserMessage":  # 0.179.0
            message = "\n".join(str(part.get("text") or "") for part in item.get("content") or []
                                if isinstance(part, dict) and part.get("type") == "text")
        elif payload.get("type") == "user_message":  # before it
            message = str(payload.get("message") or "")
        else:
            continue
        return message, _epoch(str(entry.get("timestamp") or "")) or 0.0
    return None


def _taken(home: Path, pid: int, since: float) -> list[tuple[float, str]]:
    """When this Codex took a picture, oldest first, with the path it was pasted by ("" from the clipboard)."""
    logs = sorted(home.glob("logs_*.sqlite"), key=lambda path: path.stat().st_mtime)
    if not logs:
        return []
    with sqlite3.connect(f"file:{logs[-1]}?mode=ro", uri=True, timeout=2.0) as log:
        rows = log.execute(
            "SELECT ts + ts_nanos / 1e9, feedback_log_body FROM logs WHERE ts >= ? AND process_uuid LIKE ? "
            "AND ((target LIKE '%paste_input' AND feedback_log_body LIKE 'OK: %') "
            "OR (target LIKE '%clipboard_paste%' AND feedback_log_body LIKE '%image opened%')) ORDER BY id",
            (int(since), f"pid:{pid}:%")).fetchall()
    log.close()
    return [(float(at), str(body)[4:].strip() if str(body).startswith("OK: ") else "") for at, body in rows]


def pictures(pid: int, numbers: list[str], since: float, *, home: Path | None = None,
             folder: Path | None = None, proc: Path = Path("/proc")) -> dict[str, Path] | None:
    """The files of the pictures a box names, by number, or None when they cannot be told apart. Codex numbers
    them in the order they were pasted: when it took as many since the box was empty as the box names, each is
    known. One taken out again leaves more, and which one is not written anywhere. Empty when the log has no
    picture for this box any more: what tide copied before still holds."""
    from tide_runtime.pane_agents import _environ_value

    folder = folder or Path(_environ_value(pid, "TMPDIR", proc) or "/tmp")
    try:
        taken = _taken(home or home_of(pid, proc), pid, since)
        files = [(path.stat().st_mtime, path) for path in folder.glob("codex-clipboard-*")
                 if path.stat().st_uid == os.getuid()]
    except (OSError, sqlite3.Error):
        return {}
    if len(taken) != len(numbers):
        return None if taken else {}
    found: dict[str, Path] = {}
    for number, (at, named) in zip(sorted(numbers, key=int), taken):
        near = min(files, key=lambda item: abs(item[0] - at), default=None)
        if near is not None and abs(near[0] - at) <= PICTURE_SECONDS and near[1] not in found.values():
            found[number] = near[1]
        elif named and Path(named).is_file():
            found[number] = Path(named)
    return found


def start_line(pid: int | None, proc: Path = Path("/proc")) -> str:
    """The command that starts this Codex as it was started, or "". One with no prompt yet has written no
    session: after a restart nothing can be resumed, and its box comes back in a new one."""
    from tide_runtime.launchers import RESUME_RULES
    from tide_runtime.pane_agents import _cmdline

    argv = _cmdline(pid, proc) if pid else []
    started = RESUME_RULES[COMMAND].start(argv) if argv else None
    return shlex.join(started) if started else ""
