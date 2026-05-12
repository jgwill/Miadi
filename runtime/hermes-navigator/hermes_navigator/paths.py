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
      3. ``~/.hermes`` when it is usable
      4. ``$XDG_STATE_HOME/hermes-navigator`` or
         ``~/.local/state/hermes-navigator`` when ``~/.hermes`` exists but is
         not accessible to the current user

    This gives the CLI and the library an isolated, demo-friendly state root
    without forcing writes into the operator's real ``~/.hermes`` tree.
    """

    override = os.environ.get("HNAVIG_HOME") or os.environ.get("HERMES_HOME")
    if override:
        return Path(os.path.expanduser(os.path.expandvars(override))).resolve()
    default = Path.home() / ".hermes"
    if not default.exists() or os.access(default, os.R_OK | os.W_OK | os.X_OK):
        return default

    state_home = os.environ.get("XDG_STATE_HOME")
    if state_home:
        return Path(os.path.expanduser(os.path.expandvars(state_home))).resolve() / "hermes-navigator"
    return Path.home() / ".local" / "state" / "hermes-navigator"
