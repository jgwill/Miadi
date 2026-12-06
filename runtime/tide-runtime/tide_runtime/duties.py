# Ref: jgwill/Miadi#1183
"""Standing duties: the sessions that hold a function of the factory, back before any other.

The factory mail watch is a session that listens for mail. Nobody types into it for days, so the
order of a person's steering (``steering.py``) never brings it back first, and on 2026-12-03 it
came back 35 minutes after each of three boots. A duty names such a session, and a restore brings
it back before the first wave with what to start again as its first prompt.

A duty is bound to one session by its exact id, never by a name or a folder (the Codex plan of
2026-11-30: four sessions near the mail watch shared its name or its folder). Its familiar name is
kept for display only. A duty whose session had exited before the cut is not started: the person
ended it, and the restore says so. A plan or a question still waiting for the person is never
answered by a duty's instruction: that briefing is left as it is.

Kept in ``<state root>/duties.json`` and edited by ``tide agents duty``. One file per account, so
two accounts on one host keep their own.
"""

from __future__ import annotations

from contextlib import contextmanager
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
import fcntl
import json
import os
from pathlib import Path
import socket
from typing import Iterator

from tide_runtime.pane_agents import bindings_path
from tide_runtime.steering import tail_lines

DUTY_OPENING = "You were cut off while holding the standing duty "
DEFAULT_INSTRUCTION = ("Check that what this duty runs is running, and start it again as you had it if it is "
                       "not, keeping the instructions you were given for it.")
# The briefings that hold a decision of the person's (interrupted.first_prompt, seat_briefing).
_PERSON_DECIDES = ("while your plan was waiting", "while your question was waiting", "while writing a plan",
                   "while the plan you serve")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def one_line(text: str) -> str:
    return " ".join(str(text or "").split())


@dataclass
class Duty:
    key: str
    session_id: str
    purpose: str = ""
    instruction: str = ""
    accountable: str = ""  # the person or circle who answers for it, as written by whoever added it
    host: str = ""  # empty: any host; set to the host it was added on
    agent: str = "claude"
    name: str = ""  # the session's familiar name from its binding line, for display only
    enabled: bool = True
    added_at: str = ""
    added_by: str = ""
    rebinds: list[dict] = field(default_factory=list)  # {at, from, to, by}

    @classmethod
    def from_dict(cls, raw: dict) -> "Duty":
        names = cls.__dataclass_fields__.keys()
        return cls(**{key: value for key, value in raw.items() if key in names})

    def here(self, host: str | None = None) -> bool:
        return self.enabled and (not self.host or self.host == (host or socket.gethostname()))


class DutyStore:
    def __init__(self, state_dir: Path) -> None:
        self.path = state_dir / "duties.json"

    def read(self) -> list[Duty]:
        try:
            raw = json.loads(self.path.read_text())
        except (OSError, ValueError):
            return []
        items = raw.get("duties") if isinstance(raw, dict) else None
        return [Duty.from_dict(item) for item in items or [] if isinstance(item, dict) and item.get("key")]

    @contextmanager
    def locked(self) -> Iterator[list[Duty]]:
        """Read, let the caller change the list, write it back atomically, under one lock."""
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with open(self.path.with_suffix(".lock"), "w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            duties = self.read()
            yield duties
            tmp = self.path.with_name(f".{self.path.name}.{os.getpid()}")
            tmp.write_text(json.dumps({"duties": [asdict(duty) for duty in duties]}, indent=2) + "\n")
            os.chmod(tmp, 0o600)
            os.replace(tmp, self.path)


def enabled_here(duties: list[Duty], host: str | None = None) -> dict[str, Duty]:
    """The duties this host restores, by session id."""
    return {duty.session_id: duty for duty in duties if duty.here(host)}


def briefing_for(duty: Duty, existing: str) -> str:
    """The first prompt a duty's session is resumed with: the duty, then what the restore would have
    told it anyway. A plan or a question waiting for the person keeps its own briefing alone."""
    if existing.startswith("/plan") or any(phrase in existing for phrase in _PERSON_DECIDES):
        return existing
    purpose = f" ({one_line(duty.purpose)})" if duty.purpose else ""
    text = f'{DUTY_OPENING}"{duty.key}"{purpose}. {one_line(duty.instruction) or DEFAULT_INSTRUCTION}'
    return f"{text} {existing}".strip() if existing else text


def binding_of(session_id: str, path: Path | None = None) -> dict | None:
    """The last binding line the capture wrote for exactly this session, or None."""
    for line in reversed(tail_lines(path or bindings_path())):
        if session_id not in line:
            continue
        try:
            record = json.loads(line)
        except ValueError:
            continue
        if isinstance(record, dict) and record.get("session_id") == session_id:
            return record
    return None


def familiar_name(record: dict) -> str:
    name = record.get("name")
    if isinstance(name, dict):
        name = name.get("name")
    return str(name or (record.get("tmux") or {}).get("session") or "")


def add(store: DutyStore, key: str, session_id: str, *, purpose: str = "", instruction: str = "",
        accountable: str = "", bindings: Path | None = None, by: str = "") -> Duty:
    """Bind a new duty to a session the capture has seen, by its exact id."""
    record = binding_of(session_id, bindings)
    if record is None:
        raise LookupError(f"no binding line names session {session_id}: give its full id, as the capture wrote it")
    duty = Duty(key=key, session_id=session_id, purpose=one_line(purpose), instruction=one_line(instruction),
                accountable=accountable, host=str(record.get("host") or socket.gethostname()),
                agent=str(record.get("agent") or "claude"), name=familiar_name(record), added_at=_now(),
                added_by=by or os.environ.get("USER", ""))
    with store.locked() as duties:
        if any(existing.key == key for existing in duties):
            raise ValueError(f"a duty named {key} exists: rebind it, or remove it first")
        duties.append(duty)
    return duty


def change(store: DutyStore, key: str, *, enabled: bool | None = None, session_id: str | None = None,
           bindings: Path | None = None, by: str = "") -> Duty:
    """Pause, enable or rebind one duty. A rebind takes an exact session id and keeps the old one."""
    record = binding_of(session_id, bindings) if session_id else None
    if session_id and record is None:
        raise LookupError(f"no binding line names session {session_id}: give its full id, as the capture wrote it")
    with store.locked() as duties:
        duty = next((duty for duty in duties if duty.key == key), None)
        if duty is None:
            raise KeyError(key)
        if enabled is not None:
            duty.enabled = enabled
        if session_id and record is not None and session_id != duty.session_id:
            duty.rebinds.append({"at": _now(), "from": duty.session_id, "to": session_id,
                                 "by": by or os.environ.get("USER", "")})
            duty.session_id, duty.name = session_id, familiar_name(record)
            duty.agent = str(record.get("agent") or duty.agent)
        return duty


def remove(store: DutyStore, key: str) -> Duty:
    with store.locked() as duties:
        duty = next((duty for duty in duties if duty.key == key), None)
        if duty is None:
            raise KeyError(key)
        duties.remove(duty)
        return duty
