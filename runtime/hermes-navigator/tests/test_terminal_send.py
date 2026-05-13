# Ref: jgwill/Miadi#300
"""Tests for guarded operator send/apply plans."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import MagicMock, patch

import yaml
from click.testing import CliRunner

from hermes_navigator.cli import main
from hermes_navigator.terminal_inventory import TerminalTarget
from hermes_navigator.terminal_send import (
    build_operator_send_plan,
    execute_operator_send,
    load_reviewed_send_message,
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


def _proposal_file(path: Path, *, target: str = "7", message: str = "continue") -> Path:
    proposal_file = path / "proposal.json"
    proposal_file.write_text(
        json.dumps(
            {
                "artifact_type": "operator_steer_proposal",
                "proposal": {
                    "target": target,
                    "proposed_message": message,
                },
            }
        )
    )
    return proposal_file


def test_load_reviewed_send_message_from_proposal_file(tmp_path: Path) -> None:
    proposal_file = _proposal_file(tmp_path, target="7", message="continue safely")

    message, source = load_reviewed_send_message(proposal_file=proposal_file)

    assert message == "continue safely"
    assert source.kind == "proposal-file"
    assert source.proposal_target == "7"


def test_load_reviewed_send_message_rejects_invalid_proposal_json(tmp_path: Path) -> None:
    proposal_file = tmp_path / "proposal.json"
    proposal_file.write_text("{not-json")

    try:
        load_reviewed_send_message(proposal_file=proposal_file)
    except ValueError as exc:
        assert "not valid JSON" in str(exc)
    else:
        raise AssertionError("invalid proposal JSON should be rejected")


def test_build_operator_send_plan_uses_resolved_pane_and_proposal_target(tmp_path: Path) -> None:
    proposal_file = _proposal_file(tmp_path)
    message, source = load_reviewed_send_message(proposal_file=proposal_file)
    with patch(
        "hermes_navigator.terminal_send.TerminalInventory.find_target",
        return_value=_target(),
    ):
        plan = build_operator_send_plan(
            UniverseDetector(tmp_path / "missing.yml"),
            target="7",
            message=message,
            message_source=source,
            source_command="hnavig operator send 7 --proposal-file proposal.json",
        )

    assert plan.resolution_status == "resolved"
    assert plan.target_metadata is not None
    assert plan.target_metadata["pane_id"] == "%7"
    assert plan.command_plan.literal_command == [
        "tmux",
        "send-keys",
        "-l",
        "-t",
        "%7",
        "continue",
    ]
    assert plan.command_plan.submit_command == [
        "tmux",
        "send-keys",
        "-t",
        "%7",
        "C-m",
    ]


def test_cli_operator_send_json_dry_run(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.terminal_send.TerminalInventory.find_target",
        return_value=_target(),
    ):
        result = runner.invoke(
            main,
            [
                "operator",
                "send",
                "7",
                "--message",
                "review complete",
                "--format",
                "json",
            ],
        )

    assert result.exit_code == 0
    payload = json.loads(result.output)
    assert payload["message"] == "review complete"
    assert payload["resolution_status"] == "resolved"
    assert payload["command_plan"]["literal_command"][4] == "%7"
    assert payload["command_plan"]["submit_command"][-1] == "C-m"


def test_cli_operator_send_rejects_mismatched_proposal_target(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    proposal_file = _proposal_file(tmp_path, target="4")

    runner = CliRunner()
    with patch(
        "hermes_navigator.terminal_send.TerminalInventory.find_target",
        return_value=_target(),
    ):
        result = runner.invoke(
            main,
            ["operator", "send", "7", "--proposal-file", str(proposal_file)],
        )

    assert result.exit_code == 2
    assert "does not match proposal target" in result.output


def test_cli_operator_send_run_requires_controller_mode(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.terminal_send.TerminalInventory.find_target",
        return_value=_target(),
    ):
        result = runner.invoke(
            main,
            ["operator", "send", "7", "--message", "continue", "--run"],
        )

    assert result.exit_code == 2
    assert "ACTIVE_CONTROLLER" in result.output


def test_cli_operator_send_run_requires_resolved_target(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.terminal_send.TerminalInventory.find_target",
        return_value=None,
    ):
        result = runner.invoke(
            main,
            ["operator", "send", "missing", "--message", "continue", "--run"],
        )

    assert result.exit_code == 2
    assert "currently resolved tmux target" in result.output


def test_cli_operator_send_run_requires_interactive_tty(tmp_path: Path, monkeypatch) -> None:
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
        "hermes_navigator.terminal_send.TerminalInventory.find_target",
        return_value=_target(),
    ):
        result = runner.invoke(
            main,
            ["operator", "send", "7", "--message", "continue", "--run"],
        )

    assert result.exit_code == 2
    assert "interactive local terminal" in result.output


def test_execute_operator_send_uses_literal_flag_then_submit(tmp_path: Path) -> None:
    with patch(
        "hermes_navigator.terminal_send.TerminalInventory.find_target",
        return_value=_target(),
    ):
        plan = build_operator_send_plan(
            UniverseDetector(tmp_path / "missing.yml"),
            target="7",
            message="continue",
            message_source=load_reviewed_send_message(message="continue")[1],
            source_command="source",
        )

    with patch("hermes_navigator.terminal_send.subprocess.run") as mock_run:
        mock_run.return_value = MagicMock()
        execute_operator_send(plan)
        calls = [call.args[0] for call in mock_run.call_args_list]

    assert calls[0] == ["tmux", "send-keys", "-l", "-t", "%7", "continue"]
    assert calls[1] == ["tmux", "send-keys", "-t", "%7", "C-m"]
