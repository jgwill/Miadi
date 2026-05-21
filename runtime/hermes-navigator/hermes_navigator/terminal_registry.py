# Ref: jgwill/Miadi#300
"""Append-only terminal registry for operator awareness snapshots."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Any

from hermes_navigator.paths import get_config_dir
from hermes_navigator.terminal_inventory import TerminalTarget


SCHEMA_VERSION = 1
RECORD_TYPE = "operator_terminal_snapshot"
COMPARE_OBSERVED_FIELDS = (
    "cwd",
    "command",
    "pane_active",
    "session_attached",
    "pid",
    "window_name",
)
COMPARE_INFERRED_FIELDS = (
    "domain_id",
    "domain_confidence",
    "universe_id",
    "universe_confidence",
    "attach_command",
    "switch_command",
    "select_pane_command",
)


@dataclass(frozen=True)
class TerminalRegistryEntry:
    """One terminal entry with observed and inferred fields separated."""

    key: dict[str, str]
    observed: dict[str, Any]
    inferred: dict[str, Any]

    @property
    def identity(self) -> str:
        return f"{self.key.get('session_id', '')}:{self.key.get('pane_id', '')}"

    @property
    def terminal_id(self) -> str:
        return str(self.observed.get("terminal_id", ""))

    @property
    def pane_id(self) -> str:
        return str(self.observed.get("pane_id", ""))

    def to_dict(self) -> dict:
        return {
            "key": self.key,
            "observed": self.observed,
            "inferred": self.inferred,
        }

    @classmethod
    def from_dict(cls, raw: dict) -> "TerminalRegistryEntry":
        return cls(
            key=dict(raw.get("key", {})),
            observed=dict(raw.get("observed", {})),
            inferred=dict(raw.get("inferred", {})),
        )


@dataclass(frozen=True)
class TerminalRegistryRecord:
    """A snapshot record persisted as one JSONL row."""

    recorded_at: str
    provenance: dict[str, Any]
    terminals: list[TerminalRegistryEntry] = field(default_factory=list)
    schema_version: int = SCHEMA_VERSION
    record_type: str = RECORD_TYPE

    def to_dict(self) -> dict:
        return {
            "schema_version": self.schema_version,
            "record_type": self.record_type,
            "recorded_at": self.recorded_at,
            "provenance": self.provenance,
            "terminals": [terminal.to_dict() for terminal in self.terminals],
        }

    @classmethod
    def from_dict(cls, raw: dict) -> "TerminalRegistryRecord":
        return cls(
            schema_version=int(raw.get("schema_version", SCHEMA_VERSION)),
            record_type=str(raw.get("record_type", RECORD_TYPE)),
            recorded_at=str(raw.get("recorded_at", "")),
            provenance=dict(raw.get("provenance", {})),
            terminals=[
                TerminalRegistryEntry.from_dict(item)
                for item in raw.get("terminals", [])
                if isinstance(item, dict)
            ],
        )


@dataclass(frozen=True)
class TerminalDrift:
    """Change between last-known and current terminal registry state."""

    change_type: str
    key: dict[str, str]
    terminal_id: str
    pane_id: str
    observed_changes: dict[str, dict[str, Any]] = field(default_factory=dict)
    inferred_changes: dict[str, dict[str, Any]] = field(default_factory=dict)

    def to_dict(self) -> dict:
        return {
            "change_type": self.change_type,
            "key": self.key,
            "terminal_id": self.terminal_id,
            "pane_id": self.pane_id,
            "observed_changes": self.observed_changes,
            "inferred_changes": self.inferred_changes,
        }


@dataclass(frozen=True)
class TerminalDriftReport:
    """Drift report comparing current terminals with the last-known snapshot."""

    baseline_recorded_at: str | None
    current_recorded_at: str
    current_count: int
    last_known_count: int
    added: list[TerminalDrift] = field(default_factory=list)
    removed: list[TerminalDrift] = field(default_factory=list)
    changed: list[TerminalDrift] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "baseline_recorded_at": self.baseline_recorded_at,
            "current_recorded_at": self.current_recorded_at,
            "current_count": self.current_count,
            "last_known_count": self.last_known_count,
            "added": [item.to_dict() for item in self.added],
            "removed": [item.to_dict() for item in self.removed],
            "changed": [item.to_dict() for item in self.changed],
        }


class TerminalRegistry:
    """Append-only JSONL store for terminal awareness snapshots."""

    def __init__(self, path: Path | None = None) -> None:
        self.path = path or (get_config_dir() / "operator" / "terminal-registry.jsonl")

    def append_snapshot(
        self,
        targets: list[TerminalTarget],
        source: str = "hnavig operator registry save",
    ) -> TerminalRegistryRecord:
        """Append a snapshot and return the persisted record."""
        record = snapshot_from_targets(targets, source=source)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.path.open("a") as handle:
            handle.write(json.dumps(record.to_dict(), sort_keys=True) + "\n")
        return record

    def records(self) -> list[TerminalRegistryRecord]:
        """Read all valid registry records in append order."""
        if not self.path.exists():
            return []

        records: list[TerminalRegistryRecord] = []
        with self.path.open() as handle:
            for line in handle:
                raw_line = line.strip()
                if not raw_line:
                    continue
                try:
                    raw = json.loads(raw_line)
                except json.JSONDecodeError:
                    continue
                if raw.get("record_type") != RECORD_TYPE:
                    continue
                records.append(TerminalRegistryRecord.from_dict(raw))
        return records

    def last_snapshot(self) -> TerminalRegistryRecord | None:
        """Return the newest snapshot, if any."""
        records = self.records()
        return records[-1] if records else None

    def compare_drift(self, current_targets: list[TerminalTarget]) -> TerminalDriftReport:
        """Compare current terminal state with the last-known snapshot."""
        current = snapshot_from_targets(
            current_targets,
            source="hnavig operator registry drift",
        )
        baseline = self.last_snapshot()
        if baseline is None:
            return TerminalDriftReport(
                baseline_recorded_at=None,
                current_recorded_at=current.recorded_at,
                current_count=len(current.terminals),
                last_known_count=0,
                added=[_addition(entry) for entry in current.terminals],
            )

        baseline_by_identity = {entry.identity: entry for entry in baseline.terminals}
        current_by_identity = {entry.identity: entry for entry in current.terminals}

        added = [
            _addition(current_by_identity[identity])
            for identity in sorted(current_by_identity.keys() - baseline_by_identity.keys())
        ]
        removed = [
            _removal(baseline_by_identity[identity])
            for identity in sorted(baseline_by_identity.keys() - current_by_identity.keys())
        ]
        changed = [
            drift
            for identity in sorted(current_by_identity.keys() & baseline_by_identity.keys())
            if (
                drift := _change(
                    baseline_by_identity[identity],
                    current_by_identity[identity],
                )
            )
        ]
        return TerminalDriftReport(
            baseline_recorded_at=baseline.recorded_at,
            current_recorded_at=current.recorded_at,
            current_count=len(current.terminals),
            last_known_count=len(baseline.terminals),
            added=added,
            removed=removed,
            changed=changed,
        )


def snapshot_from_targets(
    targets: list[TerminalTarget],
    source: str,
) -> TerminalRegistryRecord:
    """Build a registry snapshot from current terminal targets."""
    return TerminalRegistryRecord(
        recorded_at=datetime.now(timezone.utc).isoformat(),
        provenance={
            "source": source,
            "collector": "tmux list-panes",
            "runtime": "hermes-navigator",
        },
        terminals=[entry_from_target(target) for target in targets],
    )


def entry_from_target(target: TerminalTarget) -> TerminalRegistryEntry:
    """Convert a terminal inventory target into a registry entry."""
    observed = {
        "terminal_id": target.terminal_id,
        "session_id": target.session_id,
        "session_name": target.session_name,
        "window_id": target.window_id,
        "window_name": target.window_name,
        "pane_id": target.pane_id,
        "cwd": target.cwd,
        "pane_active": target.pane_active,
        "session_attached": target.session_attached,
        "pid": target.pid,
        "command": target.command,
    }
    inferred = {
        "domain_id": target.domain_id,
        "domain_confidence": target.domain_confidence,
        "universe_id": target.universe_id,
        "universe_confidence": target.universe_confidence,
        "attach_command": target.attach_command,
        "switch_command": target.switch_command,
        "select_pane_command": target.select_pane_command,
    }
    return TerminalRegistryEntry(
        key={"session_id": target.session_id, "pane_id": target.pane_id},
        observed=observed,
        inferred=inferred,
    )


def _addition(entry: TerminalRegistryEntry) -> TerminalDrift:
    return TerminalDrift(
        change_type="added",
        key=entry.key,
        terminal_id=entry.terminal_id,
        pane_id=entry.pane_id,
    )


def _removal(entry: TerminalRegistryEntry) -> TerminalDrift:
    return TerminalDrift(
        change_type="removed",
        key=entry.key,
        terminal_id=entry.terminal_id,
        pane_id=entry.pane_id,
    )


def _change(
    before: TerminalRegistryEntry,
    after: TerminalRegistryEntry,
) -> TerminalDrift | None:
    observed_changes = _field_changes(
        before.observed,
        after.observed,
        COMPARE_OBSERVED_FIELDS,
    )
    inferred_changes = _field_changes(
        before.inferred,
        after.inferred,
        COMPARE_INFERRED_FIELDS,
    )
    if not observed_changes and not inferred_changes:
        return None
    return TerminalDrift(
        change_type="changed",
        key=after.key,
        terminal_id=after.terminal_id,
        pane_id=after.pane_id,
        observed_changes=observed_changes,
        inferred_changes=inferred_changes,
    )


def _field_changes(
    before: dict[str, Any],
    after: dict[str, Any],
    fields: tuple[str, ...],
) -> dict[str, dict[str, Any]]:
    changes: dict[str, dict[str, Any]] = {}
    for field_name in fields:
        before_value = before.get(field_name)
        after_value = after.get(field_name)
        if before_value != after_value:
            changes[field_name] = {
                "before": before_value,
                "after": after_value,
            }
    return changes
