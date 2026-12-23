# Ref: jgwill/Miadi#850
"""Account-local subscriptions to usage marks, delivered through the session message queue."""
from __future__ import annotations

import fcntl
import json
import logging
import math
import sqlite3
import subprocess
import time
import uuid
from contextlib import contextmanager
from pathlib import Path

from . import session_message, subscriptions
from .paths import get_config_dir
from .schedule import Schedule
from .scheduled_prompt import bind

DEFAULT_MARKS = (80, 95)
DEFAULT_LIFETIME = 24 * 3600
STALE_AFTER = 30 * 60
LOG = logging.getLogger(__name__)


def store_path() -> Path:
    return get_config_dir() / "usage-notices.json"


@contextmanager
def locked_watches():
    path = store_path()
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with path.with_suffix(".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        try:
            watches = json.loads(path.read_text())
        except FileNotFoundError:
            watches = {}
        yield watches


def save(watches):
    subscriptions.save(watches, store_path())


def session_stamp(user: str, session: str) -> str | None:
    """Identify this incarnation of a tmux session. A failed check is not evidence it ended."""
    args = ["tmux", "list-sessions", "-F",
            "#{session_name}\t#{session_id}\t#{session_created}\t#{start_time}"]
    if user != session_message.account():
        args = ["sudo", "-n", "-u", user, "-H", *args]
    result = subprocess.run(args, capture_output=True, text=True, timeout=10, cwd="/")
    if result.returncode:
        if "no server running" in result.stderr or (
                "error connecting to" in result.stderr and "No such file or directory" in result.stderr):
            return None
        raise OSError("cannot look at the recipient's tmux sessions")
    for line in result.stdout.splitlines():
        name, _, stamp = line.partition("\t")
        if name == session:
            return stamp
    return None


def subscribe(to: str, marks, expires: float, now: float | None = None) -> dict:
    now = time.time() if now is None else now
    marks = sorted(set(marks))
    if not marks or any(not 0 < mark <= 100 for mark in marks):
        raise ValueError("Marks must be percentages above 0 and at most 100")
    if not math.isfinite(expires) or expires <= now:
        raise ValueError("Expiry must be in the future")
    user, session = session_message.parse_address(to)
    target = session_message.address(session, user)
    stamp = session_stamp(user, session)
    if stamp is None:
        raise ValueError(f"No live tmux session {target}")
    with locked_watches() as watches:
        previous = watches.get(target)
        if previous and previous["stamp"] == stamp and previous["expires"] > now:
            # Editing a live watch keeps the marks it already received.
            previous.update(marks=marks, expires=expires)
            watch = previous
        else:
            watch = {"user": user, "session": session, "stamp": stamp, "marks": marks,
                     "expires": expires, "programs": {}, "pending": []}
        watches[target] = watch
        save(watches)
    return watch


def list_watches():
    with locked_watches() as watches:
        return {target: watch for target, watch in watches.items() if watch["expires"] > time.time()}


def remove(to):
    user, session = session_message.parse_address(to)
    with locked_watches() as watches:
        found = watches.pop(session_message.address(session, user), None)
        save(watches)
        return found is not None


def event(watch, text):
    # Persist the ID and exact text before asking another account to queue it. If
    # that call times out after committing, retrying this ID is harmless.
    watch["pending"].append({"id": uuid.uuid4().hex, "text": text})


def observe(watch, data, now):
    account = (data.get("account") or {}).get("user", "?")
    for item in data.get("subscriptions", []):
        program = item["program"]
        title = item.get("title", program)
        state = watch["programs"].setdefault(program, {"windows": {}, "stale": False})
        observed = item.get("observed_at")
        if item.get("error") or not observed or now - subscriptions._epoch(observed) >= STALE_AFTER:
            since = observed or item.get("error_since") or state.setdefault("unread_since", subscriptions._iso(now))
            age = now - subscriptions._epoch(since)
            if age >= STALE_AFTER and not state["stale"]:
                if observed:
                    windows = ", ".join(
                        f"{w['name']} {w['used_percent']:g}% at {observed}, reset {w.get('resets_at') or 'unknown'}"
                        for w in item.get("windows", []))
                    text = f"{account} {title}: reading is old ({int(age / 60)} min); last {windows or observed}; no current reading"
                else:
                    text = f"{account} {title}: no successful reading for {int(age / 60)} min"
                event(watch, text)
                state["stale"] = True
            continue
        state.pop("unread_since", None)
        state["stale"] = False
        if item.get("state") != "signed-in":
            continue
        if state.get("shared_key") != item.get("shared_key"):
            state["windows"] = {}
            state["shared_key"] = item.get("shared_key")
        for window in item.get("windows", []):
            name, used, reset = window["name"], window["used_percent"], window.get("resets_at")
            previous = state["windows"].setdefault(name, {"reset": None, "marks": []})
            old_reset = previous["reset"]
            reopened = old_reset and subscriptions._epoch(observed) >= subscriptions._epoch(old_reset) and (
                (reset and subscriptions._epoch(reset) > subscriptions._epoch(old_reset)) or
                (not reset and used == 0))
            line = f"{account} {title} {name}: {used:g}% used at {observed}; reset {reset or 'not scheduled'}"
            if reopened:
                event(watch, f"{line}; reopened (previous reset {old_reset})")
                previous["marks"] = []
            # A provider sometimes repeats an expired window before it updates.
            if reset and subscriptions._epoch(reset) <= now:
                continue
            if reset or reopened:
                previous["reset"] = reset
            for mark in watch["marks"]:
                if used >= mark and mark not in previous["marks"]:
                    event(watch, f"{line}; reached {mark:g}% mark")
                    previous["marks"].append(mark)


def send(watch, notice):
    who = {"kind": "tide"}
    if watch["user"] == session_message.account():
        target = bind(watch["session"])
        payload = session_message.new_payload(target, notice["text"], who)
        Schedule().add(session_message.KIND, payload, time.time(), job_id=notice["id"])
    else:
        session_message.saved(watch["user"], watch["session"], notice["text"], who, job_id=notice["id"])


def tick(data, now: float | None = None):
    """One pass per daemon usage tick, with durable, once-only mark and reset state."""
    now = time.time() if now is None else now
    if not store_path().exists():
        return
    with locked_watches() as watches:
        for target, watch in list(watches.items()):
            if now >= watch["expires"]:
                del watches[target]
                continue
            try:
                stamp = session_stamp(watch["user"], watch["session"])
            except (OSError, subprocess.SubprocessError):
                LOG.warning("Could not verify usage notice recipient")
                continue
            if stamp != watch["stamp"]:
                del watches[target]
                continue
            observe(watch, data, now)
            save(watches)
            while watch["pending"]:
                try:
                    send(watch, watch["pending"][0])
                except (OSError, ValueError, sqlite3.Error, subprocess.SubprocessError):
                    LOG.warning("Could not queue usage notice; will retry")
                    break
                watch["pending"].pop(0)
                save(watches)
        save(watches)
