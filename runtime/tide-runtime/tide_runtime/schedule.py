"""Durable one-time actions. The local user authorizes one payload by saving it."""
from __future__ import annotations

import fcntl
import json
import subprocess
import sqlite3
import time
import uuid
from contextlib import closing, contextmanager
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Callable, Any

from . import scheduled_prompt, session_message
from .paths import get_config_dir


@dataclass(frozen=True)
class Action:
    prepare: Callable[[dict], tuple[str | None, str]]
    send: Callable[[str, dict], None]
    cursor: Callable[[dict], Any]
    received: Callable[[dict, Any], bool]


ACTIONS: dict[str, Action] = {
    "deliver_prompt": Action(scheduled_prompt.prepare, scheduled_prompt.send,
                             scheduled_prompt.cursor, scheduled_prompt.received),
    # Written by `tide agents restore` for each seat it briefed (jgwill/Miadi#1207): it types only when the
    # usage limit stopped that seat after the restore, and ends "settled" otherwise.
    "continue_after_limit": Action(scheduled_prompt.prepare_continue, scheduled_prompt.send_continue,
                                   scheduled_prompt.cursor, scheduled_prompt.received),
    # `tide message` (jgwill/Miadi#942): the recipient's inbox takes it, and these type it where there is none.
    session_message.KIND: Action(
        scheduled_prompt.prepare,
        lambda pane, payload: scheduled_prompt.send(pane, session_message.typed(payload)),
        scheduled_prompt.cursor,
        lambda payload, start: scheduled_prompt.received(session_message.typed(payload), start)),
}
OPEN = ("pending", "handed", "dispatching", "uncertain")


def due_time(text: str) -> float:
    dt = datetime.fromisoformat(text)
    if dt.tzinfo:
        return dt.timestamp()
    choices = {dt.replace(fold=fold).timestamp() for fold in (0, 1)}
    if len(choices) != 1 or datetime.fromtimestamp(next(iter(choices))) != dt:
        raise ValueError("Local time is ambiguous or does not exist. Supply an explicit UTC offset.")
    return choices.pop()


class Schedule:
    def __init__(self, root: Path | None = None):
        self.directory = (root or get_config_dir()) / "schedule"
        self.directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.path = self.directory / "queue.db"
        with self.transaction() as db:
            db.execute("""CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY, kind TEXT NOT NULL, payload TEXT NOT NULL, due REAL NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending', reason TEXT NOT NULL DEFAULT '',
                revision INTEGER NOT NULL DEFAULT 1, cursor TEXT, history TEXT NOT NULL DEFAULT '[]')""")

    @contextmanager
    def transaction(self):
        with closing(sqlite3.connect(self.path, timeout=10)) as db:
            db.row_factory = sqlite3.Row
            with db:
                db.execute("BEGIN IMMEDIATE")
                yield db

    def add(self, kind, payload, due, *, job_id=None):
        if kind not in ACTIONS:
            raise ValueError("Unknown schedule action")
        job = job_id or uuid.uuid4().hex
        with self.transaction() as db:
            if job_id:
                existing = db.execute("SELECT kind,payload FROM jobs WHERE id=?", (job,)).fetchone()
                if existing:
                    if existing["kind"] != kind or json.loads(existing["payload"]) != payload:
                        raise ValueError("Schedule ID already belongs to another instruction")
                    return job
            db.execute("INSERT INTO jobs(id,kind,payload,due,history) VALUES(?,?,?,?,?)",
                       (job, kind, json.dumps(payload), due, json.dumps([[time.time(), "scheduled"]])))
        return job

    def list(self, all_jobs=False):
        where = "" if all_jobs else f"WHERE status IN {OPEN}"
        with self.transaction() as db:
            return [self.decode(r) for r in db.execute(f"SELECT * FROM jobs {where} ORDER BY due,id")]

    @staticmethod
    def decode(row):
        result = dict(row)
        for key in ("payload", "history", "cursor"):
            result[key] = json.loads(result[key]) if result[key] else None
        return result

    def show(self, job):
        with self.transaction() as db:
            row = db.execute("SELECT * FROM jobs WHERE id=?", (job,)).fetchone()
        if row is None:
            raise ValueError("Unknown schedule ID")
        return self.decode(row)

    def change(self, job, operation, *, payload=None, due=None, revision=None):
        with self.transaction() as db:
            row = db.execute("SELECT * FROM jobs WHERE id=?", (job,)).fetchone()
            if not row:
                raise ValueError("Unknown schedule ID")
            if revision is not None and row["revision"] != revision:
                raise ValueError("Schedule changed during edit")
            handed = row["status"] == "handed" and operation in ("cancel", "delete")
            if handed and not session_message.withdraw(job, json.loads(row["payload"])):
                raise ValueError("The session has already taken this message")
            if operation == "delete" and row["status"] != "dispatching":
                db.execute("DELETE FROM jobs WHERE id=?", (job,))
                return row["status"]
            if operation not in ("edit", "cancel") or row["status"] != "pending" and not handed:
                raise ValueError(f"Cannot {operation} a {row['status']} instruction")
            history = json.loads(row["history"]) + [[time.time(), operation]]
            db.execute("""UPDATE jobs SET payload=?, due=?, revision=revision+1, reason='',
                          status=?, history=? WHERE id=?""",
                       (json.dumps(payload) if payload is not None else row["payload"],
                        due if due is not None else row["due"], "cancelled" if operation == "cancel"
                        else "pending", json.dumps(history), job))

    def transition(self, row, status, reason="", cursor=None):
        history = row["history"] + [[time.time(), reason or status]]
        with self.transaction() as db:
            return db.execute("""UPDATE jobs SET status=?,reason=?,cursor=?,history=?
                WHERE id=? AND revision=? AND status=?""",
                (status, reason, json.dumps(cursor), json.dumps(history), row["id"],
                 row["revision"], row["status"])).rowcount == 1

    def note(self, job, text):
        """One line in the job's history. Its status and reason stay."""
        with self.transaction() as db:
            row = db.execute("SELECT history FROM jobs WHERE id=?", (job,)).fetchone()
            if row:
                db.execute("UPDATE jobs SET history=? WHERE id=?",
                           (json.dumps(json.loads(row["history"]) + [[time.time(), text]]), job))

    def tick(self):
        # A process death releases flock. A committed dispatching marker precedes
        # terminal I/O, so recovery can never type twice after an ambiguous exit.
        with (self.directory / "worker.lock").open("a") as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                return
            with self.transaction() as db:
                rows = db.execute("""SELECT * FROM jobs WHERE
                    (status='pending' AND due<=?) OR status IN ('handed','submitted','dispatching')
                    ORDER BY due,id""", (time.time(),)).fetchall()
            for raw in rows:
                row = self.decode(raw)
                try:
                    self.dispatch(row)
                except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as exc:
                    current = self.show(row["id"])
                    if current["status"] == "dispatching":
                        self.transition(current, "uncertain", type(exc).__name__, current["cursor"])
                    elif current["status"] in ("pending", "handed") and current["reason"] != type(exc).__name__:
                        self.transition(current, current["status"], type(exc).__name__, current["cursor"])
                if row["kind"] == session_message.KIND:
                    self.tell_sender(row["id"])
            (self.directory / "heartbeat").touch()

    def tell_sender(self, job):
        try:
            current = self.show(job)
        except ValueError:
            return  # deleted meanwhile
        line = session_message.tell(current)
        if line:
            self.note(job, line)

    def dispatch(self, row):
        action = ACTIONS[row["kind"]]
        payload = row["payload"]
        if row["status"] == "handed":
            status, reason, cursor = session_message.follow(row)
            if (status, reason, cursor or None) != ("handed", row["reason"], row["cursor"] or None):
                self.transition(row, status, reason, cursor)
            return
        if row["kind"] == session_message.KIND and row["status"] == "pending":
            if payload.get("quiet") and payload["target"]["agent"] in session_message.SELF_WAKING:
                self.transition(row, "settled", "its agent starts a turn for any line, and this one is not worth one")
                return
            where = session_message.hand(row["id"], payload)
            if where:
                # Cancelled in this instant: the envelope goes back too.
                if not self.transition(row, "handed", where):
                    session_message.withdraw(row["id"], payload)
                return
            if payload.get("quiet"):
                self.transition(row, "settled", "its session has no inbox, and this line wakes nobody")
                return
        if row["status"] == "dispatching":
            self.transition(row, "uncertain", "worker interrupted during submission", row["cursor"])
        elif row["status"] == "submitted":
            if action.received(payload, row["cursor"]):
                self.transition(row, "received", cursor=row["cursor"])
        else:
            try:
                destination, reason = action.prepare(payload)
            except scheduled_prompt.Settled as settled:
                self.transition(row, "settled", str(settled))
                return
            if destination is None:
                if reason != row["reason"]:
                    self.transition(row, "pending", reason)
                return
            cursor = action.cursor(payload)
            if self.transition(row, "dispatching", cursor=cursor):
                try:
                    action.send(destination, payload)
                except scheduled_prompt.NotReady as deferred:
                    self.transition(self.show(row["id"]), "pending", str(deferred))
                    return
                self.transition(self.show(row["id"]), "submitted", cursor=cursor)
