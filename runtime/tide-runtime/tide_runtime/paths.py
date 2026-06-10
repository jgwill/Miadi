# Ref: jgwill/Miadi#265
"""Shared path helpers for Tide runtime state."""

from __future__ import annotations

import os
from pathlib import Path


def get_config_dir() -> Path:
    """Return the Tide runtime state directory.

    Precedence:
      1. ``MIADI_HOME``
      2. ``~/.miadi/navigator`` (default)
    """

    override = os.environ.get("MIADI_HOME")
    if override:
        return Path(os.path.expanduser(os.path.expandvars(override))).resolve()
    return Path.home() / ".miadi" / "navigator"
