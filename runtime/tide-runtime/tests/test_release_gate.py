# Ref: jgwill/Miadi#326
"""Tests for the Hermes Navigator doctor/release gate."""

from __future__ import annotations

import json
from pathlib import Path
import tomllib
from unittest.mock import AsyncMock, patch

from click.testing import CliRunner

from hermes_navigator import __version__
from hermes_navigator.cli import main


def test_cli_doctor_json_reports_release_gate_surfaces(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    (tmp_path / "domains.yml").write_text("domains: []\n")
    (tmp_path / "context").mkdir()
    (tmp_path / "context" / "latest.json").write_text("{}")

    runner = CliRunner()
    with patch(
        "hermes_navigator.release_gate.installed_package_version",
        return_value="0.9.10",
    ), patch(
        "hermes_navigator.release_gate.shutil.which",
        return_value="/usr/bin/tmux",
    ), patch(
        "hermes_navigator.release_gate.query_daemon",
        new=AsyncMock(return_value={"ok": True, "data": "pong"}),
    ):
        result = runner.invoke(
            main,
            ["doctor", "--release-target", "0.9.10", "--format", "json", "--strict"],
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
            ["doctor", "--release-target", "0.9.10", "--format", "json", "--strict"],
        )

    assert result.exit_code == 1
    payload = json.loads(result.output)
    checks = {check["name"]: check for check in payload["checks"]}
    assert checks["package_version"]["status"] == "fail"


def test_source_version_and_cli_help_are_reconciled(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    pyproject = tomllib.loads(
        Path(__file__).resolve().parents[1].joinpath("pyproject.toml").read_text()
    )
    assert pyproject["project"]["version"] == __version__ == "0.9.14"
    assert pyproject["project"]["scripts"]["tide"] == "hermes_navigator.cli:main"
    assert "hnavig" not in pyproject["project"]["scripts"]

    result = CliRunner().invoke(main, ["--help"])

    assert result.exit_code == 0
    assert "tide — ironsilk domain/workspace context management" in result.output
    assert "compatibility alias" not in result.output
    assert "domain/workspace context management" in result.output
    assert "workspace" in result.output
    assert "scene" in result.output
    assert "project" in result.output
    assert "studio" in result.output
    assert "multiverse context management" not in result.output


def test_init_writes_domains_registry(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    result = CliRunner().invoke(main, ["init"])

    assert result.exit_code == 0
    assert tmp_path.joinpath("config.yml").exists()
    assert tmp_path.joinpath("domains.yml").exists()
    assert "domains_config" in tmp_path.joinpath("config.yml").read_text()
