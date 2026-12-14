# Ref: jgwill/Miadi#265, jgwill/Miadi#1081
"""The daemon runs from the user units the miadi-tide package ships; `tide service` turns them on."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import patch

import pytest
from click.testing import CliRunner

from tide_runtime.cli import main
from tide_runtime.service import ServiceResult, user_service_path


@pytest.fixture
def packaged(tmp_path: Path, monkeypatch) -> Path:
    """A host with the miadi-tide package: its unit, and a user unit directory of its own."""
    unit = tmp_path / "usr-lib" / "tide-runtime.service"
    unit.parent.mkdir()
    unit.write_text("[Service]\nExecStart=/usr/bin/tide daemon --interval 60.0\n")
    monkeypatch.setenv("TIDE_PACKAGED_SERVICE", str(unit))
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path / "config"))
    return unit


def _run(args: list[str]) -> tuple[object, list[tuple[str, ...]]]:
    calls: list[tuple[str, ...]] = []

    def fake_systemctl(*call: str) -> ServiceResult:
        calls.append(call)
        return ServiceResult(returncode=0)

    with patch("tide_runtime.cli.systemctl_user", side_effect=fake_systemctl):
        result = CliRunner().invoke(main, args)
    return result, calls


def test_user_service_path_honors_xdg_config_home(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path / "config"))
    assert user_service_path() == tmp_path / "config" / "systemd" / "user" / "tide-runtime.service"


def test_install_enables_the_packaged_daemon_and_both_timers(packaged: Path) -> None:
    """The agents-return timer comes with the daemon: without it a relaunched session waits at its
    trust prompt (jgwill/Miadi#1285)."""
    result, calls = _run(["service", "install", "--now"])
    assert result.exit_code == 0, result.output
    assert calls == [
        ("daemon-reload",),
        ("enable", "--now", "tide-runtime.service", "tide-store-prune.timer", "tide-agents-return.timer"),
    ]
    assert not user_service_path().exists(), "no unit is written: the package ships it"


def test_install_without_the_package_names_it(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("TIDE_PACKAGED_SERVICE", str(tmp_path / "absent"))
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path / "config"))
    result, calls = _run(["service", "install", "--now"])
    assert result.exit_code != 0 and calls == []
    assert "sudo apt install miadi-tide" in result.output


def test_a_user_unit_that_overrides_the_packaged_one_is_refused(packaged: Path) -> None:
    user_service_path().parent.mkdir(parents=True)
    user_service_path().write_text("[Service]\n")
    result, calls = _run(["service", "install", "--now"])
    assert result.exit_code != 0 and calls == []
    assert "overrides the packaged" in result.output


def test_uninstall_disables_and_keeps_the_package_units(packaged: Path) -> None:
    result, calls = _run(["service", "uninstall"])
    assert result.exit_code == 0, result.output
    assert calls == [("disable", "--now", "tide-runtime.service", "tide-store-prune.timer", "tide-agents-return.timer")]
    assert packaged.exists()


def test_doctor_reads_the_packaged_unit_and_names_an_override(packaged: Path, tmp_path: Path, monkeypatch) -> None:
    from tide_runtime.config import NavigatorConfig  # noqa: PLC0415
    from tide_runtime.release_gate import build_release_gate_report  # noqa: PLC0415

    monkeypatch.setenv("MIADI_HOME", str(tmp_path / "home"))
    cfg = NavigatorConfig(domains_config_path=tmp_path / "domains.yml")

    def row():
        return next(c for c in build_release_gate_report(cfg).checks if c.name == "user_service")

    assert row().status == "ok"
    user_service_path().parent.mkdir(parents=True)
    user_service_path().write_text("[Service]\n")
    overridden = row()
    assert overridden.status == "warn" and "overrides the packaged" in overridden.detail
    monkeypatch.setenv("TIDE_PACKAGED_SERVICE", str(tmp_path / "absent"))
    assert "sudo apt install miadi-tide" in row().detail
