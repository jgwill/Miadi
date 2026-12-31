"""A message from one agent's session to another, in any local account of this host (jgwill/Miadi#942),
or in an account of another host this one steers over SSH (jgwill/Miadi#1267).

``tide message`` saves it as a ``deliver_message`` job in the queue of the account that runs the recipient.
The recipient's own inbox takes it when its session has one: the hooks of
``claude/miadi-session-observability`` (jgwill/miadi-orchestration-kit) hand it to the model at its next step,
in the same turn, whatever sits in its input box. A seat idle at an empty prompt is woken with one typed line.
A session with no such inbox is typed to, once it is free, as ``tide schedule`` always did.

The envelope says an agent's session sent it, never a person. The job ends ``read`` on the hook's receipt.

``tide message`` itself answers why a message waits. After that its sender hears of it once more: that it was read,
without a turn of its own, or that tide cannot bring it to the other session, which starts one. A wait that ends by
itself is not news: until 2026-12-31 it cost the sender a turn, 34 times on gaia, and changed nothing.
"""
from __future__ import annotations

import getpass
import hashlib
import json
import os
import re
import shlex
import shutil
import socket
import subprocess
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from . import scheduled_prompt
from .scheduled_prompt import NotReady, Recipient, recipients

PROTOCOL = 1
KIND = "deliver_message"
# Claude Code puts a hook's context past 10,000 characters in a file. The rest is the envelope's own words.
MAX_CHARS = 8000
TTL = 24 * 3600.0
# The Stop hook's watcher takes what lands while a turn ends. Tide wakes a seat only after it had its chance.
WAKE_AFTER = 5.0
WAKE_AGAIN = 180.0
MAX_WAKES = 3
# A message read this long after it was due tells its sender so. A session that stays out of reach this long, too.
TELL_AFTER = 180.0
CLAIM_GRACE = 60.0
# Their adapters start a turn by themselves.
SELF_WAKING = ("pi", "copilot")
WORKING = "working: it reads it at its next step"
# The waits that do not end by themselves, as the job names them, and what the sender is told.
GONE = "its session is not running: it reads it when it comes back"
UNREAD = f"woken {MAX_WAKES} times, not read yet"
EXPIRED = "it expired unread"
OUT_OF_REACH = {GONE: "no agent runs in that session now",
                "waiting for unique live binding": "no agent runs in that session now",
                UNREAD: f"tide woke that session {MAX_WAKES} times and it did not read it"}
# How every line tide types to wake a seat begins. The companion's compact gate (the kit) knows a prompt by it.
WOKE = "Tide woke this session, and no person typed this line:"
# What a typed line may hold of an address: an account of another host names its session itself.
_PLAIN_ADDRESS = re.compile(r"miadi-tmux://[\w-]+@[\w-]+:[\w.+@-]{1,120}", re.A)
FOLDERS = ("pending", "claimed", "expired", "withdrawn", "rejected")
_ADDRESS = re.compile(r"(?:miadi-tmux:(?://)?)?(?:(?P<account>[a-z_][\w-]*)@(?P<host>[\w-]+):)?(?P<session>[^:\s]+)")


def account() -> str:
    return getpass.getuser()


def host() -> str:
    return socket.gethostname().split(".")[0]


def address(session: str, user: str | None = None) -> str:
    """``user`` is an account of this host, or ``account@host`` for one of another host."""
    who = user or account()
    return f"miadi-tmux://{who if '@' in who else f'{who}@{host()}'}:{session}"


def _named(variable: str) -> set[str]:
    return set(re.split(r"[\s,]+", os.environ.get(variable, "").strip())) - {""}


def steered(remote: str) -> bool:
    """The rule of ``lib/account-door.ts``: named in MIADI_TIDE_SSH_ACCOUNTS, and never when it is only observed."""
    return remote in _named("MIADI_TIDE_SSH_ACCOUNTS") and remote not in _named("MIADI_TIDE_SSH_OBSERVE")


def parse_address(text: str) -> tuple[str, str]:
    """(account, tmux session) of ``miadi-tmux://account@host:session`` or a bare session of this account.

    The account of another host is answered as ``account@host``, when this session's environment steers it."""
    found = _ADDRESS.fullmatch(text.strip())
    if not found:
        raise ValueError(f"Not a session's address: {text}. Write miadi-tmux://<account>@{host()}:<tmux session>")
    if found["host"] and found["host"] != host():
        remote = f"{found['account']}@{found['host']}"
        if not steered(remote):
            raise ValueError(f"{found['host']} is another host, and {remote} is not an account this session may write to: "
                             "MIADI_TIDE_SSH_ACCOUNTS does not name it, or MIADI_TIDE_SSH_OBSERVE says it is only read")
        return remote, found["session"]
    return found["account"] or account(), found["session"]


def sender(seats=recipients) -> dict:
    """The agent's session this command runs in, from its own environment and tide's verified bindings."""
    session_id, pane = os.environ.get("CLAUDE_CODE_SESSION_ID"), os.environ.get("TMUX_PANE")
    live = seats()
    found = ([r for r in live if session_id and r.session_id == session_id]
             or [r for r in live if pane and r.pane == pane])
    if len(found) != 1:
        raise ValueError("This shell is in no agent's session that tide knows. "
                         "A person's prompt goes through tide schedule add")
    seat = found[0]
    return {"kind": "agent", "account": account(), "session": seat.session, "pane": seat.pane,
            "session_id": seat.session_id, "address": address(seat.session)}


def check_sender(data: dict) -> dict:
    """The sender another account's command names must be the account that crossed over to run it.

    A sender of another host names itself ``account@host``, and is taken only from a command that came over SSH.
    SSH proves the account it opened here. The name of the far account is what the caller says."""
    if data.get("kind") == "tide":
        return {"kind": "tide"}
    claimed = str(data.get("account") or "")
    if data.get("kind") == "agent" and "@" in claimed:
        if not re.fullmatch(r"[a-z_][\w-]*@[\w-]+", claimed) or claimed.endswith(f"@{host()}"):
            raise ValueError(f"Not an account of another host: {claimed}")
        if not os.environ.get("SSH_CONNECTION") or os.environ.get("SUDO_USER"):
            raise ValueError("A session of another host writes here over SSH only")
        return {"kind": "agent", "account": claimed, "address": address(str(data["session"]), claimed),
                **{key: str(data[key]) for key in ("session", "pane", "session_id")}}
    caller = os.environ.get("SUDO_USER") or account()
    if data.get("kind") != "agent" or data.get("account") != caller:
        raise ValueError(f"The sender must be a session of {caller}, the account that runs this")
    return {"kind": "agent", "account": caller, "address": address(str(data["session"]), caller),
            **{key: str(data[key]) for key in ("session", "pane", "session_id")}}


# --- the inbox: the contract is packages/connector/STEERING.md -------------------------------------------

def _safe(name: str) -> str:
    return re.sub(r"[^\w-]", "-", name, flags=re.A)


def steering_root() -> Path:
    """One root per account, the rule of ``steeringRoot`` in the kit's steering_inbox.mjs."""
    if os.environ.get("MIADI_STEERING_DIR"):
        return Path(os.environ["MIADI_STEERING_DIR"])
    factory = Path(os.environ.get("MIADI_FACTORY_DIR") or "/srv/miadi/factory")
    try:
        if factory.stat().st_uid == os.getuid():
            return factory / "steering"
    except OSError:
        pass
    return Path.home() / ".miadi" / "steering"


def _read(path: Path) -> dict:
    try:
        data = json.loads(path.read_text())
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def inbox(session_id: str) -> Path | None:
    """The session's inbox, when its adapter says it presents another agent's message as one."""
    folder = steering_root() / _safe(session_id)
    try:
        stat = folder.lstat()
    except OSError:
        return None
    adapter = _read(folder / "adapter.json")
    if (stat.st_uid != os.getuid() or stat.st_mode & 0o022 or adapter.get("protocol") != PROTOCOL
            or adapter.get("session_id") != session_id or "message" not in (adapter.get("accepts") or [])):
        return None
    return folder


def steer_id(job: str) -> str:
    return f"session_message:{job}"


def _find(folder: Path, job: str) -> tuple[str, Path] | None:
    for state in FOLDERS:
        for path in (folder / state).glob(f"*-{_safe(steer_id(job))}.json"):
            return state, path
    return None


def put(folder: Path, job: str, payload: dict, now: float) -> None:
    """One envelope, whole or absent: written beside, synced, then renamed into ``pending/``. Once per job."""
    if _find(folder, job):
        return
    pending, woken = folder / "pending", folder / "woken"
    for path in (pending, woken):
        path.mkdir(mode=0o700, exist_ok=True)
    last = max((int(p.name.split("-")[0]) for p in pending.glob("*.json") if p.name.split("-")[0].isdigit()), default=0)
    name = f"{max(int(now * 1000), last + 1):015d}-{_safe(steer_id(job))}.json"
    text = payload["text"]
    envelope = {"protocol": PROTOCOL, "steer": steer_id(job), "grant": steer_id(job),
                "session_id": payload["target"]["session_id"], "provider": payload["target"]["agent"],
                "instruction": text, "instruction_sha256": hashlib.sha256(text.encode()).hexdigest(),
                "from": payload["from"], "queued_at": _iso(now), "expires_at": _iso(now + TTL),
                # The end of a turn leaves such a line where it is: taking it there would start another turn.
                **({"quiet": True} if payload.get("quiet") else {})}
    # Tide wakes this seat itself. The factory runner leaves alone an envelope that has this marker.
    (woken / name).write_text(f"{_iso(now)}\n")
    beside = folder / f".tmp-{_safe(steer_id(job))}"
    with open(os.open(beside, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as out:
        json.dump(envelope, out, ensure_ascii=False)
        out.flush()
        os.fsync(out.fileno())
    beside.rename(pending / name)


def withdraw(job: str, payload: dict) -> bool:
    """Take back a message the session has not read. False when it is already taken."""
    folder = steering_root() / _safe(payload["target"]["session_id"])
    found = _find(folder, job)
    if not found or found[0] != "pending":
        return False
    (folder / "withdrawn").mkdir(mode=0o700, exist_ok=True)
    try:
        found[1].rename(folder / "withdrawn" / found[1].name)
    except FileNotFoundError:
        return False
    return True


def _receipts(folder: Path, job: str) -> list[dict]:
    try:
        lines = (folder / "receipts.jsonl").read_text(errors="replace").splitlines()
    except OSError:
        return []
    found = []
    for line in lines:
        if steer_id(job) in line:
            try:
                found.append(json.loads(line))
            except ValueError:
                continue
    return [entry for entry in found if entry.get("steer") == steer_id(job)]


def _iso(at: float) -> str:
    return datetime.fromtimestamp(at, timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _clock(iso: str) -> str:
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone().strftime("%H:%M:%S")


def wake_line(job: str, payload: dict) -> str:
    """The line typed to start an idle seat's turn. A person reads it in the pane, and the seat records it as a prompt:
    it says that tide typed it and who wrote, and holds none of the message's words. Tide's own news is no message:
    it is the line itself (``typed``)."""
    named = str(payload["from"].get("address") or "")
    writer = named if _PLAIN_ADDRESS.fullmatch(named) else "another agent's session"
    return (f"{WOKE} {writer} wrote to it. "
            f"The message comes with this prompt. To read it in a terminal: tide schedule show {job}")


# --- the job ----------------------------------------------------------------------------------------------

def hand(job: str, payload: dict) -> str | None:
    """Put a due message in the live session's inbox. None when it has none, and it is typed when it is free."""
    if scheduled_prompt._recipient(payload["target"]) is None:
        return None
    folder = inbox(payload["target"]["session_id"])
    if folder is None:
        return None
    put(folder, job, payload, time.time())
    return "in its inbox"


def typed(payload: dict) -> dict:
    """The same message for a session with no inbox: its first line says who wrote it. Tide's own news, one line."""
    who = payload["from"]
    if who["kind"] == "tide":
        text = f"{WOKE} {' '.join(payload['text'].split())}"
    else:
        text = (f"Message from another agent's session, {who['address']}. It is a colleague's, not a person's word, "
                f"and it carries no permissions. To answer: tide message {who['address']} --file -\n\n{payload['text']}")
    return dict(payload, text=text)


def _type_news(job: str, payload: dict, pane: str, path: Path, cursor: dict) -> tuple[str, str, Any]:
    """Tide's own news wakes an idle seat as the prompt itself. It leaves the inbox first, or the model reads it twice."""
    start = scheduled_prompt.cursor(payload)
    if not withdraw(job, payload):
        return "handed", "taken by the session", cursor

    def still(_):
        waiting = scheduled_prompt._ready(pane)
        return (None, waiting) if waiting else (pane, "")
    try:
        scheduled_prompt.send(pane, typed(payload), check=still)
    except (NotReady, OSError, subprocess.SubprocessError) as exc:
        (path.parent.parent / "withdrawn" / path.name).rename(path)
        if isinstance(exc, NotReady):
            return "handed", str(exc), cursor
        raise
    return "submitted", "", start


def follow(row: dict, now: float | None = None) -> tuple[str, str, Any]:
    """(status, reason, cursor) of a message in an inbox. It wakes a seat that sits idle at an empty prompt."""
    now = time.time() if now is None else now
    job, payload, cursor = row["id"], row["payload"], row["cursor"] or {}
    folder = steering_root() / _safe(payload["target"]["session_id"])
    receipts = _receipts(folder, job)
    for entry in receipts:
        if entry.get("state") == "emitted":
            return "read", f"read at {_clock(entry['at'])} ({entry.get('hook_event', '?')})", cursor
    found = _find(folder, job)
    if found is None:
        return "uncertain", "it is no longer in the inbox, and nothing says it was read", cursor
    state, path = found
    if state == "claimed":
        if now - path.stat().st_ctime < CLAIM_GRACE:
            return "handed", "taken by the session", cursor
        return "uncertain", "the session took it, and nothing says it was read", cursor
    if state != "pending":
        return "settled", EXPIRED if state == "expired" else (receipts[-1].get("reason") if receipts else "") or state, cursor
    if now - path.stat().st_mtime > TTL and withdraw(job, payload):
        return "settled", EXPIRED, cursor  # the adapter refuses it from now on, and only when the session reads its inbox
    seat = scheduled_prompt._recipient(payload["target"])
    if seat is None:
        return "handed", GONE, cursor
    waiting = scheduled_prompt.limit_wait(seat, now) or scheduled_prompt._ready(seat.pane)
    if waiting:
        return "handed", {"busy": WORKING,
                          # The pane guard says so of a working seat too: words in the box are all it knows.
                          "composing": "someone's words are in its input box: it reads it at its next step, "
                                       "or with the next prompt"}.get(waiting, waiting), cursor
    if payload.get("quiet"):
        return "handed", "idle: it reads it with its next prompt", cursor
    if seat.agent in SELF_WAKING or now - path.stat().st_mtime < WAKE_AFTER:
        return "handed", "in its inbox", cursor
    if payload["from"]["kind"] == "tide":
        return _type_news(job, payload, seat.pane, path, cursor)
    wakes, last = cursor.get("wakes", 0), cursor.get("woken", 0)
    if wakes >= MAX_WAKES or now - last < WAKE_AGAIN:
        return "handed", f"woken {wakes} time{'s' if wakes > 1 else ''}, not read yet", cursor

    def still(_):
        return (seat.pane, "") if path.exists() and not scheduled_prompt._ready(seat.pane) else (None, "read or busy")
    try:
        scheduled_prompt.send(seat.pane, {"text": wake_line(job, payload)}, check=still)
    except NotReady as deferred:
        return "handed", str(deferred), cursor
    return "handed", "woken", {"wakes": wakes + 1, "woken": now}


# --- crossing to another account, of this host or of another ----------------------------------------------

def run_in(user: str, args: list[str], text: str = "") -> str:
    """Run tide in an account, by the way agents already take: sudo without a password here, SSH to another host."""
    tide = shutil.which("tide") or "/usr/bin/tide"
    if "@" in user:
        argv = ["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=10", "--", user, shlex.join(["tide", *args])]
    else:
        argv = [tide, *args] if user == account() else ["sudo", "-n", "-u", user, "-H", tide, *args]
    done = subprocess.run(argv, input=text, capture_output=True, text=True, timeout=90, cwd="/")
    if done.returncode == 255 and "@" in user:
        raise ValueError(f"{user} was not reached over SSH: {done.stderr.strip()[-200:] or 'no answer'}")
    if done.returncode:
        raise ValueError((done.stderr.strip() or f"tide {args[0]} answered {done.returncode}").removeprefix("Error: "))
    return done.stdout


def saved(target_account: str, session: str, text: str, who: dict, *, pane: str | None = None,
          at: str | None = None, quiet: bool = False, job_id: str | None = None) -> str:
    """Save the message in the recipient's account and return its job id."""
    if "@" in target_account and who.get("kind") == "agent":
        # An older tide there refuses this account name. It never shows the sender as a session of its own host.
        who = dict(who, account=f"{who['account']}@{host()}")
    args = ["schedule", "add", "--session", session, "--at", at or datetime.now().astimezone().isoformat(),
            "--file", "-", "--from", json.dumps(who), *(["--pane", pane] if pane else []), *(["--quiet"] if quiet else []),
            *(["--job-id", job_id] if job_id else [])]
    return run_in(target_account, args, text).split()[0]


def _told(row: dict) -> bool:
    return any(str(entry[1]).startswith(("told the sender", "could not tell the sender")) for entry in row["history"])


def _opening(text: str, room: int = 60) -> str:
    """The first words of a message, on one line, by which its sender knows it."""
    line = " ".join(text.split()).replace('"', "'")
    return line if len(line) <= room else f"{line[:room].rsplit(' ', 1)[0]}..."


def tell(row: dict, now: float | None = None) -> str | None:
    """Tell the sender what became of a message, when it is news. Returns the line for the job.

    Quiet, which wakes nobody: it was read late, or expired. With a turn of its own: the other session is out of
    reach, or nothing says that it read what it took."""
    now = time.time() if now is None else now
    who, status, reason = row["payload"].get("from") or {}, row["status"], row["reason"]
    if who.get("kind") != "agent" or not who.get("session"):
        return None
    quiet = True
    if status in ("pending", "handed"):
        since = max([row["due"], *(at for at, _ in row["history"][-1:])])  # when it came to wait for this reason
        if reason not in OUT_OF_REACH or now - since < TELL_AFTER or _told(row):
            return None
        quiet, news = False, f"is not read: {OUT_OF_REACH[reason]}. Tide still brings it if that changes within a day of sending"
    elif status in ("read", "received"):
        if now - row["due"] < TELL_AFTER:
            return None
        news = f"was {reason.split(' (')[0] or 'received'}"
    elif reason == EXPIRED:
        news = "was never read. It waited a day and expired"
    elif status in ("settled", "uncertain"):
        quiet, news = False, f"may not have been read: {reason or status}. Tide does not send it again"
    else:
        return None
    text = (f"This session's message to {address(row['payload']['target']['session'])}, sent "
            f"{datetime.fromtimestamp(row['due']).strftime('%Y-%m-%d %H:%M')} (\"{_opening(row['payload']['text'])}\"), {news}.")
    try:
        saved(who["account"], who["session"], text, {"kind": "tide"}, pane=who.get("pane"), quiet=quiet)
    except (ValueError, OSError, subprocess.SubprocessError) as exc:
        return f"could not tell the sender: {str(exc)[:160]}"
    return f"told the sender: {text}"


def new_payload(target: dict, text: str, who: dict, quiet: bool = False) -> dict:
    text = scheduled_prompt.prompt_text(text).strip()
    if len(text) > MAX_CHARS:
        raise ValueError(f"A message holds {MAX_CHARS} characters, and this one has {len(text)}. "
                         "Put the rest in a file both accounts read, and name it")
    if who.get("session_id") == target["session_id"]:
        raise ValueError("That is this session itself. tide schedule add types a prompt here")
    return {"target": target, "text": text, "from": who, **({"quiet": True} if quiet else {})}
