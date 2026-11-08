# Ref: jgwill/Miadi#300
"""Guarded operator send/apply helpers for reviewed terminal steers."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import shlex
import subprocess
from typing import Any

from tide_runtime.paths import get_config_dir
from tide_runtime.terminal_inventory import TerminalInventory, TerminalTarget
from tide_runtime.domain_detector import DomainDetector


SEND_BOUNDARY = (
    "explicit target, reviewed message source, dry-run by default, "
    "ACTIVE_CONTROLLER + interactive local TTY required for send"
)


@dataclass(frozen=True)
class MessageSource:
    """Provenance for the reviewed message being sent."""

    kind: str
    value: str
    proposal_target: str | None = None

    def to_dict(self) -> dict[str, str | None]:
        return {
            "kind": self.kind,
            "value": self.value,
            "proposal_target": self.proposal_target,
        }


@dataclass(frozen=True)
class SendCommandPlan:
    """Exact tmux commands used for dry-run display or guarded execution."""

    literal_command: list[str]
    submit_command: list[str]

    def to_dict(self) -> dict[str, Any]:
        return {
            "literal_command": self.literal_command,
            "submit_command": self.submit_command,
            "shell_commands": self.shell_commands(),
        }

    def shell_commands(self) -> list[str]:
        return [
            shlex.join(self.literal_command),
            shlex.join(self.submit_command),
        ]


@dataclass(frozen=True)
class OperatorSendPlan:
    """A reviewed message plus exact guarded tmux send plan."""

    generated_at: str
    target: str
    resolution_status: str
    target_metadata: dict[str, Any] | None
    message: str
    message_source: MessageSource
    command_plan: SendCommandPlan
    provenance: dict[str, str]

    def to_dict(self) -> dict[str, Any]:
        return {
            "generated_at": self.generated_at,
            "target": self.target,
            "resolution_status": self.resolution_status,
            "target_metadata": self.target_metadata,
            "message": self.message,
            "message_source": self.message_source.to_dict(),
            "command_plan": self.command_plan.to_dict(),
            "provenance": self.provenance,
        }


def load_reviewed_send_message(
    message: str | None = None,
    message_file: Path | None = None,
    proposal_file: Path | None = None,
) -> tuple[str, MessageSource]:
    """Load exactly one reviewed message source."""
    provided = [
        option
        for option in (message, message_file, proposal_file)
        if option is not None
    ]
    if len(provided) != 1:
        raise ValueError(
            "Provide exactly one reviewed message source: --message, --message-file, or --proposal-file."
        )

    if message is not None:
        return message, MessageSource(kind="inline", value=message)
    if message_file is not None:
        return message_file.read_text().rstrip("\n"), MessageSource(
            kind="message-file",
            value=str(message_file),
        )
    assert proposal_file is not None
    try:
        payload = json.loads(proposal_file.read_text())
    except json.JSONDecodeError as exc:
        raise ValueError("Proposal file is not valid JSON.") from exc
    proposal = payload.get("proposal")
    if not isinstance(proposal, dict):
        raise ValueError("Proposal file is missing a top-level 'proposal' object.")
    proposed_message = proposal.get("proposed_message")
    if not isinstance(proposed_message, str) or not proposed_message:
        raise ValueError("Proposal file is missing proposal.proposed_message.")
    proposal_target = proposal.get("target")
    if proposal_target is not None and not isinstance(proposal_target, str):
        raise ValueError("Proposal file has a non-string proposal.target.")
    return proposed_message, MessageSource(
        kind="proposal-file",
        value=str(proposal_file),
        proposal_target=proposal_target,
    )


def build_operator_send_plan(
    detector: DomainDetector,
    target: str,
    message: str,
    message_source: MessageSource,
    source_command: str,
) -> OperatorSendPlan:
    """Build the guarded send/apply plan for an explicit target."""
    inventory = TerminalInventory(detector)
    resolved = inventory.find_target(target)
    if (
        message_source.proposal_target is not None
        and message_source.proposal_target != target
    ):
        raise ValueError(
            "Explicit target does not match proposal target: "
            f"{target!r} != {message_source.proposal_target!r}"
        )
    tmux_target = resolved.pane_id if resolved else target
    command_plan = SendCommandPlan(
        literal_command=["tmux", "send-keys", "-l", "-t", tmux_target, message],
        # Ctrl-M is a distinct key under modifyOtherKeys (e.g. Pi), not Enter.
        submit_command=["tmux", "send-keys", "-t", tmux_target, "Enter"],
    )
    return OperatorSendPlan(
        generated_at=datetime.now(timezone.utc).isoformat(),
        target=target,
        resolution_status="resolved" if resolved else "unresolved",
        target_metadata=resolved.to_dict() if resolved else None,
        message=message,
        message_source=message_source,
        command_plan=command_plan,
        provenance={
            "miadi_home": str(get_config_dir()),
            "miadi_home_env": os.environ.get("MIADI_HOME", ""),
            "source_command": source_command,
            "boundary": SEND_BOUNDARY,
        },
    )


def format_operator_send_plan(plan: OperatorSendPlan) -> str:
    """Return compact terminal text for a guarded send/apply plan."""
    metadata = plan.target_metadata or {}
    lines = [
        "Tide Runtime Operator Send Plan",
        f"generated: {plan.generated_at}",
        f"target: {plan.target}",
        f"resolution: {plan.resolution_status}",
        f"message_source: {plan.message_source.kind}",
        f"boundary: {plan.provenance['boundary']}",
    ]
    if metadata:
        lines.extend(
            [
                f"session: {metadata.get('session_name')} ({metadata.get('session_id')})",
                f"pane: {metadata.get('pane_id')}",
                f"cwd: {metadata.get('cwd')}",
                f"command: {metadata.get('command')}",
            ]
        )
    lines.extend(
        [
            "",
            "Reviewed message",
            plan.message,
            "",
            "Dry-run tmux send/apply commands",
        ]
    )
    lines.extend(f"  {command}" for command in plan.command_plan.shell_commands())
    return "\n".join(lines)


def source_command_for_send(
    target: str,
    message: str | None = None,
    message_file: Path | None = None,
    proposal_file: Path | None = None,
    fmt: str = "text",
    run: bool = False,
) -> str:
    """Build a source command string for provenance."""
    parts = ["tide", "operator", "send", shlex.quote(target)]
    if message is not None:
        parts.extend(["--message", shlex.quote(message)])
    if message_file is not None:
        parts.extend(["--message-file", shlex.quote(str(message_file))])
    if proposal_file is not None:
        parts.extend(["--proposal-file", shlex.quote(str(proposal_file))])
    if fmt == "json":
        parts.extend(["--format", "json"])
    if run:
        parts.append("--run")
    return " ".join(parts)


def execute_operator_send(plan: OperatorSendPlan) -> None:
    """Execute the guarded send/apply plan via tmux send-keys."""
    try:
        subprocess.run(
            plan.command_plan.literal_command,
            check=True,
            capture_output=True,
            timeout=10,
        )
        subprocess.run(
            plan.command_plan.submit_command,
            check=True,
            capture_output=True,
            timeout=10,
        )
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, FileNotFoundError, OSError) as exc:
        raise RuntimeError(f"Failed to send message to target {plan.target}: {exc}") from exc
