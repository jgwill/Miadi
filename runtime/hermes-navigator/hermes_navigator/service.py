# Ref: jgwill/Miadi#265
"""User-service helpers for running Hermes Navigator continuously."""

from __future__ import annotations

import os
import shlex
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path


SERVICE_NAME = "hermes-navigator.service"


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
    """Return the Hermes Navigator user service path."""
    return user_service_dir() / SERVICE_NAME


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
            "hermes_navigator.cli",
            "daemon",
            "--interval",
            shlex.quote(str(interval)),
        ]
    )
    environment = ""
    if state_home is not None:
        environment = f"Environment=HNAVIG_HOME={shlex.quote(str(state_home.expanduser()))}\n"

    return (
        "[Unit]\n"
        "Description=Hermes Navigator user daemon\n"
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
