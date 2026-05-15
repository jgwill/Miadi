# Ref: jgwill/Miadi#300
"""Tests for operator tmux terminal inventory and scrollback capture."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import MagicMock, patch

import yaml
from click.testing import CliRunner

from hermes_navigator.cli import main
from hermes_navigator.terminal_inventory import (
    TerminalInventory,
    TerminalTarget,
    attach_commands,
    capture_target,
)
from hermes_navigator.universe_detector import UniverseDetector


def _target() -> TerminalTarget:
    return TerminalTarget(
        session_id="$7",
        session_name="7",
        window_id="@7",
        window_name="node",
        pane_id="%7",
        cwd="/usr/local/src/miadi-integrated-nexus",
        pane_active=True,
        session_attached=1,
        pid=1262335,
        command="node",
        universe_id="nexus",
        universe_confidence=80,
    )


def test_terminal_inventory_lists_tmux_targets_with_universe(tmp_path: Path) -> None:
    repo = tmp_path / "miadi-integrated-nexus"
    repo.mkdir()
    config = tmp_path / "universes.yml"
    config.write_text(
        yaml.safe_dump({"universes": [{"name": "nexus", "roots": [str(repo)]}]})
    )
    stdout = "\t".join(
        [
            "$7",
            "7",
            "@7",
            "node",
            "%7",
            str(repo),
            "1",
            "1",
            "1262335",
            "node",
        ]
    )

    with patch("hermes_navigator.terminal_inventory.subprocess.run") as run:
        run.return_value = MagicMock(returncode=0, stdout=stdout + "\n")
        targets = TerminalInventory(UniverseDetector(config)).list_targets()

    assert len(targets) == 1
    assert targets[0].terminal_id == "7"
    assert targets[0].universe_id == "nexus"
    assert targets[0].attach_command == "tmux attach -t 7"
    assert targets[0].select_pane_command == "tmux select-pane -t %7"


def test_attach_commands_support_unresolved_targets() -> None:
    commands = attach_commands(None, "7")

    assert commands["attach"] == "tmux attach -t 7"
    assert commands["switch"] == "tmux switch-client -t 7"
    assert commands["select_pane"] is None


def test_capture_target_uses_resolved_pane() -> None:
    with patch("hermes_navigator.terminal_inventory.subprocess.run") as run:
        run.return_value = MagicMock(returncode=0, stdout="recent output\n")
        output = capture_target(_target(), "7", lines=40)

    assert output == "recent output"
    assert run.call_args.args[0] == [
        "tmux",
        "capture-pane",
        "-p",
        "-t",
        "%7",
        "-S",
        "-40",
    ]


def test_cli_operator_terminals_json(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.cli.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        result = runner.invoke(main, ["operator", "terminals", "--format", "json"])

    assert result.exit_code == 0
    payload = json.loads(result.output)
    assert payload[0]["terminal_id"] == "7"
    assert payload[0]["attach_command"] == "tmux attach -t 7"


def test_cli_operator_attach_prints_commands(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.cli.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        result = runner.invoke(main, ["operator", "attach", "7"])

    assert result.exit_code == 0
    assert "tmux attach -t 7" in result.output
    assert "tmux switch-client -t 7" in result.output
    assert "tmux select-pane -t %7" in result.output


def test_cli_operator_attach_run_requires_controller_mode(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.cli.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        result = runner.invoke(main, ["operator", "attach", "7", "--run"])

    assert result.exit_code == 2
    assert "ACTIVE_CONTROLLER" in result.output


def test_cli_operator_attach_run_requires_interactive_tty(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    (tmp_path / "config.yml").write_text(
        yaml.safe_dump(
            {
                "mode": "controller",
                "controller": {
                    "ttl_minutes": 0,
                    "enabled_at": datetime.now(timezone.utc).isoformat(),
                    "persist_across_restart": True,
                },
            }
        )
    )

    runner = CliRunner()
    with patch(
        "hermes_navigator.cli.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        result = runner.invoke(main, ["operator", "attach", "7", "--run"])

    assert result.exit_code == 2
    assert "interactive local terminal" in result.output


def test_cli_operator_peek_prints_scrollback(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.cli.TerminalInventory.list_targets",
        return_value=[_target()],
    ), patch("hermes_navigator.cli.capture_target", return_value="scrollback"):
        result = runner.invoke(main, ["operator", "peek", "7", "--lines", "20"])

    assert result.exit_code == 0
    assert "pane=%7" in result.output
    assert "scrollback" in result.output
