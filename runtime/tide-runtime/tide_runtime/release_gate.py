# Ref: jgwill/Miadi#326
"""Release gate checks for the ironsilk CLI package."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from importlib import metadata
from pathlib import Path
import shutil
from typing import Any

from tide_runtime import __version__
from tide_runtime.config import NavigatorConfig
from tide_runtime.daemon import DAEMON_CONTRACT_VERSION, query_daemon
from tide_runtime.paths import get_config_dir
from tide_runtime.service import packaged_service_path, user_service_path


@dataclass
class ReleaseGateCheck:
    """A single release-readiness observation."""

    name: str
    status: str
    detail: str
    required: bool = True

    @property
    def failed(self) -> bool:
        return self.status == "fail"

    def to_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "status": self.status,
            "detail": self.detail,
            "required": self.required,
        }


@dataclass
class ReleaseGateReport:
    """Aggregated release gate result."""

    release_target: str | None
    package_version: str
    checks: list[ReleaseGateCheck] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not any(check.failed for check in self.checks)

    def add(self, name: str, status: str, detail: str, *, required: bool = True) -> None:
        self.checks.append(
            ReleaseGateCheck(
                name=name,
                status=status,
                detail=detail,
                required=required,
            )
        )

    def to_dict(self) -> dict[str, Any]:
        return {
            "release_target": self.release_target,
            "package_version": self.package_version,
            "ok": self.ok,
            "checks": [check.to_dict() for check in self.checks],
        }


def installed_package_version() -> str:
    """Return installed package metadata version with source fallback."""
    try:
        return metadata.version("ironsilk")
    except metadata.PackageNotFoundError:
        return __version__


def _path_writable(path: Path) -> bool:
    if path.exists():
        return path.is_dir()
    return path.parent.exists()


def _check_daemon(cfg: NavigatorConfig) -> dict | None:
    request = {
        "contract_version": DAEMON_CONTRACT_VERSION,
        "request_id": "release-gate",
        "action": "ping",
    }
    return asyncio.run(query_daemon(request, cfg.daemon_socket_path))


def build_release_gate_report(
    cfg: NavigatorConfig,
    *,
    release_target: str | None = None,
    require_daemon: bool = False,
) -> ReleaseGateReport:
    """Build the release-readiness report used by ``tide doctor``."""
    version = installed_package_version()
    report = ReleaseGateReport(
        release_target=release_target,
        package_version=version,
    )

    if release_target:
        if version == release_target:
            report.add("package_version", "ok", f"ironsilk {version}")
        else:
            report.add(
                "package_version",
                "fail",
                f"installed {version}, expected {release_target}",
            )
    else:
        report.add("package_version", "ok", f"ironsilk {version}")

    state_dir = get_config_dir()
    if _path_writable(state_dir):
        report.add("state_dir", "ok", str(state_dir))
    else:
        report.add("state_dir", "fail", f"state directory parent missing: {state_dir}")

    if cfg.domains_config_path.exists():
        report.add("domains_config", "ok", str(cfg.domains_config_path))
    else:
        report.add(
            "domains_config",
            "warn",
            f"missing {cfg.domains_config_path}; run `tide init`",
            required=False,
        )

    tmux_path = shutil.which("tmux")
    if tmux_path:
        report.add("tmux_binary", "ok", tmux_path)
    else:
        report.add("tmux_binary", "fail", "tmux is not on PATH")

    service_path = user_service_path()
    packaged = packaged_service_path()
    if packaged is not None:
        # The miadi-tide deb's unit is the one to run; a user unit of the same name overrides it.
        if service_path.exists():
            report.add(
                "user_service",
                "warn",
                f"{service_path} overrides the packaged {packaged} (/usr/bin/tide): a second "
                "install; move it aside, then systemctl --user daemon-reload and enable the "
                "packaged unit (jgwill/Miadi#1081)",
                required=False,
            )
        else:
            report.add("user_service", "ok", f"packaged {packaged}", required=False)
    elif service_path.exists():
        report.add("user_service", "ok", str(service_path), required=False)
    else:
        report.add(
            "user_service",
            "warn",
            f"not installed at {service_path}; run `tide service install --now`",
            required=False,
        )

    daemon_response = _check_daemon(cfg)
    if daemon_response and daemon_response.get("ok") is True:
        report.add("daemon_ping", "ok", str(cfg.daemon_socket_path))
    else:
        report.add(
            "daemon_ping",
            "fail" if require_daemon else "warn",
            f"daemon unavailable at {cfg.daemon_socket_path}",
            required=require_daemon,
        )

    if cfg.latest_snapshot_path.exists():
        report.add("latest_context", "ok", str(cfg.latest_snapshot_path), required=False)
    else:
        report.add(
            "latest_context",
            "warn",
            f"missing {cfg.latest_snapshot_path}; start daemon or run a snapshot",
            required=False,
        )

    return report
