# Ref: jgwill/Miadi#300
"""Read-only operator checkpoint report for tmux terminal awareness."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
import json
import os
from pathlib import Path
from typing import Any

from hermes_navigator.paths import get_config_dir
from hermes_navigator.terminal_inventory import (
    TerminalInventory,
    TerminalTarget,
    capture_target,
)
from hermes_navigator.terminal_registry import (
    TerminalDriftReport,
    TerminalRegistry,
    TerminalRegistryRecord,
)
from hermes_navigator.universe_detector import UniverseDetector


@dataclass(frozen=True)
class CheckpointTerminal:
    """Current terminal with entry hints and generated safe commands."""

    current: dict[str, Any]
    commands: dict[str, str]
    last_seen: str | None = None

    def to_dict(self) -> dict:
        return {
            "current": self.current,
            "commands": self.commands,
            "last_seen": self.last_seen,
        }


@dataclass(frozen=True)
class CheckpointPeek:
    """Optional explicit target scrollback excerpt."""

    target: str
    resolved: dict[str, Any] | None
    lines_requested: int
    content: str | None

    def to_dict(self) -> dict:
        return {
            "target": self.target,
            "resolved": self.resolved,
            "lines_requested": self.lines_requested,
            "content": self.content,
        }


@dataclass(frozen=True)
class OperatorCheckpoint:
    """One read-only operator checkpoint report."""

    generated_at: str
    registry_path: str
    current_terminals: list[CheckpointTerminal]
    last_known: dict[str, Any] | None
    drift: TerminalDriftReport
    stale_terminals: list[dict[str, Any]] = field(default_factory=list)
    peek: CheckpointPeek | None = None

    def to_dict(self) -> dict:
        return {
            "generated_at": self.generated_at,
            "registry_path": self.registry_path,
            "current_terminals": [
                terminal.to_dict() for terminal in self.current_terminals
            ],
            "last_known": self.last_known,
            "drift": self.drift.to_dict(),
            "stale_terminals": self.stale_terminals,
            "peek": self.peek.to_dict() if self.peek else None,
        }


@dataclass(frozen=True)
class CheckpointArtifactPaths:
    """Paths written for a portable operator checkpoint handoff."""

    markdown_path: Path
    json_path: Path

    def to_dict(self) -> dict:
        return {
            "markdown_path": str(self.markdown_path),
            "json_path": str(self.json_path),
        }


def build_operator_checkpoint(
    detector: UniverseDetector,
    registry: TerminalRegistry | None = None,
    target: str | None = None,
    peek_lines: int = 80,
) -> OperatorCheckpoint:
    """Build a read-only checkpoint from current tmux and registry state."""
    inventory = TerminalInventory(detector)
    current_targets = inventory.list_targets()
    registry = registry or TerminalRegistry()
    records = registry.records()
    last_snapshot = records[-1] if records else None
    drift = registry.compare_drift(current_targets)
    last_seen = _last_seen_by_identity(records)
    current_terminals = [
        _checkpoint_terminal(target, last_seen.get(_target_identity(target)))
        for target in current_targets
    ]
    stale = _stale_terminal_hints(last_snapshot, current_targets)
    peek = _checkpoint_peek(current_targets, target, peek_lines) if target else None

    return OperatorCheckpoint(
        generated_at=datetime.now(timezone.utc).isoformat(),
        registry_path=str(registry.path),
        current_terminals=current_terminals,
        last_known=_last_known_metadata(last_snapshot),
        drift=drift,
        stale_terminals=stale,
        peek=peek,
    )


def format_operator_checkpoint(report: OperatorCheckpoint) -> str:
    """Return compact text output for an operator checkpoint."""
    lines = [
        "Hermes Navigator Operator Checkpoint",
        f"generated: {report.generated_at}",
        f"registry: {report.registry_path}",
        "",
        "Current terminals",
        f"  count: {len(report.current_terminals)}",
    ]
    for terminal in report.current_terminals:
        current = terminal.current
        commands = terminal.commands
        lines.extend(
            [
                f"  {current['terminal_id']} pane={current['pane_id']} "
                f"cmd={current['command']} attached={current['session_attached']}",
                f"    cwd: {current['cwd']}",
                f"    universe: {current.get('universe_id') or 'unknown'}",
                f"    last_seen: {terminal.last_seen or 'never'}",
                f"    attach: {commands['attach']}",
                f"    switch: {commands['switch']}",
                f"    select: {commands['select_pane']}",
            ]
        )

    lines.extend(
        [
            "",
            "Last-known registry",
            f"  recorded_at: {_last_known_text(report.last_known, 'recorded_at')}",
            f"  terminals: {_last_known_text(report.last_known, 'terminal_count')}",
            "",
            "Drift summary",
            f"  added: {len(report.drift.added)}",
            f"  removed: {len(report.drift.removed)}",
            f"  changed: {len(report.drift.changed)}",
        ]
    )
    if report.stale_terminals:
        lines.append("  stale:")
        for stale in report.stale_terminals:
            lines.append(
                f"    {stale['terminal_id']} pane={stale['pane_id']} "
                f"last_seen={stale['last_seen']}"
            )

    if report.peek:
        lines.extend(
            [
                "",
                f"Peek target: {report.peek.target}",
                f"  resolved: {_peek_resolved_text(report.peek)}",
                f"  lines_requested: {report.peek.lines_requested}",
                "  excerpt:",
            ]
        )
        content = report.peek.content
        if content:
            lines.extend(f"    {line}" for line in content.splitlines())
        else:
            lines.append("    [unavailable]")

    return "\n".join(lines)


def write_operator_checkpoint(
    report: OperatorCheckpoint,
    source_command: str,
    output_dir: Path | None = None,
) -> CheckpointArtifactPaths:
    """Write checkpoint handoff artifacts as Markdown and JSON."""
    output_dir = output_dir or (get_config_dir() / "operator" / "checkpoints")
    output_dir.mkdir(parents=True, exist_ok=True)
    basename = f"{_filename_timestamp(report.generated_at)}-operator-checkpoint"
    markdown_path = output_dir / f"{basename}.md"
    json_path = output_dir / f"{basename}.json"

    payload = {
        "artifact_type": "operator_checkpoint_handoff",
        "checkpoint": report.to_dict(),
        "provenance": _artifact_provenance(source_command),
    }
    markdown_path.write_text(format_operator_checkpoint_markdown(report, source_command))
    json_path.write_text(json.dumps(payload, indent=2) + "\n")
    return CheckpointArtifactPaths(
        markdown_path=markdown_path,
        json_path=json_path,
    )


def format_operator_checkpoint_markdown(
    report: OperatorCheckpoint,
    source_command: str,
) -> str:
    """Return a portable Markdown handoff for an operator checkpoint."""
    provenance = _artifact_provenance(source_command)
    lines = [
        "# Hermes Navigator Operator Checkpoint",
        "",
        f"- timestamp: `{report.generated_at}`",
        f"- registry: `{report.registry_path}`",
        f"- HNAVIG_HOME: `{provenance['hnavig_home']}`",
        f"- source command: `{source_command}`",
        f"- safety: {provenance['safety_note']}",
        "",
        "## Current Terminals",
        "",
    ]
    if not report.current_terminals:
        lines.append("No current terminals detected.")
        lines.append("")
    for terminal in report.current_terminals:
        current = terminal.current
        commands = terminal.commands
        lines.extend(
            [
                f"### {current['terminal_id']} / {current['pane_id']}",
                "",
                f"- cwd: `{current['cwd']}`",
                f"- command: `{current['command']}`",
                f"- attached clients: `{current['session_attached']}`",
                f"- universe: `{current.get('universe_id') or 'unknown'}`",
                f"- last_seen: `{terminal.last_seen or 'never'}`",
                "",
                "```bash",
                commands["attach"],
                commands["switch"],
                commands["select_pane"],
                "```",
                "",
            ]
        )

    lines.extend(
        [
            "## Last-Known Registry",
            "",
            f"- recorded_at: `{_last_known_text(report.last_known, 'recorded_at')}`",
            f"- terminals: `{_last_known_text(report.last_known, 'terminal_count')}`",
            "",
            "## Drift Summary",
            "",
            f"- added: `{len(report.drift.added)}`",
            f"- removed: `{len(report.drift.removed)}`",
            f"- changed: `{len(report.drift.changed)}`",
            "",
        ]
    )
    if report.stale_terminals:
        lines.extend(["## Stale Terminals", ""])
        for stale in report.stale_terminals:
            lines.append(
                f"- `{stale['terminal_id']}` pane `{stale['pane_id']}` "
                f"last_seen `{stale['last_seen']}`"
            )
        lines.append("")

    if report.peek:
        lines.extend(
            [
                "## Peek Excerpt",
                "",
                f"- target: `{report.peek.target}`",
                f"- resolved: `{_peek_resolved_text(report.peek)}`",
                f"- lines_requested: `{report.peek.lines_requested}`",
                "",
                "```text",
                report.peek.content or "[unavailable]",
                "```",
                "",
            ]
        )

    return "\n".join(lines)


def _checkpoint_terminal(
    target: TerminalTarget,
    last_seen: str | None,
) -> CheckpointTerminal:
    return CheckpointTerminal(
        current=target.to_dict(),
        commands={
            "attach": target.attach_command,
            "switch": target.switch_command,
            "select_pane": target.select_pane_command,
        },
        last_seen=last_seen,
    )


def _checkpoint_peek(
    current_targets: list[TerminalTarget],
    target: str,
    peek_lines: int,
) -> CheckpointPeek:
    resolved = _resolve_target(current_targets, target)
    content = capture_target(resolved, target, lines=peek_lines)
    return CheckpointPeek(
        target=target,
        resolved=resolved.to_dict() if resolved else None,
        lines_requested=max(1, min(peek_lines, 500)),
        content=content,
    )


def _last_seen_by_identity(
    records: list[TerminalRegistryRecord],
) -> dict[str, str]:
    seen: dict[str, str] = {}
    for record in records:
        for entry in record.terminals:
            seen[entry.identity] = record.recorded_at
    return seen


def _resolve_target(
    current_targets: list[TerminalTarget],
    target: str,
) -> TerminalTarget | None:
    return next((item for item in current_targets if item.matches(target)), None)


def _last_known_metadata(record: TerminalRegistryRecord | None) -> dict[str, Any] | None:
    if record is None:
        return None
    return {
        "recorded_at": record.recorded_at,
        "terminal_count": len(record.terminals),
        "provenance": record.provenance,
    }


def _stale_terminal_hints(
    last_snapshot: TerminalRegistryRecord | None,
    current_targets: list[TerminalTarget],
) -> list[dict[str, Any]]:
    if last_snapshot is None:
        return []
    current_identities = {_target_identity(target) for target in current_targets}
    stale = []
    for entry in last_snapshot.terminals:
        if entry.identity in current_identities:
            continue
        stale.append(
            {
                "key": entry.key,
                "terminal_id": entry.terminal_id,
                "pane_id": entry.pane_id,
                "last_seen": last_snapshot.recorded_at,
                "observed": entry.observed,
                "inferred": entry.inferred,
            }
        )
    return stale


def _target_identity(target: TerminalTarget) -> str:
    return f"{target.session_id}:{target.pane_id}"


def _last_known_text(last_known: dict[str, Any] | None, key: str) -> str:
    if not last_known:
        return "none"
    return str(last_known.get(key, "none"))


def _peek_resolved_text(peek: CheckpointPeek) -> str:
    if not peek.resolved:
        return "unresolved"
    return (
        f"{peek.resolved.get('terminal_id')} "
        f"pane={peek.resolved.get('pane_id')} "
        f"cwd={peek.resolved.get('cwd')}"
    )


def _artifact_provenance(source_command: str) -> dict[str, str]:
    return {
        "hnavig_home": str(get_config_dir()),
        "hnavig_home_env": os.environ.get("HNAVIG_HOME", ""),
        "source_command": source_command,
        "safety_note": "no attach, no resume automation, no terminal mutation",
    }


def _filename_timestamp(timestamp: str) -> str:
    return (
        timestamp.replace("+00:00", "Z")
        .replace(":", "")
        .replace("-", "")
        .replace(".", "")
    )
