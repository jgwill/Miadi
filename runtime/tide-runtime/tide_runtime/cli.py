# Ref: jgwill/Miadi#265
"""
tide — ironsilk CLI.

Commands:
  detect   — detect domain for current dir or a specific pane/cwd
  focus    — list or switch to a domain's terminal group
  context  — show environment context snapshot
  session  — manage named sessions (create, resume, list, archive)
  mode     — get or set operating mode (observer/controller)
  daemon   — start background daemon
"""

from __future__ import annotations

import asyncio
import inspect
import json
import os
import subprocess
import sys
from fnmatch import fnmatch
from pathlib import Path
from typing import Any

import click
from click.core import ParameterSource
from rich.console import Console
from rich.table import Table
from rich import print as rprint

from tide_runtime.audit import AuditLogger
from tide_runtime.companion import SEATS as COMPANION_SEATS
from tide_runtime.config import load_config, save_config, NavigatorConfig
from tide_runtime.context_engine import ContextEngine
from tide_runtime.daemon import NavigatorDaemon, query_daemon
from tide_runtime.desktop_focus import DesktopFocus
from tide_runtime.desktop_observer import DesktopObserver
from tide_runtime.focus import DomainFocus
from tide_runtime.models import (
    NamedSession,
    NavigatorMode,
    ProposedAction,
    SceneProfile,
    SceneWindow,
)
from tide_runtime.operator_report import OperatorReporter, format_operator_report
from tide_runtime.paths import get_config_dir
from tide_runtime.release_gate import (
    ReleaseGateReport,
    build_release_gate_report,
)
from tide_runtime.scene import (
    SceneProfileLoader,
    WorkspaceLauncher,
    WorkspaceStore,
)
from tide_runtime.service import (
    MIADI_TIDE_INSTALL,
    PRUNE_TIMER,
    RETURN_TIMER,
    SERVICE_NAME,
    systemctl_user,
    packaged_service_path,
    user_service_path,
)
from tide_runtime.schedule_cli import schedule, message, doctor_schedule
from tide_runtime.usage_cli import usage
from tide_runtime.session_store import SessionStore
from tide_runtime.terminal_checkpoint import (
    build_operator_checkpoint,
    format_operator_checkpoint,
    write_operator_checkpoint,
)
from tide_runtime.terminal_inventory import (
    TerminalInventory,
    attach_commands,
    capture_pane,
    run_attach,
)
from tide_runtime.tmux_session import (
    NamedTmuxSessionPlan,
    build_named_tmux_session_plan,
    execute_named_tmux_attach,
    execute_named_tmux_new,
    format_named_tmux_session_plan,
    source_command_for_named_session,
)
from tide_runtime.terminal_registry import TerminalRegistry
from tide_runtime.terminal_send import (
    build_operator_send_plan,
    execute_operator_send,
    format_operator_send_plan,
    load_reviewed_send_message,
    source_command_for_send,
)
from tide_runtime.terminal_steer import (
    build_operator_steer_proposal,
    format_operator_steer_proposal,
    source_command_for_steer_proposal,
    write_operator_steer_proposal,
)
from tide_runtime.domain_detector import DomainDetector
from tide_runtime.tui.project import (
    PROJECT_CONFIG_DISPLAY,
    is_current_project_file,
    is_legacy_project_file,
    legacy_project_config_path,
    project_config_path,
    project_root_for_config_path,
)

console = Console()

_MAX_COMMAND_DISPLAY_LENGTH = 50


def _get_detector(cfg: NavigatorConfig) -> DomainDetector:
    return DomainDetector(cfg.domains_config_path)


def _get_engine(cfg: NavigatorConfig, detector: DomainDetector) -> ContextEngine:
    return ContextEngine(detector, cfg.context_log_path.parent)


# ---------------------------------------------------------------------------
# Root group
# ---------------------------------------------------------------------------


@click.group()
@click.pass_context
def main(ctx: click.Context) -> None:
    """tide — ironsilk domain/workspace context management."""
    ctx.ensure_object(dict)
    ctx.obj["config"] = load_config()


# ---------------------------------------------------------------------------
# init
# ---------------------------------------------------------------------------


@main.command("init")
@click.option("--force", is_flag=True, default=False,
              help="Overwrite existing files in the Navigator config home.")
def init_config(force: bool) -> None:
    """Scaffold starter config.yml and domains.yml in the Navigator config home."""
    import importlib.resources as pkg_resources

    config_dir = get_config_dir()
    config_dir.mkdir(parents=True, exist_ok=True)

    data_pkg = pkg_resources.files("tide_runtime") / "data"
    
    # Generic, user-friendly starter templates
    STARTER_DOMAINS = """# Tide Runtime - Domain Registry
# Define your organizing context buckets here.
#
# Domain detection signal priority (highest confidence wins):
#   1. TIDE_DOMAIN env var       (confidence: 100)
#   2. tmux_pattern match        (confidence:  90)
#   3. git remote URL match      (confidence:  80)
#   4. path roots prefix match   (confidence:  70)

domains:
  # - name: my-project
  #   aliases: [mp]
  #   roots:
  #     - ~/src/my-project
  #   remotes:
  #     - "github.com/my-user/my-project"
  #   tmux_pattern: "mp-*"
"""

    STARTER_CONFIG = """# Tide Runtime - Global Configuration
mode: observer
daemon_interval: 5.0
domains_config: domains.yml
controller:
  ttl_minutes: 30
  persist_across_restart: false
"""

    targets = {
        "config.yml": (config_dir / "config.yml", STARTER_CONFIG),
        "domains.yml": (config_dir / "domains.yml", STARTER_DOMAINS),
    }

    for filename, (dst, content) in targets.items():
        if dst.exists() and not force:
            console.print(f"[dim]skip[/dim]  {dst}  (already exists; use --force to overwrite)")
            continue
        
        dst.write_text(content.strip() + "\n", encoding="utf-8")
        console.print(f"[green]wrote[/green] {dst}")

    console.print(
        f"\n[bold]Next:[/bold] edit [cyan]{config_dir / 'domains.yml'}[/cyan] "
        "to define your domains, then run [bold]tide detect[/bold]."
    )


# ---------------------------------------------------------------------------
# doctor / release gate
# ---------------------------------------------------------------------------


@main.command("doctor")
@click.option("--release-target", default=None,
              help="Expected package version for release validation, e.g. 0.7.0.")
@click.option("--require-daemon", is_flag=True, default=False,
              help="Treat missing daemon ping as a failed check.")
@click.option("--strict", is_flag=True, default=False,
              help="Exit non-zero when any required check fails.")
@click.option("--format", "fmt", default="table", type=click.Choice(["table", "json"]))
@click.pass_context
def doctor(
    ctx: click.Context,
    release_target: str | None,
    require_daemon: bool,
    strict: bool,
    fmt: str,
) -> None:
    """Run the ironsilk release/install smoke gate."""
    cfg: NavigatorConfig = ctx.obj["config"]
    report = build_release_gate_report(
        cfg,
        release_target=release_target,
        require_daemon=require_daemon,
    )
    _add_cli_surface_checks(report)
    doctor_schedule(report)

    if fmt == "json":
        click.echo(json.dumps(report.to_dict(), indent=2))
    else:
        _print_release_gate_report(report)

    if strict and not report.ok:
        sys.exit(1)


def _add_cli_surface_checks(report: ReleaseGateReport) -> None:
    required_paths = [
        ("operator", "terminals"),
        ("operator", "checkpoint"),
        ("operator", "steer-proposal"),
        ("operator", "send"),
        ("session", "new"),
        ("session", "attach"),
    ]
    missing = [
        " ".join(path)
        for path in required_paths
        if _get_click_command(path) is None
    ]
    if missing:
        report.add(
            "cli_surfaces",
            "fail",
            "missing: " + ", ".join(missing),
        )
        return
    report.add(
        "cli_surfaces",
        "ok",
        "operator terminals/checkpoint/steer-proposal/send and session new/attach",
    )


def _get_click_command(path: tuple[str, ...]) -> click.Command | None:
    command: click.Command = main
    for part in path:
        if not isinstance(command, click.Group):
            return None
        command = command.commands.get(part)  # type: ignore[assignment]
        if command is None:
            return None
    return command


def _print_release_gate_report(report: ReleaseGateReport) -> None:
    title = "ironsilk Doctor"
    if report.release_target:
        title += f" — release {report.release_target}"
    table = Table(title=title)
    table.add_column("Check")
    table.add_column("Status")
    table.add_column("Detail")
    for check in report.checks:
        style = {
            "ok": "green",
            "warn": "yellow",
            "fail": "red",
        }.get(check.status, "white")
        table.add_row(check.name, f"[{style}]{check.status}[/{style}]", check.detail)
    console.print(table)
    console.print(
        f"[bold]{'READY' if report.ok else 'BLOCKED'}[/bold] "
        f"package={report.package_version}"
    )


# ---------------------------------------------------------------------------
# detect
# ---------------------------------------------------------------------------


@main.command()
@click.option("--pane", default=None, help="tmux pane ID (e.g. %42)")
@click.option("--cwd", default=None, help="Working directory to test")
@click.option("--all-panes", "all_panes", is_flag=True, default=False,
              help="Detect domain for all panes in all tmux sessions")
@click.option("--format", "fmt", default="table", type=click.Choice(["table", "json"]))
@click.pass_context
def detect(ctx: click.Context, pane: str | None, cwd: str | None,
           all_panes: bool, fmt: str) -> None:
    """Detect which domain a terminal or path belongs to."""
    cfg: NavigatorConfig = ctx.obj["config"]
    detector = _get_detector(cfg)

    if not detector.domains:
        if fmt == "json":
            # detectResult contract is detectMatch | null — unconfigured means null, exit 0.
            click.echo(json.dumps(None))
            return
        config_root = get_config_dir()
        console.print(
            f"[yellow]No domains configured.[/yellow] "
            f"Create [bold]{config_root / 'domains.yml'}[/bold] — "
            f"see [bold]runtime/tide-runtime/examples/domains.yml[/bold]."
        )
        sys.exit(1)

    if all_panes:
        results = detector.detect_all_panes()
        if fmt == "json":
            data = [
                {
                    "pane_id": pid,
                    "domain_id": m.domain_id if m else None,
                    "confidence": m.confidence if m else 0,
                    "signal_type": m.signal_type if m else None,
                }
                for pid, m in results
            ]
            click.echo(json.dumps(data, indent=2))
        else:
            table = Table(title="All Panes - Domain Detection")
            table.add_column("Pane", style="dim")
            table.add_column("Domain", style="bold cyan")
            table.add_column("Confidence", justify="right")
            table.add_column("Signal")
            for pid, m in results:
                if m:
                    table.add_row(pid, m.domain_id, str(m.confidence), m.signal_type)
                else:
                    table.add_row(pid, "[dim]unknown[/dim]", "—", "—")
            console.print(table)
        return

    effective_cwd = cwd or os.getcwd()
    match = detector.detect(cwd=effective_cwd, tmux_pane=pane)

    if fmt == "json":
        if match:
            click.echo(json.dumps({
                "domain_id": match.domain_id,
                "confidence": match.confidence,
                "signal_type": match.signal_type,
                "source_detail": match.source_detail,
            }, indent=2))
        else:
            click.echo(json.dumps(None))
        return

    if match:
        console.print(
            f"[bold cyan]{match.domain_id}[/bold cyan] "
            f"[dim]confidence={match.confidence} signal={match.signal_type}[/dim]"
        )
        console.print(f"  [dim]{match.source_detail}[/dim]")
    else:
        console.print("[yellow]No domain detected[/yellow] for "
                      f"[bold]{effective_cwd}[/bold]")


# ---------------------------------------------------------------------------
# focus
# ---------------------------------------------------------------------------


@main.command()
@click.argument("domain")
@click.option("--desktop", is_flag=True, default=False,
              help="List or activate matching desktop windows instead of tmux panes.")
@click.option("--activate", is_flag=True, default=False,
              help="With --desktop, activate the best matching desktop window.")
@click.option("--window-id", default=None,
              help="With --desktop --activate, activate a specific window ID.")
@click.option("--format", "fmt", default="table", type=click.Choice(["json", "table"]),
              help="Output format for --desktop window listings.")
@click.pass_context
def focus(ctx: click.Context, domain: str, desktop: bool, activate: bool,
          window_id: str | None, fmt: str) -> None:
    """List or switch to a domain's terminal group (R4)."""
    cfg: NavigatorConfig = ctx.obj["config"]
    detector = _get_detector(cfg)

    if desktop:
        _focus_desktop_windows(cfg, detector, domain, activate, window_id, fmt)
        return
    if activate:
        console.print("[yellow]--activate currently applies to --desktop focus.[/yellow]")
        sys.exit(2)
    if window_id:
        console.print("[yellow]--window-id requires --desktop --activate.[/yellow]")
        sys.exit(2)
    if fmt != "table":
        console.print("[yellow]--format currently applies to --desktop focus.[/yellow]")
        sys.exit(2)

    engine = _get_engine(cfg, detector)
    focus_op = DomainFocus(detector, engine)
    result = focus_op.focus_domain(domain, cfg.mode)

    if result.action_taken == "no_terminals":
        console.print(f"[yellow]No terminals detected[/yellow] for domain "
                      f"[bold cyan]{result.domain}[/bold cyan]")
        console.print(
            "[dim]Run `tide daemon` first so Navigator can collect a fresh "
            "context snapshot, then try `tide focus` again.[/dim]"
        )
        return

    if result.action_taken == "listed":
        table = Table(title=f"Domain: {result.domain}")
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
            f"in domain [bold cyan]{result.domain}[/bold cyan]"
        )
        if not sys.stdin.isatty():
            console.print(
                "[yellow]Approval required:[/yellow] active-controller focus "
                "must be approved from an interactive local terminal."
            )
            sys.exit(2)
        if click.confirm("Approve?", default=False):
            success = focus_op._switch_to_pane(target_pane)  # type: ignore[arg-type]
            if success:
                console.print(f"[green]✓[/green] Switched to [bold cyan]{result.domain}[/bold cyan]")
            else:
                console.print("[red]Switch failed[/red] — check tmux pane ID")
        else:
            console.print("[dim]Rejected.[/dim]")
        return
    elif result.action_taken == "switched":
        console.print(f"[green]✓[/green] Switched to [bold cyan]{result.domain}[/bold cyan] "
                      f"({len(result.terminals_found)} terminals)")
    else:
        console.print(f"[yellow]Could not switch[/yellow] — {result.action_taken}")

    if cfg.mode == NavigatorMode.OBSERVER and result.terminals_found:
        console.print(
            f"[dim]Run `tide mode controller` to enable tmux switching.[/dim]"
        )


def _focus_desktop_windows(
    cfg: NavigatorConfig,
    detector: DomainDetector,
    domain: str,
    activate: bool,
    window_id: str | None,
    fmt: str,
) -> None:
    """List or activate desktop windows associated with a domain."""
    focus_op = DesktopFocus(detector)
    windows = focus_op.list_domain_windows(domain)

    if not windows:
        if fmt == "json":
            click.echo(json.dumps({
                "domain": domain,
                "windows": [],
            }, indent=2))
            return
        console.print(
            f"[yellow]No desktop windows detected[/yellow] for domain "
            f"[bold cyan]{domain}[/bold cyan]"
        )
        console.print(
            "[dim]Use `tide ecf observe` to inspect visible windows, or "
            "`tide workspace activate <path> --launch` to open a workspace.[/dim]"
        )
        return

    if fmt == "json":
        click.echo(json.dumps({
            "domain": domain,
            "windows": [win.to_dict() for win in windows],
        }, indent=2))
    else:
        table = Table(title=f"Desktop Windows: {domain}")
        table.add_column("WinID", style="dim")
        table.add_column("App", style="bold cyan")
        table.add_column("Title")
        table.add_column("CWD")
        table.add_column("Repo Root", style="green")
        table.add_column("Focus")
        for win in windows:
            table.add_row(
                win.window_id,
                win.app,
                win.title,
                win.cwd or "-",
                win.repo_root or "-",
                win.focus_state,
            )
        console.print(table)

    if not activate:
        if fmt != "json":
            console.print(
                "[dim]Add `--activate` from controller mode to raise the first window. "
                "Use `--window-id` to choose an exact target.[/dim]"
            )
        return

    target = (
        next((win for win in windows if win.window_id == window_id), None)
        if window_id else windows[0]
    )
    if target is None:
        console.print(f"[yellow]Window not found in domain {domain!r}:[/yellow] {window_id}")
        sys.exit(1)

    if cfg.mode != NavigatorMode.ACTIVE_CONTROLLER:
        console.print(
            "[yellow]Activation requires ACTIVE_CONTROLLER mode.[/yellow] "
            "Run `tide mode controller` from a local interactive terminal first."
        )
        sys.exit(2)
    if not sys.stdin.isatty():
        console.print(
            "[yellow]Approval required:[/yellow] desktop activation must be "
            "approved from an interactive local terminal."
        )
        sys.exit(2)

    console.print(
        f"[bold]Proposed:[/bold] activate window [cyan]{target.window_id}[/cyan] "
        f"({target.title})"
    )
    if not click.confirm("Approve?", default=False):
        console.print("[dim]Rejected.[/dim]")
        return
    if focus_op.activate_window(target.window_id):
        console.print(f"[green]✓[/green] Activated [cyan]{target.window_id}[/cyan]")
    else:
        console.print("[red]Activation failed[/red] — check wmctrl/window id.")


# ---------------------------------------------------------------------------
# operator
# ---------------------------------------------------------------------------


@main.group()
def agents() -> None:
    """Agents in tmux panes: which one each pane holds, and bringing them back after a restore."""


@agents.command("list")
@click.option("--json", "as_json", is_flag=True, default=False, help="One JSON object per pane.")
def agents_list(as_json: bool) -> None:
    """Show which agent runs, or ran, in each pane of the running tmux server."""
    from tide_runtime.agent_restore import current_panes, tmux_server
    from tide_runtime.pane_agents import PaneAgentResolver

    try:
        socket_path, started = tmux_server()
        panes = current_panes()
    except Exception as error:
        raise click.ClickException(f"no tmux server to read: {error}")
    resolver = PaneAgentResolver(socket_path, started)
    for (session, window, pane), now in sorted(panes.items()):
        agent = resolver.agent_for(now.pane_pid, session, window, pane)
        if as_json:
            click.echo(json.dumps({"session": session, "window": window, "pane": pane,
                                   "pane_id": now.pane_id, "command": now.command, "agent": agent}))
        elif agent:
            click.echo(f"{session}:{window}.{pane}  {agent.get('kind') or 'claude':<7} {agent['state']:<8} "
                       f"{agent['session_id'][:8]}  {agent.get('name') or '-'}")


@agents.command("restore")
@click.option("--dry-run", is_flag=True, default=False, help="Print the plan and touch nothing.")
@click.option("--force", is_flag=True, default=False,
              help="Run even when tmux did not just start, or this server was already restored.")
@click.option("--pace", type=float, default=10.0, show_default=True,
              help="Seconds between two relaunches.")
@click.option("--memory-floor-gb", type=float, default=16.0, show_default=True, envvar="MIADI_TIDE_MEMORY_FLOOR_GB",
              help="Below this much available memory, type the command instead of running it."
                   " A host sets its own with MIADI_TIDE_MEMORY_FLOOR_GB.")
@click.option("--agent-memory-mb", type=float, default=384.0, show_default=True,
              help="Memory one agent is counted for, to decide how many start above the floor.")
@click.option("--max-server-age", type=float, default=1800.0, show_default=True,
              help="Only restore a tmux server that started less than this many seconds ago.")
@click.option("--first-wave", type=int, default=6, show_default=True, envvar="MIADI_TIDE_FIRST_WAVE",
              help="How many of the sessions a person steered last come back before everything else.")
@click.option("--steered-within-hours", type=float, default=24.0, show_default=True,
              envvar="MIADI_TIDE_STEERED_WITHIN_HOURS",
              help="Only a session steered this recently before the cut joins the first wave.")
@click.option("--cold-days", type=float, default=7.0, show_default=True, envvar="MIADI_TIDE_COLD_DAYS",
              help="A session sent no message for this many days before the cut stays down (parked);"
                   " `tide agents recovery` lists and opens them. 0 brings every session back.")
@click.option("--idle-delay", type=float, default=300.0, show_default=True, envvar="MIADI_TIDE_IDLE_DELAY_SECONDS",
              help="Seconds the agents idle at the cut wait once the ones that were working (a duty, cut off"
                   " mid-turn, busy) have started, so those finish their turn first. 0 starts them right after.")
@click.option("--wake-all", is_flag=True, default=False, envvar="MIADI_TIDE_WAKE_ALL",
              help="Send its wake-up message to every session cut off, not only to the duties and the"
                   " first wave.")
@click.option("--base-before", default=None, metavar="TIME",
              help="Catch up a restore a crash cut short: bring back the agents of tide's last snapshot before"
                   " TIME (an ISO time, local when it names no zone) that no restore brought back. Runs under"
                   " the running server whatever its own restore did; types no draft and closes nothing.")
@click.option("--lead", is_flag=True, default=False,
              help="The lead pass, started beside tmux-resurrect: relaunch the standing duties, the seats a"
                   " scheduled prompt waits for and the first wave as soon as each one's pane is back, then stop"
                   " when the full restore begins (jgwill/Miadi#1287).")
@click.pass_context
def agents_restore(ctx: click.Context, dry_run: bool, force: bool, pace: float,
                   memory_floor_gb: float, agent_memory_mb: float, max_server_age: float,
                   first_wave: int, steered_within_hours: float, cold_days: float, idle_delay: float,
                   wake_all: bool, base_before: str | None, lead: bool) -> None:
    """Bring back the agents of tide's last snapshot from before this tmux server started.

    The sessions a person steered last, read from Claude Code's prompt history and the capture's
    steering ledger, come back first, the last steered first, before the drafts and every other agent
    (jgwill/Miadi#1183). Only those and the standing duties get a wake-up message; every other session
    relaunches silent, and one no one sent a message for --cold-days stays down, noted on its pane for
    `tide agents recovery`. The other agents that were running are relaunched with their launch alias and
    --resume, one at a time: the most recently active ones that fit in memory, oldest of them first, so
    the sessions keep their order by last activity. Agents that had exited start nothing: their pane keeps a note, `tide agents list`
    shows them, and `tide agents resume` brings one back. A session of shells that the tmux
    save holds and the newer snapshot no longer names was closed before tmux stopped: it is
    closed again. Called by the tmux-resurrect post-restore hook (jgwill/gaia#89,
    jgwill/Miadi#691). `--dry-run --force` prints the order, each step with its last steer.

    Each restore writes its state beside its log (`agents-<server start>.state.json`). When the restore of
    the previous server did not finish, cut by a second crash, this one also brings back the agents of the
    snapshot that one worked from (jgwill/Miadi#1183). An agent blocked by its pane stays eligible after
    a completed restore while the original pane still exists (jgwill/Miadi#1276).

    `--lead` is started beside tmux-resurrect by the boot (restore-at-start.sh): the duties, the seats a
    scheduled prompt waits for and the first wave come back as soon as each one's pane is back, and
    the restore of the post-restore hook skips them (jgwill/Miadi#1287).
    """
    from tide_runtime.agent_restore import restore, restore_lead
    from tide_runtime.launchers import load_launchers

    config = ctx.obj["config"]
    if lead:
        try:
            restore_lead(
                get_config_dir(),
                config.context_log_path.parent / "snapshots.sqlite3",
                load_launchers,
                dry_run=dry_run,
                max_server_age=max_server_age,
                pace=pace,
                memory_floor=int(memory_floor_gb * 1024**3),
                first_wave=first_wave,
                steered_within=steered_within_hours * 3600,
                echo=click.echo,
            )
        except Exception as error:
            raise click.ClickException(str(error))
        return
    base_epoch = None
    if base_before:
        from datetime import datetime
        try:
            when = datetime.fromisoformat(base_before)
        except ValueError:
            raise click.BadParameter(f"not an ISO time: {base_before}", param_hint="--base-before")
        base_epoch = (when if when.tzinfo else when.astimezone()).timestamp()
    try:
        restore(
            get_config_dir(),
            config.context_log_path.parent / "snapshots.sqlite3",
            load_launchers,
            dry_run=dry_run,
            force=force,
            max_server_age=max_server_age,
            pace=pace,
            memory_floor=int(memory_floor_gb * 1024**3),
            agent_memory=int(agent_memory_mb * 1024**2),
            first_wave=first_wave,
            steered_within=steered_within_hours * 3600,
            cold_days=cold_days,
            wake_all=wake_all,
            idle_delay=max(0.0, idle_delay),
            base_before=base_epoch,
            echo=click.echo,
        )
    except Exception as error:
        raise click.ClickException(str(error))


@agents.command("box-editor")
@click.argument("switch", type=click.Choice(["on", "off", "status"]), default="status")
def agents_box_editor(switch: str) -> None:
    """Let tide save the whole text of an agent's input box: a paste Claude Code shows as "[Pasted text #1]" or
    Codex as "[Pasted Content 1200 chars]", a text longer than the box. A restart types it back in full.

    `on` names an editor of tide's in Claude Code's user settings (env VISUAL) and in Codex's .env file. tide asks
    the agent for the box's text through it, with Ctrl-G. Your own Ctrl-G still opens your editor. It counts for
    the agents started after it. `off` puts both files back."""
    from datetime import datetime

    from tide_runtime import box_editor

    if switch == "on":
        try:
            box_editor.turn_on()
            box_editor.codex_turn_on()
        except (OSError, ValueError) as error:
            raise click.ClickException(str(error))
    elif switch == "off":
        taken = [str(path) for path, out in ((box_editor.settings_file(), box_editor.turn_off()),
                                             (box_editor.codex_env(), box_editor.codex_turn_off())) if out]
        if taken:
            click.echo(f"{', '.join(taken)}: the editor is taken out")
            return
    for agent, since, path in (("Claude Code", box_editor.on_since(), box_editor.settings_file()),
                               ("Codex", box_editor.codex_on_since(), box_editor.codex_env())):
        if since is not None:
            click.echo(f"{agent}: on since {datetime.fromtimestamp(since):%Y-%m-%d %H:%M}, for the agents started "
                       f"after that ({path} names {box_editor.editor_dir() / 'editor.sh'})")
        elif path.parent.is_dir():
            click.echo(f"{agent}: off: a paste folded in its box is not saved. `tide agents box-editor on` turns it on")


@agents.group("duty")
def agents_duty() -> None:
    """Standing duties: sessions that hold a function of the factory (the mail watch) and come back
    before every other after a restore, with what to start again as their first prompt. Each is bound to one session by
    its exact id (jgwill/Miadi#1183)."""


def _duty_store():
    from tide_runtime.duties import DutyStore

    return DutyStore(get_config_dir())


def _last_return(session_id: str) -> str:
    """When the newest restore log brought this session back, and how."""
    logs = sorted((get_config_dir() / "restore").glob("agents-*.jsonl"))
    if not logs:
        return "-"
    for line in reversed(logs[-1].read_text(errors="replace").splitlines()):
        if session_id in line:
            try:
                record = json.loads(line)
            except ValueError:
                continue
            if record.get("session_id") == session_id:
                return f"{record.get('done') or '?'} at {str(record.get('at') or '')[:19]}Z ({logs[-1].name})"
    return f"not in {logs[-1].name}"


@agents_duty.command("list")
@click.option("--json", "as_json", is_flag=True, default=False, help="One JSON object per duty.")
def agents_duty_list(as_json: bool) -> None:
    """The duties of this account, with what the last restore did with each."""
    from dataclasses import asdict

    duties = _duty_store().read()
    if not duties:
        click.echo("no standing duty; `tide agents duty add <key> --session <full id>` names one")
    for duty in duties:
        if as_json:
            click.echo(json.dumps({**asdict(duty), "last_return": _last_return(duty.session_id)}))
            continue
        state = "enabled" if duty.here() else ("paused" if not duty.enabled else f"on {duty.host}")
        click.echo(f"{duty.key:<16} {state:<8} {duty.session_id[:8]}  {duty.name or '-'}")
        if duty.purpose:
            click.echo(f"{'':16} {duty.purpose}")
        click.echo(f"{'':16} last restore: {_last_return(duty.session_id)}")


@agents_duty.command("add")
@click.argument("key")
@click.option("--session", "session_id", required=True, help="The session's full id, as the capture wrote it.")
@click.option("--purpose", default="", help="What the duty is for, in a few words.")
@click.option("--instruction", default="", help="What the session is told when it comes back.")
@click.option("--accountable", default="", help="The person or circle who answers for it.")
def agents_duty_add(key: str, session_id: str, purpose: str, instruction: str, accountable: str) -> None:
    """Bind a duty to a session by its exact id. Its binding line must exist."""
    from tide_runtime.duties import add

    try:
        duty = add(_duty_store(), key, session_id, purpose=purpose, instruction=instruction,
                   accountable=accountable)
    except (LookupError, ValueError) as error:
        raise click.ClickException(str(error))
    click.echo(f"{duty.key}: {duty.session_id} ({duty.name or '?'}, {duty.agent} on {duty.host})")


def _change(key: str, **kwargs) -> None:
    from tide_runtime.duties import change

    try:
        duty = change(_duty_store(), key, **kwargs)
    except KeyError:
        raise click.ClickException(f"no duty named {key}")
    except LookupError as error:
        raise click.ClickException(str(error))
    click.echo(f"{duty.key}: {'enabled' if duty.enabled else 'paused'}, {duty.session_id} ({duty.name or '?'})")


@agents_duty.command("pause")
@click.argument("key")
def agents_duty_pause(key: str) -> None:
    """Keep the duty, and leave its session to the usual order at the next restore."""
    _change(key, enabled=False)


@agents_duty.command("enable")
@click.argument("key")
def agents_duty_enable(key: str) -> None:
    """Bring the duty's session back first again."""
    _change(key, enabled=True)


@agents_duty.command("rebind")
@click.argument("key")
@click.option("--session", "session_id", required=True, help="The successor session's full id.")
def agents_duty_rebind(key: str, session_id: str) -> None:
    """Hand the duty to another session, named by its exact id. The old id is kept in its history."""
    _change(key, session_id=session_id)


@agents_duty.command("remove")
@click.argument("key")
def agents_duty_remove(key: str) -> None:
    """End the duty."""
    from tide_runtime.duties import remove

    try:
        duty = remove(_duty_store(), key)
    except KeyError:
        raise click.ClickException(f"no duty named {key}")
    click.echo(f"{duty.key}: removed ({duty.session_id})")


@agents.group("recovery")
def agents_recovery() -> None:
    """What a restore did not bring back: the sessions it kept down because no one sent them a message
    for a week (parked), and the ones that had exited. List them, and bring one, several or all of the
    parked ones back (jgwill/Miadi#1183)."""


@agents_recovery.command("list")
@click.option("--json", "as_json", is_flag=True, default=False, help="One JSON object per session.")
def agents_recovery_list(as_json: bool) -> None:
    """Read-only: every pane of this tmux server noted with a session the restore did not relaunch."""
    import time as _time

    from tide_runtime.recovery import noted
    from tide_runtime.steering import last_steers

    try:
        items = noted()
    except (OSError, RuntimeError, subprocess.SubprocessError) as error:
        raise click.ClickException(f"no tmux server to read: {error}")
    if not items:
        click.echo("every session the last restore planned came back; no pane holds a note")
        return
    messages = last_steers(_time.time(), any_message=True)
    for item in items:
        last = messages.get(item.session_id)
        when = _time.strftime("%Y-%m-%d %H:%M", _time.localtime(last.at)) if last else "none on record"
        if as_json:
            click.echo(json.dumps({"pane_id": item.pane.pane_id, "address": item.address, "state": item.state,
                                   "session_id": item.session_id, "name": item.name, "kind": item.note.get("kind"),
                                   "last_message": last.at if last else None, "command": item.command}))
        else:
            click.echo(f"{item.state:<7} {item.pane.pane_id:<5} {item.session_id[:8]}  last message {when:<16} "
                       f"{item.name or item.address}")


@agents_recovery.command("open")
@click.argument("targets", nargs=-1)
@click.option("--all", "open_all", is_flag=True, default=False, help="Every parked session, paced.")
@click.option("--pace", type=float, default=10.0, show_default=True, help="Seconds between two sessions.")
@click.option("--memory-floor-gb", type=float, default=16.0, show_default=True, envvar="MIADI_TIDE_MEMORY_FLOOR_GB",
              help="Stop starting sessions below this much available memory.")
def agents_recovery_open(targets: tuple[str, ...], open_all: bool, pace: float, memory_floor_gb: float) -> None:
    """Bring back the noted sessions TARGETS (a pane id, a tmux session name or a session id), or with
    --all every parked one. Each is resumed in its own pane and its note removed."""
    from tide_runtime.recovery import PARKED, bring_back, noted, resolve

    if bool(targets) == open_all:
        raise click.ClickException("name one or more sessions, or give --all")
    try:
        items = noted()
        chosen = [item for item in items if item.state == PARKED] if open_all else resolve(list(targets), items)
    except LookupError as error:
        raise click.ClickException(str(error))
    except (OSError, RuntimeError, subprocess.SubprocessError) as error:
        raise click.ClickException(f"no tmux server to read: {error}")
    if not chosen:
        click.echo("no parked session to bring back")
        return
    bring_back(chosen, pace=pace, memory_floor=int(memory_floor_gb * 1024**3), echo=click.echo)


@agents.command("resume")
@click.argument("target", required=False)
@click.option("--print", "print_only", is_flag=True, default=False,
              help="Print the resume command and leave the pane as it is.")
def agents_resume(target: str | None, print_only: bool) -> None:
    """Resume the agent a restore noted in a pane, because it was not running at the crash.

    TARGET is a pane (%12, or a session's $N:window.pane); it defaults to the pane this runs
    in. The command goes to the pane with Enter, and the note is removed.
    """
    from tide_runtime.pane_agents import RESUME_NOTE_OPTION

    target = target or os.environ.get("TMUX_PANE", "")
    if not target:
        raise click.ClickException("no pane: give a target, or run this inside tmux")

    def tmux(*args: str) -> subprocess.CompletedProcess:
        return subprocess.run(["tmux", *args], capture_output=True, text=True, timeout=5)

    shown = tmux("show-options", "-p", "-v", "-t", target, RESUME_NOTE_OPTION)
    try:
        note = json.loads(shown.stdout) if shown.returncode == 0 and shown.stdout.strip() else None
    except ValueError:
        note = None
    if not isinstance(note, dict) or not note.get("command"):
        raise click.ClickException(f"no exited agent is noted for pane {target}")
    click.echo(f"{note.get('kind', 'claude')} {note.get('session_id', '')} {note.get('name') or ''}".rstrip())
    click.echo(note["command"])
    if print_only:
        return
    for args in (("send-keys", "-t", target, "-l", note["command"]),
                 ("send-keys", "-t", target, "Enter"),
                 ("set-option", "-p", "-u", "-t", target, RESUME_NOTE_OPTION)):
        result = tmux(*args)
        if result.returncode != 0:
            raise click.ClickException(result.stderr.strip() or f"tmux {args[0]} failed")


@agents.command("return")
@click.option("--run", "run_it", is_flag=True, default=False,
              help="Bring them back, instead of printing what it would do.")
@click.option("--format", "fmt", default="text", type=click.Choice(["text", "json"]))
@click.pass_context
def agents_return(ctx: click.Context, run_it: bool, fmt: str) -> None:
    """Bring back the sessions cut in the middle of their work while tmux kept running (jgwill/Miadi#1190).

    The boot restore brings back what a reboot or a tmux server's end cut. This brings back a session
    whose process ended while the server ran: in the pane it last ran in, only when that pane holds an
    idle shell that showed the same screen a minute earlier, with the boot restore's first prompt. A
    dry run by default. `tide-agents-return.timer` runs it with --run every minute, and --run prints
    only the sessions it brings back.

    Once the boot restore of this server is over, a session cut before the server started, in the 7 days
    before now, that no restore brought back comes back the same way (jgwill/Miadi#1183).
    """
    from tide_runtime.agent_open import (build_open_plan, checked_pane, find_running_pane, idle_shell_pane,
                                         mark_opened, opening_lock, tmux_pane_alive, tmux_session_exists)
    from tide_runtime.agent_restore import tmux_server
    from tide_runtime.agent_return import boot_restore_over, carry_out, cut_while_up, find_returns, left_by_restore
    from tide_runtime.launchers import load_launchers
    from tide_runtime.recovery import tmux_unnote

    try:
        _, started = tmux_server()
    except Exception:
        if not run_it:
            click.echo("no tmux server runs: nothing to bring back")
        return
    opened = get_config_dir() / "agent-open"

    def plan_of(session_id: str):
        return build_open_plan(session_id, find_running=find_running_pane, session_exists=tmux_session_exists,
                               launchers=load_launchers, opened=opened, pane_alive=tmux_pane_alive,
                               idle_pane=idle_shell_pane)

    works = cut_while_up(started)
    if boot_restore_over(get_config_dir(), started):
        import time as _time
        from tide_runtime.steering import last_steers
        works += left_by_restore(started, messages=last_steers(_time.time(), any_message=True))
    found = find_returns(started, works=works, plan_of=plan_of)
    if run_it and any(r.action == "return" for r, _, _ in found):
        _require_controller_execution(ctx.obj["config"], "Bringing back a cut session")
    shown = []
    for r, work, plan in found:
        if run_it and r.action == "return":
            with opening_lock(opened, r.session_id):
                if find_running_pane(r.session_id) is None:
                    carry_out(r, work, plan)
                    mark_opened(opened, plan)
                    try:
                        tmux_unnote(checked_pane(r.pane_id))  # a restore's resume note on the pane is answered
                    except (OSError, RuntimeError, subprocess.SubprocessError):
                        pass
                else:
                    r.action, r.reason = "skip", "it runs again"
        if run_it and r.action != "return":
            continue
        shown.append(r)
    from tide_runtime.agent_return import accept_credit_switches, accept_resume_dialogs, accept_trust_prompts
    switched = accept_credit_switches(dry=not run_it)
    resumed = accept_resume_dialogs(dry=not run_it)
    trusted = accept_trust_prompts(dry=not run_it)
    if fmt == "json":
        click.echo(json.dumps([r.to_dict() for r in shown], indent=2))
        return
    for pane, name in switched:
        click.echo(f"{'accepted' if run_it else 'would accept'} the switch off a usage-credits model in {pane} ({name})")
    for pane, name in resumed:
        click.echo(f"{'chose' if run_it else 'would choose'} Resume in {pane} ({name}): Claude Code asked before a long conversation")
    for pane, name, directory in trusted:
        click.echo(f"{'trusted' if run_it else 'would trust'} {directory} in {pane} ({name}): its own command line names it")
    for r in shown:
        line = f"{r.action} {r.session_id[:8]} {r.tmux_session or '-'} {r.pane_id or '-'}: {r.reason}"
        click.echo(line + (f" -> {r.came_back}" if r.came_back else ""))
        if r.exit_screen:
            click.echo("\n".join(f"    {l}" for l in r.exit_screen.splitlines()[-6:]))


@agents.command("transcript")
@click.argument("session")
@click.option("--limit", default=0, type=int, help="Newest entries to return; 0 returns the whole dialogue.")
@click.option("--format", "fmt", default="text", type=click.Choice(["text", "json"]))
@click.option("--verbatim", is_flag=True, default=False, help="Keep each tool call's whole input and result.")
def agents_transcript(session: str, limit: int, fmt: str, verbatim: bool) -> None:
    """The dialogue of one agent session by its id, running or not: the human inputs and the agent's
    replies from its transcript, the way `tide operator transcript` reads a pane's. SESSION is a
    session id, or its first 8 characters or more. Exits 4 when it cannot be read."""
    from tide_runtime.transcript import format_dialogue, session_dialogue

    result = session_dialogue(session, limit=max(0, limit), verbatim=verbatim)
    if fmt == "json":
        click.echo(json.dumps(result, indent=2))
    elif result["error"]:
        click.echo(result["error"], err=True)
    else:
        click.echo(format_dialogue(result["entries"], verbatim=verbatim))
    if result["error"]:
        sys.exit(4)


@agents.command("open")
@click.argument("session")
@click.option("--format", "fmt", default="text", type=click.Choice(["text", "json"]))
@click.option("--run", "run_it", is_flag=True, default=False,
              help="Resume it when it does not run, instead of printing the plan.")
@click.option("--expect", default="",
              help="With --run: the fingerprint of the plan the person approved; another plan does not start.")
@click.option("--confirm", "confirm_seconds", default=45.0, type=float, show_default=True,
              help="With --run: seconds to watch the pane until its agent runs, or stops at once (0: no watch).")
@click.pass_context
def agents_open(ctx: click.Context, session: str, fmt: str, run_it: bool, expect: str, confirm_seconds: float) -> None:
    """Open one agent session by its id: the pane it runs in, or resumed in tmux (jgwill/Miadi#868).

    SESSION is a session id, or its first 8 characters or more. When it runs in a pane, the
    answer is that pane and nothing starts. When it does not, the plan resumes it with its launch
    alias in a new tmux session of the name it last ran under. When one of that name exists, it
    comes back in the pane it last ran in when that pane holds an idle shell with nothing typed
    (the shell is replaced, the pane keeps its id), or else in a new window of that session.
    Nothing is typed into an existing pane, and a headless call opens as a conversation without
    its prompt. Dry run by default. Exits 4 when it cannot be opened (it
    runs outside tmux, it belongs to another account, its folder is gone, no rule resumes it) or
    when --expect names another plan.
    """
    from tide_runtime.agent_open import (
        IN_PANE,
        REFUSED,
        RESUME,
        build_open_plan,
        confirm_open,
        execute_open_plan,
        find_running_pane,
        format_open_plan,
        idle_shell_pane,
        mark_opened,
        opening_lock,
        pane_screen,
        session_records,
        tmux_pane_alive,
        tmux_session_exists,
    )
    from tide_runtime.launchers import load_launchers

    opened = get_config_dir() / "agent-open"

    def plan_for(key: str):
        return build_open_plan(key, find_running=find_running_pane, session_exists=tmux_session_exists,
                               launchers=load_launchers, opened=opened, pane_alive=tmux_pane_alive,
                               idle_pane=idle_shell_pane)

    def answer(plan, executed: bool) -> None:
        if fmt == "json":
            click.echo(json.dumps({**plan.to_dict(), "executed": executed}, indent=2))
        else:
            click.echo(format_open_plan(plan))

    try:
        session_id, _ = session_records(session)
        if not run_it:
            plan = plan_for(session_id)
            answer(plan, False)
            sys.exit(4 if plan.state == REFUSED else 0)
        with opening_lock(opened, session_id):
            plan = plan_for(session_id)
            if plan.state == REFUSED:
                answer(plan, False)
                sys.exit(4)
            if plan.state != RESUME:
                answer(plan, False)
                return
            if expect and expect != plan.fingerprint:
                plan.changed = True
                plan.reason = f"the plan changed since it was shown: {plan.reason}"
                answer(plan, False)
                sys.exit(4)
            _require_controller_execution(ctx.obj["config"], "Resuming an agent session")
            before = pane_screen(plan.pane_id) if plan.target == IN_PANE and plan.pane_id else None
            try:
                execute_open_plan(plan)
            except RuntimeError as exc:
                console.print(f"[red]{exc}[/red]")
                sys.exit(1)
            mark_opened(opened, plan)
            if confirm_seconds > 0:
                confirm_open(plan, before, wait=confirm_seconds)
    except ValueError as exc:
        raise click.UsageError(str(exc)) from exc
    answer(plan, True)


@main.group()
def drafts() -> None:
    """Unsent lines at shell prompts: kept while they wait, typed back after a restore."""


@drafts.command("list")
@click.option("--json", "as_json", is_flag=True, default=False,
              help="One JSON object per draft, without its words (what /tide shows, observers included).")
@click.option("--text", "with_text", is_flag=True, default=False, help="With --json: the words too, as `text`.")
@click.option("--all", "show_all", is_flag=True, default=False, help="Closed drafts of the last 7 days too.")
def drafts_list(as_json: bool, with_text: bool, show_all: bool) -> None:
    """Show each unsent draft: its state, pane, age, length, and the team and session a mctgo draft names."""
    from tide_runtime.draft_judge import last_judgments
    from tide_runtime.pane_drafts import OPEN_STATES, DraftStore, describe, public

    judgments = last_judgments() if as_json else {}  # the factory's last decision on a judged draft
    for draft in DraftStore(get_config_dir()).read():
        if not show_all and draft.state not in OPEN_STATES:
            continue
        if as_json:
            judgment = {"judgment": judgments[draft.id]} if draft.id in judgments and draft.scheduler == "judged" else {}
            click.echo(json.dumps({**public(draft), **judgment, **({"text": draft.text} if with_text else {})}))
        else:
            click.echo(describe(draft))


def _seconds(text: str) -> float:
    """``90s``, ``45m``, ``1h``, ``4h30m``, ``2d``: a duration in seconds."""
    import re

    parts = re.findall(r"(\d+(?:\.\d+)?)([smhd])", text.strip())
    if not parts or "".join(n + u for n, u in parts) != text.strip():
        raise click.BadParameter(f"not a duration: {text!r} (90s, 45m, 1h, 4h30m, 2d)")
    return sum(float(n) * {"s": 1, "m": 60, "h": 3600, "d": 86400}[u] for n, u in parts)


def _moment(text: str) -> float:
    """``HH:MM`` (today, or tomorrow once passed) or an ISO time, as epoch seconds."""
    from datetime import datetime, timedelta
    import time as _time

    value = text.strip()
    try:
        if len(value) <= 5 and ":" in value:
            hour, minute = (int(x) for x in value.split(":"))
            moment = datetime.now().replace(hour=hour, minute=minute, second=0, microsecond=0)
            if moment.timestamp() <= _time.time():
                moment += timedelta(days=1)
            return moment.timestamp()
        moment = datetime.fromisoformat(value)
        return moment.timestamp()  # a time without an offset is local
    except ValueError as error:
        raise click.BadParameter(f"not a time: {text!r} (14:30, 2026-10-31T14:30)") from error


@drafts.command("ready")
@click.argument("draft_id")
@click.option("--at", "at", default=None, help="Send at this time: 14:30, or 2026-10-31T14:30.")
@click.option("--in", "delay", default=None, help="Send after this long: 1h, 4h, 90m.")
@click.option("--judged", is_flag=True, default=False, help="A scheduler seat chooses the moment and runs it with `tide drafts run --agent`.")
@click.option("--window", default="1h", show_default=True, help="How late after the moment it may still go.")
@click.option("--by", "by", default="", help="The person's node id, when a door such as /tide acts for them: the event's actor.")
def drafts_ready(draft_id: str, at: str | None, delay: str | None, judged: bool, window: str, by: str) -> None:
    """Flag a mctgo draft's text as ready, to be sent at a moment: tide.draft.readied.

    At the moment tide presses Enter once, only if the pane still shows this exact text, runs a
    shell, the pane-write-guard says clear and no focused terminal shows it; otherwise it holds
    and says why (tide.draft.due). A quote left open is closed then, before Enter. Changing the
    text ends the flag. Episode 548, R1 and R2."""
    import time as _time

    from tide_runtime.pane_drafts import DraftStore, ready

    if sum(x is not None and x is not False for x in (at, delay, judged or None)) != 1:
        raise click.UsageError("say when, once: --at, --in, or --judged")
    send_at = _moment(at) if at else (_time.time() + _seconds(delay) if delay else 0.0)
    try:
        events = ready(DraftStore(get_config_dir()), draft_id, send_at=send_at, judged=judged, window=_seconds(window),
                       by=by)
    except LookupError as error:
        raise click.ClickException(str(error))
    flagged = events[-1]
    payload = flagged["payload"]
    click.echo(f"{flagged['event_type']}  {flagged['subject']['id']}  {payload['pane']}  "
               f"{payload.get('send_at') or 'judged'}  window {payload['window_seconds']} s")


@drafts.command("unready")
@click.argument("draft_id")
@click.option("--by", "by", default="", help="The person's node id, when a door such as /tide acts for them: the event's actor.")
def drafts_unready(draft_id: str, by: str) -> None:
    """End a draft's ready flag: tide.draft.unreadied. It stays at its prompt, unsent."""
    from tide_runtime.pane_drafts import DraftStore, unready

    try:
        (event,) = unready(DraftStore(get_config_dir()), draft_id, by=by)
    except LookupError as error:
        raise click.ClickException(str(error))
    click.echo(f"{event['event_type']}  {event['subject']['id']}  {event['payload']['pane']}")


@drafts.command("run")
@click.argument("draft_id")
@click.option("--by", "by", default="", help="The node id of who runs it, when a door such as /tide acts for them: the event's actor.")
@click.option("--agent", is_flag=True, default=False,
              help="An agent runs it (a scheduler seat, R3): only a draft flagged judged, never in front of a focused terminal.")
@click.option("--seen", default="", help="The changed_at of the draft the person was shown (tide drafts list --json): refused if it changed since.")
def drafts_run(draft_id: str, by: str, agent: bool, seen: str) -> None:
    """Run a mctgo draft now: tide.draft.run. tide presses Enter once at its prompt.

    The pane must run a shell, show the draft's text and the pane-write-guard say clear. A line
    left incomplete (a quote still open, a pasted copy of the prompt) is completed first, and the
    completed line is the draft's next version. Otherwise it holds and says why."""
    from tide_runtime.pane_drafts import DraftStore, run

    try:
        events = run(DraftStore(get_config_dir()), draft_id, by=by, agent=agent, seen=seen)
    except LookupError as error:
        raise click.ClickException(str(error))
    event = events[-1]
    payload = event["payload"]
    done = "sent" if payload["sent"] else f"held: {payload.get('reason', '')}"
    completion = "; ".join(payload.get("completion") or [])
    click.echo(f"{event['event_type']}  {event['subject']['id']}  {payload['pane']}  {done}"
               + (f"  completed: {completion}" if completion else ""))


@drafts.command("judge")
@click.argument("draft_id", required=False, default="")
@click.option("--dry-run", is_flag=True, default=False, help="Judge and send nothing: the decision is recorded, Enter is never pressed.")
@click.option("--by", "by", default="", help="The node id that judges, the actor of each decision and of the run. Default: MIADI_FACTORY_PERSON.")
@click.option("--json", "as_json", is_flag=True, default=False, help="One JSON object per decision, as the ledger keeps it.")
def drafts_judge(draft_id: str, dry_run: bool, by: str, as_json: bool) -> None:
    """Judge the drafts flagged judged: tide.draft.scheduled. Jev is asked whether now is the moment.

    At 0.8 or more, with no reason to wait, tide runs the draft as an agent (tide drafts run
    --agent). Below, it writes why and when it looks again. A draft the act would refuse (its pane
    is gone, a focused terminal shows it, its session already runs) is held without a call. Each
    asked draft is one paid Jev call. No word of a draft leaves the host. Episode 548, R3."""
    import os
    import time as _time

    from tide_runtime.draft_judge import FACTORY_ENV, describe, judge, load_timer
    from tide_runtime.pane_drafts import DraftStore

    store = DraftStore(get_config_dir())
    timer = load_timer(store)
    look = None
    if timer.enabled:  # the timer's next look, or its next minute when one is already due
        look = max(timer.last_tick_at + timer.every_minutes * 60, _time.time() + 60)
    try:
        records = judge(store, only=draft_id, dry_run=dry_run, by=by or os.environ.get(FACTORY_ENV, ""), next_look=look)
    except LookupError as error:
        raise click.ClickException(str(error))
    if not records and not as_json:
        click.echo("no draft is flagged judged")
    for record in records:
        click.echo(json.dumps(record) if as_json else describe(record))


@drafts.command("judge-timer")
@click.argument("switch", required=False, type=click.Choice(["on", "off"]))
@click.option("--every", default="1h", show_default=True, help="How often the daemon looks: 30m, 1h, 4h.")
@click.option("--by", "by", default="", help="The node id that judges while the timer is on. Default: MIADI_FACTORY_PERSON.")
def drafts_judge_timer(switch: str | None, every: str, by: str) -> None:
    """The timer that runs `tide drafts judge` from the daemon. Off until turned on.

    On, tide starts agents by itself: at each look it asks Jev once per judged draft and runs the
    ones at the bar. Without SWITCH it says where the timer stands."""
    from tide_runtime.draft_judge import load_timer, set_timer
    from tide_runtime.pane_drafts import DraftStore, _now_iso

    store = DraftStore(get_config_dir())
    if switch:
        try:
            set_timer(store, switch == "on", every_minutes=_seconds(every) / 60, by=by)
        except LookupError as error:
            raise click.ClickException(str(error))
    timer = load_timer(store)
    if not timer.enabled:
        click.echo("off: no draft is judged unless `tide drafts judge` is run")
        return
    last = _now_iso(timer.last_tick_at) if timer.last_tick_at else "not yet"
    click.echo(f"on: every {timer.every_minutes:g} minutes, as {timer.by}, since {timer.turned_on_at}, last look {last}")


@drafts.command("reopen")
@click.argument("draft_id")
@click.option("--reason", default="", help="Why the closure was wrong, written in the event.")
@click.option("--by", "by", default="", help="The person's node id, when a door such as /tide acts for them: the event's actor.")
def drafts_reopen(draft_id: str, reason: str, by: str) -> None:
    """Undo a wrong closure: tide.draft.reopened. The draft keeps its id, session id and versions.

    When its tmux server has ended, `tide drafts restore` types it back at its prompt."""
    from tide_runtime.pane_drafts import DraftStore, reopen

    try:
        event = reopen(DraftStore(get_config_dir()), draft_id, reason, by=by)
    except LookupError as error:
        raise click.ClickException(str(error))
    click.echo(f"{event['event_type']}  {event['subject']['id']}  {event['payload']['pane']}  "
               f"was {event['payload']['closed_as']}")


@drafts.command("withdraw")
@click.argument("draft_id")
@click.option("--reason", default="", help="Why it will not be sent, written in the event.")
@click.option("--by", "by", default="", help="The person's node id, when a door such as /tide acts for them: the event's actor.")
def drafts_withdraw(draft_id: str, reason: str, by: str) -> None:
    """Decide a draft will not be sent: tide.draft.withdrawn. A restore never types it back.

    DRAFT_ID is a draft's id (`tide drafts list`), `draft:<id>`, or a prefix naming one draft."""
    from tide_runtime.pane_drafts import DraftStore, withdraw

    try:
        event = withdraw(DraftStore(get_config_dir()), draft_id, reason, by=by)
    except LookupError as error:
        raise click.ClickException(str(error))
    click.echo(f"{event['event_type']}  {event['subject']['id']}  {event['payload']['pane']}  {event['payload']['reason']}")


@drafts.command("observe")
@click.option("--pane", "pane_id", default=None, help="Only this pane (%N), as a tmux hook on it would.")
@click.option("--idle", type=float, default=300.0, show_default=True,
              help="Seconds unchanged after which a draft in view is parked.")
def drafts_observe(pane_id: str | None, idle: float) -> None:
    """Read the draft at every shell prompt now and record what changed. The daemon does this on its own."""
    from tide_runtime.pane_drafts import DraftStore, observe

    try:
        events = observe(DraftStore(get_config_dir()), only_pane=pane_id, idle=idle)
    except Exception as error:
        raise click.ClickException(f"no tmux server to read: {error}")
    for event in events:
        payload = event["payload"]
        click.echo(f"{event['event_type']:<20} {payload['pane']}  {payload['chars']} chars")


@drafts.command("repair")
@click.option("--dry-run", is_flag=True, default=False, help="Say what would change and touch nothing.")
def drafts_repair(dry_run: bool) -> None:
    """Take out of the open drafts what a screen showed around them, and put each back at its prompt.

    A draft read from a restored pane while its login shell was starting holds that shell's banner, a
    prompt drawn into its line, or an agent's output (jgwill/Miadi#1299). The startup output is measured
    from a login shell started for this. A draft that holds no line of a person's is dismissed
    (`tide drafts reopen` undoes it). A repaired draft whose prompt still shows the damaged words gets
    its line emptied and the clean words pasted back, without Enter."""
    from tide_runtime.pane_drafts import DraftStore, repair, repair_panes, startup_output

    store = DraftStore(get_config_dir())
    startup = startup_output()
    changed = repair(store, startup, dry_run=dry_run)
    placed = {} if dry_run else repair_panes(store, changed, startup)
    for entry in changed:
        after = "dismissed" if entry["after"] is None else f"{len(entry['after'])} chars"
        click.echo(f"{entry['action']:<9} {entry['id']}  {entry['address']}  {len(entry['before'])} chars -> {after}"
                   + (f"  ({placed[entry['id']]})" if entry["id"] in placed else ""))
    click.echo(f"{len(changed)} drafts {'would change' if dry_run else 'changed'}; "
               f"{len(startup)} lines of startup output measured")


@drafts.command("check")
@click.option("--json", "as_json", is_flag=True, default=False, help="One JSON object per draft, without its words.")
def drafts_check(as_json: bool) -> None:
    """Prove that every open draft is whole: its words beside the line its shell holds now.

    verified: the shell gave the same words, every character. seen: the screen of a shell that cannot give
    its line, or an agent's input box, shows them. waiting: for a restore. Exits 1 when one differs."""
    from tide_runtime.draft_whole import check
    from tide_runtime.pane_drafts import DraftStore, observe

    store = DraftStore(get_config_dir())
    try:
        observe(store)  # what a person typed since the daemon's last look is no difference
        found = check(store)
    except Exception as error:
        raise click.ClickException(f"no tmux server to read: {error}")
    for row in found:
        click.echo(json.dumps(row) if as_json else
                   f"{row['verdict']:<9} {row['id']}  {row['pane']}  {row['chars']} chars" + (f"  ({row['why']})" if row["why"] else ""))
    counts = {verdict: sum(1 for row in found if row["verdict"] == verdict) for verdict in
              ("verified", "seen", "waiting", "unknown", "differs")}
    if not as_json:
        click.echo(f"{len(found)} open drafts: " + ", ".join(f"{n} {verdict}" for verdict, n in counts.items() if n))
    if counts["differs"]:
        raise SystemExit(1)


@drafts.command("versions")
@click.argument("draft_id")
@click.option("--text", "with_text", is_flag=True, default=False, help="The words of each version too.")
@click.option("--json", "as_json", is_flag=True, default=False, help="One JSON object per version, with its words.")
def drafts_versions(draft_id: str, with_text: bool, as_json: bool) -> None:
    """The versions tide kept of a draft, oldest first, and of earlier drafts that named the same session."""
    from tide_runtime.draft_whole import versions
    from tide_runtime.pane_drafts import DraftStore

    try:
        rows = versions(DraftStore(get_config_dir()), draft_id)
    except LookupError as error:
        raise click.ClickException(str(error))
    for row in rows:
        if as_json:
            click.echo(json.dumps(row))
            continue
        click.echo(f"{row['draft']}  v{row['version']:<3} {str(row['at'])[:16]}  {row['chars']} chars"
                   + (f"\n{row['text']}\n" if with_text else f"  ...{' '.join(row['text'].split())[-60:]}"))


@drafts.command("revert")
@click.argument("draft_id")
@click.option("--version", "version", type=int, required=True, help="The version to give back (`tide drafts versions`).")
@click.option("--from", "source", default="", help="The earlier draft that version belongs to, when it is another id.")
@click.option("--by", "by", default="", help="The person's node id, when a door such as /tide acts for them: the event's actor.")
def drafts_revert(draft_id: str, version: int, source: str, by: str) -> None:
    """Give an earlier version of a draft back, at its prompt too, never with Enter: tide.draft.reverted.

    Refused when the prompt holds other words than the draft's. The words before it stay a version."""
    from tide_runtime.draft_whole import revert
    from tide_runtime.pane_drafts import DraftStore

    try:
        event = revert(DraftStore(get_config_dir()), draft_id, version, source, by=by)
    except (LookupError, RuntimeError) as error:
        raise click.ClickException(str(error))
    payload = event["payload"]
    click.echo(f"{event['event_type']}  {event['subject']['id']}  {payload['pane']}  version {version}, "
               f"{payload['chars']} chars, {payload['placed']}")


@drafts.command("shell-setup")
def drafts_shell_setup() -> None:
    """Print the file an interactive bash sources to hand its line to tide: `source "$(tide drafts shell-setup)"`.

    The package miadi-tide loads it in every login shell inside tmux."""
    from tide_runtime.shell_line import SCRIPT

    click.echo(str(SCRIPT))


@drafts.command("restore")
@click.option("--dry-run", is_flag=True, default=False, help="Print the plan and touch nothing.")
def drafts_restore(dry_run: bool) -> None:
    """Type the drafts of an earlier tmux server back at their prompts, without Enter.

    `tide agents restore` does this after every tmux start; this is for when it did not run."""
    from tide_runtime.agent_restore import restore_drafts

    try:
        restore_drafts(get_config_dir(), dry_run=dry_run, echo=click.echo)
    except Exception as error:
        raise click.ClickException(str(error))


@main.group()
@click.option("--config", "config_path", type=click.Path(path_type=Path), default=None,
              help="A clock.yml other than <state root>/clock.yml.")
@click.pass_context
def clock(ctx: click.Context, config_path: Path | None) -> None:
    """The clock of delayed resolution: a delay's event and its circle, shortly before its date."""
    from tide_runtime.clock import load_clock_config

    ctx.obj["clock_config"] = load_clock_config(config_path)


@clock.command("list")
@click.option("--json", "as_json", is_flag=True, default=False, help="One JSON object per delay.")
@click.pass_context
def clock_list(ctx: click.Context, as_json: bool) -> None:
    """Every open delay the clock reads, by date: waiting, due, or owed, and whether it was announced."""
    from datetime import datetime, timezone

    from tide_runtime.clock import announced, is_due, read_delays

    config = ctx.obj["clock_config"]
    now = datetime.now(timezone.utc)
    seen = announced(config.state_dir)
    for delay in read_delays(config):
        state = "owed" if now >= delay.resolve_by else "due" if is_due(delay, now, config.lead_minutes) else "waiting"
        prompt = (delay.follow_up_prompt or {}).get("address")
        if as_json:
            click.echo(json.dumps({"delay": delay.key, "resolve_by": delay.resolve_by.isoformat(),
                                   "state": state, "announced": delay.announcement in seen,
                                   "title": delay.title, "follow_up_prompt": prompt,
                                   "sources": delay.sources}, ensure_ascii=False))
        else:
            mark = "announced" if delay.announcement in seen else "-"
            click.echo(f"{delay.resolve_by.astimezone():%Y-%m-%d %H:%M}  {state:<7} {mark:<9}  "
                       f"{delay.title[:70]}  {prompt or '(no follow-up prompt)'}")


@clock.command("tick")
@click.pass_context
def clock_tick(ctx: click.Context) -> None:
    """Run one tick now, as the daemon does: announce what is due and open its circle."""
    from tide_runtime.clock import tick

    for event in tick(ctx.obj["clock_config"], log=AuditLogger().log_daemon_event):
        click.echo(json.dumps(event, ensure_ascii=False))


@main.group()
def operator() -> None:
    """Operator-facing prototype commands."""


@operator.command("report")
@click.option("--format", "fmt", default="text", type=click.Choice(["text", "json"]))
@click.pass_context
def operator_report(ctx: click.Context, fmt: str) -> None:
    """Print a readable live desktop consolidation report."""
    cfg: NavigatorConfig = ctx.obj["config"]
    detector = _get_detector(cfg)
    report = OperatorReporter(detector).build_report()

    if fmt == "json":
        click.echo(json.dumps(report.to_dict(), indent=2))
        return

    click.echo(format_operator_report(report))


@operator.command("checkpoint")
@click.option("--target", default=None, help="Optional explicit target for peek excerpt.")
@click.option("--peek-lines", default=80, type=int, help="Scrollback lines for --target.")
@click.option("--format", "fmt", default="text", type=click.Choice(["text", "json"]))
@click.option("--write", "write_artifacts", is_flag=True, default=False,
              help="Write Markdown and JSON handoff artifacts.")
@click.pass_context
def operator_checkpoint(
    ctx: click.Context,
    target: str | None,
    peek_lines: int,
    fmt: str,
    write_artifacts: bool,
) -> None:
    """Read-only operator checkpoint: know before entering."""
    cfg: NavigatorConfig = ctx.obj["config"]
    detector = _get_detector(cfg)
    report = build_operator_checkpoint(
        detector,
        target=target,
        peek_lines=peek_lines,
    )

    if write_artifacts:
        paths = write_operator_checkpoint(
            report,
            source_command=_checkpoint_source_command(target, peek_lines, fmt),
        )
        if fmt == "json":
            click.echo(json.dumps(paths.to_dict(), indent=2))
            return
        click.echo(f"Markdown: {paths.markdown_path}")
        click.echo(f"JSON: {paths.json_path}")
        return

    if fmt == "json":
        click.echo(json.dumps(report.to_dict(), indent=2))
        return

    click.echo(format_operator_checkpoint(report))


@operator.command("steer-proposal")
@click.argument("target")
@click.option("--message", default=None, help="Inline proposed steer message.")
@click.option("--message-file", type=click.Path(
    exists=True,
    dir_okay=False,
    path_type=Path,
), default=None, help="File containing the proposed steer message.")
@click.option("--peek-lines", default=0, type=int,
              help="Include this many recent scrollback lines. 0 disables peek.")
@click.option("--format", "fmt", default="text", type=click.Choice(["text", "json"]))
@click.option("--write", "write_artifacts", is_flag=True, default=False,
              help="Write Markdown and JSON steer proposal artifacts.")
@click.pass_context
def operator_steer_proposal(
    ctx: click.Context,
    target: str,
    message: str | None,
    message_file: Path | None,
    peek_lines: int,
    fmt: str,
    write_artifacts: bool,
) -> None:
    """Build a human-reviewable steer proposal without sending anything."""
    proposed_message = _load_steer_message(message, message_file)
    cfg: NavigatorConfig = ctx.obj["config"]
    detector = _get_detector(cfg)
    source_command = source_command_for_steer_proposal(
        target,
        message=message,
        message_file=message_file,
        peek_lines=peek_lines,
        fmt=fmt,
        write=write_artifacts,
    )
    proposal = build_operator_steer_proposal(
        detector,
        target=target,
        message=proposed_message,
        source_command=source_command,
        peek_lines=peek_lines,
    )

    if write_artifacts:
        paths = write_operator_steer_proposal(proposal)
        if fmt == "json":
            click.echo(json.dumps(paths.to_dict(), indent=2))
            return
        click.echo(f"Markdown: {paths.markdown_path}")
        click.echo(f"JSON: {paths.json_path}")
        return

    if fmt == "json":
        click.echo(json.dumps(proposal.to_dict(), indent=2))
        return

    click.echo(format_operator_steer_proposal(proposal))


@operator.command("send")
@click.argument("target")
@click.option("--message", default=None, help="Inline reviewed message to send.")
@click.option("--message-file", type=click.Path(
    exists=True,
    dir_okay=False,
    path_type=Path,
), default=None, help="File containing the reviewed message to send.")
@click.option("--proposal-file", type=click.Path(
    exists=True,
    dir_okay=False,
    path_type=Path,
), default=None, help="Reviewed steer proposal JSON artifact to apply.")
@click.option("--format", "fmt", default="text", type=click.Choice(["text", "json"]))
@click.option("--run", "run_it", is_flag=True, default=False,
              help="Execute tmux send-keys instead of printing the dry-run plan.")
@click.pass_context
def operator_send(
    ctx: click.Context,
    target: str,
    message: str | None,
    message_file: Path | None,
    proposal_file: Path | None,
    fmt: str,
    run_it: bool,
) -> None:
    """Print or execute a guarded tmux send/apply for one explicit target."""
    try:
        reviewed_message, message_source = load_reviewed_send_message(
            message=message,
            message_file=message_file,
            proposal_file=proposal_file,
        )
    except ValueError as exc:
        raise click.UsageError(str(exc)) from exc
    if not reviewed_message.strip():
        raise click.UsageError("Reviewed send message cannot be empty.")

    cfg: NavigatorConfig = ctx.obj["config"]
    detector = _get_detector(cfg)
    source_command = source_command_for_send(
        target,
        message=message,
        message_file=message_file,
        proposal_file=proposal_file,
        fmt=fmt,
        run=run_it,
    )
    try:
        plan = build_operator_send_plan(
            detector,
            target=target,
            message=reviewed_message,
            message_source=message_source,
            source_command=source_command,
        )
    except ValueError as exc:
        raise click.UsageError(str(exc)) from exc

    if not run_it:
        if fmt == "json":
            click.echo(json.dumps(plan.to_dict(), indent=2))
            return
        click.echo(format_operator_send_plan(plan))
        return

    if plan.resolution_status != "resolved":
        console.print(
            "[yellow]Send/apply execution requires a currently resolved tmux target.[/yellow] "
            "Run `tide operator terminals` and retry with a visible target."
        )
        sys.exit(2)
    if cfg.mode != NavigatorMode.ACTIVE_CONTROLLER:
        console.print(
            "[yellow]Send/apply execution requires ACTIVE_CONTROLLER mode.[/yellow] "
            "Run `tide mode controller` from a local interactive terminal first."
        )
        sys.exit(2)
    if not sys.stdin.isatty():
        console.print(
            "[yellow]Send/apply execution requires an interactive local terminal.[/yellow] "
            "Run the printed dry-run commands manually from your shell."
        )
        sys.exit(2)

    try:
        execute_operator_send(plan)
    except RuntimeError as exc:
        console.print(f"[red]{exc}[/red]")
        sys.exit(1)
    if fmt == "json":
        payload = plan.to_dict()
        payload["executed"] = True
        click.echo(json.dumps(payload, indent=2))
        return
    console.print(f"[green]Sent[/green] reviewed message to [bold]{target}[/bold].")


@operator.command("terminals")
@click.option(
    "--domain",
    default=None,
    help="Filter to one detected domain.",
)
@click.option("--format", "fmt", default="table", type=click.Choice(["table", "json"]))
@click.pass_context
def operator_terminals(ctx: click.Context, domain: str | None, fmt: str) -> None:
    """List tmux terminal targets with attach commands."""
    cfg: NavigatorConfig = ctx.obj["config"]
    detector = _get_detector(cfg)
    targets = TerminalInventory(detector).list_targets(domain=domain)

    if fmt == "json":
        click.echo(json.dumps([target.to_dict() for target in targets], indent=2))
        return

    if not targets:
        console.print("[dim]No tmux terminals detected.[/dim]")
        return

    table = Table(title="Operator Terminals")
    table.add_column("ID", style="bold cyan")
    table.add_column("Pane", style="dim")
    table.add_column("Domain")
    table.add_column("Attached", justify="right")
    table.add_column("Command")
    table.add_column("CWD")
    table.add_column("Attach")
    for target in targets:
        table.add_row(
            target.terminal_id,
            target.pane_id,
            target.domain_id or "[dim]unknown[/dim]",
            str(target.session_attached),
            target.command,
            target.cwd,
            target.attach_command,
        )
    console.print(table)


@operator.command("attach")
@click.argument("target")
@click.option("--run", "run_it", is_flag=True, default=False,
              help="Execute the attach/switch instead of printing commands.")
@click.pass_context
def operator_attach(ctx: click.Context, target: str, run_it: bool) -> None:
    """Print or execute tmux attach commands for a terminal target."""
    cfg: NavigatorConfig = ctx.obj["config"]
    resolved = TerminalInventory(_get_detector(cfg)).find_target(target)
    commands = attach_commands(resolved, target)

    if not run_it:
        if resolved is not None:
            console.print(
                f"[bold]Target:[/bold] {resolved.terminal_id} "
                f"[dim]pane={resolved.pane_id} cwd={resolved.cwd}[/dim]"
            )
        console.print(commands["attach"])
        console.print(f"[dim]{commands['switch']}[/dim]")
        if commands["select_pane"]:
            console.print(f"[dim]{commands['select_pane']}[/dim]")
        return

    if cfg.mode != NavigatorMode.ACTIVE_CONTROLLER:
        console.print(
            "[yellow]Attach execution requires ACTIVE_CONTROLLER mode.[/yellow] "
            "Run `tide mode controller` from a local interactive terminal first."
        )
        sys.exit(2)
    if not sys.stdin.isatty():
        console.print(
            "[yellow]Attach execution requires an interactive local terminal.[/yellow] "
            "Run the printed command manually from your shell."
        )
        sys.exit(2)
    sys.exit(run_attach(resolved, target))


@operator.command("peek")
@click.argument("target")
@click.option("--lines", default=80, type=int, help="Recent scrollback lines to capture.")
@click.option("--format", "fmt", default="text", type=click.Choice(["text", "json"]))
@click.pass_context
def operator_peek(ctx: click.Context, target: str, lines: int, fmt: str) -> None:
    """Capture recent scrollback for a tmux target without attaching."""
    cfg: NavigatorConfig = ctx.obj["config"]
    resolved = TerminalInventory(_get_detector(cfg)).find_target(target)
    capture = capture_pane(resolved, target, lines=lines)
    content = capture.content

    if content is None:
        if fmt == "json":
            click.echo(json.dumps({
                "target": target,
                "resolved": None,
                "content": None,
                "alternate_screen": capture.alternate_screen,
            }, indent=2))
            return
        console.print(f"[yellow]Could not capture tmux target:[/yellow] {target}")
        sys.exit(1)

    if fmt == "json":
        click.echo(json.dumps({
            "target": target,
            "resolved": resolved.to_dict() if resolved is not None else None,
            "content": content,
            "alternate_screen": capture.alternate_screen,
        }, indent=2))
        return

    if resolved is not None:
        console.print(
            f"[bold]Target:[/bold] {resolved.terminal_id} "
            f"[dim]pane={resolved.pane_id} cwd={resolved.cwd}[/dim]"
        )
    click.echo(content)


@operator.command("transcript")
@click.argument("target")
@click.option("--limit", default=0, type=int, help="Newest entries to return; 0 returns the whole dialogue.")
@click.option("--format", "fmt", default="text", type=click.Choice(["text", "json"]))
@click.option("--verbatim", is_flag=True, help="Keep each tool call's whole input and result (jgwill/Miadi#1031).")
def operator_transcript(target: str, limit: int, fmt: str, verbatim: bool) -> None:
    """The dialogue of the agent in a tmux pane, read from its transcript (jgwill/Miadi#726).

    A Claude Code pane draws on the alternate screen, so `operator peek` holds one
    screenful. This reads the human inputs and the agent's replies from the session file.
    """
    from tide_runtime.transcript import format_dialogue, pane_dialogue

    result = pane_dialogue(target, limit=max(0, limit), verbatim=verbatim)
    if fmt == "json":
        click.echo(json.dumps(result, indent=2))
        return
    if result["error"]:
        console.print(f"[yellow]{result['error']}[/yellow]")
        sys.exit(1)
    click.echo(format_dialogue(result["entries"], verbatim=verbatim))


@operator.group("registry")
def operator_registry() -> None:
    """Append-only terminal registry snapshots."""


@operator_registry.command("save")
@click.option("--format", "fmt", default="table", type=click.Choice(["table", "json"]))
@click.pass_context
def operator_registry_save(ctx: click.Context, fmt: str) -> None:
    """Append the current operator terminal snapshot to JSONL."""
    cfg: NavigatorConfig = ctx.obj["config"]
    detector = _get_detector(cfg)
    targets = TerminalInventory(detector).list_targets()
    registry = TerminalRegistry()
    record = registry.append_snapshot(targets)

    if fmt == "json":
        payload = record.to_dict()
        payload["path"] = str(registry.path)
        click.echo(json.dumps(payload, indent=2))
        return

    console.print(
        f"[green]Saved[/green] {len(record.terminals)} terminal(s) "
        f"at [bold]{record.recorded_at}[/bold]"
    )
    console.print(f"[dim]{registry.path}[/dim]")


@operator_registry.command("last-known")
@click.option("--format", "fmt", default="table", type=click.Choice(["table", "json"]))
def operator_registry_last_known(fmt: str) -> None:
    """Show the newest persisted terminal snapshot."""
    registry = TerminalRegistry()
    record = registry.last_snapshot()
    if record is None:
        if fmt == "json":
            click.echo(json.dumps({
                "path": str(registry.path),
                "record": None,
            }, indent=2))
            return
        console.print("[dim]No terminal registry snapshots found.[/dim]")
        console.print(f"[dim]{registry.path}[/dim]")
        return

    if fmt == "json":
        click.echo(json.dumps({
            "path": str(registry.path),
            "record": record.to_dict(),
        }, indent=2))
        return

    table = Table(title=f"Last-Known Operator Terminals — {record.recorded_at}")
    table.add_column("ID", style="bold cyan")
    table.add_column("Pane", style="dim")
    table.add_column("Domain")
    table.add_column("Command")
    table.add_column("CWD")
    table.add_column("Attach")
    for entry in record.terminals:
        table.add_row(
            str(entry.observed.get("terminal_id", "")),
            str(entry.observed.get("pane_id", "")),
            str(
                entry.inferred.get("domain_id")
                or "[dim]unknown[/dim]"
            ),
            str(entry.observed.get("command", "")),
            str(entry.observed.get("cwd", "")),
            str(entry.inferred.get("attach_command", "")),
        )
    console.print(table)
    console.print(f"[dim]{registry.path}[/dim]")


@operator_registry.command("drift")
@click.option("--format", "fmt", default="table", type=click.Choice(["table", "json"]))
@click.pass_context
def operator_registry_drift(ctx: click.Context, fmt: str) -> None:
    """Compare current terminals with the last-known registry snapshot."""
    cfg: NavigatorConfig = ctx.obj["config"]
    detector = _get_detector(cfg)
    current_targets = TerminalInventory(detector).list_targets()
    registry = TerminalRegistry()
    report = registry.compare_drift(current_targets)

    if fmt == "json":
        payload = report.to_dict()
        payload["path"] = str(registry.path)
        click.echo(json.dumps(payload, indent=2))
        return

    console.print(
        "[bold]Terminal Registry Drift[/bold] "
        f"current={report.current_count} last_known={report.last_known_count}"
    )
    if report.baseline_recorded_at:
        console.print(f"[dim]baseline: {report.baseline_recorded_at}[/dim]")
    else:
        console.print("[dim]baseline: none[/dim]")

    rows = report.added + report.removed + report.changed
    if not rows:
        console.print("[green]No drift detected.[/green]")
        return

    table = Table(title="Drift")
    table.add_column("Type")
    table.add_column("ID", style="bold cyan")
    table.add_column("Pane", style="dim")
    table.add_column("Changes")
    for item in rows:
        table.add_row(
            item.change_type,
            item.terminal_id,
            item.pane_id,
            _format_registry_drift_changes(item.to_dict()),
        )
    console.print(table)
    console.print(f"[dim]{registry.path}[/dim]")


def _format_registry_drift_changes(item: dict) -> str:
    observed = item.get("observed_changes", {})
    inferred = item.get("inferred_changes", {})
    parts: list[str] = []
    if observed:
        parts.append("observed:" + ",".join(sorted(observed)))
    if inferred:
        parts.append("inferred:" + ",".join(sorted(inferred)))
    return " ".join(parts) or "-"


def _checkpoint_source_command(
    target: str | None,
    peek_lines: int,
    fmt: str,
) -> str:
    parts = ["tide", "operator", "checkpoint"]
    if target:
        parts.extend(["--target", target, "--peek-lines", str(peek_lines)])
    if fmt == "json":
        parts.extend(["--format", "json"])
    parts.append("--write")
    return " ".join(parts)


def _load_steer_message(
    message: str | None,
    message_file: Path | None,
) -> str:
    if bool(message) == bool(message_file):
        raise click.UsageError("Provide exactly one of --message or --message-file.")
    if message_file is not None:
        loaded = message_file.read_text().strip()
    else:
        loaded = (message or "").strip()
    if not loaded:
        raise click.UsageError("Steer proposal message cannot be empty.")
    return loaded


# ---------------------------------------------------------------------------
# context
# ---------------------------------------------------------------------------


@main.command()
@click.option(
    "--domain",
    default=None,
    help="Filter by domain name.",
)
@click.option("--since", default=None,
              help="Filter to activity since a relative time (e.g. 30m, 2h, 1d)")
@click.option("--format", "fmt", default="table", type=click.Choice(["json", "table", "summary"]))
@click.pass_context
def context(ctx: click.Context, domain: str | None, since: str | None, fmt: str) -> None:
    """Show environment context snapshot (R2)."""
    cfg: NavigatorConfig = ctx.obj["config"]
    detector = _get_detector(cfg)
    engine = _get_engine(cfg, detector)

    snapshot = engine.get_context(domain_id=domain, since=since)

    if fmt == "json":
        click.echo(json.dumps(snapshot.to_dict(), indent=2))
        return

    if fmt == "summary":
        console.print(f"[bold]Context Snapshot[/bold] — {snapshot.timestamp}")
        for u, count in snapshot.domain_summary.items():
            console.print(f"  [cyan]{u}[/cyan]: {count} observed item(s)")
        return

    # Table view
    title = f"Context Snapshot — {snapshot.timestamp}"
    if domain:
        title += f" (domain: {domain})"
    table = Table(title=title)
    table.add_column("Pane", style="dim")
    table.add_column("Domain", style="bold cyan")
    table.add_column("Conf", justify="right")
    table.add_column("CWD")
    table.add_column("Recent Command", style="dim")

    for t in snapshot.terminals:
        last_cmd = t.recent_commands[-1] if t.recent_commands else ""
        table.add_row(
            t.tmux_pane,
            t.domain_id or "[dim]unknown[/dim]",
            str(t.domain_confidence),
            t.cwd,
            last_cmd[:_MAX_COMMAND_DISPLAY_LENGTH],
        )

    console.print(table)
    if snapshot.desktop_windows:
        window_table = Table(title="Desktop Windows")
        window_table.add_column("Window", style="dim")
        window_table.add_column("App")
        window_table.add_column("Domain", style="bold cyan")
        window_table.add_column("Focus")
        window_table.add_column("CWD")
        window_table.add_column("Title", style="dim")
        for w in snapshot.desktop_windows:
            window_table.add_row(
                w.window_id,
                w.app,
                w.domain_id or "[dim]unknown[/dim]",
                w.focus_state,
                w.cwd or "",
                w.title[:_MAX_COMMAND_DISPLAY_LENGTH],
            )
        console.print(window_table)

    if not snapshot.terminals and not snapshot.desktop_windows:
        console.print("[dim]No context data. Run `tide daemon` to collect context.[/dim]")


# ---------------------------------------------------------------------------
# session group
# ---------------------------------------------------------------------------


@main.group()
def session() -> None:
    """Manage named sessions (R7)."""


@session.command("new")
@click.argument("name")
@click.option("--cwd", type=click.Path(
    exists=True,
    file_okay=False,
    path_type=Path,
), default=None, help="Working directory for the tmux session.")
@click.option("--command", default=None,
              help="Optional shell command to start inside the tmux session.")
@click.option("--format", "fmt", default="text", type=click.Choice(["text", "json"]))
@click.option("--run", "run_it", is_flag=True, default=False,
              help="Create the tmux session instead of printing the dry-run plan.")
@click.pass_context
def session_new(
    ctx: click.Context,
    name: str,
    cwd: Path | None,
    command: str | None,
    fmt: str,
    run_it: bool,
) -> None:
    """Plan or create a tmux-backed named session."""
    cfg: NavigatorConfig = ctx.obj["config"]
    source_command = source_command_for_named_session(
        "new",
        name,
        cwd=cwd,
        command=command,
        fmt=fmt,
        run=run_it,
    )
    try:
        plan = build_named_tmux_session_plan(
            name,
            cwd=cwd,
            command=command,
            source_command=source_command,
        )
    except ValueError as exc:
        raise click.UsageError(str(exc)) from exc

    if not run_it:
        if fmt == "json":
            click.echo(json.dumps(plan.to_dict(), indent=2))
            return
        click.echo(format_named_tmux_session_plan(plan, action="new"))
        return

    _require_controller_execution(cfg, "Named session creation")
    try:
        execute_named_tmux_new(plan)
    except RuntimeError as exc:
        console.print(f"[red]{exc}[/red]")
        sys.exit(1)

    recorded = asyncio.run(_record_named_tmux_session(cfg, plan))
    if fmt == "json":
        payload = plan.to_dict()
        payload["executed"] = True
        payload["session_id"] = recorded.session_id
        click.echo(json.dumps(payload, indent=2))
        return
    console.print(
        f"[green]Created[/green] tmux session [bold]{plan.name}[/bold] "
        f"[dim]({recorded.session_id[:8]})[/dim]"
    )


@session.command("attach")
@click.argument("name")
@click.option("--format", "fmt", default="text", type=click.Choice(["text", "json"]))
@click.option("--run", "run_it", is_flag=True, default=False,
              help="Attach/switch to the tmux session instead of printing commands.")
@click.pass_context
def session_attach(
    ctx: click.Context,
    name: str,
    fmt: str,
    run_it: bool,
) -> None:
    """Plan or enter a tmux-backed named session."""
    cfg: NavigatorConfig = ctx.obj["config"]
    source_command = source_command_for_named_session(
        "attach",
        name,
        fmt=fmt,
        run=run_it,
    )
    try:
        plan = build_named_tmux_session_plan(
            name,
            source_command=source_command,
        )
    except ValueError as exc:
        raise click.UsageError(str(exc)) from exc

    if not run_it:
        if fmt == "json":
            click.echo(json.dumps(plan.to_dict(), indent=2))
            return
        click.echo(format_named_tmux_session_plan(plan, action="attach"))
        return

    _require_controller_execution(cfg, "Named session attach")
    try:
        exit_code = execute_named_tmux_attach(plan)
    except RuntimeError as exc:
        console.print(f"[red]{exc}[/red]")
        sys.exit(1)
    if exit_code != 0:
        console.print(f"[red]tmux attach failed[/red] for session {plan.name!r}")
        sys.exit(exit_code)

    recorded = asyncio.run(_resume_or_record_named_tmux_session(cfg, plan))
    if fmt == "json":
        payload = plan.to_dict()
        payload["executed"] = True
        payload["session_id"] = recorded.session_id
        click.echo(json.dumps(payload, indent=2))
        return
    console.print(
        f"[green]Attached[/green] tmux session [bold]{plan.name}[/bold] "
        f"[dim]({recorded.session_id[:8]})[/dim]"
    )
    sys.exit(exit_code)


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


def _require_controller_execution(cfg: NavigatorConfig, action: str) -> None:
    if cfg.mode != NavigatorMode.ACTIVE_CONTROLLER:
        console.print(
            "  From your local terminal run:\n"
            "    [bold]tide mode controller[/bold]\n"
            "  Then re-run this command with [bold]--run[/bold].\n"
            "  Or omit [bold]--run[/bold] to get a dry-run with the exact tmux commands to run yourself.\n"
            f"[yellow]⚠ {action} requires ACTIVE_CONTROLLER mode.[/yellow]"
        )
        sys.exit(2)

    # Permit non-interactive execution if TIDE_ALLOW_NON_INTERACTIVE_RUN is set (e.g. from Tide Studio)
    if not sys.stdin.isatty() and os.environ.get("TIDE_ALLOW_NON_INTERACTIVE_RUN") != "1":
        console.print(
            f"[yellow]{action} requires an interactive local terminal.[/yellow] "
            "Run the printed dry-run commands manually from your shell."
        )
        sys.exit(2)


async def _record_named_tmux_session(
    cfg: NavigatorConfig,
    plan: NamedTmuxSessionPlan,
) -> NamedSession:
    store = SessionStore(cfg.session_db_path)
    existing = await store.get_session(plan.name)
    if existing is None:
        session_obj = await store.create_session(plan.name)
    else:
        session_obj = existing
    continuation = {
        **session_obj.continuation,
        "runtime": "tmux",
        "tmux_session": plan.name,
        "cwd": plan.cwd,
        "command": plan.command,
    }
    await store.update_session(
        session_obj.session_id,
        context_refs=session_obj.context_refs,
        continuation=continuation,
    )
    updated = await store.get_session(plan.name)
    return updated or session_obj


async def _resume_or_record_named_tmux_session(
    cfg: NavigatorConfig,
    plan: NamedTmuxSessionPlan,
) -> NamedSession:
    store = SessionStore(cfg.session_db_path)
    session_obj = await store.resume_session(plan.name, channel="tmux")
    if session_obj is not None:
        return session_obj
    return await _record_named_tmux_session(cfg, plan)


# ---------------------------------------------------------------------------
# companion group (jgwill/Miadi#714)
# ---------------------------------------------------------------------------


@main.group()
def companion() -> None:
    """Companion seats bound to an episode: open, re-arm or archive (jgwill/Miadi#714)."""


@companion.command("open")
@click.option("--episode", "episode_ref", default=None,
              help="Episode number, vessel folder name, or vessel path.")
@click.option("--conversation", "conversation_ref", default=None,
              help="Instead of --episode: the folder of a further conversation in an episode, another person's.")
@click.option("--ceremony", "ceremony_ref", default=None,
              help="With --episode: the ceremony the seat takes its place in. Default: the episode's root ceremony.")
@click.option("--person", default=None,
              help="With --episode: who talks with the companion. Needed to start a new conversation in a ceremony.")
@click.option("--seat", "seat_key", default="mia", show_default=True,
              type=click.Choice(sorted(COMPANION_SEATS)),
              help="Which companion seat to open.")
@click.option("--add-dir", "add_dirs", multiple=True, type=click.Path(
    exists=True, file_okay=False, path_type=Path,
), help="Extra directory for the seat (repeatable), passed to the launcher.")
@click.option("--brief", type=click.Path(exists=True, dir_okay=False, path_type=Path), default=None,
              help="A handoff the starter prompt asks the seat to read first.")
@click.option("--archive", is_flag=True, default=False,
              help="On the person's word: rename the existing session -arch-<yyMMddHHmm> and open a new one.")
@click.option("--model", default=None,
              help="The model the seat's agent starts on (claude-fable-5-2); default the launcher's own.")
@click.option("--code-mode", is_flag=True, default=False,
              help="Start the seat's agent in Code Mode (CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1), for it alone.")
@click.option("--format", "fmt", default="text", type=click.Choice(["text", "json"]))
@click.option("--ready-timeout", default=120.0, show_default=True, type=float,
              help="Seconds to wait for the seat's prompt before typing anything.")
@click.option("--run", "run_it", is_flag=True, default=False,
              help="Carry out the plan instead of printing it.")
@click.pass_context
def companion_open(
    ctx: click.Context,
    episode_ref: str | None,
    conversation_ref: str | None,
    ceremony_ref: str | None,
    person: str | None,
    seat_key: str,
    add_dirs: tuple[Path, ...],
    brief: Path | None,
    archive: bool,
    model: str | None,
    code_mode: bool,
    fmt: str,
    ready_timeout: float,
    run_it: bool,
) -> None:
    """Leave a companion seat listening on an episode, primed with where it stands.

    Dry run by default. The session is episode-<N>-<seat>-companion in the episode vessel.
    An existing session is re-armed; --archive renames it and opens a new one. When that tmux session is
    gone, or holds only the shell a reboot left, the companion it last held is resumed with what it knows,
    on its model and in Code Mode if it ran so. --brief opens a new one.

    The seat takes its place in a ceremony of the episode: the one --ceremony names, else the episode's root
    ceremony. An episode with no root ceremony is refused, with the reason. The root ceremony's Mia is the
    episode's own seat. In another ceremony, and for a companion that answers only in a conversation (orpheus),
    the seat is that of the ceremony's open conversation with it, or of a new one that --person starts.

    With --conversation the seat is that of another person's conversation in the episode. It runs in the
    conversation's folder, as episode-<N>-<yyMMddHHmm>-<seat>-companion, beside the episode's own seat.
    A conversation about a composition of the studio runs as
    composition-<shelf>-<slug>-<yyMMddHHmm>-<seat>-companion.
    """
    from tide_runtime.companion import (
        Ceremony,
        NoRootCeremony,
        build_companion_plan,
        execute_companion_plan,
        format_companion_plan,
        place_in_ceremony,
        refuse_without_ceremony,
        resolve_ceremony,
        resolve_conversation,
        resolve_episode,
        source_command_for_companion,
        validate_model,
    )

    cfg: NavigatorConfig = ctx.obj["config"]
    seat = COMPANION_SEATS[seat_key]
    if bool(episode_ref) == bool(conversation_ref):
        raise click.UsageError("name one of --episode and --conversation")
    if conversation_ref and (ceremony_ref or person):
        raise click.UsageError("a conversation's folder names its ceremony and its person: "
                               "--ceremony and --person go with --episode")
    try:
        model = validate_model(model)
    except ValueError as exc:
        raise click.UsageError(str(exc)) from exc
    resolved_dirs = [directory.expanduser().resolve() for directory in add_dirs]
    brief_path = brief.expanduser().resolve() if brief else None
    ceremony: Ceremony | None = None
    no_ceremony = ""
    try:
        if conversation_ref:
            episode = resolve_conversation(conversation_ref, seat)
            if episode.ceremony:
                ceremony = Ceremony(id=episode.ceremony, named=True)
        else:
            episode = resolve_episode(episode_ref)
            try:
                ceremony = resolve_ceremony(episode, ceremony_ref)
                episode = place_in_ceremony(episode, seat, ceremony, person=person)
            except NoRootCeremony as exc:
                no_ceremony = str(exc)
    except ValueError as exc:
        raise click.UsageError(str(exc)) from exc
    plan = build_companion_plan(
        episode,
        seat,
        add_dirs=resolved_dirs,
        brief=brief_path,
        archive=archive,
        model=model,
        code_mode=code_mode,
        ceremony=ceremony,
        source_command=source_command_for_companion(
            conversation_ref or episode_ref, seat_key, add_dirs=resolved_dirs, brief=brief_path,
            archive=archive, fmt=fmt, run=run_it, model=model, code_mode=code_mode,
            conversation=bool(conversation_ref), ceremony=ceremony_ref, person=person,
        ),
    )
    if no_ceremony:
        refuse_without_ceremony(plan, no_ceremony)

    if not run_it:
        if fmt == "json":
            click.echo(json.dumps(plan.to_dict(), indent=2))
        else:
            click.echo(format_companion_plan(plan))
        return

    _require_controller_execution(cfg, "Opening a companion seat")
    if plan.refused:
        if fmt == "json":
            click.echo(json.dumps({**plan.to_dict(), "executed": False}, indent=2))
        else:
            click.echo(format_companion_plan(plan))
        sys.exit(4)
    try:
        result = execute_companion_plan(plan, ready_timeout=ready_timeout)
    except RuntimeError as exc:
        console.print(f"[red]{exc}[/red]")
        sys.exit(1)
    recorded = asyncio.run(_record_companion_session(cfg, plan, result))

    if fmt == "json":
        payload = plan.to_dict()
        payload["executed"] = True
        payload["run"] = result.to_dict()
        payload["session_id"] = recorded.session_id if recorded else None
        click.echo(json.dumps(payload, indent=2))
    else:
        click.echo(format_companion_plan(plan))
        click.echo("")
        click.echo("Run")
        for step in result.steps:
            detail = " ".join(f"{key}={value}" for key, value in step.items() if key not in ("at", "step"))
            click.echo(f"  {step['at']}  {step['step']}" + (f"  {detail}" if detail else ""))
        for warning in result.warnings:
            click.echo(f"  warning: {warning}")
        if recorded:
            click.echo(f"tide session row: {recorded.session_id[:8]}")
    if result.warnings:
        sys.exit(3)


async def _record_companion_session(cfg: NavigatorConfig, plan: Any, result: Any) -> NamedSession | None:
    """Keep tide's session row in step with the tmux session the plan acted on."""
    from tide_runtime.companion import ARCHIVE_CREATE, CREATE, REARM_LISTENING

    store = SessionStore(cfg.session_db_path)
    existing = await store.get_session(plan.session)
    if plan.state == ARCHIVE_CREATE and existing is not None:
        await store.update_session(
            existing.session_id,
            context_refs=existing.context_refs,
            continuation={**existing.continuation, "archived_as": plan.archive_name},
        )
        await store.archive_session(existing.session_id)
        existing = None
    if existing is None:
        session_obj = await store.create_session(plan.session)
    elif plan.state in (CREATE, REARM_LISTENING):
        session_obj = existing
    else:
        session_obj = await store.resume_session(plan.session, channel="tmux") or existing
    continuation = {
        **session_obj.continuation,
        "runtime": "tmux",
        "tmux_session": plan.session,
        "cwd": plan.episode.path,
        "command": plan.launch,
        "companion": {
            "seat": plan.seat.key,
            "episode": plan.episode.folder,
            **({"conversation": plan.episode.conversation} if plan.episode.conversation else {}),
            **({"ceremony": plan.episode.ceremony} if plan.episode.ceremony else {}),
            "state": plan.state,
            "agent_session_id": result.agent_session_id,
        },
    }
    await store.update_session(session_obj.session_id, context_refs=session_obj.context_refs,
                               continuation=continuation)
    return await store.get_session(plan.session) or session_obj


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
        if not sys.stdin.isatty():
            console.print(
                "[yellow]Requires interactive approval:[/yellow] "
                "only a local human terminal can enable active-controller mode."
            )
            sys.exit(2)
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
        f"[bold green]ironsilk daemon[/bold green] starting "
        f"(interval={interval}s, mode={cfg.mode.value})"
    )
    console.print(f"  Context: {cfg.context_log_path.parent}")
    console.print(f"  Socket:  {cfg.daemon_socket_path}")
    console.print(f"  PID file: {cfg.pid_file_path}")
    console.print("[dim]Press Ctrl+C to stop.[/dim]")

    d = NavigatorDaemon(cfg)
    asyncio.run(d.run(interval=interval))


# ---------------------------------------------------------------------------
# service
# ---------------------------------------------------------------------------


@main.group()
def service() -> None:
    """Turn on and control the daemon, from the units the miadi-tide package ships."""


def _print_service_result(result_stdout: str, result_stderr: str) -> None:
    if result_stdout.strip():
        click.echo(result_stdout.rstrip())
    if result_stderr.strip():
        click.echo(result_stderr.rstrip(), err=True)


def _packaged_unit() -> Path:
    """The miadi-tide unit, or why this host cannot run the daemon from it."""
    packaged = packaged_service_path()
    if packaged is None:
        raise click.ClickException(f"No packaged {SERVICE_NAME} on this host. {MIADI_TIDE_INSTALL}")
    override = user_service_path()
    if override.exists():
        raise click.ClickException(
            f"{override} overrides the packaged {packaged}, which runs /usr/bin/tide. Move it aside, "
            "then: systemctl --user daemon-reload"
        )
    return packaged


def _systemctl_or_fail(*args: str) -> None:
    result = systemctl_user(*args)
    _print_service_result(result.stdout, result.stderr)
    if not result.ok:
        raise click.ClickException(f"systemctl --user {' '.join(args)} failed.")


@service.command("install")
@click.option("--now", is_flag=True, default=False,
              help="Start the daemon and the two timers now as well.")
def service_install(now: bool) -> None:
    """Enable the daemon, its store prune timer and the timer that brings back cut agents and answers
    a relaunched session's trust prompt: the units miadi-tide ships (jgwill/Miadi#1285)."""
    packaged = _packaged_unit()
    _systemctl_or_fail("daemon-reload")
    _systemctl_or_fail("enable", *(["--now"] if now else []), SERVICE_NAME, PRUNE_TIMER, RETURN_TIMER)
    started = "Enabled and started" if now else "Enabled"
    console.print(f"[green]✓[/green] {started} [cyan]{SERVICE_NAME}[/cyan] ({packaged}), "
                  f"[cyan]{PRUNE_TIMER}[/cyan] and [cyan]{RETURN_TIMER}[/cyan]")
    if not now:
        console.print("[dim]Start with:[/dim] tide service start")


@service.command("start")
def service_start() -> None:
    """Start the daemon."""
    _packaged_unit()
    _systemctl_or_fail("start", SERVICE_NAME)
    console.print(f"[green]✓[/green] Started [cyan]{SERVICE_NAME}[/cyan]")


@service.command("stop")
def service_stop() -> None:
    """Stop the daemon."""
    _systemctl_or_fail("stop", SERVICE_NAME)
    console.print(f"[green]✓[/green] Stopped [cyan]{SERVICE_NAME}[/cyan]")


@service.command("restart")
def service_restart() -> None:
    """Restart the daemon."""
    _packaged_unit()
    _systemctl_or_fail("restart", SERVICE_NAME)
    console.print(f"[green]✓[/green] Restarted [cyan]{SERVICE_NAME}[/cyan]")


@service.command("status")
def service_status() -> None:
    """Show the daemon's unit and its status."""
    packaged = _packaged_unit()
    console.print(f"[bold]Unit:[/bold] {packaged}")
    result = systemctl_user("status", "--no-pager", SERVICE_NAME)
    _print_service_result(result.stdout, result.stderr)
    if not result.ok:
        raise click.ClickException("The tide daemon is not active.")


@service.command("uninstall")
def service_uninstall() -> None:
    """Disable the daemon and its two timers; the package keeps its units."""
    _systemctl_or_fail("disable", "--now", SERVICE_NAME, PRUNE_TIMER, RETURN_TIMER)
    console.print(f"[green]✓[/green] Disabled [cyan]{SERVICE_NAME}[/cyan], [cyan]{PRUNE_TIMER}[/cyan] "
                  f"and [cyan]{RETURN_TIMER}[/cyan]")


# ---------------------------------------------------------------------------
# ecf — Environment Context Fabric (R-ECF / jgwill/Miadi#250)
# ---------------------------------------------------------------------------


@main.group()
def ecf() -> None:
    """Environment Context Fabric commands (ECF observation plane)."""


@ecf.command("observe")
@click.option("--stream", is_flag=True, default=False,
              help="Emit events continuously (one per line, JSON).")
@click.option("--format", "fmt", default="table", type=click.Choice(["json", "table"]))
@click.pass_context
def ecf_observe(ctx: click.Context, stream: bool, fmt: str) -> None:
    """Enumerate open windows and processes, emit normalized WindowEvents."""
    observer = DesktopObserver()

    if stream:
        # Continuous mode: emit events once per second until interrupted
        import time
        console.print("[dim]Streaming window events — Ctrl+C to stop[/dim]")
        try:
            while True:
                events = observer.enumerate_windows()
                for ev in events:
                    click.echo(json.dumps(ev.to_dict()))
                time.sleep(1.0)
        except KeyboardInterrupt:
            pass
        return

    events = observer.enumerate_windows()

    if fmt == "json":
        click.echo(json.dumps([e.to_dict() for e in events], indent=2))
        return

    if not events:
        console.print(
            "[dim]No windows detected. "
            "wmctrl / xdotool are optional; falling back to /proc. "
            "Install wmctrl for richer window metadata.[/dim]"
        )
        return

    table = Table(title="Open Windows (ECF Observation)")
    table.add_column("WinID", style="dim")
    table.add_column("App", style="bold cyan")
    table.add_column("PID", justify="right", style="dim")
    table.add_column("CWD")
    table.add_column("Repo Root", style="green")
    table.add_column("Focus")
    table.add_column("Conf", justify="right")

    for ev in events:
        table.add_row(
            ev.window_id,
            ev.app,
            str(ev.pid),
            ev.cwd or "—",
            ev.repo_root or "—",
            ev.focus_state,
            str(ev.context_confidence),
        )
    console.print(table)


# ---------------------------------------------------------------------------
# workspace — workspace management (ECF actuation plane)
# ---------------------------------------------------------------------------


@main.group("workspace")
def workspace() -> None:
    """Manage workspaces (activate, snapshot, resume, list)."""


@workspace.command("activate")
@click.argument("project_path", default=".", type=click.Path(exists=True))
@click.option("--profile", "profile_str", default="coding",
              type=click.Choice([p.value for p in SceneProfile]),
              help="Work profile for the workspace.")
@click.option("--name", "name", default=None, help="Workspace name (default: repo dirname).")
@click.option("--issue", "issue_ref", default=None,
              help="Issue reference (e.g. jgwill/Miadi#250).")
@click.option("--branch", default=None,
              help="Git branch override for profile template resolution.")
@click.option("--from-project", is_flag=True,
              help=f"Load windows config from {PROJECT_CONFIG_DISPLAY} in the project path.")
@click.option("--launch", "do_launch", is_flag=True, default=False,
              help="Also open windows (requires ACTIVE_CONTROLLER mode).")
@click.option("--format", "fmt", default="table", type=click.Choice(["json", "table"]))
@click.pass_context
def workspace_activate(ctx: click.Context, project_path: str, profile_str: str,
                       name: str | None, issue_ref: str | None, branch: str | None,
                       from_project: bool, do_launch: bool, fmt: str) -> None:
    """Activate a workspace for a project directory.

    Records the workspace in the workspace store. With --launch (controller mode only),
    also opens terminal/editor/browser windows.
    """
    cfg: NavigatorConfig = ctx.obj["config"]
    store = WorkspaceStore(cfg.workspace_db_path)
    profile = SceneProfile(profile_str)

    async def _run() -> None:
        if from_project:
            project, config_path = _load_project_config(Path(project_path), discover_parents=True)
            requested_profile = None
            if ctx.get_parameter_source("profile_str") != ParameterSource.DEFAULT:
                requested_profile = profile
            requested_name = None if ctx.get_parameter_source("name") == ParameterSource.DEFAULT else name
            requested_issue = (
                None
                if ctx.get_parameter_source("issue_ref") == ParameterSource.DEFAULT
                else issue_ref
            )
            activation_kwargs = _scene_activation_kwargs_from_project(
                project,
                config_path,
                project_path_hint=Path(project_path),
                profile=requested_profile,
                name=requested_name,
                issue_ref=requested_issue,
                branch=branch,
            )
            sc = await store.activate_workspace(**activation_kwargs)
        else:
            sc = await store.activate_workspace(
                project_path=project_path,
                profile=profile,
                name=name,
                issue_ref=issue_ref,
                branch=branch,
            )

        if do_launch:
            if cfg.mode != NavigatorMode.ACTIVE_CONTROLLER:
                console.print(
                    "[yellow]⚠[/yellow]  --launch requires ACTIVE_CONTROLLER mode.\n"
                    "   Run `tide mode controller` first to enable it."
                )
            else:
                launcher = WorkspaceLauncher()
                errors = launcher.launch(sc)
                if errors:
                    for err in errors:
                        console.print(f"[red]Launch error:[/red] {err}")
                else:
                    console.print("[green]✓[/green] All windows launched.")

        if fmt == "json":
            click.echo(json.dumps(sc.to_dict(), indent=2))
            return

        console.print(
            f"[green]✓ Workspace activated:[/green] [bold]{sc.name}[/bold] "
            f"[dim]({sc.workspace_id[:8]})[/dim]"
        )
        console.print(f"  Project:  {sc.project_path}")
        console.print(f"  Profile:  {sc.profile.value}")
        if sc.issue_ref:
            console.print(f"  Issue:    {sc.issue_ref}")
        console.print(f"  Windows:  {len(sc.windows)}")
        if cfg.mode == NavigatorMode.OBSERVER and not do_launch:
            console.print(
                "[dim]  Tip: add --launch and run `tide mode controller` "
                "to open windows automatically.[/dim]"
            )

    asyncio.run(_run())


@workspace.command("snapshot")
@click.argument("name", required=False)
@click.option(
    "--workspace-id",
    "--scene-id",
    "workspace_id",
    default=None,
    help="Workspace ID to snapshot. --scene-id is deprecated.",
)
@click.option("--format", "fmt", default="table", type=click.Choice(["json", "table"]))
@click.pass_context
def workspace_snapshot(ctx: click.Context, name: str | None, workspace_id: str | None,
                       fmt: str) -> None:
    """Snapshot the current (or named) workspace for later resume."""
    cfg: NavigatorConfig = ctx.obj["config"]
    store = WorkspaceStore(cfg.workspace_db_path)
    detector = _get_detector(cfg)
    engine = _get_engine(cfg, detector)

    async def _run() -> None:
        snapshot = engine.take_snapshot()
        sc = await store.snapshot_workspace(
            workspace_id=workspace_id,
            name=name,
            context_snapshot_id=snapshot.snapshot_id,
        )
        if not sc:
            console.print("[yellow]No active workspace found to snapshot.[/yellow]")
            return

        if fmt == "json":
            click.echo(json.dumps(sc.to_dict(), indent=2))
            return

        console.print(
            f"[green]✓ Snapshot saved:[/green] [bold]{sc.name}[/bold] "
            f"[dim]({sc.workspace_id[:8]})[/dim]"
        )
        console.print(f"  Status: {sc.status}")
        if sc.context_snapshot_id:
            console.print(f"  Context: {sc.context_snapshot_id}")

    asyncio.run(_run())


@workspace.command("resume")
@click.argument("name")
@click.option("--launch", "do_launch", is_flag=True, default=False,
              help="Also re-open windows (requires ACTIVE_CONTROLLER mode).")
@click.option("--format", "fmt", default="table", type=click.Choice(["json", "table"]))
@click.pass_context
def workspace_resume(ctx: click.Context, name: str, do_launch: bool, fmt: str) -> None:
    """Resume a named workspace (marks it active, optionally re-opens windows)."""
    cfg: NavigatorConfig = ctx.obj["config"]
    store = WorkspaceStore(cfg.workspace_db_path)

    async def _run() -> None:
        sc = await store.resume_workspace(name)
        if not sc:
            console.print(f"[yellow]Workspace not found:[/yellow] {name!r}")
            return

        if do_launch:
            if cfg.mode != NavigatorMode.ACTIVE_CONTROLLER:
                console.print(
                    "[yellow]⚠[/yellow]  --launch requires ACTIVE_CONTROLLER mode."
                )
            else:
                launcher = WorkspaceLauncher()
                errors = launcher.launch(sc)
                for err in errors:
                    console.print(f"[red]Launch error:[/red] {err}")

        if fmt == "json":
            click.echo(json.dumps(sc.to_dict(), indent=2))
            return

        console.print(f"[green]✓ Resumed:[/green] [bold]{sc.name}[/bold]")
        console.print(f"  Project:  {sc.project_path}")
        console.print(f"  Profile:  {sc.profile.value}")
        console.print(f"  Windows:  {len(sc.windows)}")

    asyncio.run(_run())


@workspace.command("list")
@click.option("--archived", is_flag=True, default=False,
              help="Include archived workspaces.")
@click.option("--format", "fmt", default="table", type=click.Choice(["json", "table"]))
@click.pass_context
def workspace_list(ctx: click.Context, archived: bool, fmt: str) -> None:
    """List workspaces."""
    cfg: NavigatorConfig = ctx.obj["config"]
    store = WorkspaceStore(cfg.workspace_db_path)

    async def _run() -> None:
        scenes = await store.list_workspaces(include_archived=archived)

        if fmt == "json":
            click.echo(json.dumps([sc.to_dict() for sc in scenes], indent=2))
            return

        if not scenes:
            console.print("[dim]No workspaces found.[/dim]")
            return

        table = Table(title="Workspaces")
        table.add_column("Name", style="bold")
        table.add_column("Profile")
        table.add_column("Status")
        table.add_column("Project")
        table.add_column("Issue")
        table.add_column("Last Activated")
        table.add_column("ID", style="dim")

        for sc in scenes:
            status_style = "green" if sc.status == "active" else "dim"
            table.add_row(
                sc.name,
                sc.profile.value,
                f"[{status_style}]{sc.status}[/{status_style}]",
                sc.project_path,
                sc.issue_ref or "—",
                (sc.last_activated or "")[:16],
                sc.workspace_id[:8],
            )
        console.print(table)

    asyncio.run(_run())


scene = click.Group(
    name="scene",
    help="Deprecated alias for `workspace`. Use `tide workspace ...`.",
)
for _command_name, _command in workspace.commands.items():
    scene.add_command(_command, _command_name)
main.add_command(scene)
main.add_command(schedule)
main.add_command(message)
main.add_command(usage)


# Ref: jgwill/Miadi#265
# ---------------------------------------------------------------------------
# project helpers / project group / studio
# ---------------------------------------------------------------------------


def _import_project_config() -> type[Any]:
    try:
        from tide_runtime.tui.project import ProjectConfig
    except ImportError as exc:
        raise click.ClickException(
            "Project support requires tide_runtime.tui.project (# Ref: jgwill/Miadi#265)."
        ) from exc
    return ProjectConfig


def _call_with_supported_kwargs(func: Any, /, *args: Any, **kwargs: Any) -> Any:
    try:
        signature = inspect.signature(func)
    except (TypeError, ValueError):
        return func(*args, **kwargs)

    accepts_var_kwargs = any(
        parameter.kind == inspect.Parameter.VAR_KEYWORD
        for parameter in signature.parameters.values()
    )
    filtered_kwargs = (
        kwargs
        if accepts_var_kwargs
        else {key: value for key, value in kwargs.items() if key in signature.parameters}
    )
    return func(*args, **filtered_kwargs)


def _resolve_project_config_path(path_hint: Path, *, discover_parents: bool) -> Path:
    candidate = path_hint.expanduser().resolve()
    if candidate.is_file():
        if is_current_project_file(candidate) or is_legacy_project_file(candidate):
            return candidate
        candidate = candidate.parent

    cursor = candidate
    while True:
        current = project_config_path(cursor)
        if current.exists():
            return current
        legacy = legacy_project_config_path(cursor)
        if legacy.exists():
            return legacy
        if not discover_parents or cursor.parent == cursor:
            break
        cursor = cursor.parent

    raise click.ClickException(f"No {PROJECT_CONFIG_DISPLAY} found from {path_hint}.")


def _load_project_config(path_hint: Path, *, discover_parents: bool) -> tuple[Any, Path]:
    project_cls = _import_project_config()
    config_path = _resolve_project_config_path(path_hint, discover_parents=discover_parents)
    project = _instantiate_project_config(project_cls, config_path)
    return project, config_path


def _instantiate_project_config(project_cls: type[Any], config_path: Path) -> Any:
    candidates = [
        ((config_path,), {
            "path": config_path,
            "config_path": config_path,
            "root": config_path.parent,
            "cwd": config_path.parent,
        }),
        ((config_path.parent,), {
            "path": config_path.parent,
            "config_path": config_path,
            "root": config_path.parent,
            "cwd": config_path.parent,
        }),
        ((), {
            "path": config_path,
            "config_path": config_path,
            "root": config_path.parent,
            "cwd": config_path.parent,
        }),
    ]

    for method_name in ("load", "from_file", "from_path", "read", "discover"):
        method = getattr(project_cls, method_name, None)
        if not callable(method):
            continue
        for args, kwargs in candidates:
            try:
                project = _call_with_supported_kwargs(method, *args, **kwargs)
            except TypeError:
                continue
            if project is not None:
                return project

    for args, kwargs in candidates:
        try:
            project = _call_with_supported_kwargs(project_cls, *args, **kwargs)
        except TypeError:
            continue
        if project is None:
            continue
        load_method = getattr(project, "load", None)
        if callable(load_method):
            for load_args, load_kwargs in candidates:
                try:
                    loaded = _call_with_supported_kwargs(load_method, *load_args, **load_kwargs)
                except TypeError:
                    continue
                if loaded is not None:
                    return loaded
        return project

    raise click.ClickException(
        "Unable to load project config via ProjectConfig (# Ref: jgwill/Miadi#265)."
    )


def _project_field(project: Any, *names: str) -> Any:
    if isinstance(project, dict):
        for name in names:
            if name in project:
                return project[name]
        return None

    for name in names:
        if hasattr(project, name):
            return getattr(project, name)

    getter = getattr(project, "get", None)
    if callable(getter):
        for name in names:
            value = getter(name)
            if value is not None:
                return value
    return None


def _project_to_dict(project: Any) -> dict[str, Any]:
    if isinstance(project, dict):
        return dict(project)
    for method_name in ("to_dict", "model_dump", "dict"):
        method = getattr(project, method_name, None)
        if callable(method):
            data = method()
            if isinstance(data, dict):
                return data
    if hasattr(project, "__dict__"):
        return {
            key: value
            for key, value in vars(project).items()
            if not key.startswith("_")
        }
    return {}


def _scene_profile_from_value(value: Any) -> SceneProfile:
    if isinstance(value, SceneProfile):
        return value
    if value is None:
        return SceneProfile.CODING
    try:
        return SceneProfile(str(value))
    except ValueError:
        return SceneProfile.CODING


def _current_git_branch(project_root: Path) -> str | None:
    result = subprocess.run(
        ["git", "-C", str(project_root), "rev-parse", "--abbrev-ref", "HEAD"],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        return None
    branch = result.stdout.strip()
    return branch or None


def _select_mapping_entry(mapping: dict[str, Any], selector: str | None) -> Any:
    if selector and selector in mapping:
        return mapping[selector]
    if selector:
        for pattern, value in mapping.items():
            if pattern == "default":
                continue
            if fnmatch(selector, pattern):
                return value
    return mapping.get("default")


def _select_branch_scene_spec(spec: Any, branch_name: str | None) -> Any:
    if not isinstance(spec, dict) or "windows" in spec:
        return spec
    for key in ("branches", "by_branch", "branch_profiles", "git_branches"):
        container = spec.get(key)
        if isinstance(container, dict):
            selected = _select_mapping_entry(container, branch_name)
            if selected is not None:
                return selected
    if branch_name and branch_name in spec and isinstance(spec[branch_name], (dict, list)):
        return spec[branch_name]
    return spec


def _select_profile_scene_spec(spec: Any, profile_name: str) -> Any:
    if not isinstance(spec, dict) or "windows" in spec:
        return spec
    for key in ("profiles", "workspace_profiles", "scene_profiles"):
        container = spec.get(key)
        if isinstance(container, dict):
            selected = container.get(profile_name, container.get("default"))
            if selected is not None:
                return selected
    if profile_name in spec and isinstance(spec[profile_name], (dict, list)):
        return spec[profile_name]
    if "default" in spec and isinstance(spec["default"], (dict, list)):
        return spec["default"]
    return spec


def _resolve_project_scene_spec(spec: Any, profile_name: str, branch_name: str | None) -> Any:
    current = spec
    for _ in range(8):
        branch_selected = _select_branch_scene_spec(current, branch_name)
        if branch_selected is not current:
            current = branch_selected
            continue
        profile_selected = _select_profile_scene_spec(current, profile_name)
        if profile_selected is not current:
            current = profile_selected
            continue
        break
    if isinstance(current, dict) and "windows" in current:
        return current["windows"]
    return current


def _coerce_scene_windows(raw_windows: Any, project_root: Path) -> list[SceneWindow]:
    if raw_windows is None:
        return []
    if isinstance(raw_windows, dict):
        if "windows" in raw_windows:
            raw_windows = raw_windows["windows"]
        elif {"app", "target"}.issubset(raw_windows):
            raw_windows = [raw_windows]

    if not isinstance(raw_windows, list):
        raise click.ClickException(
            "Project scenes config did not resolve to a window list (# Ref: jgwill/Miadi#265)."
        )

    windows: list[SceneWindow] = []
    for window in raw_windows:
        if isinstance(window, SceneWindow):
            windows.append(window)
            continue

        if isinstance(window, dict):
            app = window.get("app")
            target = window.get("target")
            role = window.get("role", "main")
        else:
            app = _project_field(window, "app")
            target = _project_field(window, "target")
            role = _project_field(window, "role") or "main"

        if not app or not target:
            raise click.ClickException(
                "Each project scene window needs app and target (# Ref: jgwill/Miadi#265)."
            )

        target_str = str(target)
        if str(app) in {"terminal", "editor"}:
            if target_str == ".":
                target_str = str(project_root)
            elif not os.path.isabs(target_str) and "://" not in target_str:
                target_str = str((project_root / target_str).resolve())

        windows.append(SceneWindow(app=str(app), target=target_str, role=str(role)))

    return windows


def _resolve_project_root(project: Any, config_path: Path, project_path_hint: Path | None = None) -> Path:
    root_value = _project_field(
        project,
        "root",
        "path",
        "project_path",
        "workspace_path",
        "cwd",
    )
    if root_value:
        root_path = Path(str(root_value)).expanduser()
        if is_current_project_file(root_path) or is_legacy_project_file(root_path):
            return project_root_for_config_path(root_path).resolve()
        if root_path.is_absolute():
            return root_path.resolve()
        base = config_path.parent if config_path.parent.exists() else Path.cwd()
        return (base / root_path).resolve()
    if project_path_hint is not None and project_path_hint.is_dir():
        return project_path_hint.expanduser().resolve()
    return config_path.parent.resolve()


def _extract_project_scene_windows(
    project: Any,
    config_path: Path,
    profile: SceneProfile,
    project_root: Path,
) -> list[SceneWindow]:
    raw_scenes = _project_field(project, "scenes", "scene", "workspace_profiles", "windows")
    if raw_scenes is None:
        return []
    branch_name = _current_git_branch(project_root)
    resolved = _resolve_project_scene_spec(raw_scenes, profile.value, branch_name)
    return _coerce_scene_windows(resolved, project_root)


def _scene_activation_kwargs_from_project(
    project: Any,
    config_path: Path,
    *,
    project_path_hint: Path | None = None,
    profile: SceneProfile | None = None,
    name: str | None = None,
    issue_ref: str | None = None,
    branch: str | None = None,
) -> dict[str, Any]:
    project_root = _resolve_project_root(project, config_path, project_path_hint)
    resolved_profile = profile or _scene_profile_from_value(
        _project_field(project, "profile", "scene_profile", "default_profile")
    )
    resolved_name = name or _project_field(project, "name", "project_name")
    resolved_issue = issue_ref or _project_field(project, "issue_ref", "issue")
    project_id = _project_field(project, "project_id", "domain", "domain_id")

    activation_kwargs: dict[str, Any] = {
        "project_path": str(project_root),
        "profile": resolved_profile,
        "name": str(resolved_name) if resolved_name else None,
        "issue_ref": str(resolved_issue) if resolved_issue else None,
        "project_id": str(project_id) if project_id else None,
        "branch": branch,
    }

    # Ref: jgwill/Miadi#265
    loader = SceneProfileLoader()
    profile_templates = loader.load_from_project(str(project_root)) + loader.load_global()
    if profile_templates:
        activation_kwargs["profile_templates"] = profile_templates
        return activation_kwargs

    windows = _extract_project_scene_windows(project, config_path, resolved_profile, project_root)
    if windows:
        activation_kwargs["windows"] = windows
    return activation_kwargs


def _default_project_payload(
    root: Path,
    *,
    name: str | None,
    description: str | None,
    domain: str | None,
    issue: str | None,
) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "name": name or root.name,
        "description": description or "",
        "project_path": str(root),
        "domain": domain or root.name,
        "scenes": {
            "profiles": {
                "coding": {
                    "windows": [
                        {"app": "terminal", "target": ".", "role": "main"},
                        {"app": "editor", "target": ".", "role": "main"},
                    ]
                },
                "review": {
                    "windows": [
                        {"app": "terminal", "target": ".", "role": "main"},
                        {"app": "editor", "target": ".", "role": "secondary"},
                    ]
                },
                "incident": {
                    "windows": [
                        {"app": "terminal", "target": ".", "role": "main"},
                        {"app": "terminal", "target": ".", "role": "secondary"},
                    ]
                },
                "research": {
                    "windows": [
                        {"app": "terminal", "target": ".", "role": "main"},
                        {"app": "editor", "target": ".", "role": "secondary"},
                        {"app": "browser", "target": "https://github.com", "role": "reference"},
                    ]
                },
            }
        },
    }
    if issue:
        payload["issue"] = issue
    return payload


def _initialize_project_config(
    project_cls: type[Any],
    root: Path,
    *,
    name: str | None,
    description: str | None,
    domain: str | None,
    issue: str | None,
) -> Any:
    config_path = project_config_path(root)
    keywords = {
        "path": root,
        "root": root,
        "cwd": root,
        "config_path": config_path,
        "name": name or root.name,
        "description": description or "",
        "domain": domain,
        "issue": issue,
        "issue_ref": issue,
    }

    for method_name in ("init", "create", "bootstrap", "new"):
        method = getattr(project_cls, method_name, None)
        if not callable(method):
            continue
        for args in ((root,), (), (config_path,)):
            try:
                project = _call_with_supported_kwargs(method, *args, **keywords)
            except TypeError:
                continue
            if project is not None:
                return project

    for args in ((root,), (), (config_path,)):
        try:
            project = _call_with_supported_kwargs(project_cls, *args, **keywords)
        except TypeError:
            continue
        if project is not None:
            return project

    return _default_project_payload(
        root,
        name=name,
        description=description,
        domain=domain,
        issue=issue,
    )


def _persist_project_config(
    project: Any,
    root: Path,
    config_path: Path,
    *,
    name: str | None,
    description: str | None,
    domain: str | None,
    issue: str | None,
) -> dict[str, Any]:
    for method_name in ("save", "write", "dump"):
        method = getattr(project, method_name, None)
        if not callable(method):
            continue
        for args in ((config_path,), (root,), ()):
            try:
                _call_with_supported_kwargs(
                    method,
                    *args,
                    path=config_path,
                    config_path=config_path,
                    root=root,
                    cwd=root,
                )
                break
            except TypeError:
                continue
        if config_path.exists():
            break

    if not config_path.exists():
        import yaml

        payload = _default_project_payload(
            root,
            name=name,
            description=description,
            domain=domain,
            issue=issue,
        )
        payload.update({
            key: value
            for key, value in _project_to_dict(project).items()
            if value not in (None, "", [], {})
        })
        config_path.parent.mkdir(parents=True, exist_ok=True)
        with config_path.open("w", encoding="utf-8") as handle:
            yaml.safe_dump(payload, handle, sort_keys=False)
        return payload

    try:
        project_data, _ = _load_project_config(config_path, discover_parents=False)
    except click.ClickException:
        project_data = project
    return _project_to_dict(project_data)


@main.group()
def project() -> None:
    """Manage .miadi/tide.yaml project configuration."""


@project.command("init")
@click.argument(
    "path",
    required=False,
    default=".",
    type=click.Path(exists=True, file_okay=False, path_type=Path),
)
@click.option("--name", default=None, help=f"Project name to write into {PROJECT_CONFIG_DISPLAY}.")
@click.option("--description", default=None, help="Project description/purpose to write into the project config.")
@click.option("--domain", default=None, help="Domain identifier for this project.")
@click.option("--issue", default=None, help="Default issue reference for this project.")
def project_init(
    path: Path,
    name: str | None,
    description: str | None,
    domain: str | None,
    issue: str | None,
) -> None:
    """Create a .miadi/tide.yaml in PATH (default: cwd)."""
    _import_project_config()
    root = path.expanduser().resolve()
    config_path = project_config_path(root)
    legacy_path = legacy_project_config_path(root)
    if config_path.exists() or legacy_path.exists():
        existing = config_path if config_path.exists() else legacy_path
        raise click.ClickException(f"Project config already exists: {existing}")

    project_cls = _import_project_config()
    project_data = _initialize_project_config(
        project_cls,
        root,
        name=name,
        description=description,
        domain=domain,
        issue=issue,
    )
    persisted = _persist_project_config(
        project_data,
        root,
        config_path,
        name=name,
        description=description,
        domain=domain,
        issue=issue,
    )

    console.print(f"[green]✓ Project initialized:[/green] {config_path}")
    console.print(f"  Name:     {persisted.get('name', name or root.name)}")
    if persisted.get("description"):
        console.print(f"  Description: {persisted['description']}")
    console.print(f"  Domain:   {persisted.get('domain', domain or root.name)}")
    persisted_issue = persisted.get("issue_ref") or persisted.get("issue")
    if persisted_issue:
        console.print(f"  Issue:    {persisted_issue}")


@project.command("show")
@click.argument(
    "path",
    required=False,
    default=".",
    type=click.Path(exists=True, path_type=Path),
)
def project_show(path: Path) -> None:
    """Show project config from .miadi/tide.yaml."""
    project_data, config_path = _load_project_config(path, discover_parents=True)
    payload = _project_to_dict(project_data)
    console.print(f"[bold]Project config[/bold] {config_path}")
    click.echo(json.dumps(payload, indent=2, default=str))


@project.command("activate")
@click.argument(
    "path",
    required=False,
    default=".",
    type=click.Path(exists=True, path_type=Path),
)
@click.pass_context
def project_activate(ctx: click.Context, path: Path) -> None:
    """Discover .miadi/tide.yaml in PATH (or parents) and activate its workspace."""
    cfg: NavigatorConfig = ctx.obj["config"]
    project_data, config_path = _load_project_config(path, discover_parents=True)
    activation_kwargs = _scene_activation_kwargs_from_project(
        project_data,
        config_path,
        project_path_hint=path,
    )

    async def _run() -> None:
        sc = await WorkspaceStore(cfg.workspace_db_path).activate_workspace(**activation_kwargs)
        console.print(
            f"[green]✓ Project workspace activated:[/green] [bold]{sc.name}[/bold] "
            f"[dim]({sc.workspace_id[:8]})[/dim]"
        )
        console.print(f"  Project:  {sc.project_path}")
        console.print(f"  Profile:  {sc.profile.value}")
        if sc.issue_ref:
            console.print(f"  Issue:    {sc.issue_ref}")
        console.print(f"  Windows:  {len(sc.windows)}")

    asyncio.run(_run())


@main.command("studio")
@click.option("--cwd", default=".", type=click.Path(exists=True), help="Working directory to open studio in.")
def studio_cmd(cwd: str) -> None:
    """Launch Tide Runtime Studio (Textual TUI)."""
    try:
        from tide_runtime.tui.app import TideStudio
    except ImportError:
        click.echo(
            "tide studio needs the Textual library, which the miadi-tide package does not carry.",
            err=True,
        )
        raise SystemExit(1)
    # chdir so that load_config() resolves relative config paths correctly;
    # also pass start_path explicitly so TideStudio does not rely on the
    # global cwd side effect for its own Path initialisation.
    os.chdir(cwd)
    app = TideStudio(start_path=cwd)
    app.run()


if __name__ == "__main__":
    main()
