# Ref: jgwill/Miadi#326
"""Tests for the Hermes Navigator doctor/release gate."""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import AsyncMock, patch

from click.testing import CliRunner

from hermes_navigator.cli import main


def test_cli_doctor_json_reports_release_gate_surfaces(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    (tmp_path / "universes.yml").write_text("universes: []\n")
    (tmp_path / "context").mkdir()
    (tmp_path / "context" / "latest.json").write_text("{}")

    runner = CliRunner()
    with patch(
        "hermes_navigator.release_gate.installed_package_version",
        return_value="0.7.0",
    ), patch(
        "hermes_navigator.release_gate.shutil.which",
        return_value="/usr/bin/tmux",
    ), patch(
        "hermes_navigator.release_gate.query_daemon",
        new=AsyncMock(return_value={"ok": True, "data": "pong"}),
    ):
        result = runner.invoke(
            main,
            ["doctor", "--release-target", "0.7.0", "--format", "json", "--strict"],
        )

    assert result.exit_code == 0
    payload = json.loads(result.output)
    assert payload["ok"] is True
    checks = {check["name"]: check for check in payload["checks"]}
    assert checks["package_version"]["status"] == "ok"
    assert checks["tmux_binary"]["status"] == "ok"
    assert checks["daemon_ping"]["status"] == "ok"
    assert checks["cli_surfaces"]["status"] == "ok"


def test_cli_doctor_strict_fails_on_version_mismatch(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    with patch(
        "hermes_navigator.release_gate.installed_package_version",
        return_value="0.1.6",
    ), patch(
        "hermes_navigator.release_gate.shutil.which",
        return_value="/usr/bin/tmux",
    ):
        result = runner.invoke(
            main,
            ["doctor", "--release-target", "0.7.0", "--format", "json", "--strict"],
        )

    assert result.exit_code == 1
    payload = json.loads(result.output)
    checks = {check["name"]: check for check in payload["checks"]}
    assert checks["package_version"]["status"] == "fail"
