# Ref: jgwill/Miadi#265
"""The daemon as the user units the miadi-tide package ships, through systemctl --user."""

from __future__ import annotations

import os
import subprocess
from dataclasses import dataclass
from pathlib import Path


SERVICE_NAME = "tide-runtime.service"


@dataclass
class ServiceResult:
    """Result from a systemctl --user invocation."""

    returncode: int
    stdout: str = ""
    stderr: str = ""

    @property
    def ok(self) -> bool:
        return self.returncode == 0


def user_service_dir() -> Path:
    """Return the user systemd unit directory."""
    xdg_config_home = os.environ.get("XDG_CONFIG_HOME")
    if xdg_config_home:
        return Path(xdg_config_home) / "systemd" / "user"
    return Path.home() / ".config" / "systemd" / "user"


def user_service_path() -> Path:
    """Where a user unit of the daemon's name would override the packaged one."""
    return user_service_dir() / SERVICE_NAME


# The daemon runs from the miadi-tide package (jgwill/miadi-orchestration-kit, packages/miadi/deb):
# /usr/bin/tide over the venv the package builds, started by the user units it ships.
PACKAGED_SERVICE_PATH = Path("/usr/lib/systemd/user") / SERVICE_NAME
PRUNE_TIMER = "tide-store-prune.timer"
# Every minute, `tide agents return --run`: brings back an agent cut mid-work while tmux kept running,
# and answers the trust prompt of a session tide relaunched. An account with the daemon and without it
# left jgi's relaunched session at that prompt on gaia, 2026-12-14 (jgwill/Miadi#1285).
RETURN_TIMER = "tide-agents-return.timer"
MIADI_TIDE_INSTALL = (
    "Install the miadi-tide package (jgwill/miadi-orchestration-kit, packages/miadi/deb): "
    "sudo apt install miadi-tide, from apt.sanctuaireagentique.com. It ships /usr/bin/tide, "
    f"{SERVICE_NAME}, {PRUNE_TIMER} and {RETURN_TIMER}."
)


def packaged_service_path() -> Path | None:
    """The packaged unit when this host has one (TIDE_PACKAGED_SERVICE names another, for tests)."""
    path = Path(os.environ.get("TIDE_PACKAGED_SERVICE") or PACKAGED_SERVICE_PATH)
    return path if path.exists() else None


def systemctl_user(*args: str) -> ServiceResult:
    """Run ``systemctl --user`` and capture output."""
    try:
        result = subprocess.run(
            ["systemctl", "--user", *args],
            capture_output=True,
            text=True,
            timeout=15,
        )
    except (FileNotFoundError, subprocess.TimeoutExpired, OSError) as exc:
        return ServiceResult(returncode=1, stderr=str(exc))

    return ServiceResult(
        returncode=result.returncode,
        stdout=result.stdout,
        stderr=result.stderr,
    )
