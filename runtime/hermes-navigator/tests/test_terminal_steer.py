# Ref: jgwill/Miadi#300
"""Tests for read-only operator steer proposals."""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

from click.testing import CliRunner

from hermes_navigator.cli import main
from hermes_navigator.terminal_inventory import TerminalTarget
from hermes_navigator.terminal_steer import (
    build_operator_steer_proposal,
    format_operator_steer_proposal,
    write_operator_steer_proposal,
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


def test_steer_proposal_inline_message_resolves_target_without_peek(
    tmp_path: Path,
) -> None:
    with patch(
        "hermes_navigator.terminal_steer.TerminalInventory.list_targets",
        return_value=[_target()],
    ), patch("hermes_navigator.terminal_steer.capture_target") as capture:
        proposal = build_operator_steer_proposal(
            UniverseDetector(tmp_path / "missing.yml"),
            target="7",
            message="continue the review",
            source_command="hnavig operator steer-proposal 7 --message 'continue the review'",
        )

    capture.assert_not_called()
    assert proposal.resolution_status == "resolved"
    assert proposal.target_metadata is not None
    assert proposal.target_metadata["pane_id"] == "%7"
    assert proposal.proposed_message == "continue the review"
    assert proposal.manual_send_suggestion.commands == [
        "tmux send-keys -l -t %7 'continue the review'",
        "tmux send-keys -t %7 Enter",
    ]
    assert "no send" in proposal.provenance["boundary"]


def test_steer_proposal_text_marks_manual_suggestion(tmp_path: Path) -> None:
    with patch(
        "hermes_navigator.terminal_steer.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        proposal = build_operator_steer_proposal(
            UniverseDetector(tmp_path / "missing.yml"),
            target="%7",
            message="please summarize status",
            source_command="source",
        )

    text = format_operator_steer_proposal(proposal)

    assert "Hermes Navigator Operator Steer Proposal" in text
    assert "resolution: resolved" in text
    assert "Manual send suggestion only" in text
    assert "tmux send-keys -l -t %7 'please summarize status'" in text
    assert "no send" in text


def test_steer_proposal_unresolved_target_still_suggests_manual_raw_target(
    tmp_path: Path,
) -> None:
    with patch(
        "hermes_navigator.terminal_steer.TerminalInventory.list_targets",
        return_value=[],
    ):
        proposal = build_operator_steer_proposal(
            UniverseDetector(tmp_path / "missing.yml"),
            target="ghost",
            message="hello",
            source_command="source",
        )

    assert proposal.resolution_status == "unresolved"
    assert proposal.target_metadata is None
    assert proposal.manual_send_suggestion.commands == [
        "tmux send-keys -l -t ghost hello",
        "tmux send-keys -t ghost Enter",
    ]


def test_cli_steer_proposal_message_file_json(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    message_file = tmp_path / "prompt.md"
    message_file.write_text("review this terminal\n")

    runner = CliRunner()
    with patch(
        "hermes_navigator.terminal_steer.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        result = runner.invoke(
            main,
            [
                "operator",
                "steer-proposal",
                "7",
                "--message-file",
                str(message_file),
                "--format",
                "json",
            ],
        )

    assert result.exit_code == 0
    payload = json.loads(result.output)
    assert payload["proposed_message"] == "review this terminal"
    assert payload["resolution_status"] == "resolved"
    assert payload["target_metadata"]["pane_id"] == "%7"
    assert payload["peek"] is None


def test_cli_steer_proposal_with_peek_json(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.terminal_steer.TerminalInventory.list_targets",
        return_value=[_target()],
    ), patch(
        "hermes_navigator.terminal_steer.capture_target",
        return_value="recent scrollback",
    ) as capture:
        result = runner.invoke(
            main,
            [
                "operator",
                "steer-proposal",
                "7",
                "--message",
                "continue",
                "--peek-lines",
                "40",
                "--format",
                "json",
            ],
        )

    capture.assert_called_once()
    assert result.exit_code == 0
    payload = json.loads(result.output)
    assert payload["peek"]["lines_requested"] == 40
    assert payload["peek"]["content"] == "recent scrollback"


def test_cli_steer_proposal_write_markdown_and_json(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.terminal_steer.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        result = runner.invoke(
            main,
            ["operator", "steer-proposal", "7", "--message", "continue", "--write"],
        )

    assert result.exit_code == 0
    lines = result.output.strip().splitlines()
    markdown_path = Path(lines[0].replace("Markdown: ", ""))
    json_path = Path(lines[1].replace("JSON: ", ""))
    assert markdown_path.parent == tmp_path / "operator" / "steer-proposals"
    assert json_path.parent == tmp_path / "operator" / "steer-proposals"
    assert markdown_path.exists()
    assert json_path.exists()
    markdown = markdown_path.read_text()
    payload = json.loads(json_path.read_text())
    assert payload["proposal"]["generated_at"] in markdown
    assert payload["proposal"]["proposed_message"] == "continue"
    assert payload["proposal"]["manual_send_suggestion"]["note"].startswith("manual")
    assert "Navigator did not execute these commands" in markdown


def test_cli_steer_proposal_rejects_missing_or_duplicate_message(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    message_file = tmp_path / "prompt.md"
    message_file.write_text("message")
    runner = CliRunner()

    missing = runner.invoke(main, ["operator", "steer-proposal", "7"])
    duplicate = runner.invoke(
        main,
        [
            "operator",
            "steer-proposal",
            "7",
            "--message",
            "inline",
            "--message-file",
            str(message_file),
        ],
    )

    assert missing.exit_code == 2
    assert duplicate.exit_code == 2
    assert "Provide exactly one" in missing.output
    assert "Provide exactly one" in duplicate.output


def test_write_steer_proposal_does_not_call_tmux_send_keys(tmp_path: Path) -> None:
    with patch(
        "hermes_navigator.terminal_steer.TerminalInventory.list_targets",
        return_value=[_target()],
    ):
        proposal = build_operator_steer_proposal(
            UniverseDetector(tmp_path / "missing.yml"),
            target="7",
            message="continue",
            source_command="source",
        )

    paths = write_operator_steer_proposal(proposal, output_dir=tmp_path / "out")

    assert paths.markdown_path.exists()
    assert paths.json_path.exists()
    assert "tmux send-keys" in paths.markdown_path.read_text()
    assert "manual suggestion only" in json.loads(
        paths.json_path.read_text()
    )["proposal"]["manual_send_suggestion"]["note"]

