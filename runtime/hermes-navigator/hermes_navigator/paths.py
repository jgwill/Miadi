# Ref: jgwill/Miadi#250
"""Shared path helpers for Hermes Navigator runtime state."""

from __future__ import annotations

import os
from pathlib import Path


def get_config_dir() -> Path:
    """Return the navigator state directory.

    Precedence:
      1. ``HNAVIG_HOME``
      2. ``HERMES_HOME``
      3. ``~/.hermes``

    This gives the CLI and the library an isolated, demo-friendly state root
    without forcing writes into the operator's real ``~/.hermes`` tree.
    """

    override = os.environ.get("HNAVIG_HOME") or os.environ.get("HERMES_HOME")
    if override:
        return Path(os.path.expanduser(os.path.expandvars(override))).resolve()
    return Path.home() / ".hermes"