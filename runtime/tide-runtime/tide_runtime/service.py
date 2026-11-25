# Ref: jgwill/Miadi#265
"""User-service helpers for running Tide Runtime continuously."""

from __future__ import annotations

import os
import shlex
import subprocess
import sys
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
    """Return the user systemd service directory."""
    xdg_config_home = os.environ.get("XDG_CONFIG_HOME")
    if xdg_config_home:
        return Path(xdg_config_home) / "systemd" / "user"
    return Path.home() / ".config" / "systemd" / "user"


def user_service_path() -> Path:
    """Return the Tide Runtime user service path."""
    return user_service_dir() / SERVICE_NAME


# The unit the miadi-tide deb ships (jgwill/miadi-orchestration-kit, packages/miadi/deb). It runs
# /usr/bin/tide, the venv the deb builds. A file at user_service_path() has the same name, so it
# overrides this one: on gaia a unit written there in 2026-09 kept the daemon on a private venv
# while the deb moved on, and a release went into that venv (jgwill/Miadi#1081).
PACKAGED_SERVICE_PATH = Path("/usr/lib/systemd/user") / SERVICE_NAME


def packaged_service_path() -> Path | None:
    """The packaged unit when this host has one (TIDE_PACKAGED_SERVICE names another, for tests)."""
    path = Path(os.environ.get("TIDE_PACKAGED_SERVICE") or PACKAGED_SERVICE_PATH)
    return path if path.exists() else None


def render_user_service(
    *,
    interval: float = 5.0,
    state_home: Path | None = None,
    python_executable: str | None = None,
) -> str:
    """Render a systemd user service that runs the tide daemon module."""
    python = python_executable or sys.executable
    command = " ".join(
        [
            shlex.quote(python),
            "-m",
            "tide_runtime.cli",
            "daemon",
            "--interval",
            shlex.quote(str(interval)),
        ]
    )
    environment = ""
    if state_home is not None:
        environment = f"Environment=MIADI_HOME={shlex.quote(str(state_home.expanduser()))}\n"

    return (
        "[Unit]\n"
        "Description=Tide Runtime user daemon\n"
        "Documentation=https://github.com/jgwill/Miadi/issues/265\n"
        "After=graphical-session.target\n"
        "\n"
        "[Service]\n"
        "Type=simple\n"
        f"{environment}"
        f"ExecStart={command}\n"
        "Restart=on-failure\n"
        "RestartSec=3\n"
        "\n"
        "[Install]\n"
        "WantedBy=default.target\n"
    )


def write_user_service(
    *,
    interval: float = 5.0,
    state_home: Path | None = None,
) -> Path:
    """Write the user service file and return its path."""
    path = user_service_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(render_user_service(interval=interval, state_home=state_home))
    return path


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
