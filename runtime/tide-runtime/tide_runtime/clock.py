# Ref: jgwill/Miadi#824
"""The clock of delayed resolution: shortly before a delay's date, one event, and the circle it opens.

William chose tide-runtime to run this clock (screenwalk 2610221013, ``miadi-review:9281cda0``
v3, 27:43: "who runs the clock, which basically is uh the tide-runtime"). Lane L5 of Episode
297's feedback map. On 2026-10-22 two suspended sessions passed their date and nothing happened.

Everything the clock reads is named in ``<state root>/clock.yml``, never in code:

```yaml
lead_minutes: 60            # how long before a delay's date its event fires (default 60)
interval_seconds: 60        # how often the daemon ticks the clock (default 60)
stores:                     # coaia-narrative stores (JSONL)
  - /srv/miadi/episodes/miadi-chronicle/<episode>/stc/<chart>.jsonl
session_inventory:          # folders of session records (one JSON file per session)
  - ~/workspace/.mino/session-inventory
circle:
  url: http://127.0.0.1:3335
  token_env: MIADI_CLOCK_TOKEN   # names the variable that holds the clock's credential
witness:
  seat: mino-261019-inventory
  inbox: ~/.miadi/navigator/clock/inbox/mino-261019-inventory.jsonl
```

What is a delay:

- In a coaia-narrative store, an entity whose ``metadata.delayedResolution`` has no ``endedAt``
  and whose step is not completed. Its prompt is ``followUpPrompt.address`` (coaia-narrative
  0.26.0). The medicine wheel's snake_case spelling (``delayed_resolution``, ``resolve_by``,
  ``follow_up_prompt``, ``ended_at``) is read the same way.
- In a session inventory, a record with ``status: "suspended"`` and a ``suspension.resume_by``
  date. Its prompt is ``suspension.follow_up_prompt.short``.

A chart step that names a suspended session and that session's record are one delay, keyed by
the session id, and give one event. One session may hold several open steps: the earliest keeps
the session's key, and each later step is a delay of its own, keyed by its step. When the step's delay has ended, a suspension recorded
before that end is the same ended delay. A date without a time is the start of that day, local
time; a date with a time, from either record, is preferred to it.

Each tick, a delay whose date minus the lead time has passed, and that was never announced, is
announced once. Its event goes to tide's daemon log (``audit/daemon.ndjson``, event
``clock.delay_due``) and to the witness seat's inbox, and the clock opens its talking circle
with ``POST /api/circles``. Opening a circle needs a credential that carries ``create_circles``.
Without one, or when Miadi refuses the one it has, the circle is recorded owed in
``clock/circles-owed.jsonl`` with the request that opens it. A delay that has ended is never
announced. A delay chosen again with a new date is a new delay and is announced at that date.
"""

from __future__ import annotations

import fcntl
import json
import os
import re
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable

import yaml

from tide_runtime.paths import get_config_dir

DEFAULT_LEAD_MINUTES = 60.0
DEFAULT_INTERVAL_SECONDS = 60.0
DEFAULT_CIRCLE_URL = "http://127.0.0.1:3335"
DEFAULT_TOKEN_ENV = "MIADI_CLOCK_TOKEN"
EVENT_NAME = "clock.delay_due"
# The episode folder name Miadi accepts as a circle's episode_path (lib/episode-wheel.ts).
_EPISODE_FOLDER = re.compile(r"^\d{4}-\d{2}-\d{2}-episode-\d{3,}-[A-Za-z0-9_-]+$")


def _expand(value: str | Path) -> Path:
    return Path(os.path.expanduser(os.path.expandvars(str(value))))


@dataclass
class ClockConfig:
    lead_minutes: float = DEFAULT_LEAD_MINUTES
    interval_seconds: float = DEFAULT_INTERVAL_SECONDS
    stores: list[Path] = field(default_factory=list)
    session_inventory: list[Path] = field(default_factory=list)
    circle_url: str = DEFAULT_CIRCLE_URL
    token_env: str = DEFAULT_TOKEN_ENV
    witness_seat: str = ""
    witness_inbox: Path | None = None
    state_dir: Path = field(default_factory=lambda: get_config_dir() / "clock")


def clock_config_path() -> Path:
    return get_config_dir() / "clock.yml"


def load_clock_config(path: Path | None = None) -> ClockConfig:
    """Read ``clock.yml``. Without the file the clock has nothing to read and stays quiet."""
    path = path or clock_config_path()
    config = ClockConfig()
    if not path.exists():
        return config
    raw = yaml.safe_load(path.read_text()) or {}
    circle = raw.get("circle") or {}
    witness = raw.get("witness") or {}
    config.lead_minutes = float(raw.get("lead_minutes", DEFAULT_LEAD_MINUTES))
    config.interval_seconds = float(raw.get("interval_seconds", DEFAULT_INTERVAL_SECONDS))
    config.stores = [_expand(p) for p in raw.get("stores") or []]
    config.session_inventory = [_expand(p) for p in raw.get("session_inventory") or []]
    config.circle_url = str(circle.get("url") or DEFAULT_CIRCLE_URL).rstrip("/")
    config.token_env = str(circle.get("token_env") or DEFAULT_TOKEN_ENV)
    config.witness_seat = str(witness.get("seat") or "")
    if witness.get("inbox"):
        config.witness_inbox = _expand(witness["inbox"])
    elif config.witness_seat:
        config.witness_inbox = config.state_dir / "inbox" / f"{config.witness_seat}.jsonl"
    if raw.get("state_dir"):
        config.state_dir = _expand(raw["state_dir"])
    return config


# ---------------------------------------------------------------------------
# Reading delays
# ---------------------------------------------------------------------------


@dataclass
class Delay:
    key: str
    resolve_by: datetime
    precise: bool
    title: str = ""
    reason: str = ""
    first_step: str = ""
    follow_up_prompt: dict[str, Any] | None = None
    wake_on: list[str] = field(default_factory=list)
    session: dict[str, Any] | None = None
    episode_path: str = ""
    sources: list[str] = field(default_factory=list)
    suspended_at: datetime | None = None
    step: str = ""

    @property
    def announcements(self) -> list[str]:
        """Every name this delay may have been announced under at this date: its key and its step."""
        when = self.resolve_by.astimezone(timezone.utc).isoformat()
        return [f"{name}@{when}" for name in dict.fromkeys([self.key, self.step]) if name]

    @property
    def announcement(self) -> str:
        """What "announced once" counts: this delay at this date."""
        return f"{self.key}@{self.resolve_by.astimezone(timezone.utc).isoformat()}"


def _pick(record: dict, *names: str) -> Any:
    for name in names:
        if record.get(name) is not None:
            return record[name]
    return None


def parse_date(value: str) -> tuple[datetime, bool] | None:
    """An aware datetime and whether it carried a time. A bare date is local midnight."""
    try:
        parsed = datetime.fromisoformat(str(value).strip())
    except ValueError:
        return None
    precise = "T" in str(value) or " " in str(value).strip()
    if parsed.tzinfo is None:
        parsed = parsed.astimezone()
    return parsed, precise


def _episode_folder(path: Path) -> str:
    for part in reversed(path.parts):
        if _EPISODE_FOLDER.match(part):
            return part
    return ""


def _prompt(raw: Any, address_keys: tuple[str, ...]) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    address = _pick(raw, *address_keys)
    if not address:
        return None
    prompt = {"address": address}
    for out, names in (("text", ("text",)), ("composed_at", ("composedAt", "composed_at")),
                       ("composed_by", ("composedBy", "composed_by"))):
        value = _pick(raw, *names)
        if value:
            prompt[out] = value
    return prompt


def read_store(path: Path, ended: dict[str, datetime] | None = None) -> list[Delay]:
    """The open delays of one coaia-narrative store (camelCase) or wheel export (snake_case).

    ``ended`` receives, for each session an ended delay names, the latest time one ended.
    """
    delays: list[Delay] = []
    try:
        lines = path.read_text().splitlines()
    except OSError:
        return delays
    for line in lines:
        try:
            record = json.loads(line)
        except ValueError:
            continue
        metadata = record.get("metadata") if isinstance(record, dict) else None
        if not isinstance(metadata, dict):
            continue
        delay = _pick(metadata, "delayedResolution", "delayed_resolution")
        if not isinstance(delay, dict):
            continue
        session = _pick(delay, "session")
        session_id = _pick(session, "sessionId", "session_id") if isinstance(session, dict) else None
        completed = metadata.get("completionStatus") is True or metadata.get("status") == "completed"
        end = _pick(delay, "endedAt", "ended_at") or (
            _pick(metadata, "updatedAt", "updated_at") if completed else None)
        if end or completed:
            end_time = parse_date(end or "")
            if ended is not None and session_id and end_time:
                ended[session_id] = max(end_time[0], ended.get(session_id, end_time[0]))
            continue
        when = parse_date(_pick(delay, "resolveBy", "resolve_by") or "")
        if when is None:
            continue
        session_ref = None
        if session_id:
            session_ref = {
                "session_id": session_id,
                "resume_command": _pick(session, "resumeCommand", "resume_command"),
                "cwd": session.get("cwd"),
                "tmux": session.get("tmux"),
            }
            session_ref = {k: v for k, v in session_ref.items() if v}
        name = str(record.get("name") or "")
        observations = record.get("observations") or []
        wake_on = _pick(delay, "wakeOn", "wake_on") or []
        delays.append(Delay(
            key=f"session:{session_ref['session_id']}" if session_ref else f"{path}#{name}",
            resolve_by=when[0],
            precise=when[1],
            title=str(observations[0]) if observations else name,
            reason=str(delay.get("reason") or ""),
            follow_up_prompt=_prompt(_pick(delay, "followUpPrompt", "follow_up_prompt"), ("address",)),
            wake_on=[str(w) for w in wake_on] if isinstance(wake_on, list) else [str(wake_on)],
            session=session_ref,
            episode_path=_episode_folder(path),
            sources=[f"{path}#{name}"],
            step=f"{path}#{name}",
        ))
    return delays


def read_inventory(folder: Path) -> list[Delay]:
    """The suspended sessions of one session inventory that name a date to resume by."""
    delays: list[Delay] = []
    for path in sorted(folder.glob("*.json")):
        try:
            record = json.loads(path.read_text())
        except (OSError, ValueError):
            continue
        if not isinstance(record, dict) or record.get("status") != "suspended":
            continue
        suspension = record.get("suspension") or {}
        when = parse_date(suspension.get("resume_by") or "")
        if when is None:
            continue
        session_id = str(record.get("session_id") or path.stem)
        resume = suspension.get("resume") or {}
        session_ref = {"session_id": session_id, "resume_command": resume.get("command"),
                       "cwd": resume.get("cwd") or record.get("cwd"),
                       "tmux": record.get("tmux_session_name")}
        episode = record.get("episode") if isinstance(record.get("episode"), dict) else {}
        since = parse_date(suspension.get("at") or "")
        delays.append(Delay(
            key=f"session:{session_id}",
            resolve_by=when[0],
            precise=when[1],
            title=str(record.get("tmux_session_name") or record.get("claude_session_name") or session_id),
            first_step=str(suspension.get("first_step") or ""),
            follow_up_prompt=_prompt(suspension.get("follow_up_prompt"), ("short", "address")),
            wake_on=[str(suspension["wake_when"])] if suspension.get("wake_when") else [],
            session={k: v for k, v in session_ref.items() if v},
            episode_path=str(episode.get("dated_path") or ""),
            sources=[str(path)],
            suspended_at=since[0] if since else None,
        ))
    return delays


def _merge(into: Delay, other: Delay) -> None:
    """Two records of one delay: the precise date wins, then the earlier; empty fields fill."""
    if (other.precise, -other.resolve_by.timestamp()) > (into.precise, -into.resolve_by.timestamp()):
        into.resolve_by, into.precise = other.resolve_by, other.precise
    for name in ("title", "reason", "first_step", "follow_up_prompt", "episode_path"):
        if not getattr(into, name) and getattr(other, name):
            setattr(into, name, getattr(other, name))
    into.wake_on += [w for w in other.wake_on if w not in into.wake_on]
    into.session = {**(other.session or {}), **(into.session or {})} or None
    into.sources += other.sources


def read_delays(config: ClockConfig) -> list[Delay]:
    """Every open delay the configured stores and inventories hold, one per delay, by date."""
    found: list[Delay] = []
    ended: dict[str, datetime] = {}
    for store in config.stores:
        found += read_store(store, ended)
    # One session may hold several open steps. The earliest keeps the session's key, and the
    # session's suspension record joins it. Each later step is a delay of its own, keyed by its step.
    holders: set[str] = set()
    for delay in sorted(found, key=lambda d: d.resolve_by):
        if delay.key in holders:
            delay.key = delay.step
        elif delay.key.startswith("session:"):
            holders.add(delay.key)
    for folder in config.session_inventory:
        for delay in read_inventory(folder):
            end = ended.get(delay.key.removeprefix("session:"))
            if end and (delay.suspended_at is None or delay.suspended_at <= end):
                continue
            found.append(delay)
    merged: dict[str, Delay] = {}
    for delay in found:
        if delay.key in merged:
            _merge(merged[delay.key], delay)
        else:
            merged[delay.key] = delay
    return sorted(merged.values(), key=lambda d: d.resolve_by)


def is_due(delay: Delay, now: datetime, lead_minutes: float) -> bool:
    return now >= delay.resolve_by - timedelta(minutes=lead_minutes)


# ---------------------------------------------------------------------------
# The ledger of announcements
# ---------------------------------------------------------------------------


def _append(path: Path, record: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a") as fh:
        fh.write(json.dumps(record, ensure_ascii=False) + "\n")


def announced(state_dir: Path) -> set[str]:
    path = state_dir / "announced.jsonl"
    seen: set[str] = set()
    try:
        lines = path.read_text().splitlines()
    except OSError:
        return seen
    for line in lines:
        try:
            record = json.loads(line)
            seen.add(record["announcement"])
            seen.update(record.get("also") or [])
        except (ValueError, KeyError, TypeError, AttributeError):
            continue
    return seen


# ---------------------------------------------------------------------------
# The circle
# ---------------------------------------------------------------------------


def circle_request(delay: Delay, event_id: str) -> dict[str, Any]:
    """The body of ``POST /api/circles`` for the talking circle that takes up this delay."""
    when = delay.resolve_by.astimezone(timezone.utc).isoformat()
    prompt = delay.follow_up_prompt
    lines = [f"Take up the follow-up prompt {prompt['address']} of a delay due {when}."
             if prompt else f"A delay due {when}. No follow-up prompt was composed for it: take up its reason."]
    if prompt and prompt.get("text"):
        lines.append(str(prompt["text"]))
    if delay.reason:
        lines.append(f"Reason for the delay: {delay.reason}")
    if delay.wake_on:
        lines.append("Wake on: " + "; ".join(delay.wake_on))
    if delay.first_step:
        lines.append(f"First step if it holds: {delay.first_step}")
    if delay.session and delay.session.get("resume_command"):
        lines.append(f"Session: {delay.session['resume_command']}")
    lines.append(f"Opened by the tide clock, event {event_id}.")
    body: dict[str, Any] = {
        "name": f"Follow-up at the date: {delay.title}"[:160],
        "intention": "\n\n".join(lines),
        "circle_type": "one_time",
    }
    if delay.episode_path:
        body["episode_path"] = delay.episode_path
    return body


def open_circle(url: str, token: str | None, body: dict[str, Any], timeout: float = 10.0) -> dict[str, Any]:
    """Open the circle, or say why it is owed. Never raises."""
    if not token:
        return {"status": "owed", "reason": "no credential that carries create_circles"}
    request = urllib.request.Request(
        f"{url}/api/circles",
        data=json.dumps(body).encode(),
        headers={"content-type": "application/json", "authorization": f"Bearer {token}"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            answer = json.loads(response.read().decode() or "{}")
            circle = answer.get("circle") or {}
            return {"status": "opened", "id": circle.get("id"), "name": circle.get("name")}
    except urllib.error.HTTPError as error:
        try:
            message = json.loads(error.read().decode() or "{}").get("error") or ""
        except (ValueError, OSError, AttributeError):
            message = ""
        return {"status": "owed", "reason": f"Miadi answered {error.code}", "error": message}
    except (urllib.error.URLError, OSError, ValueError) as error:
        return {"status": "owed", "reason": f"Miadi not reached: {error}"}


# ---------------------------------------------------------------------------
# One tick
# ---------------------------------------------------------------------------


def tick(
    config: ClockConfig,
    *,
    now: datetime | None = None,
    log: Callable[..., None] | None = None,
    opener: Callable[[str, str | None, dict[str, Any]], dict[str, Any]] = open_circle,
) -> list[dict[str, Any]]:
    """Announce every due delay that was never announced, and open its circle. Returns the events.

    ``log`` receives each event as ``log(EVENT_NAME, **event)``; the daemon passes its audit
    logger's ``log_daemon_event``. A lock on the state folder keeps a ``tide clock tick`` and
    the daemon from announcing one delay twice.
    """
    if not config.stores and not config.session_inventory:
        return []
    now = now or datetime.now(timezone.utc)
    config.state_dir.mkdir(parents=True, exist_ok=True)
    events: list[dict[str, Any]] = []
    with (config.state_dir / "clock.lock").open("w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        seen = announced(config.state_dir)
        for delay in read_delays(config):
            if any(name in seen for name in delay.announcements) or not is_due(delay, now, config.lead_minutes):
                continue
            event_id = str(uuid.uuid4())
            minutes = (delay.resolve_by - now).total_seconds() / 60
            event: dict[str, Any] = {
                "event_id": event_id,
                "at": now.isoformat(),
                "delay": delay.key,
                "title": delay.title,
                "resolve_by": delay.resolve_by.astimezone(timezone.utc).isoformat(),
                "due": "owed" if minutes < 0 else "due",
                "minutes_to_date": round(minutes, 1),
                "lead_minutes": config.lead_minutes,
                "follow_up_prompt": delay.follow_up_prompt,
                "reason": delay.reason,
                "wake_on": delay.wake_on,
                "session": delay.session,
                "episode_path": delay.episode_path or None,
                "sources": delay.sources,
                "witness": config.witness_seat or None,
            }
            # The ledger first: whatever fails after this line, the delay is not announced twice.
            _append(config.state_dir / "announced.jsonl",
                    {"announcement": delay.announcement, "also": delay.announcements[1:], **event})
            seen.update(delay.announcements)
            body = circle_request(delay, event_id)
            event["circle"] = opener(config.circle_url, os.environ.get(config.token_env), body)
            if event["circle"]["status"] == "owed":
                _append(config.state_dir / "circles-owed.jsonl", {
                    "event_id": event_id, "delay": delay.key, "at": now.isoformat(),
                    "reason": event["circle"].get("reason"),
                    "request": {"method": "POST", "url": f"{config.circle_url}/api/circles",
                                "permission": "create_circles", "body": body},
                })
            if log is not None:
                log(EVENT_NAME, **event)
            if config.witness_inbox is not None:
                _append(config.witness_inbox, {"event": EVENT_NAME, **event})
            events.append(event)
    return events
