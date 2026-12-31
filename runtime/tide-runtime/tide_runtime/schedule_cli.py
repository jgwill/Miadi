"""Manage one-time instructions saved by the local operator."""
import functools
import json
import os
import sqlite3
import subprocess
import time
from datetime import datetime

import click

from . import session_message
from .schedule import Schedule, due_time
from .scheduled_prompt import bind, prompt_text


def local_time(value):
    return datetime.fromtimestamp(value).astimezone().isoformat()


def checked(fn):
    @functools.wraps(fn)
    def call(*args, **kwargs):
        try:
            return fn(*args, **kwargs)
        except (ValueError, OSError, sqlite3.Error, subprocess.SubprocessError) as exc:
            raise click.ClickException(str(exc)) from exc
    return call


def worker_status(queue):
    try:
        active = time.time() - (queue.directory / "heartbeat").stat().st_mtime < 20
    except FileNotFoundError:
        active = False
    return "active" if active else "no recent scheduler heartbeat"


@click.group()
def schedule():
    """Save and manage one-time instructions. Times default to the host timezone."""


@schedule.command()
@click.option("--session", required=True)
@click.option("--pane", help="Pane ID when the named session has several agents.")
@click.option("--at", required=True)
@click.option("--file", type=click.File("r", encoding="utf-8"), default="-", show_default=True)
@click.option("--after-limit", is_flag=True,
              help="When the seat shows Claude Code's usage-limit dialog, wait until the limit has reset, "
                   "close the dialog (Esc), then deliver.")
@click.option("--from", "sent_by", hidden=True, help="The sending session, as JSON. Set by `tide message`.")
@click.option("--quiet", is_flag=True, hidden=True, help="A message that wakes no idle seat.")
@click.option("--job-id", type=click.UUID, hidden=True, help="Idempotent job ID for Tide notices.")
@checked
def add(session, pane, at, file, after_limit, sent_by, quiet, job_id):
    """Authorize the saved prompt for unattended delivery.

    It is typed as saved, and the agent reads it as a prompt. To write to another agent's session as this
    session, use `tide message`: it reaches a busy session in the same turn, and says who wrote it."""
    due = due_time(at)
    target = bind(session, pane)
    queue = Schedule()
    if sent_by:
        who = session_message.check_sender(json.loads(sent_by))
        if job_id and who["kind"] != "tide":
            raise ValueError("Only Tide can name a notice job")
        payload = session_message.new_payload(target, file.read(), who, quiet)
        job = queue.add(session_message.KIND, payload, due, job_id=job_id.hex if job_id else None)
        click.echo(f"{job}  {session}  {local_time(due)}  worker: {worker_status(queue)}")
        return
    if job_id:
        raise ValueError("Only Tide can name a notice job")
    payload = {"target": target, "text": prompt_text(file.read())}
    if after_limit:
        payload["after_limit"] = True
    job = queue.add("deliver_prompt", payload, due)
    click.echo(f"{job}  {session}  {local_time(due)}  worker: {worker_status(queue)}")


@schedule.command("list")
@click.option("--all", "all_jobs", is_flag=True, help="Include completed and cancelled jobs.")
@checked
def list_jobs(all_jobs):
    for job in Schedule().list(all_jobs):
        due = local_time(job["due"])
        late = "overdue " if job["status"] == "pending" and job["due"] < time.time() else ""
        session = job["payload"]["target"]["session"]
        click.echo(f"{job['id']}  {due}  {session}  {late}{job['status']}  {job['reason']}")


@schedule.command()
@click.argument("job")
@checked
def show(job):
    item = Schedule().show(job)
    item["local_due"] = local_time(item["due"])
    click.echo(json.dumps(item, ensure_ascii=False, indent=2))


@schedule.command()
@click.argument("job")
@click.option("--at")
@click.option("--session")
@click.option("--pane")
@click.option("--file", type=click.File("r", encoding="utf-8"))
@checked
def edit(job, at, session, pane, file):
    queue = Schedule()
    item = queue.show(job)
    payload = item["payload"]
    if session or pane:
        payload["target"] = bind(session or payload["target"]["session"], pane)
    if file:
        payload["text"] = prompt_text(file.read())
    queue.change(job, "edit", payload=payload, due=due_time(at) if at else None,
                 revision=item["revision"])
    click.echo(f"Updated {job}")


@schedule.command()
@click.argument("job")
@checked
def cancel(job):
    Schedule().change(job, "cancel")
    click.echo(f"Cancelled {job}")


@schedule.command()
@click.argument("job")
@checked
def delete(job):
    status = Schedule().change(job, "delete")
    click.echo(f"Deleted {job} (previous state: {status})")


@click.command()
@click.argument("to")
@click.option("--file", type=click.File("r", encoding="utf-8"), default="-", show_default=True)
@click.option("--pane", help="Pane ID when the named session has several agents.")
@click.option("--at", help="Later, in the host's timezone. Now when absent.")
@click.option("--wait", type=click.IntRange(0, 600), default=30, show_default=True,
              help="Seconds to wait for the session to read it, before answering why it still waits.")
@checked
def message(to, file, pane, at, wait):
    """Send a message from this agent's session to another agent's session, on this host or on one it steers.

    TO is miadi-tmux://<account>@<host>:<tmux session>, or a tmux session of this account. The other agent
    reads it at its next step, even in the middle of a turn, as a message from this session and not from a
    person. This command answers when it was read, or why it still waits. Then tide keeps it, and this session
    hears of it again only when there is news: with its next prompt when it was read later, in a turn of its own
    when no agent runs there any more. Follow it with `tide schedule show <job>` in the account that runs TO.

    An account of another host is reached over SSH when MIADI_TIDE_SSH_ACCOUNTS names it (account@host) and
    MIADI_TIDE_SSH_OBSERVE does not. Its tide must be 0.9.141 or later."""
    who = session_message.sender()
    user, session = session_message.parse_address(to)
    text = prompt_text(file.read())
    if at:
        due_time(at)
    job = session_message.saved(user, session, text, who, pane=pane, at=at)
    until = time.time() + (0 if at else wait)
    while True:
        item = json.loads(session_message.run_in(user, ["schedule", "show", job]))
        if at or item["status"] not in ("pending", "handed", "dispatching", "submitted") or time.time() >= until:
            break
        time.sleep(2)
    state = "saved for " + item["local_due"] if at else item["reason"] or item["status"]
    click.echo(f"{job}  {session_message.address(session, user)}  {state}")


def doctor_schedule(report):
    try:
        queue = Schedule()
        report.add("schedule_queue", "ok", str(queue.path))
        worker = worker_status(queue)
        report.add("schedule_worker", "ok" if worker == "active" else "warn", worker, required=False)
    except (OSError, sqlite3.Error) as exc:
        report.add("schedule_queue", "fail", str(exc))
    checks = [
        (["systemctl", "--user", "is-enabled", name], "enabled")
        for name in ("tide-runtime.service", "tmux-server.service", "tmux-save.timer", "tmux-server-watch.timer")
    ]
    checks.append((["loginctl", "show-user", str(os.getuid()), "-p", "Linger", "--value"], "yes"))
    missing = []
    for argv, expected in checks:
        try:
            result = subprocess.run(argv, capture_output=True, text=True, timeout=2)
            if result.returncode == 0 and result.stdout.strip() == expected:
                continue
        except (OSError, subprocess.SubprocessError):
            pass
        missing.append(argv[-1] if argv[0] == "systemctl" else "user linger")
    report.add("schedule_boot", "warn" if missing else "ok",
               "check " + ", ".join(missing) if missing else "restore units and linger enabled",
               required=False)
