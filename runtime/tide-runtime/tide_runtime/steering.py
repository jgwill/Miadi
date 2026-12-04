# Ref: jgwill/Miadi#1183, jgwill/miadi-orchestration-kit#180
"""When a person last steered each session: the order a restore brings sessions back in.

Claude Code's own ``updatedAt`` moves whenever an agent works, alone or not, so a restore ordered by
it brought back last the session a person had answered last (2026-12-03: steered at 12:47, back at
14:15, 48th of 48). A steer is a prompt a session received. Two records hold them, read from their
tails:

- ``~/.claude/history.jsonl``: Claude Code's prompt history, ``sessionId``, ``timestamp`` (ms) and
  the prompt as ``display``.
- ``<sessiondata>/data/steering.jsonl``: one line per prompt a session received, written by the
  capture plugin's UserPromptSubmit hook (miadi-session-observability 0.1.61), never the words; and
  one line per briefing a restore sent, written here (``source: "tide-restore"``).

A prompt the machine sent is not a steer. In the history: a restore briefing (``BRIEFING_OPENING``),
a task notification or a cross-session message. In the ledger, which holds no words: the first prompt
of a session within ``BRIEFED_WINDOW`` of a ``tide-restore`` line for it. On 2026-12-03, 82 briefings
sat in the history, and read as steers they put the six sessions the 10:38 restore had briefed
ahead of the ones Guillaume was working in.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import socket

from tide_runtime.interrupted import _MACHINE_PROMPTS, BRIEFING_OPENING
from tide_runtime.pane_agents import sessiondata_root

HISTORY_PATH = Path.home() / ".claude" / "history.jsonl"
# 12,953 prompts were 5 MB on gaia (2026-12-03): 8 MB holds weeks of them.
TAIL_BYTES = 8 * 1024 * 1024
# A briefed session sends its first prompt once Claude Code has started: seconds, a minute on a loaded
# machine. A prompt this close to a briefing, before or after it, is the briefing.
BRIEFED_WINDOW = 600.0
_BRIEFING = re.compile(BRIEFING_OPENING)


@dataclass(frozen=True)
class Steer:
    at: float  # epoch seconds
    source: str  # "history" or "ledger"


def ledger_path() -> Path:
    return sessiondata_root() / "data" / "steering.jsonl"


def tail_lines(path: Path, max_bytes: int = TAIL_BYTES) -> list[str]:
    """The last ``max_bytes`` of a file as lines, the first partial line dropped."""
    try:
        with path.open("rb") as handle:
            handle.seek(0, os.SEEK_END)
            size = handle.tell()
            handle.seek(max(0, size - max_bytes))
            data = handle.read()
    except OSError:
        return []
    lines = data.decode("utf-8", errors="replace").splitlines()
    return lines[1:] if size > max_bytes else lines


def _epoch(value: object) -> float:
    """Seconds from epoch seconds, epoch milliseconds or an ISO time; 0 when unreadable."""
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return float(value) / 1000.0 if value > 1e11 else float(value)
    try:
        moment = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return 0.0
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.timestamp()


def by_machine(text: str) -> bool:
    """True for a prompt the machine wrote: a restore briefing, a task notification, a message from
    another session."""
    text = text.lstrip()
    return bool(_BRIEFING.match(text)) or text.startswith(_MACHINE_PROMPTS)


def from_history(lines: list[str], before: float, any_message: bool = False) -> dict[str, float]:
    """The last person's prompt of each Claude session in Claude Code's history, before ``before``.

    With ``any_message``, the last message of any sender except a restore's own briefing: a message
    another session or a task sent counts too. That is what says a session is cold (``agent_restore``,
    Guillaume 2026-12-03: "sessions that have not been sent any message for about a week")."""
    last: dict[str, float] = {}
    for line in lines:
        try:
            record = json.loads(line)
        except ValueError:
            continue
        if not isinstance(record, dict):
            continue
        session_id, at = str(record.get("sessionId") or ""), _epoch(record.get("timestamp"))
        display = str(record.get("display") or "")
        machine = bool(_BRIEFING.match(display.lstrip())) if any_message else by_machine(display)
        if not session_id or not at or at >= before or machine:
            continue
        if at > last.get(session_id, 0.0):
            last[session_id] = at
    return last


def from_ledger(lines: list[str], before: float, window: float = BRIEFED_WINDOW) -> dict[str, float]:
    """The last steer of each session in the steering ledger, before ``before``: its prompts, less the
    one prompt nearest each briefing a restore sent it."""
    prompts: dict[str, list[float]] = {}
    briefed: dict[str, list[float]] = {}
    for line in lines:
        try:
            record = json.loads(line)
        except ValueError:
            continue
        if not isinstance(record, dict):
            continue
        session_id = str(record.get("session_id") or "")
        at = _epoch(record.get("at_ms") or record.get("at"))
        if not session_id or not at or at >= before:
            continue
        if record.get("source") == "tide-restore":
            briefed.setdefault(session_id, []).append(at)
        elif record.get("event", "prompt.submit") == "prompt.submit":
            prompts.setdefault(session_id, []).append(at)
    last: dict[str, float] = {}
    for session_id, times in prompts.items():
        times = sorted(times)
        for sent in briefed.get(session_id, []):
            near = [t for t in times if abs(t - sent) <= window]
            if near:
                times.remove(min(near, key=lambda t: abs(t - sent)))
        if times:
            last[session_id] = times[-1]
    return last


def last_steers(before: float, *, history: Path | None = None, ledger: Path | None = None,
                max_bytes: int = TAIL_BYTES, any_message: bool = False) -> dict[str, Steer]:
    """When a person last steered each session, before ``before``, from both records. With
    ``any_message``, when it was last sent a message by anyone but a restore (``from_history``). The
    ledger holds no words, so its prompts count either way, less the ones a restore's briefing caused."""
    steers: dict[str, Steer] = {}
    reads = ((("history", history or HISTORY_PATH, lambda lines, at: from_history(lines, at, any_message)),
              ("ledger", ledger or ledger_path(), from_ledger)))
    for source, path, read in reads:
        for session_id, at in read(tail_lines(path, max_bytes), before).items():
            if session_id not in steers or at > steers[session_id].at:
                steers[session_id] = Steer(at, source)
    return steers


def record_briefing(session_id: str, address: str, *, at: float, ledger: Path | None = None) -> None:
    """Write that a restore sent this session a briefing, so its prompt is never read as a steer.
    Never raises: a ledger that cannot be written costs the restore nothing."""
    path = ledger or ledger_path()
    line = json.dumps({"at": datetime.fromtimestamp(at, timezone.utc).isoformat().replace("+00:00", "Z"),
                       "at_ms": int(at * 1000), "event": "briefing", "source": "tide-restore",
                       "session_id": session_id, "tmux": address, "user": os.environ.get("USER", ""),
                       "host": socket.gethostname()}, separators=(",", ":"))
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("a") as handle:
            handle.write(line + "\n")
    except OSError:
        pass
