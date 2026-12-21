# Ref: jgwill/Miadi#850
"""Every live seat the usage limit stopped goes on at the reset, when Claude Code does not do it by itself.

Claude Code continues a seat it stopped, unless its usage-limit dialog is open or its process ended. Codex
never does. Tide already told the seats a restore briefed (jgwill/Miadi#1207). This enrols the others in the same action,
``continue_after_limit``: it settles without typing when the seat went on by itself, waits for the reset,
leaves Claude Code three minutes to act first, closes the dialog, and types only into an empty prompt.

A Codex seat is enrolled while the limit is the last thing its session recorded. A Claude Code seat is
enrolled while its pane says it waits to continue: the dialog, or "Continuing automatically at".
When a person pressed Esc there, the words are gone, and the seat is withdrawn: they chose to stop.

``<state root>/limit-watch.json`` turns it off for the account (``on: false``) or for sessions (``off``).
"""
from __future__ import annotations

import json
import re
import time
from pathlib import Path
from typing import Callable

from . import usage_limit
from .codex_rollout import codex_rollout_path
from .paths import get_config_dir
from .schedule import Schedule
from .scheduled_prompt import Recipient, recipients

CONTINUE = ("The usage limit that stopped you has reset. Continue the task you were working on, "
            "and do not repeat what is already done.")
EXPIRES_AFTER = 12 * 3600.0
_RULE = re.compile(r"[─━]{10,}")
_CONTINUING = re.compile(r"\bcontinuing (?:automatically|shortly)\b", re.I)


def settings_path() -> Path:
    return get_config_dir() / "limit-watch.json"


def load_settings(path: Path | None = None) -> dict:
    try:
        data = json.loads((path or settings_path()).read_text())
    except (OSError, ValueError):
        data = {}
    return {"on": data.get("on") is not False, "off": [str(name) for name in data.get("off") or []]}


def switch(on: bool, session: str | None = None, path: Path | None = None) -> dict:
    path = path or settings_path()
    settings = load_settings(path)
    if session:
        settings["off"] = sorted({*settings["off"]} - {session} if on else {*settings["off"], session})
    else:
        settings["on"] = on
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    path.write_text(json.dumps(settings, indent=2) + "\n")
    return settings


def waits_to_continue(pane: str, text: str) -> bool | None:
    """True when the pane says the seat goes on at the reset, False when it shows its foot without saying so,
    None when the foot is out of sight (a pane as small as a phone cuts it)."""
    if usage_limit.limit_dialog(pane, text):
        return True
    lines = [line for line in text.splitlines() if line.strip()]
    rules = [index for index, line in enumerate(lines) if _RULE.search(line)]
    foot = lines[rules[-1] + 1:] if len(rules) >= 2 else []
    if not foot:
        return None
    return any(_CONTINUING.search(line) for line in foot)


def _transcript(session_id: str, projects: Path) -> Path | None:
    return max(projects.glob(f"*/{session_id}.jsonl"), key=lambda path: path.stat().st_mtime, default=None)


def look(queue: Schedule | None = None, now: float | None = None, *, settings: dict | None = None,
         seats: Callable[[], list[Recipient]] = recipients, projects: Path | None = None,
         rollout: Callable[[str], Path | None] = codex_rollout_path,
         pane_text: Callable[[str], str] = usage_limit.pane_text) -> list[tuple[str, str]]:
    """Enrol the seats that wait for the reset and withdraw the ones a person stopped. Returns what it did:
    (session, "watched" or "withdrawn")."""
    now = time.time() if now is None else now
    settings = load_settings() if settings is None else settings
    queue = queue or Schedule()
    projects = projects or Path.home() / ".claude" / "projects"
    pending = {job["payload"]["target"]["session_id"]: job for job in queue.list()
               if job["kind"] == "continue_after_limit" and job["status"] == "pending"}
    done = []
    for seat in seats():
        if seat.agent not in ("claude", "codex"):
            continue
        job = pending.get(seat.session_id)
        ours = bool(job and job["payload"].get("limit_watch"))
        if not settings["on"] or seat.session in settings["off"]:
            if ours:
                queue.change(job["id"], "cancel")
                done.append((seat.session, "withdrawn"))
            continue
        path = _transcript(seat.session_id, projects) if seat.agent == "claude" else rollout(seat.session_id)
        limit = usage_limit.stopped(path) if path and path.stat().st_mtime > now - 8 * 86400 else None
        if limit is None or limit[1] <= now:
            continue  # it goes on, or the reset has passed: an enrolled job decides by itself
        waits = seat.agent == "codex" or waits_to_continue(seat.pane, pane_text(seat.pane))
        if waits and job is None:
            queue.add("continue_after_limit", {
                "target": {"session": seat.session, "agent": seat.agent, "session_id": seat.session_id,
                           "pane": seat.pane},
                "text": CONTINUE, "transcript": str(path), "since": limit[0], "limit_watch": True,
                "expires": limit[1] + EXPIRES_AFTER}, limit[1])
            done.append((seat.session, "watched"))
        elif waits is False and ours:
            queue.change(job["id"], "cancel")
            done.append((seat.session, "withdrawn"))
    return done
