# Ref: jgwill/Miadi#300
"""Tests for read-only operator checkpoint reports."""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

from click.testing import CliRunner

from hermes_navigator.cli import main
from hermes_navigator.terminal_checkpoint import (
    build_operator_checkpoint,
    format_operator_checkpoint,
    write_operator_checkpoint,
)
from hermes_navigator.terminal_inventory import TerminalTarget
from hermes_navigator.terminal_registry import TerminalRegistry
from hermes_navigator.universe_detector import UniverseDetector


def _target(
    session_name: str = "7",
    pane_id: str = "%7",
    cwd: str = "/usr/local/src/miadi-integrated-nexus",
    command: str = "node",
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
        universe_id="nexus",
        universe_confidence=80,
    )


def test_checkpoint_report_includes_inventory_last_known_drift_and_commands(
    tmp_path: Path,
) -> None:
    registry = TerminalRegistry(tmp_path / "terminal-registry.jsonl")
    registry.append_snapshot([_target(cwd="/old", command="node")])

    with patch(
        "hermes_navigator.terminal_checkpoint.TerminalInventory.list_targets",
        return_value=[_target(cwd="/new", command="bash")],
    ), patch("hermes_navigator.terminal_checkpoint.capture_target") as capture:
        report = build_operator_checkpoint(
            UniverseDetector(tmp_path / "missing.yml"),
            registry=registry,
        )

    capture.assert_not_called()
    assert report.last_known is not None
    assert report.last_known["terminal_count"] == 1
    assert len(report.current_terminals) == 1
    terminal = report.current_terminals[0]
    assert terminal.commands["attach"] == "tmux attach -t 7"
    assert terminal.last_seen == report.last_known["recorded_at"]
    assert report.drift.changed[0].observed_changes["cwd"] == {
        "before": "/old",
        "after": "/new",
    }


def test_checkpoint_text_mentions_safe_entry_and_drift(tmp_path: Path) -> None:
    registry = TerminalRegistry(tmp_path / "terminal-registry.jsonl")
    registry.append_snapshot([_target(cwd="/old")])

    with patch(
        "hermes_navigator.terminal_checkpoint.TerminalInventory.list_targets",
        return_value=[_target(cwd="/new")],
    ):
        report = build_operator_checkpoint(
            UniverseDetector(tmp_path / "missing.yml"),
            registry=registry,
        )

    text = format_operator_checkpoint(report)

    assert "Hermes Navigator Operator Checkpoint" in text
    assert "tmux attach -t 7" in text
    assert "tmux switch-client -t 7" in text
    assert "tmux select-pane -t %7" in text
    assert "changed: 1" in text
    assert "last_seen:" in text


def test_checkpoint_with_target_includes_peek_excerpt(tmp_path: Path) -> None:
    target = _target()

    with patch(
        "hermes_navigator.terminal_checkpoint.TerminalInventory.list_targets",
        return_value=[target],
    ), patch(
        "hermes_navigator.terminal_checkpoint.capture_target",
        return_value="recent output",
    ) as capture:
        report = build_operator_checkpoint(
            UniverseDetector(tmp_path / "missing.yml"),
            registry=TerminalRegistry(tmp_path / "terminal-registry.jsonl"),
            target="7",
            peek_lines=20,
        )

    capture.assert_called_once()
    assert report.peek is not None
    assert report.peek.target == "7"
    assert report.peek.lines_requested == 20
    assert report.peek.content == "recent output"
    assert report.peek.resolved is not None
    assert report.peek.resolved["pane_id"] == "%7"


def test_cli_checkpoint_json_without_target_does_not_capture(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    TerminalRegistry(tmp_path / "operator" / "terminal-registry.jsonl").append_snapshot(
        [_target()]
    )

    runner = CliRunner()
    with patch(
        "hermes_navigator.terminal_checkpoint.TerminalInventory.list_targets",
        return_value=[_target()],
    ), patch("hermes_navigator.terminal_checkpoint.capture_target") as capture:
        result = runner.invoke(main, ["operator", "checkpoint", "--format", "json"])

    capture.assert_not_called()
    assert result.exit_code == 0
    payload = json.loads(result.output)
    assert payload["peek"] is None
    assert payload["last_known"]["terminal_count"] == 1
    assert payload["current_terminals"][0]["commands"]["attach"] == "tmux attach -t 7"


def test_cli_checkpoint_target_text_includes_peek(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.terminal_checkpoint.TerminalInventory.list_targets",
        return_value=[_target()],
    ), patch(
        "hermes_navigator.terminal_checkpoint.capture_target",
        return_value="scrollback",
    ):
        result = runner.invoke(
            main,
            ["operator", "checkpoint", "--target", "7", "--peek-lines", "20"],
        )

    assert result.exit_code == 0
    assert "Peek target: 7" in result.output
    assert "scrollback" in result.output
    assert "tmux attach -t 7" in result.output


def test_write_operator_checkpoint_writes_markdown_and_json(tmp_path: Path) -> None:
    registry = TerminalRegistry(tmp_path / "terminal-registry.jsonl")
    registry.append_snapshot([_target()])

    with patch(
        "hermes_navigator.terminal_checkpoint.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        report = build_operator_checkpoint(
            UniverseDetector(tmp_path / "missing.yml"),
            registry=registry,
        )

    paths = write_operator_checkpoint(
        report,
        source_command="hnavig operator checkpoint --write",
        output_dir=tmp_path / "checkpoints",
    )

    assert paths.markdown_path.exists()
    assert paths.json_path.exists()
    markdown = paths.markdown_path.read_text()
    payload = json.loads(paths.json_path.read_text())
    assert report.generated_at in markdown
    assert payload["checkpoint"]["generated_at"] == report.generated_at
    assert payload["checkpoint"]["drift"]["current_count"] == 1
    assert payload["provenance"]["source_command"] == "hnavig operator checkpoint --write"
    assert payload["provenance"]["safety_note"] == (
        "no attach, no resume automation, no terminal mutation"
    )
    assert "tmux attach -t 7" in markdown
    assert "- added: `0`" in markdown


def test_cli_checkpoint_write_prints_paths_and_uses_hnavig_home(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    TerminalRegistry(tmp_path / "operator" / "terminal-registry.jsonl").append_snapshot(
        [_target()]
    )

    runner = CliRunner()
    with patch(
        "hermes_navigator.terminal_checkpoint.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        result = runner.invoke(main, ["operator", "checkpoint", "--write"])

    assert result.exit_code == 0
    lines = result.output.strip().splitlines()
    markdown_path = Path(lines[0].replace("Markdown: ", ""))
    json_path = Path(lines[1].replace("JSON: ", ""))
    assert markdown_path.parent == tmp_path / "operator" / "checkpoints"
    assert json_path.parent == tmp_path / "operator" / "checkpoints"
    assert markdown_path.exists()
    assert json_path.exists()
    payload = json.loads(json_path.read_text())
    assert payload["provenance"]["hnavig_home"] == str(tmp_path)
    assert payload["checkpoint"]["generated_at"] in markdown_path.read_text()


def test_cli_checkpoint_write_with_target_includes_peek_artifact(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.terminal_checkpoint.TerminalInventory.list_targets",
        return_value=[_target()],
    ), patch(
        "hermes_navigator.terminal_checkpoint.capture_target",
        return_value="peeked output",
    ):
        result = runner.invoke(
            main,
            [
                "operator",
                "checkpoint",
                "--target",
                "7",
                "--peek-lines",
                "20",
                "--write",
            ],
        )

    assert result.exit_code == 0
    json_path = Path(result.output.strip().splitlines()[1].replace("JSON: ", ""))
    payload = json.loads(json_path.read_text())
    markdown_path = Path(
        result.output.strip().splitlines()[0].replace("Markdown: ", "")
    )
    markdown = markdown_path.read_text()
    assert payload["checkpoint"]["peek"]["target"] == "7"
    assert payload["checkpoint"]["peek"]["content"] == "peeked output"
    assert payload["checkpoint"]["peek"]["lines_requested"] == 20
    assert "peeked output" in markdown
