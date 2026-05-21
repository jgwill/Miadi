# Ref: jgwill/Miadi#265
"""Deprecated universe detector compatibility module.

The primary 0.9 taxonomy is domain/workspace. This module keeps the historical
UniverseDetector import path alive for one release cycle and preserves the
Zellij signal identifier added by the source-only runtime work.
"""

from __future__ import annotations

from enum import Enum

from hermes_navigator.domain_detector import (
    DomainDetector,
    _CONFIDENCE,
)
from hermes_navigator.models import (
    DomainConfig,
    DomainMatch,
    DomainRelation,
)


class UniverseSource(str, Enum):
    """Stable signal source identifiers for deprecated universe detection APIs."""

    EXPLICIT = "explicit"
    TMUX_NAME = "tmux_name"
    ZELLIJ_EVENT = "zellij_event"
    GIT_REMOTE = "git_remote"
    PATH_PREFIX = "path_prefix"
    HEURISTIC = "heuristic"


UniverseDetector = DomainDetector
UniverseConfig = DomainConfig
UniverseMatch = DomainMatch
UniverseRelation = DomainRelation

__all__ = [
    "UniverseSource",
    "UniverseDetector",
    "UniverseConfig",
    "UniverseMatch",
    "UniverseRelation",
    "_CONFIDENCE",
]
