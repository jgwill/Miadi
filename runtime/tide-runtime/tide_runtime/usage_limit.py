"""Claude Code's usage limit, read from what it recorded, and the dialog a seat shows while it holds
(jgwill/Miadi#1207, phase 2).

A request that meets the limit leaves an assistant entry with ``error: "rate_limit"`` in its session's
transcript: "You've hit your 5-hour limit · resets 9pm (America/Toronto)". The sessions of one account
share that limit, so the newest such entry among the account's transcripts says until when it holds,
unless a reply recorded after it shows requests go through again.

A seat that starts while the account is limited opens ``/rate-limit-options`` by itself ("What do you
want to do? 1. Stop and wait for limit to reset ..."). While that dialog is open nothing can be typed and
Claude Code's own "continue automatically" does not run. Episode 590's companion, relaunched at 15:42 and
at 19:12 on 2026-12-06, sat in it until a person came. Esc closes it to an empty prompt.

Claude Code 2.1.353 lets a turn that meets the limit finish on a grace allowance. That turn leaves no error:
its last line is a notice, "Usage limit reached · set to continue automatically at 2:30pm", and the notice
"Usage limit reset · Continuing automatically" follows when it goes on (jgwill/Miadi#850).
"""
from __future__ import annotations

import re
import subprocess
import time
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from .interrupted import _epoch, _last_entries
from .pane_drafts import read_agent_box

FIVE_HOURS = 5 * 3600.0  # a limit whose reset cannot be read holds this long at most
TAIL_BYTES = 256 * 1024
RECENT_SECONDS = 24 * 3600.0
_RESETS = re.compile(r"resets\s+(?:([A-Z][a-z]{2})\s+(\d{1,2}),?\s+)?(\d{1,2})(?::(\d{2}))?\s*([ap]m)"
                     r"(?:\s*\(([^)]+)\))?", re.I)
_OPTION = re.compile(r"^\W*1\.\s+Stop and wait for limit to reset\s*$")
_CONFIRM = "Esc to cancel"
_cache: dict[str, tuple[float, tuple[tuple[float, float] | None, float]]] = {}


def is_limit(entry: object) -> bool:
    return (isinstance(entry, dict) and entry.get("type") == "assistant"
            and bool(entry.get("isApiErrorMessage")) and entry.get("error") == "rate_limit")


def _notice(entry: object) -> str:
    """Claude Code's own notice in a transcript, "" for any other entry."""
    if isinstance(entry, dict) and entry.get("type") == "system" and entry.get("subtype") == "informational":
        return str(entry.get("content") or "")
    return ""


def is_limit_notice(entry: object) -> bool:
    return _notice(entry).startswith("Usage limit reached")


def _limit_text(entry: dict) -> str:
    return _notice(entry).replace("set to continue automatically at", "resets") or _text(entry)


def _is_reply(entry: dict) -> bool:
    """Requests go through: an answer, or the notice that the limit has reset."""
    return (entry.get("type") == "assistant" and not entry.get("isApiErrorMessage")
            or _notice(entry).startswith("Usage limit reset"))


def _text(entry: dict) -> str:
    content = (entry.get("message") or {}).get("content")
    if isinstance(content, str):
        return content
    return " ".join(str(part.get("text") or "") for part in content or [] if isinstance(part, dict))


def resets_at(text: str, at: float) -> float:
    """When a limit met at ``at`` resets, from Claude Code's words ("resets 9pm (America/Toronto)",
    "resets 6:20am", "resets Dec 9, 4pm"). Words it cannot read give ``at`` plus five hours."""
    found = _RESETS.search(text or "")
    if not found:
        return at + FIVE_HOURS
    month, day, hour, minute, half, zone = found.groups()
    try:
        start = datetime.fromtimestamp(at, ZoneInfo(zone)) if zone else datetime.fromtimestamp(at).astimezone()
    except (KeyError, ValueError):
        start = datetime.fromtimestamp(at).astimezone()
    hour24 = int(hour) % 12 + (12 if half.lower() == "pm" else 0)
    try:
        when = start.replace(hour=hour24, minute=int(minute or 0), second=0, microsecond=0)
        if month:
            when = when.replace(month=datetime.strptime(month.title(), "%b").month, day=int(day))
            if when.timestamp() < at:
                when = when.replace(year=when.year + 1)
            return when.timestamp()
    except ValueError:
        return at + FIVE_HOURS
    if when.timestamp() <= at:
        when += timedelta(days=1)
    return when.timestamp()


def _scan(transcript: Path) -> tuple[tuple[float, float] | None, float]:
    """The transcript's newest limit as (met at, resets at), and the time of its newest reply."""
    limit, reply = None, 0.0
    for entry in _last_entries(transcript, TAIL_BYTES):
        if limit is None and (is_limit(entry) or is_limit_notice(entry)):
            met = _epoch(str(entry.get("timestamp") or ""))
            limit = (met, resets_at(_limit_text(entry), met))
        elif not reply and _is_reply(entry):
            reply = _epoch(str(entry.get("timestamp") or ""))
        if limit is not None and reply:
            break
    return limit, reply


def stopped(transcript: Path) -> tuple[float, float] | None:
    """(met at, resets at) of the usage limit that stopped this session, None when it replied since."""
    limit, reply = _scan(transcript)
    return limit if limit and limit[0] > reply else None


def account_limit(now: float | None = None, projects: Path | None = None) -> float | None:
    """Until when the account's usage limit holds, or None when it does not: the newest limit among the
    transcripts written in the last day, unless its reset has passed or a reply was recorded after it."""
    now = time.time() if now is None else now
    projects = projects or Path.home() / ".claude" / "projects"
    newest: tuple[float, float] | None = None
    replied = 0.0
    for path in projects.glob("*/*.jsonl"):
        try:
            stat = path.stat()
        except OSError:
            continue
        if stat.st_mtime < now - RECENT_SECONDS:
            continue
        key = str(path)
        cached = _cache.get(key)
        if cached and cached[0] == stat.st_mtime:
            limit, reply = cached[1]
        else:
            limit, reply = _scan(path)
            _cache[key] = (stat.st_mtime, (limit, reply))
        if limit and (newest is None or limit[0] > newest[0]):
            newest = limit
        replied = max(replied, reply)
    if newest is None or newest[1] <= now or replied > newest[0]:
        return None
    return newest[1]


def after(transcript: Path, since: float) -> tuple[str, float]:
    """What the session recorded after ``since``: "limited" (with when that limit resets) when the newest
    thing recorded is the notice that the limit stopped its turn, "replied" when any reply was recorded,
    else "limited" when its newest answer was the usage limit, "error" for another API error, and "nothing"
    when no answer was recorded."""
    state, reset = "nothing", 0.0
    for entry in _last_entries(transcript, TAIL_BYTES):
        if _epoch(str(entry.get("timestamp") or "")) < since:
            continue
        if state == "nothing" and is_limit_notice(entry):
            met = _epoch(str(entry.get("timestamp") or ""))
            return "limited", resets_at(_limit_text(entry), met)
        if _is_reply(entry):
            return "replied", 0.0
        if state == "nothing" and is_limit(entry):
            met = _epoch(str(entry.get("timestamp") or ""))
            state, reset = "limited", resets_at(_text(entry), met)
        elif state == "nothing" and entry.get("type") == "assistant" and entry.get("isApiErrorMessage"):
            state = "error"
    return state, reset


def pane_text(pane: str) -> str:
    return subprocess.run(["tmux", "capture-pane", "-p", "-t", pane], capture_output=True, text=True,
                          timeout=5).stdout


def limit_dialog(pane: str, text: str | None = None) -> bool:
    """The pane shows the usage-limit dialog at its foot (not the same words higher up, in a reply)."""
    lines = [line for line in (pane_text(pane) if text is None else text).splitlines() if line.strip()]
    foot = lines[-12:]
    # Claude Code 2.1.346 writes "enter to confirm · esc to cancel": matched as "Esc to cancel", the
    # dialog went unseen and Episode 587's companion sat in it from Dec 11 past its reset (jgwill/Miadi#1285).
    return any(_OPTION.match(line) for line in foot) and any(_CONFIRM.lower() in line.lower() for line in foot)


def close_dialog(pane: str, wait: float = 3.0) -> bool:
    """Esc on the dialog; True once the pane shows an empty prompt instead."""
    subprocess.run(["tmux", "send-keys", "-t", pane, "Escape"], check=True, timeout=5)
    deadline = time.time() + wait
    while time.time() < deadline:
        time.sleep(0.25)
        if not limit_dialog(pane) and read_agent_box(pane) == "":
            return True
    return False


def clock(epoch: float) -> str:
    return datetime.fromtimestamp(epoch).astimezone().strftime("%H:%M")
