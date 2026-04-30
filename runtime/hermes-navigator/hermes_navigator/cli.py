# Ref: jgwill/Miadi#265
"""
hnavig — Hermes Navigator CLI.

Commands:
  detect   — detect universe for current dir or a specific pane/cwd
  focus    — list or switch to a universe's terminal group
  context  — show environment context snapshot
  session  — manage named sessions (create, resume, list, archive)
  mode     — get or set operating mode (observer/controller)
  daemon   — start background daemon
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
from pathlib import Path

import click
from rich.console import Console
from rich.table import Table
from rich import print as rprint

from hermes_navigator.audit import AuditLogger
from hermes_navigator.config import load_config, save_config, NavigatorConfig
from hermes_navigator.context_engine import ContextEngine
from hermes_navigator.daemon import NavigatorDaemon, query_daemon
from hermes_navigator.focus import UniverseFocus
from hermes_navigator.models import NavigatorMode, ProposedAction
from hermes_navigator.session_store import SessionStore
from hermes_navigator.universe_detector import UniverseDetector

console = Console()

_MAX_COMMAND_DISPLAY_LENGTH = 50


def _get_detector(cfg: NavigatorConfig) -> UniverseDetector:
    return UniverseDetector(cfg.universes_config_path)


def _get_engine(cfg: NavigatorConfig, detector: UniverseDetector) -> ContextEngine:
    return ContextEngine(detector, cfg.context_log_path.parent)


# ---------------------------------------------------------------------------
# Root group
# ---------------------------------------------------------------------------


@click.group()
@click.pass_context
def main(ctx: click.Context) -> None:
    """hnavig — Hermes Navigator: multiverse context management."""
    ctx.ensure_object(dict)
    ctx.obj["config"] = load_config()


# ---------------------------------------------------------------------------
# detect
# ---------------------------------------------------------------------------


@main.command()
@click.option("--pane", default=None, help="tmux pane ID (e.g. %42)")
@click.option("--cwd", default=None, help="Working directory to test")
@click.option("--all-panes", "all_panes", is_flag=True, default=False,
              help="Detect universe for all panes in all tmux sessions")
@click.option("--format", "fmt", default="table", type=click.Choice(["table", "json"]))
@click.pass_context
def detect(ctx: click.Context, pane: str | None, cwd: str | None,
           all_panes: bool, fmt: str) -> None:
    """Detect which universe a terminal or path belongs to."""
    cfg: NavigatorConfig = ctx.obj["config"]
    detector = _get_detector(cfg)

    if not detector.universes:
        console.print(
            f"[yellow]No universes configured.[/yellow] "
            f"Create [bold]~/.hermes/universes.yml[/bold] — "
            f"see [bold]runtime/hermes-navigator/examples/universes.yml[/bold]"
        )
        sys.exit(1)

    if all_panes:
        results = detector.detect_all_panes()
        if fmt == "json":
            data = [
                {
                    "pane_id": pid,
                    "universe_id": m.universe_id if m else None,
                    "confidence": m.confidence if m else 0,
                    "signal_type": m.signal_type if m else None,
                }
                for pid, m in results
            ]
            click.echo(json.dumps(data, indent=2))
        else:
            table = Table(title="All Panes — Universe Detection")
            table.add_column("Pane", style="dim")
            table.add_column("Universe", style="bold cyan")
            table.add_column("Confidence", justify="right")
            table.add_column("Signal")
            for pid, m in results:
                if m:
                    table.add_row(pid, m.universe_id, str(m.confidence), m.signal_type)
                else:
                    table.add_row(pid, "[dim]unknown[/dim]", "—", "—")
            console.print(table)
        return

    effective_cwd = cwd or os.getcwd()
    match = detector.detect(cwd=effective_cwd, tmux_pane=pane)

    if fmt == "json":
        if match:
            click.echo(json.dumps({
                "universe_id": match.universe_id,
                "confidence": match.confidence,
                "signal_type": match.signal_type,
                "source_detail": match.source_detail,
            }, indent=2))
        else:
            click.echo(json.dumps(None))
        return

    if match:
        console.print(
            f"[bold cyan]{match.universe_id}[/bold cyan] "
            f"[dim]confidence={match.confidence} signal={match.signal_type}[/dim]"
        )
        console.print(f"  [dim]{match.source_detail}[/dim]")
    else:
        console.print("[yellow]No universe detected[/yellow] for "
                      f"[bold]{effective_cwd}[/bold]")


# ---------------------------------------------------------------------------
# focus
# ---------------------------------------------------------------------------


@main.command()
@click.argument("universe")
@click.pass_context
def focus(ctx: click.Context, universe: str) -> None:
    """List or switch to a universe's terminal group (R4)."""
    cfg: NavigatorConfig = ctx.obj["config"]
    detector = _get_detector(cfg)
    engine = _get_engine(cfg, detector)
    focus_op = UniverseFocus(detector, engine)

    result = focus_op.focus_universe(universe, cfg.mode)

    if result.action_taken == "no_terminals":
        console.print(f"[yellow]No terminals detected[/yellow] for universe "
                      f"[bold cyan]{result.universe}[/bold cyan]")
        console.print(
            "[dim]Run `hnavig daemon` first so Navigator can collect a fresh "
            "context snapshot, then try `hnavig focus` again.[/dim]"
        )
        return

    if result.action_taken == "listed":
        table = Table(title=f"Universe: {result.universe}")
        table.add_column("Pane", style="dim")
        table.add_column("CWD", style="bold")
        table.add_column("PID", justify="right", style="dim")
        table.add_column("Active")
        for t in result.terminals_found:
            active_mark = "●" if t.is_active else " "
            table.add_row(t.tmux_pane, t.cwd, str(t.pid), active_mark)
        console.print(table)
    elif result.action_taken == "proposed" and result.approval_required:
        # Active-controller: show proposed action and require explicit confirmation
        target_pane = result.proposed_target_pane
        console.print(
            f"[bold]Proposed:[/bold] switch tmux to pane [cyan]{target_pane}[/cyan] "
            f"in universe [bold cyan]{result.universe}[/bold cyan]"
        )
        if click.confirm("Approve?", default=False):
            success = focus_op._switch_to_pane(target_pane)  # type: ignore[arg-type]
            if success:
                console.print(f"[green]✓[/green] Switched to [bold cyan]{result.universe}[/bold cyan]")
            else:
                console.print("[red]Switch failed[/red] — check tmux pane ID")
        else:
            console.print("[dim]Rejected.[/dim]")
        return
    elif result.action_taken == "switched":
        console.print(f"[green]✓[/green] Switched to [bold cyan]{result.universe}[/bold cyan] "
                      f"({len(result.terminals_found)} terminals)")
    else:
        console.print(f"[yellow]Could not switch[/yellow] — {result.action_taken}")

    if cfg.mode == NavigatorMode.OBSERVER and result.terminals_found:
        console.print(
            f"[dim]Run `hnavig mode controller` to enable tmux switching.[/dim]"
        )


# ---------------------------------------------------------------------------
# context
# ---------------------------------------------------------------------------


@main.command()
@click.option("--universe", default=None, help="Filter by universe name")
@click.option("--since", default=None,
              help="Filter to activity since a relative time (e.g. 30m, 2h, 1d)")
@click.option("--format", "fmt", default="table", type=click.Choice(["json", "table", "summary"]))
@click.pass_context
def context(ctx: click.Context, universe: str | None, since: str | None, fmt: str) -> None:
    """Show environment context snapshot (R2)."""
    cfg: NavigatorConfig = ctx.obj["config"]
    detector = _get_detector(cfg)
    engine = _get_engine(cfg, detector)

    snapshot = engine.get_context(universe_id=universe, since=since)

    if fmt == "json":
        click.echo(json.dumps(snapshot.to_dict(), indent=2))
        return

    if fmt == "summary":
        console.print(f"[bold]Context Snapshot[/bold] — {snapshot.timestamp}")
        for u, count in snapshot.universe_summary.items():
            console.print(f"  [cyan]{u}[/cyan]: {count} terminal(s)")
        return

    # Table view
    title = f"Context Snapshot — {snapshot.timestamp}"
    if universe:
        title += f" (universe: {universe})"
    table = Table(title=title)
    table.add_column("Pane", style="dim")
    table.add_column("Universe", style="bold cyan")
    table.add_column("Conf", justify="right")
    table.add_column("CWD")
    table.add_column("Recent Command", style="dim")

    for t in snapshot.terminals:
        last_cmd = t.recent_commands[-1] if t.recent_commands else ""
        table.add_row(
            t.tmux_pane,
            t.universe_id or "[dim]unknown[/dim]",
            str(t.universe_confidence),
            t.cwd,
            last_cmd[:_MAX_COMMAND_DISPLAY_LENGTH],
        )

    console.print(table)
    if not snapshot.terminals:
        console.print("[dim]No terminal data. Run `hnavig daemon` to collect context.[/dim]")


# ---------------------------------------------------------------------------
# session group
# ---------------------------------------------------------------------------


@main.group()
def session() -> None:
    """Manage named sessions (R7)."""


@session.command("create")
@click.argument("name")
@click.pass_context
def session_create(ctx: click.Context, name: str) -> None:
    """Create a named session."""
    cfg: NavigatorConfig = ctx.obj["config"]
    store = SessionStore(cfg.session_db_path)

    async def _run() -> None:
        try:
            s = await store.create_session(name)
            console.print(f"[green]✓[/green] Session created: [bold]{s.name}[/bold] "
                          f"[dim]({s.session_id[:8]})[/dim]")
        except ValueError as exc:
            console.print(f"[red]Error:[/red] {exc}")
            sys.exit(1)

    asyncio.run(_run())


@session.command("resume")
@click.argument("name")
@click.option("--channel", default="desktop", help="Channel identifier")
@click.option("--format", "fmt", default="table", type=click.Choice(["json", "table"]))
@click.pass_context
def session_resume(ctx: click.Context, name: str, channel: str, fmt: str) -> None:
    """Resume a named session."""
    cfg: NavigatorConfig = ctx.obj["config"]
    store = SessionStore(cfg.session_db_path)

    async def _run() -> None:
        s = await store.resume_session(name, channel=channel)
        if not s:
            console.print(f"[yellow]Session not found:[/yellow] {name!r}")
            sys.exit(1)

        if fmt == "json":
            click.echo(json.dumps({
                "session_id": s.session_id,
                "name": s.name,
                "created_at": s.created_at,
                "last_active": s.last_active,
                "channel_history": s.channel_history,
                "context_refs": s.context_refs,
                "continuation": s.continuation,
            }, indent=2))
            return

        console.print(f"[green]✓ Resumed:[/green] [bold]{s.name}[/bold]")
        console.print(f"  Created:     {s.created_at}")
        console.print(f"  Last active: {s.last_active}")
        console.print(f"  Channels:    {' → '.join(s.channel_history[-5:])}")
        if s.continuation:
            console.print(f"  Continuation: {json.dumps(s.continuation, indent=4)}")

    asyncio.run(_run())


@session.command("list")
@click.option("--archived", is_flag=True, default=False, help="Include archived sessions")
@click.pass_context
def session_list(ctx: click.Context, archived: bool) -> None:
    """List named sessions."""
    cfg: NavigatorConfig = ctx.obj["config"]
    store = SessionStore(cfg.session_db_path)

    async def _run() -> None:
        sessions = await store.list_sessions(include_archived=archived)
        if not sessions:
            console.print("[dim]No sessions found.[/dim]")
            return

        table = Table(title="Named Sessions")
        table.add_column("Name", style="bold")
        table.add_column("Status")
        table.add_column("Created")
        table.add_column("Last Active")
        table.add_column("ID (short)", style="dim")

        for s in sessions:
            status_style = "green" if s.status == "active" else "dim"
            table.add_row(
                s.name,
                f"[{status_style}]{s.status}[/{status_style}]",
                s.created_at[:10],
                s.last_active[:16],
                s.session_id[:8],
            )
        console.print(table)

    asyncio.run(_run())


@session.command("show")
@click.argument("name")
@click.option("--format", "fmt", default="table", type=click.Choice(["json", "table"]))
@click.pass_context
def session_show(ctx: click.Context, name: str, fmt: str) -> None:
    """Show session details without marking it as resumed (read-only)."""
    cfg: NavigatorConfig = ctx.obj["config"]
    store = SessionStore(cfg.session_db_path)

    async def _run() -> None:
        s = await store.get_session(name)
        if not s:
            console.print(f"[yellow]Session not found:[/yellow] {name!r}")
            sys.exit(1)

        if fmt == "json":
            click.echo(json.dumps({
                "session_id": s.session_id,
                "name": s.name,
                "created_at": s.created_at,
                "last_active": s.last_active,
                "status": s.status,
                "channel_history": s.channel_history,
                "context_refs": s.context_refs,
                "continuation": s.continuation,
            }, indent=2))
            return

        console.print(f"[bold]{s.name}[/bold] [dim]({s.session_id[:8]})[/dim]")
        console.print(f"  Status:      {s.status}")
        console.print(f"  Created:     {s.created_at}")
        console.print(f"  Last active: {s.last_active}")
        console.print(f"  Channels:    {' → '.join(s.channel_history[-5:]) or '[none]'}")
        console.print(f"  Context refs: {len(s.context_refs)}")
        if s.continuation:
            console.print(f"  Continuation: {json.dumps(s.continuation, indent=4)}")

    asyncio.run(_run())


@session.command("archive")
@click.argument("name")
@click.pass_context
def session_archive(ctx: click.Context, name: str) -> None:
    """Archive a named session."""
    cfg: NavigatorConfig = ctx.obj["config"]
    store = SessionStore(cfg.session_db_path)

    async def _run() -> None:
        s = await store.resume_session(name)
        if not s:
            console.print(f"[yellow]Session not found:[/yellow] {name!r}")
            sys.exit(1)
        await store.archive_session(s.session_id)
        console.print(f"[dim]Archived:[/dim] {name}")

    asyncio.run(_run())


# ---------------------------------------------------------------------------
# mode
# ---------------------------------------------------------------------------


@main.command()
@click.argument("new_mode", required=False,
                type=click.Choice(["observer", "controller"]))
@click.option("--ttl", default=None, type=int,
              help="Controller TTL in minutes (overrides config default). 0 = no expiry.")
@click.pass_context
def mode(ctx: click.Context, new_mode: str | None, ttl: int | None) -> None:
    """Get or set operating mode (observer / controller).

    Enabling controller mode requires human confirmation.
    Agents cannot enable active-controller mode.
    """
    cfg: NavigatorConfig = ctx.obj["config"]

    if new_mode is None:
        console.print(f"Current mode: [bold]{cfg.mode.value}[/bold]")
        if cfg.mode == NavigatorMode.ACTIVE_CONTROLLER and cfg.controller_ttl_minutes:
            console.print(
                f"[dim]Controller TTL: {cfg.controller_ttl_minutes}m "
                f"(enabled at: {cfg.controller_enabled_at or 'unknown'})[/dim]"
            )
        return

    requested = NavigatorMode(new_mode)
    audit = AuditLogger()

    if requested == NavigatorMode.ACTIVE_CONTROLLER:
        if cfg.mode == NavigatorMode.ACTIVE_CONTROLLER:
            console.print("[dim]Already in controller mode.[/dim]")
            return
        # Require human confirmation before enabling controller mode
        console.print(
            "[yellow]⚠[/yellow]  Active controller mode allows tmux actions after approval.\n"
            "   Agents and skill calls cannot enable this — only the local user.\n"
        )
        if not click.confirm("Enable active-controller mode?", default=False):
            console.print("[dim]Cancelled.[/dim]")
            return

        effective_ttl = ttl if ttl is not None else cfg.controller_ttl_minutes
        from datetime import datetime, timezone
        cfg.mode = NavigatorMode.ACTIVE_CONTROLLER
        cfg.controller_ttl_minutes = effective_ttl
        cfg.controller_enabled_at = datetime.now(timezone.utc).isoformat()
        save_config(cfg)
        audit.log_mode_enabled(via="cli", ttl_minutes=effective_ttl if effective_ttl else None)
        console.print(
            f"[green]✓[/green] Mode set to [bold]{cfg.mode.value}[/bold]"
            + (f" (TTL: {effective_ttl}m)" if effective_ttl else " (no TTL)")
        )
        console.print(
            "[yellow]⚠[/yellow]  Active controller mode enabled — "
            "tmux actions will execute after approval."
        )
    else:
        was_controller = cfg.mode == NavigatorMode.ACTIVE_CONTROLLER
        cfg.mode = NavigatorMode.OBSERVER
        cfg.controller_enabled_at = ""
        save_config(cfg)
        if was_controller:
            audit.log_mode_disabled(via="cli", reason="explicit")
        console.print(f"[green]✓[/green] Mode set to [bold]{cfg.mode.value}[/bold]")


# ---------------------------------------------------------------------------
# daemon
# ---------------------------------------------------------------------------


@main.command()
@click.option("--interval", default=5.0, show_default=True,
              help="Polling interval in seconds")
@click.pass_context
def daemon(ctx: click.Context, interval: float) -> None:
    """Start the background context collection daemon."""
    cfg: NavigatorConfig = ctx.obj["config"]
    console.print(
        f"[bold green]Hermes Navigator Daemon[/bold green] starting "
        f"(interval={interval}s, mode={cfg.mode.value})"
    )
    console.print(f"  Context: {cfg.context_log_path.parent}")
    console.print(f"  Socket:  {cfg.daemon_socket_path}")
    console.print(f"  PID file: {cfg.pid_file_path}")
    console.print("[dim]Press Ctrl+C to stop.[/dim]")

    d = NavigatorDaemon(cfg)
    asyncio.run(d.run(interval=interval))


if __name__ == "__main__":
    main()
