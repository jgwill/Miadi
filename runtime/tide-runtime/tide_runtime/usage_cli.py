"""`tide usage`: the agent subscriptions of this account, and the seats that go on at a reset (jgwill/Miadi#850)."""
from __future__ import annotations

import json
import time
from datetime import datetime

import click

from . import limit_watch, subscriptions
from .schedule import Schedule


def _when(text: str | None) -> str:
    if not text:
        return "?"
    at = datetime.fromisoformat(text).astimezone()
    return at.strftime("%H:%M" if at.timestamp() - time.time() < 20 * 3600 else "%a %b %d, %H:%M")


def lines(data: dict) -> list[str]:
    account = data.get("account") or {}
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
@click.pass_context
def usage(ctx, as_json, refresh):
    """Which agent subscriptions this account is signed in with, how much is used, and when each resets.

    Claude Code and Codex answer for themselves, with no model turn. The daemon asks every quarter hour."""
    if ctx.invoked_subcommand:
        return
    data = subscriptions.refresh(force=refresh)
    click.echo(json.dumps(data, ensure_ascii=False, indent=2) if as_json else "\n".join(lines(data)))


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
