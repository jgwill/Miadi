# Ref: jgwill/Miadi#326
"""Named tmux session helpers for Tide Runtime session verbs."""

from __future__ import annotations

from dataclasses import dataclass
import os
from pathlib import Path
import re
import shlex
import subprocess
from typing import Any


SESSION_BOUNDARY = (
    "named tmux session plan, dry-run by default, "
    "ACTIVE_CONTROLLER + interactive local TTY required for execution"
)
_SESSION_NAME_RE = re.compile(r"^[A-Za-z0-9_.=-]+$")


@dataclass(frozen=True)
class NamedTmuxSessionPlan:
    """Exact commands for creating or attaching to a named tmux session."""

    name: str
    cwd: str | None
    command: str | None
    exists: bool
    create_command: list[str]
    attach_command: list[str]
    switch_command: list[str]
    source_command: str
    boundary: str = SESSION_BOUNDARY

    def to_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "cwd": self.cwd,
            "command": self.command,
            "exists": self.exists,
            "create_command": self.create_command,
            "attach_command": self.attach_command,
            "switch_command": self.switch_command,
            "shell_commands": self.shell_commands(),
            "source_command": self.source_command,
            "boundary": self.boundary,
        }

    def shell_commands(self) -> dict[str, str]:
        return {
            "create": shlex.join(self.create_command),
            "attach": shlex.join(self.attach_command),
            "switch": shlex.join(self.switch_command),
        }


def validate_session_name(name: str) -> None:
    """Keep tmux target names unambiguous for CLI-generated commands."""
    if not name or not _SESSION_NAME_RE.fullmatch(name):
        raise ValueError(
            "Session name may contain only letters, numbers, '.', '_', '-', and '='."
        )


def tmux_session_exists(name: str) -> bool:
    """Return True when tmux currently has a session with exactly this name.

    Without ``=``, tmux also accepts a session whose name starts with ``name``.
    """
    try:
        result = subprocess.run(
            ["tmux", "has-session", "-t", f"={name}"],
            capture_output=True,
            text=True,
            timeout=5,
        )
    except (FileNotFoundError, OSError, subprocess.TimeoutExpired):
        return False
    return result.returncode == 0


def build_named_tmux_session_plan(
    name: str,
    *,
    cwd: Path | None = None,
    command: str | None = None,
    source_command: str,
) -> NamedTmuxSessionPlan:
    """Build a dry-run/execution plan for a named tmux session."""
    validate_session_name(name)
    cwd_str = str(cwd.expanduser().resolve()) if cwd is not None else None
    create_command = ["tmux", "new-session", "-d", "-s", name]
    if cwd_str is not None:
        create_command.extend(["-c", cwd_str])
    if command:
        create_command.append(command)

    return NamedTmuxSessionPlan(
        name=name,
        cwd=cwd_str,
        command=command,
        exists=tmux_session_exists(name),
        create_command=create_command,
        attach_command=["tmux", "attach", "-t", name],
        switch_command=["tmux", "switch-client", "-t", name],
        source_command=source_command,
    )


def execute_named_tmux_new(plan: NamedTmuxSessionPlan) -> None:
    """Create the named tmux session."""
    if plan.exists:
        raise RuntimeError(f"tmux session already exists: {plan.name}")
    try:
        subprocess.run(
            plan.create_command,
            check=True,
            capture_output=True,
            text=True,
            timeout=10,
        )
    except (FileNotFoundError, OSError, subprocess.TimeoutExpired,
            subprocess.CalledProcessError) as exc:
        raise RuntimeError(f"Failed to create tmux session {plan.name!r}: {exc}") from exc


def execute_named_tmux_attach(plan: NamedTmuxSessionPlan) -> int:
    """Attach or switch to the named tmux session from an interactive terminal."""
    if not plan.exists:
        raise RuntimeError(f"tmux session not found: {plan.name}")
    command = plan.switch_command if os.environ.get("TMUX") else plan.attach_command
    try:
        return subprocess.run(command).returncode
    except (FileNotFoundError, OSError) as exc:
        raise RuntimeError(f"Failed to attach tmux session {plan.name!r}: {exc}") from exc


def format_named_tmux_session_plan(
    plan: NamedTmuxSessionPlan,
    *,
    action: str,
) -> str:
    """Return compact operator text for a named tmux session plan."""
    commands = plan.shell_commands()
    lines = [
        "Tide Runtime Named Session Plan",
        f"action: {action}",
        f"name: {plan.name}",
        f"exists: {str(plan.exists).lower()}",
        f"boundary: {plan.boundary}",
    ]
    if plan.cwd:
        lines.append(f"cwd: {plan.cwd}")
    if plan.command:
        lines.append(f"command: {plan.command}")
    lines.extend(
        [
            "",
            "Dry-run tmux commands",
            f"  create: {commands['create']}",
            f"  attach: {commands['attach']}",
            f"  switch: {commands['switch']}",
        ]
    )
    return "\n".join(lines)


def source_command_for_named_session(
    action: str,
    name: str,
    *,
    cwd: Path | None = None,
    command: str | None = None,
    fmt: str = "text",
    run: bool = False,
) -> str:
    """Build a source command string for provenance."""
    parts = ["tide", "session", action, shlex.quote(name)]
    if cwd is not None:
        parts.extend(["--cwd", shlex.quote(str(cwd))])
    if command is not None:
        parts.extend(["--command", shlex.quote(command)])
    if fmt == "json":
        parts.extend(["--format", "json"])
    if run:
        parts.append("--run")
    return " ".join(parts)
