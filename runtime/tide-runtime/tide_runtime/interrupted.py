# Ref: jgwill/gaia#97, jgwill/Miadi#869
"""Sessions a power-off cut off mid-reply, and the line that tells each what it was doing.

The miadi-session-observability plugin (0.1.27) writes ``<state>/miadi/working/<session_id>.json``
when a session takes a prompt, and removes it when the reply ends or the session exits. A file
older than the running tmux server names a session that was still working when the machine went
down, unless its transcript ends with the person interrupting it. ``tide agents restore`` brings
such a session back before the others, and its resume command carries one line as the first
prompt: the request it was working on, and to check the live state before finishing it
(William, 2026-10-31). Once that command is sent the file moves to ``working/briefed/``, so a
second restore says nothing.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
import json
import os
from pathlib import Path
import socket

REQUEST_CHARS = 400
# How every briefing begins. A briefing goes on the resume command line, so the agent's argv keeps
# it, and the next restore must not send it again (launchers.strip_resume_flags).
BRIEFING_OPENING = r"^\S+ powered off while you were working on my request of "
_TAIL_BYTES = 64 * 1024
_PERSON_STOPPED = "[Request interrupted by user"


def working_dir() -> Path:
    state = os.environ.get("XDG_STATE_HOME") or str(Path.home() / ".local" / "state")
    return Path(state) / "miadi" / "working"


@dataclass
class Work:
    session_id: str
    started_at: str
    prompt: str
    transcript_path: str
    path: Path


def _epoch(iso: str) -> float:
    try:
        return datetime.fromisoformat(iso.replace("Z", "+00:00")).timestamp()
    except (AttributeError, ValueError):
        return 0.0


def stopped_by_person(transcript: Path) -> bool:
    """True when the transcript's last user entry is the person interrupting the reply."""
    try:
        with transcript.open("rb") as handle:
            handle.seek(0, os.SEEK_END)
            handle.seek(max(0, handle.tell() - _TAIL_BYTES))
            lines = handle.read().decode("utf-8", errors="replace").splitlines()
    except OSError:
        return False
    for line in reversed(lines):
        try:
            entry = json.loads(line)
        except ValueError:
            continue
        if entry.get("type") != "user":
            continue
        content = (entry.get("message") or {}).get("content")
        texts = [content] if isinstance(content, str) else [
            part.get("text", "") for part in content or [] if isinstance(part, dict) and part.get("type") == "text"]
        if any(text.startswith(_PERSON_STOPPED) for text in texts):
            return True
        if texts:
            return False
    return False


def interrupted(before: float, directory: Path | None = None) -> dict[str, Work]:
    """The sessions that started a reply before ``before`` (the tmux server's start) and never ended it."""
    found: dict[str, Work] = {}
    for path in sorted((directory or working_dir()).glob("*.json")):
        try:
            data = json.loads(path.read_text())
        except (OSError, ValueError):
            continue
        session_id = str(data.get("session_id") or "")
        started_at = str(data.get("started_at") or "")
        if not session_id or not 0 < _epoch(started_at) < before:
            continue
        transcript = str(data.get("transcript_path") or "")
        if transcript and stopped_by_person(Path(transcript)):
            continue
        found[session_id] = Work(session_id, started_at, str(data.get("prompt") or ""), transcript, path)
    return found


def briefing(work: Work, host: str | None = None) -> str:
    """The first prompt of the resumed session: one line, so typing it into the pane sends no Enter."""
    request = " ".join(work.prompt.split())
    if len(request) > REQUEST_CHARS:
        request = request[:REQUEST_CHARS].rstrip() + "…"
    when = datetime.fromtimestamp(_epoch(work.started_at)).strftime("%Y-%m-%d %H:%M") if work.started_at else ""
    return (f"{host or socket.gethostname()} powered off while you were working on my request of {when}: "
            f"\"{request}\". Check the live state of what you had started, then finish it.")


def mark_briefed(work: Work) -> None:
    """Move the file aside once the briefing was sent, so a second restore says nothing."""
    done = work.path.parent / "briefed"
    try:
        done.mkdir(mode=0o700, exist_ok=True)
        work.path.replace(done / work.path.name)
    except OSError:
        pass
