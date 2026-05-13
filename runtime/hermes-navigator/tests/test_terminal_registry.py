# Ref: jgwill/Miadi#300
"""Tests for append-only operator terminal registry snapshots."""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

from click.testing import CliRunner

from hermes_navigator.cli import main
from hermes_navigator.terminal_inventory import TerminalTarget
from hermes_navigator.terminal_registry import TerminalRegistry


def _target(
    session_name: str = "7",
    pane_id: str = "%7",
    cwd: str = "/usr/local/src/miadi-integrated-nexus",
    command: str = "node",
    universe_id: str | None = "nexus",
) -> TerminalTarget:
    return TerminalTarget(
        session_id=f"${session_name}",
        session_name=session_name,
        window_id=f"@{session_name}",
        window_name=command,
        pane_id=pane_id,
        cwd=cwd,
        pane_active=True,
        session_attached=1,
        pid=1262335,
        command=command,
        universe_id=universe_id,
        universe_confidence=80 if universe_id else 0,
    )


def test_registry_appends_jsonl_with_observed_inferred_and_provenance(
    tmp_path: Path,
) -> None:
    registry = TerminalRegistry(tmp_path / "terminal-registry.jsonl")

    record = registry.append_snapshot([_target()])

    assert registry.path.exists()
    lines = registry.path.read_text().splitlines()
    assert len(lines) == 1
    raw = json.loads(lines[0])
    assert raw["record_type"] == "operator_terminal_snapshot"
    assert raw["recorded_at"] == record.recorded_at
    assert raw["provenance"]["collector"] == "tmux list-panes"
    terminal = raw["terminals"][0]
    assert terminal["key"] == {"session_id": "$7", "pane_id": "%7"}
    assert terminal["observed"]["cwd"] == "/usr/local/src/miadi-integrated-nexus"
    assert terminal["observed"]["command"] == "node"
    assert terminal["inferred"]["universe_id"] == "nexus"
    assert terminal["inferred"]["attach_command"] == "tmux attach -t 7"


def test_registry_last_snapshot_returns_newest_jsonl_record(tmp_path: Path) -> None:
    registry = TerminalRegistry(tmp_path / "terminal-registry.jsonl")

    registry.append_snapshot([_target(session_name="6", pane_id="%6")])
    latest = registry.append_snapshot([_target(session_name="7", pane_id="%7")])

    reloaded = TerminalRegistry(registry.path).last_snapshot()

    assert reloaded is not None
    assert reloaded.recorded_at == latest.recorded_at
    assert reloaded.terminals[0].terminal_id == "7"


def test_registry_drift_detects_added_removed_and_changed(tmp_path: Path) -> None:
    registry = TerminalRegistry(tmp_path / "terminal-registry.jsonl")
    registry.append_snapshot(
        [
            _target(session_name="7", pane_id="%7", cwd="/old", command="node"),
            _target(session_name="8", pane_id="%8", cwd="/gone", command="ssh"),
        ]
    )

    report = registry.compare_drift(
        [
            _target(session_name="7", pane_id="%7", cwd="/new", command="bash"),
            _target(session_name="9", pane_id="%9", cwd="/added", command="node"),
        ]
    )

    assert [item.terminal_id for item in report.added] == ["9"]
    assert [item.terminal_id for item in report.removed] == ["8"]
    assert [item.terminal_id for item in report.changed] == ["7"]
    changed = report.changed[0].observed_changes
    assert changed["cwd"] == {"before": "/old", "after": "/new"}
    assert changed["command"] == {"before": "node", "after": "bash"}


def test_cli_registry_save_writes_hnavig_home_jsonl(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.cli.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        result = runner.invoke(main, ["operator", "registry", "save", "--format", "json"])

    assert result.exit_code == 0
    payload = json.loads(result.output)
    registry_path = tmp_path / "operator" / "terminal-registry.jsonl"
    assert payload["path"] == str(registry_path)
    assert registry_path.exists()
    assert payload["terminals"][0]["observed"]["terminal_id"] == "7"


def test_cli_registry_last_known_reads_snapshot(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    TerminalRegistry(tmp_path / "operator" / "terminal-registry.jsonl").append_snapshot(
        [_target()]
    )

    runner = CliRunner()
    result = runner.invoke(
        main,
        ["operator", "registry", "last-known", "--format", "json"],
    )

    assert result.exit_code == 0
    payload = json.loads(result.output)
    terminal = payload["record"]["terminals"][0]
    assert terminal["observed"]["pane_id"] == "%7"
    assert terminal["inferred"]["attach_command"] == "tmux attach -t 7"


def test_cli_registry_drift_reports_changes(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    TerminalRegistry(tmp_path / "operator" / "terminal-registry.jsonl").append_snapshot(
        [_target(cwd="/old")]
    )

    runner = CliRunner()
    with patch(
        "hermes_navigator.cli.TerminalInventory.list_targets",
        return_value=[_target(cwd="/new")],
    ):
        result = runner.invoke(
            main,
            ["operator", "registry", "drift", "--format", "json"],
        )

    assert result.exit_code == 0
    payload = json.loads(result.output)
    assert payload["changed"][0]["observed_changes"]["cwd"] == {
        "before": "/old",
        "after": "/new",
    }

