# Ref: jgwill/Miadi#300
"""Tests for operator tmux terminal inventory and scrollback capture."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import MagicMock, patch

import yaml
from click.testing import CliRunner

from tide_runtime.cli import main
from tide_runtime.terminal_inventory import (
    TerminalInventory,
    TerminalTarget,
    attach_commands,
    PaneCapture,
    capture_pane,
    capture_target,
)
from tide_runtime.domain_detector import DomainDetector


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
        domain_id="nexus",
        domain_confidence=80,
    )


def test_terminal_inventory_lists_tmux_targets_with_domain(tmp_path: Path) -> None:
    repo = tmp_path / "miadi-integrated-nexus"
    repo.mkdir()
    config = tmp_path / "domains.yml"
    config.write_text(
        yaml.safe_dump({"domains": [{"name": "nexus", "roots": [str(repo)]}]})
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

    with patch("tide_runtime.terminal_inventory.subprocess.run") as run:
        run.return_value = MagicMock(returncode=0, stdout=stdout + "\n")
        targets = TerminalInventory(DomainDetector(config)).list_targets()

    assert len(targets) == 1
    assert targets[0].terminal_id == "7"
    assert targets[0].domain_id == "nexus"
    assert targets[0].attach_command == "tmux attach -t 7"
    assert targets[0].select_pane_command == "tmux select-pane -t %7"


def test_attach_commands_support_unresolved_targets() -> None:
    commands = attach_commands(None, "7")

    assert commands["attach"] == "tmux attach -t 7"
    assert commands["switch"] == "tmux switch-client -t 7"
    assert commands["select_pane"] is None


def test_capture_target_uses_resolved_pane() -> None:
    with patch("tide_runtime.terminal_inventory.subprocess.run") as run:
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


def _tmux(alternate: str, screen: str, attached: int = 1, pane_height: int = 32, window_height: int = 32):
    def run(command, **_kwargs):
        if command[1] == "display-message":
            return MagicMock(returncode=0, stdout=f"{alternate} {attached} {pane_height} {window_height}\n")
        return MagicMock(returncode=0, stdout=screen)
    return run


def _commands(run: MagicMock) -> list[list[str]]:
    return [call.args[0] for call in run.call_args_list]


def test_capture_pane_on_the_alternate_screen_reads_the_screen_only() -> None:
    with patch("tide_runtime.terminal_inventory.subprocess.run", side_effect=_tmux("1", "tui screen\n")) as run:
        capture = capture_pane(_target(), "7", lines=150)

    assert capture == PaneCapture("tui screen", alternate_screen=True)
    assert run.call_args.args[0] == ["tmux", "capture-pane", "-p", "-t", "%7"]
    assert not any(command[1] == "resize-window" for command in _commands(run))


def test_capture_pane_grows_a_detached_full_screen_pane_before_reading_it() -> None:
    tmux = _tmux("1", "tui screen\n", attached=0, pane_height=30, window_height=32)
    with patch("tide_runtime.terminal_inventory.subprocess.run", side_effect=tmux) as run, \
            patch("tide_runtime.terminal_inventory.time.sleep"):
        capture = capture_pane(_target(), "7", lines=150)

    assert capture == PaneCapture("tui screen", alternate_screen=True)
    commands = _commands(run)
    assert ["tmux", "resize-window", "-t", "%7", "-y", "152"] in commands
    assert ["tmux", "set-option", "-w", "-u", "-t", "%7", "window-size"] in commands
    assert commands[-1] == ["tmux", "capture-pane", "-p", "-t", "%7"]


def test_capture_pane_leaves_a_detached_pane_that_is_already_tall_enough() -> None:
    tmux = _tmux("1", "tui screen\n", attached=0, pane_height=150, window_height=150)
    with patch("tide_runtime.terminal_inventory.subprocess.run", side_effect=tmux) as run:
        capture_pane(_target(), "7", lines=150)

    assert not any(command[1] == "resize-window" for command in _commands(run))


def test_capture_pane_on_the_normal_screen_reads_history() -> None:
    with patch("tide_runtime.terminal_inventory.subprocess.run", side_effect=_tmux("0", "shell\n")) as run:
        capture = capture_pane(_target(), "7", lines=150)

    assert capture == PaneCapture("shell", alternate_screen=False)
    assert run.call_args.args[0] == ["tmux", "capture-pane", "-p", "-t", "%7", "-S", "-150"]


def test_cli_operator_peek_json_reports_the_alternate_screen(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))

    with patch(
        "tide_runtime.cli.TerminalInventory._tmux_rows",
        return_value=[_TARGET_ROW],
    ), patch("tide_runtime.cli.capture_pane", return_value=PaneCapture("tui", alternate_screen=True)):
        result = CliRunner().invoke(main, ["operator", "peek", "7", "--format", "json"])

    assert result.exit_code == 0
    data = json.loads(result.output)
    assert data["content"] == "tui"
    assert data["alternate_screen"] is True


def test_find_target_detects_the_domain_of_matching_panes_only() -> None:
    other = ["$8", "8", "@8", "bash", "%8", "/tmp", "0", "0", "42", "bash"]
    detector = MagicMock()
    detector.detect.return_value = None
    inventory = TerminalInventory(detector)
    with patch.object(inventory, "_tmux_rows", return_value=[other, _TARGET_ROW]):
        found = inventory.find_target("%7")

    assert found is not None and found.pane_id == "%7"
    assert detector.detect.call_count == 1


def test_cli_operator_terminals_json(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))

    runner = CliRunner()
    with patch(
        "tide_runtime.cli.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        result = runner.invoke(main, ["operator", "terminals", "--format", "json"])

    assert result.exit_code == 0
    payload = json.loads(result.output)
    assert payload[0]["terminal_id"] == "7"
    assert payload[0]["attach_command"] == "tmux attach -t 7"


_TARGET_ROW = ["$7", "7", "@7", "node", "%7", "/usr/local/src/miadi-integrated-nexus", "1", "1", "1262335", "node"]


def test_cli_operator_attach_prints_commands(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))

    runner = CliRunner()
    with patch(
        "tide_runtime.cli.TerminalInventory._tmux_rows",
        return_value=[_TARGET_ROW],
    ):
        result = runner.invoke(main, ["operator", "attach", "7"])

    assert result.exit_code == 0
    assert "tmux attach -t 7" in result.output
    assert "tmux switch-client -t 7" in result.output
    assert "tmux select-pane -t %7" in result.output


def test_cli_operator_attach_run_requires_controller_mode(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))

    runner = CliRunner()
    with patch(
        "tide_runtime.cli.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        result = runner.invoke(main, ["operator", "attach", "7", "--run"])

    assert result.exit_code == 2
    assert "ACTIVE_CONTROLLER" in result.output


def test_cli_operator_attach_run_requires_interactive_tty(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))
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
        "tide_runtime.cli.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        result = runner.invoke(main, ["operator", "attach", "7", "--run"])

    assert result.exit_code == 2
    assert "interactive local terminal" in result.output


def test_cli_operator_peek_prints_scrollback(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))

    runner = CliRunner()
    with patch(
        "tide_runtime.cli.TerminalInventory._tmux_rows",
        return_value=[_TARGET_ROW],
    ), patch("tide_runtime.cli.capture_pane", return_value=PaneCapture("scrollback")):
        result = runner.invoke(main, ["operator", "peek", "7", "--lines", "20"])

    assert result.exit_code == 0
    assert "pane=%7" in result.output
    assert "scrollback" in result.output
