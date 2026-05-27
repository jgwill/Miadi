# Ref: jgwill/Miadi#265
"""Shared path helpers for Hermes Navigator runtime state."""

from __future__ import annotations

import os
from pathlib import Path


def get_config_dir() -> Path:
    """Return the navigator state directory.

    Precedence:
      1. ``HNAVIG_HOME``
      2. ``HERMES_HOME``
      3. ``~/.miadi/navigator`` (default)
    """

    override = os.environ.get("HNAVIG_HOME") or os.environ.get("HERMES_HOME")
    if override:
        return Path(os.path.expanduser(os.path.expandvars(override))).resolve()
    return Path.home() / ".miadi" / "navigator"
