# Ref: jgwill/Miadi#265
"""
Universe Focus — R4 of Hermes Navigator (minimum useful primitive).

OBSERVER mode: lists terminals for a universe.
ACTIVE_CONTROLLER mode: switches tmux focus to the universe's pane group.
"""

from __future__ import annotations

import subprocess

from hermes_navigator.context_engine import ContextEngine
from hermes_navigator.models import FocusResult, NavigatorMode, TerminalContext
from hermes_navigator.universe_detector import UniverseDetector


class UniverseFocus:
    """
    Provides universe-scoped terminal focus operations.

    In OBSERVER mode: lists panes belonging to the universe.
    In ACTIVE_CONTROLLER mode: switches tmux to the first active pane of the universe.
    """

    def __init__(
        self,
        detector: UniverseDetector,
        engine: ContextEngine,
    ) -> None:
        self._detector = detector
        self._engine = engine

    def list_universe_terminals(self, universe_name: str) -> list[TerminalContext]:
        """Return all detected terminals belonging to a universe."""
        # Resolve name/alias to canonical name
        universe_config = next(
            (u for u in self._detector.universes if u.matches_alias(universe_name)),
            None,
        )
        if not universe_config:
            return []

        canonical = universe_config.name
        snapshot = self._engine.get_context(universe_id=canonical)
        return snapshot.terminals

    def focus_universe(
        self, universe_name: str, mode: NavigatorMode
    ) -> FocusResult:
        """
        Focus on a universe's terminal group.

        OBSERVER: returns terminal list, no tmux commands executed.
        ACTIVE_CONTROLLER: attempts to switch tmux to the first pane of the universe.
        """
        terminals = self.list_universe_terminals(universe_name)

        # Resolve canonical name
        universe_config = next(
            (u for u in self._detector.universes if u.matches_alias(universe_name)),
            None,
        )
        canonical = universe_config.name if universe_config else universe_name

        if not terminals:
            return FocusResult(
                universe=canonical,
                terminals_found=[],
                action_taken="no_terminals",
                approval_required=False,
            )

        if mode == NavigatorMode.OBSERVER:
            return FocusResult(
                universe=canonical,
                terminals_found=terminals,
                action_taken="listed",
                approval_required=False,
            )

        # ACTIVE_CONTROLLER: propose focus change — caller must confirm before executing.
        # The skill manifest marks focus.activate as approval_required: true.
        target = next((t for t in terminals if t.is_active), terminals[0])
        return FocusResult(
            universe=canonical,
            terminals_found=terminals,
            action_taken="proposed",
            approval_required=True,
            proposed_target_pane=target.tmux_pane,
        )

    def _switch_to_pane(self, pane_id: str) -> bool:
        """Use libtmux-compatible tmux command to select a pane."""
        try:
            subprocess.run(
                ["tmux", "select-pane", "-t", pane_id],
                check=True,
                capture_output=True,
                timeout=3,
            )
            return True
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired,
                FileNotFoundError, OSError):
            return False
