# Ref: jgwill/Miadi#265
"""Tests for Tide Runtime user-service helpers."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import patch

from click.testing import CliRunner

from tide_runtime.cli import main
import pytest

from tide_runtime.service import ServiceResult, render_user_service, user_service_path


@pytest.fixture(autouse=True)
def _no_packaged_unit(tmp_path: Path, monkeypatch) -> None:
    """A host without the miadi-tide deb, unless a test gives it one."""
    monkeypatch.setenv("TIDE_PACKAGED_SERVICE", str(tmp_path / "no-packaged-unit"))


def test_render_user_service_uses_python_module_entrypoint() -> None:
    unit = render_user_service(
        interval=2.5,
        state_home=Path("/tmp/tide-home"),
        python_executable="/usr/bin/python3",
    )

    assert "ExecStart=/usr/bin/python3 -m tide_runtime.cli daemon --interval 2.5" in unit
    assert "Environment=MIADI_HOME=/tmp/tide-home" in unit
    assert "Restart=on-failure" in unit


def test_user_service_path_honors_xdg_config_home(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path / "config"))

    assert user_service_path() == (
        tmp_path / "config" / "systemd" / "user" / "tide-runtime.service"
    )


def test_cli_service_install_writes_unit_and_reloads_systemd(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path / "config"))
    monkeypatch.setenv("MIADI_HOME", str(tmp_path / "hermes"))
    calls: list[tuple[str, ...]] = []

    def fake_systemctl(*args: str) -> ServiceResult:
        calls.append(args)
        return ServiceResult(returncode=0)

    runner = CliRunner()
    with patch("tide_runtime.cli.systemctl_user", side_effect=fake_systemctl):
        result = runner.invoke(main, ["service", "install", "--interval", "1.5"])

    assert result.exit_code == 0
    assert calls == [("daemon-reload",)]
    unit = user_service_path().read_text()
    assert "tide_runtime.cli daemon --interval 1.5" in unit


def test_cli_service_install_now_enables_service(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path / "config"))
    calls: list[tuple[str, ...]] = []

    def fake_systemctl(*args: str) -> ServiceResult:
        calls.append(args)
        return ServiceResult(returncode=0)

    runner = CliRunner()
    with patch("tide_runtime.cli.systemctl_user", side_effect=fake_systemctl):
        result = runner.invoke(main, ["service", "install", "--now"])

    assert result.exit_code == 0
    assert calls == [
        ("daemon-reload",),
        ("enable", "--now", "tide-runtime.service"),
    ]


def test_cli_service_install_refuses_to_override_the_packaged_unit(
    tmp_path: Path, monkeypatch
) -> None:
    """jgwill/Miadi#1081: a user unit of the same name overrides miadi-tide's and runs a second install."""
    packaged = tmp_path / "usr-lib" / "tide-runtime.service"
    packaged.parent.mkdir()
    packaged.write_text("[Service]\nExecStart=/usr/bin/tide daemon --interval 60.0\n")
    monkeypatch.setenv("TIDE_PACKAGED_SERVICE", str(packaged))
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path / "config"))
    calls: list[tuple[str, ...]] = []

    def fake_systemctl(*args: str) -> ServiceResult:
        calls.append(args)
        return ServiceResult(returncode=0)

    runner = CliRunner()
    with patch("tide_runtime.cli.systemctl_user", side_effect=fake_systemctl):
        refused = runner.invoke(main, ["service", "install", "--now"])
        assert refused.exit_code != 0
        assert "miadi-tide ships" in refused.output and "--override" in refused.output
        assert not user_service_path().exists() and calls == []
        forced = runner.invoke(main, ["service", "install", "--override"])
    assert forced.exit_code == 0
    assert user_service_path().exists()


def test_doctor_names_a_user_unit_that_overrides_the_packaged_one(
    tmp_path: Path, monkeypatch
) -> None:
    from tide_runtime.config import NavigatorConfig  # noqa: PLC0415
    from tide_runtime.release_gate import build_release_gate_report  # noqa: PLC0415

    packaged = tmp_path / "tide-runtime.service"
    packaged.write_text("[Service]\n")
    monkeypatch.setenv("TIDE_PACKAGED_SERVICE", str(packaged))
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path / "config"))
    monkeypatch.setenv("MIADI_HOME", str(tmp_path / "home"))

    def row(report):
        return next(c for c in report.checks if c.name == "user_service")

    cfg = NavigatorConfig(domains_config_path=tmp_path / "domains.yml")
    assert row(build_release_gate_report(cfg)).status == "ok"
    user_service_path().parent.mkdir(parents=True)
    user_service_path().write_text("[Service]\n")
    overridden = row(build_release_gate_report(cfg))
    assert overridden.status == "warn" and "overrides the packaged" in overridden.detail
