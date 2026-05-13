# Ref: jgwill/Miadi#300
"""Human-readable operator reports for the live desktop workspace."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
import re

from hermes_navigator.desktop_observer import DesktopObserver
from hermes_navigator.models import WindowEvent
from hermes_navigator.universe_detector import UniverseDetector


@dataclass(frozen=True)
class WorldHint:
    """Named operator world recognized from cwd/title evidence."""

    key: str
    display_name: str
    markers: tuple[str, ...]


@dataclass
class WorldSummary:
    """Grouped desktop windows for one operator world."""

    key: str
    display_name: str
    windows: list[WindowEvent] = field(default_factory=list)
    focused: bool = False
    cwd_detected: list[str] = field(default_factory=list)
    duplicate_count: int = 0
    suggested_actions: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "key": self.key,
            "display_name": self.display_name,
            "focused": self.focused,
            "windows": len(self.windows),
            "cwd_detected": self.cwd_detected,
            "duplicates": self.duplicate_count,
            "suggested_actions": self.suggested_actions,
            "window_events": [w.to_dict() for w in self.windows],
        }


@dataclass
class OperatorReport:
    """Full operator report generated from live desktop observation."""

    generated_at: str
    current_focus: str | None
    worlds: list[WorldSummary]
    unmapped_terminals: list[WindowEvent]

    def to_dict(self) -> dict:
        return {
            "generated_at": self.generated_at,
            "current_focus": self.current_focus,
            "worlds": [world.to_dict() for world in self.worlds],
            "unmapped_terminals": [w.to_dict() for w in self.unmapped_terminals],
        }


DEFAULT_WORLD_HINTS: tuple[WorldHint, ...] = (
    WorldHint(
        key="ironsilk",
        display_name="IronSilk",
        markers=("ironsilk", "/usr/local/src/ironsilk", "/src/ironsilk"),
    ),
    WorldHint(
        key="miadi",
        display_name="Miadi",
        markers=("miadi", "/usr/local/src/miadi", "/a/src/miadi", "/src/miadi"),
    ),
    WorldHint(
        key="mighty-eagle",
        display_name="Mighty Eagle",
        markers=("mighty eagle", "mightyeagle", "mighty-eagle"),
    ),
)


class OperatorReporter:
    """Build a readable operator report from desktop observation data."""

    def __init__(
        self,
        detector: UniverseDetector,
        observer: DesktopObserver | None = None,
        world_hints: tuple[WorldHint, ...] = DEFAULT_WORLD_HINTS,
    ) -> None:
        self._detector = detector
        self._observer = observer or DesktopObserver()
        self._world_hints = world_hints

    def build_report(self) -> OperatorReport:
        """Observe desktop windows and group them into operator worlds."""
        events = self._observer.enumerate_windows()
        summaries = {
            hint.key: WorldSummary(key=hint.key, display_name=hint.display_name)
            for hint in self._world_hints
        }
        unmapped_terminals: list[WindowEvent] = []

        for event in events:
            world_key = self._world_for_event(event)
            if world_key and world_key not in summaries:
                summaries[world_key] = WorldSummary(
                    key=world_key,
                    display_name=_display_name(world_key),
                )
            if world_key:
                event.universe_id = world_key
                summaries[world_key].windows.append(event)
            elif event.app == "terminal":
                unmapped_terminals.append(event)

        worlds = [self._finalize_summary(summary) for summary in summaries.values()]
        worlds.sort(
            key=lambda world: (
                not world.focused,
                -len(world.windows),
                world.display_name,
            )
        )
        current_focus = next(
            (world.display_name for world in worlds if world.focused),
            None,
        )

        return OperatorReport(
            generated_at=datetime.now(timezone.utc).isoformat(),
            current_focus=current_focus,
            worlds=worlds,
            unmapped_terminals=unmapped_terminals,
        )

    def _world_for_event(self, event: WindowEvent) -> str | None:
        haystack = " ".join(
            value
            for value in (event.title, event.cwd, event.repo_root)
            if value
        ).lower()
        for hint in self._world_hints:
            if any(_contains_marker(haystack, marker) for marker in hint.markers):
                return hint.key

        path = event.repo_root or event.cwd
        if not path:
            return None
        match = self._detector.detect(cwd=path)
        if match:
            event.universe_confidence = match.confidence
            return match.universe_id
        return None

    def _finalize_summary(self, summary: WorldSummary) -> WorldSummary:
        summary.windows.sort(
            key=lambda window: (
                window.focus_state != "focused",
                window.app != "terminal",
                window.cwd or "",
                window.title,
            )
        )
        summary.focused = any(window.focus_state == "focused" for window in summary.windows)
        summary.cwd_detected = sorted(
            {
                path
                for window in summary.windows
                for path in (window.cwd, window.repo_root)
                if path
            }
        )
        grouping_keys = [
            window.cwd or window.repo_root or window.title or window.window_id
            for window in summary.windows
        ]
        summary.duplicate_count = len(grouping_keys) - len(set(grouping_keys))
        summary.suggested_actions = _suggest_actions(summary)
        return summary


def format_operator_report(report: OperatorReport) -> str:
    """Return a plain text report suitable for a terminal operator."""
    lines = [
        "Hermes Navigator Operator Report",
        f"generated: {report.generated_at}",
        f"current focus: {report.current_focus or 'unknown'}",
        "",
        "Active worlds",
    ]

    for world in report.worlds:
        lines.extend(
            [
                f"{world.display_name}",
                f"  focused: {'yes' if world.focused else 'no'}",
                f"  windows: {len(world.windows)}",
                f"  duplicates: {world.duplicate_count}",
                "  cwd detected:",
            ]
        )
        if world.cwd_detected:
            lines.extend(f"    {path}" for path in world.cwd_detected[:8])
            if len(world.cwd_detected) > 8:
                lines.append(f"    ... {len(world.cwd_detected) - 8} more")
        else:
            lines.append("    none")
        lines.append("  suggested action:")
        lines.extend(f"    {action}" for action in world.suggested_actions)
        lines.append("")

    lines.append("Unmapped terminals")
    lines.append(f"  windows: {len(report.unmapped_terminals)}")
    for window in report.unmapped_terminals[:8]:
        label = window.cwd or window.title or window.window_id
        lines.append(f"    {window.window_id}: {label}")
    if len(report.unmapped_terminals) > 8:
        lines.append(f"    ... {len(report.unmapped_terminals) - 8} more")

    return "\n".join(lines)


def _suggest_actions(summary: WorldSummary) -> list[str]:
    if not summary.windows:
        return [f"open or resume a {summary.display_name} terminal only if needed"]

    actions: list[str] = []
    if summary.focused:
        actions.append("keep the focused session as the current anchor")
    else:
        actions.append(f"focus the best {summary.display_name} terminal before opening more")

    if summary.duplicate_count:
        actions.append(f"close or archive {summary.duplicate_count} duplicate session(s)")
    elif len(summary.windows) > 1:
        actions.append("choose one active session group and keep the others secondary")
    else:
        actions.append("no duplicate terminal sessions detected")

    return actions


def _display_name(key: str) -> str:
    return key.replace("-", " ").replace("_", " ").title()


def _contains_marker(haystack: str, marker: str) -> bool:
    """Match markers on path/title boundaries, not inside longer names."""
    marker = marker.lower()
    for match in re.finditer(re.escape(marker), haystack):
        before = haystack[match.start() - 1] if match.start() > 0 else ""
        after = haystack[match.end()] if match.end() < len(haystack) else ""
        if (not before or not before.isalnum()) and (not after or not after.isalnum()):
            return True
    return False
