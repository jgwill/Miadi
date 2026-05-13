# Ref: jgwill/Miadi#300
"""Read-only operator steer proposal artifacts for terminal sessions."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import shlex
from typing import Any

from hermes_navigator.paths import get_config_dir
from hermes_navigator.terminal_inventory import (
    TerminalInventory,
    TerminalTarget,
    capture_target,
)
from hermes_navigator.universe_detector import UniverseDetector


NO_SEND_BOUNDARY = "no send, no attach, no resume automation, no terminal mutation"


@dataclass(frozen=True)
class ManualSendSuggestion:
    """Human-only tmux send suggestion. Never executed by Navigator."""

    target: str
    commands: list[str]
    note: str = "manual suggestion only; review before sending"

    def to_dict(self) -> dict:
        return {
            "target": self.target,
            "commands": self.commands,
            "note": self.note,
        }


@dataclass(frozen=True)
class SteerProposalPeek:
    """Optional read-only peek excerpt for the proposed target."""

    lines_requested: int
    content: str | None

    def to_dict(self) -> dict:
        return {
            "lines_requested": self.lines_requested,
            "content": self.content,
        }


@dataclass(frozen=True)
class OperatorSteerProposal:
    """A human-reviewable follow-up proposal for one terminal target."""

    generated_at: str
    target: str
    resolution_status: str
    target_metadata: dict[str, Any] | None
    proposed_message: str
    manual_send_suggestion: ManualSendSuggestion
    provenance: dict[str, str]
    peek: SteerProposalPeek | None = None

    def to_dict(self) -> dict:
        return {
            "generated_at": self.generated_at,
            "target": self.target,
            "resolution_status": self.resolution_status,
            "target_metadata": self.target_metadata,
            "proposed_message": self.proposed_message,
            "manual_send_suggestion": self.manual_send_suggestion.to_dict(),
            "provenance": self.provenance,
            "peek": self.peek.to_dict() if self.peek else None,
        }


@dataclass(frozen=True)
class SteerProposalArtifactPaths:
    """Paths written for a portable steer proposal handoff."""

    markdown_path: Path
    json_path: Path

    def to_dict(self) -> dict:
        return {
            "markdown_path": str(self.markdown_path),
            "json_path": str(self.json_path),
        }


def build_operator_steer_proposal(
    detector: UniverseDetector,
    target: str,
    message: str,
    source_command: str,
    peek_lines: int = 0,
) -> OperatorSteerProposal:
    """Build a read-only steer proposal for a terminal target."""
    inventory = TerminalInventory(detector)
    targets = inventory.list_targets()
    resolved = _resolve_target(targets, target)
    safe_peek_lines = max(0, min(peek_lines, 500))
    peek = None
    if safe_peek_lines:
        peek = SteerProposalPeek(
            lines_requested=safe_peek_lines,
            content=capture_target(resolved, target, lines=safe_peek_lines),
        )
    suggestion_target = resolved.pane_id if resolved else target

    return OperatorSteerProposal(
        generated_at=datetime.now(timezone.utc).isoformat(),
        target=target,
        resolution_status="resolved" if resolved else "unresolved",
        target_metadata=resolved.to_dict() if resolved else None,
        proposed_message=message,
        manual_send_suggestion=_manual_send_suggestion(suggestion_target, message),
        provenance={
            "hnavig_home": str(get_config_dir()),
            "hnavig_home_env": os.environ.get("HNAVIG_HOME", ""),
            "source_command": source_command,
            "boundary": NO_SEND_BOUNDARY,
        },
        peek=peek,
    )


def format_operator_steer_proposal(proposal: OperatorSteerProposal) -> str:
    """Return compact terminal text for a steer proposal."""
    metadata = proposal.target_metadata or {}
    lines = [
        "Hermes Navigator Operator Steer Proposal",
        f"generated: {proposal.generated_at}",
        f"target: {proposal.target}",
        f"resolution: {proposal.resolution_status}",
        f"boundary: {proposal.provenance['boundary']}",
    ]
    if metadata:
        lines.extend(
            [
                f"session: {metadata.get('session_name')} ({metadata.get('session_id')})",
                f"pane: {metadata.get('pane_id')}",
                f"cwd: {metadata.get('cwd')}",
                f"command: {metadata.get('command')}",
                f"pid: {metadata.get('pid')}",
            ]
        )
    lines.extend(
        [
            "",
            "Proposed steer message",
            proposal.proposed_message,
            "",
            "Manual send suggestion only",
        ]
    )
    lines.extend(f"  {command}" for command in proposal.manual_send_suggestion.commands)
    lines.append(f"  note: {proposal.manual_send_suggestion.note}")

    if proposal.peek:
        lines.extend(
            [
                "",
                "Peek excerpt",
                f"  lines_requested: {proposal.peek.lines_requested}",
            ]
        )
        if proposal.peek.content:
            lines.extend(f"  {line}" for line in proposal.peek.content.splitlines())
        else:
            lines.append("  [unavailable]")

    return "\n".join(lines)


def write_operator_steer_proposal(
    proposal: OperatorSteerProposal,
    output_dir: Path | None = None,
) -> SteerProposalArtifactPaths:
    """Write steer proposal handoff artifacts as Markdown and JSON."""
    output_dir = output_dir or (get_config_dir() / "operator" / "steer-proposals")
    output_dir.mkdir(parents=True, exist_ok=True)
    basename = f"{_filename_timestamp(proposal.generated_at)}-steer-proposal"
    markdown_path = output_dir / f"{basename}.md"
    json_path = output_dir / f"{basename}.json"
    payload = {
        "artifact_type": "operator_steer_proposal",
        "proposal": proposal.to_dict(),
    }
    markdown_path.write_text(format_operator_steer_proposal_markdown(proposal))
    json_path.write_text(json.dumps(payload, indent=2) + "\n")
    return SteerProposalArtifactPaths(
        markdown_path=markdown_path,
        json_path=json_path,
    )


def format_operator_steer_proposal_markdown(
    proposal: OperatorSteerProposal,
) -> str:
    """Return a portable Markdown handoff for a steer proposal."""
    metadata = proposal.target_metadata or {}
    lines = [
        "# Hermes Navigator Operator Steer Proposal",
        "",
        f"- timestamp: `{proposal.generated_at}`",
        f"- target: `{proposal.target}`",
        f"- resolution: `{proposal.resolution_status}`",
        f"- HNAVIG_HOME: `{proposal.provenance['hnavig_home']}`",
        f"- source command: `{proposal.provenance['source_command']}`",
        f"- boundary: {proposal.provenance['boundary']}",
        "",
        "## Target Metadata",
        "",
    ]
    if metadata:
        lines.extend(
            [
                f"- session: `{metadata.get('session_name')}`",
                f"- session_id: `{metadata.get('session_id')}`",
                f"- pane: `{metadata.get('pane_id')}`",
                f"- cwd: `{metadata.get('cwd')}`",
                f"- command: `{metadata.get('command')}`",
                f"- pid: `{metadata.get('pid')}`",
                "",
            ]
        )
    else:
        lines.extend(["Target was not resolved in the current tmux inventory.", ""])

    lines.extend(
        [
            "## Proposed Steer Message",
            "",
            "```text",
            proposal.proposed_message,
            "```",
            "",
            "## Manual Send Suggestion Only",
            "",
            "Review before sending. Navigator did not execute these commands.",
            "",
            "```bash",
            *proposal.manual_send_suggestion.commands,
            "```",
            "",
        ]
    )

    if proposal.peek:
        lines.extend(
            [
                "## Peek Excerpt",
                "",
                f"- lines_requested: `{proposal.peek.lines_requested}`",
                "",
                "```text",
                proposal.peek.content or "[unavailable]",
                "```",
                "",
            ]
        )
    return "\n".join(lines)


def source_command_for_steer_proposal(
    target: str,
    message: str | None = None,
    message_file: Path | None = None,
    peek_lines: int = 0,
    fmt: str = "text",
    write: bool = False,
) -> str:
    """Build a source command string for provenance."""
    parts = ["hnavig", "operator", "steer-proposal", shlex.quote(target)]
    if message is not None:
        parts.extend(["--message", shlex.quote(message)])
    if message_file is not None:
        parts.extend(["--message-file", shlex.quote(str(message_file))])
    if peek_lines:
        parts.extend(["--peek-lines", str(peek_lines)])
    if fmt == "json":
        parts.extend(["--format", "json"])
    if write:
        parts.append("--write")
    return " ".join(parts)


def _manual_send_suggestion(target: str, message: str) -> ManualSendSuggestion:
    quoted_target = shlex.quote(target)
    quoted_message = shlex.quote(message)
    return ManualSendSuggestion(
        target=target,
        commands=[
            f"tmux send-keys -l -t {quoted_target} {quoted_message}",
            f"tmux send-keys -t {quoted_target} Enter",
        ],
    )


def _resolve_target(
    targets: list[TerminalTarget],
    target: str,
) -> TerminalTarget | None:
    return next((item for item in targets if item.matches(target)), None)


def _filename_timestamp(timestamp: str) -> str:
    return (
        timestamp.replace("+00:00", "Z")
        .replace(":", "")
        .replace("-", "")
        .replace(".", "")
    )

