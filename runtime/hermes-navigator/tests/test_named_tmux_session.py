# Ref: jgwill/Miadi#326
"""Tests for tmux-backed named session plans and CLI verbs."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import MagicMock, patch

import yaml
from click.testing import CliRunner

from hermes_navigator.cli import main
from hermes_navigator.tmux_session import (
    build_named_tmux_session_plan,
    execute_named_tmux_new,
)


def _has_session_missing(*args, **kwargs) -> MagicMock:
    return MagicMock(returncode=1, stdout="", stderr="missing")


def test_build_named_tmux_session_plan_quotes_cwd_and_command(tmp_path: Path) -> None:
    with patch(
        "hermes_navigator.tmux_session.subprocess.run",
        side_effect=_has_session_missing,
    ):
        plan = build_named_tmux_session_plan(
            "ava-260512",
            cwd=tmp_path,
            command="claude-code",
            source_command="hnavig session new ava-260512",
        )

    assert plan.name == "ava-260512"
    assert plan.exists is False
    assert plan.create_command == [
        "tmux",
        "new-session",
        "-d",
        "-s",
        "ava-260512",
        "-c",
        str(tmp_path.resolve()),
        "claude-code",
    ]
    assert plan.shell_commands()["attach"] == "tmux attach -t ava-260512"


def test_build_named_tmux_session_plan_rejects_ambiguous_name() -> None:
    try:
        build_named_tmux_session_plan(
            "bad:name",
            source_command="hnavig session new bad:name",
        )
    except ValueError as exc:
        assert "Session name may contain" in str(exc)
    else:
        raise AssertionError("ambiguous tmux target names should be rejected")


def test_execute_named_tmux_new_uses_exact_create_command(tmp_path: Path) -> None:
    with patch(
        "hermes_navigator.tmux_session.subprocess.run",
        side_effect=[MagicMock(returncode=1), MagicMock(returncode=0)],
    ) as run:
        plan = build_named_tmux_session_plan(
            "stable",
            cwd=tmp_path,
            source_command="source",
        )
        execute_named_tmux_new(plan)

    assert run.call_args_list[1].args[0] == [
        "tmux",
        "new-session",
        "-d",
        "-s",
        "stable",
        "-c",
        str(tmp_path.resolve()),
    ]


def test_cli_session_new_json_dry_run(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path / "state"))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.tmux_session.subprocess.run",
        side_effect=_has_session_missing,
    ):
        result = runner.invoke(
            main,
            [
                "session",
                "new",
                "ava-260512",
                "--cwd",
                str(tmp_path),
                "--format",
                "json",
            ],
        )

    assert result.exit_code == 0
    payload = json.loads(result.output)
    assert payload["name"] == "ava-260512"
    assert payload["create_command"][0:4] == ["tmux", "new-session", "-d", "-s"]
    assert payload["boundary"].startswith("named tmux session plan")


def test_cli_session_attach_prints_dry_run(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path / "state"))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.tmux_session.subprocess.run",
        return_value=MagicMock(returncode=0, stdout="", stderr=""),
    ):
        result = runner.invoke(main, ["session", "attach", "ava-260512"])

    assert result.exit_code == 0
    assert "tmux attach -t ava-260512" in result.output
    assert "tmux switch-client -t ava-260512" in result.output


def test_cli_session_new_run_requires_controller_mode(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path / "state"))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.tmux_session.subprocess.run",
        side_effect=_has_session_missing,
    ):
        result = runner.invoke(main, ["session", "new", "ava-260512", "--run"])

    assert result.exit_code == 2
    assert "ACTIVE_CONTROLLER" in result.output


def test_cli_session_attach_run_requires_interactive_tty(
    tmp_path: Path,
    monkeypatch,
) -> None:
    state = tmp_path / "state"
    state.mkdir()
    monkeypatch.setenv("HNAVIG_HOME", str(state))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    (state / "config.yml").write_text(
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
        "hermes_navigator.tmux_session.subprocess.run",
        return_value=MagicMock(returncode=0, stdout="", stderr=""),
    ):
        result = runner.invoke(main, ["session", "attach", "ava-260512", "--run"])

    assert result.exit_code == 2
    assert "interactive local terminal" in result.output
