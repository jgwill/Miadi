"""`tide usage`: the agent subscriptions of this account, and the seats that go on at a reset (jgwill/Miadi#850)."""
from __future__ import annotations

import json
import time
from datetime import datetime

import click

from . import limit_watch, subscriptions, usage_notices
from .schedule import Schedule, due_time
from .schedule_cli import checked
from .account import local_account


def _when(text: str | None) -> str:
    if not text:
        return "?"
    at = datetime.fromisoformat(text).astimezone()
    return at.strftime("%H:%M" if at.timestamp() - time.time() < 20 * 3600 else "%a %b %d, %H:%M")


def lines(data: dict) -> list[str]:
    account = data.get("account") or {}
    if data.get("error"):
        return [f"{account.get('user', '?')}@{account.get('host', '?')}: {data['error']}"]
    out = [f"{account.get('user', '?')}@{account.get('host', '?')}, looked at {_when(data.get('looked_at'))}"]
    for item in data.get("subscriptions", []):
        head = f"  {item['title']:<12} "
        if item["state"] == "signed-out":
            out.append(f"{head}not signed in: run `{item['connect']}` in this account")
            continue
        windows = "   ".join(f"{w['name']} {w['used_percent']:g}% used"
                             + (f", resets {_when(w['resets_at'])}" if w.get("resets_at") else "")
                             for w in item.get("windows") or []) or "no use reported"
        stale = f"   (as of {_when(item.get('observed_at'))}: it did not answer, {item['error']})" if item.get("error") else ""
        out.append(f"{head}{item.get('plan') or item['state']:<8} {windows}{stale}")
    if len(out) == 1:
        out.append("  no Claude Code or Codex in this account")
    return out


@click.group(invoke_without_command=True)
@click.option("--json", "as_json", is_flag=True, help="The stored answer as JSON.")
@click.option("--refresh", is_flag=True, help="Ask the programs now, whatever the age of the stored answer.")
@click.option("--account", "accounts", multiple=True, help="Read this local Unix account's usage. Repeat to compare accounts.")
@click.pass_context
def usage(ctx, as_json, refresh, accounts):
    """Which agent subscriptions this account is signed in with, how much is used, and when each resets.

    Claude Code and Codex answer for themselves, with no model turn. The daemon asks every quarter hour,
    or every five minutes when a five-hour window is above 70%."""
    if ctx.invoked_subcommand:
        return
    if not accounts:
        data = subscriptions.refresh(force=refresh)
        click.echo(json.dumps(data, ensure_ascii=False, indent=2) if as_json else "\n".join(lines(data)))
        return
    user = (local_account() or {}).get("user")
    readings = [subscriptions.refresh(force=refresh) if name == user else subscriptions.read_account(name)
                for name in dict.fromkeys(accounts)]
    click.echo(json.dumps({"accounts": readings}, ensure_ascii=False, indent=2) if as_json
               else "\n".join(line for reading in readings for line in lines(reading)))


@usage.group(invoke_without_command=True)
@click.option("--to", help="Recipient: miadi-tmux://account@host:session, or a local session name.")
@click.option("--at", "marks", default=",".join(str(mark) for mark in usage_notices.DEFAULT_MARKS),
              show_default=True, help="Comma-separated percentage marks.")
@click.option("--for-hours", type=click.FloatRange(min=0, min_open=True),
              default=usage_notices.DEFAULT_LIFETIME / 3600, show_default=True,
              help="Lifetime of the subscription in hours.")
@click.option("--until", help="Explicit expiry as an ISO date/time with UTC offset.")
@click.pass_context
@checked
def notify(ctx, to, marks, for_hours, until):
    """Ask this account's Tide to send usage mark, reset and stale-reading notices."""
    if ctx.invoked_subcommand:
        return
    if not to:
        raise click.UsageError("Supply --to or use notify list")
    now = time.time()
    watch = usage_notices.subscribe(to, [float(mark) for mark in marks.split(",")],
                                    due_time(until) if until else now + for_hours * 3600, now)
    click.echo(f"Watching {to} at {', '.join(f'{mark:g}%' for mark in watch['marks'])}"
               f" until {subscriptions._iso(watch['expires'])}")


@notify.command("list")
@checked
def list_notices():
    """List active subscriptions in this account."""
    for target, watch in usage_notices.list_watches().items():
        marks = ",".join(f"{mark:g}" for mark in watch["marks"])
        click.echo(f"{target}  {marks}%  until {subscriptions._iso(watch['expires'])}")


@notify.command("remove")
@click.option("--to", required=True)
@checked
def remove_notice(to):
    """Remove the subscription to this session."""
    click.echo("Removed" if usage_notices.remove(to) else "No such subscription")


@usage.command("continue")
@click.argument("switch", type=click.Choice(["on", "off", "status"]), default="status")
@click.option("--session", help="For this tmux session only.")
def continue_(switch, session):
    """Whether tide continues the seats the usage limit stopped, once it has reset and Claude Code did not."""
    settings = limit_watch.load_settings() if switch == "status" else limit_watch.switch(switch == "on", session)
    click.echo("on" if settings["on"] else "off")
    if settings["off"]:
        click.echo("off for: " + ", ".join(settings["off"]))
    for job in Schedule().list():
        if job["kind"] == "continue_after_limit":
            click.echo(f"{job['payload']['target']['session']}  {job['status']}  {job['reason']}")
