# Ref: jgwill/Miadi#265
"""Read-only Python client for the herdr multiplexer.

The Python sibling of packages/tide/src/herdr.ts. Where the TypeScript transport
drives the full pane/wait/lifecycle surface, this module starts with the
read-only observer seam the Tide Studio TUI needs: `herdr agent list`, the verb
the live host's herdr 0.7.x exposes (its `api snapshot` one-call inventory is a
0.7.4 method not present on the 0.7.0 instance running here).

herdr is invoked through a command RUNNER — a callable taking the full argv list
and returning a HerdrResult. The default runner shells the `herdr` binary with an
argument array (no shell, a security requirement mirrored from herdr.ts); tests
inject a stub runner so no live herdr instance is required.
"""

from __future__ import annotations

import os
import subprocess
from dataclasses import dataclass
from typing import Callable, Optional


@dataclass(frozen=True)
class HerdrResult:
    """Outcome of one herdr CLI invocation."""

    returncode: int
    stdout: str
    stderr: str


# A runner receives the full command (`[bin, "agent", "list"]`) and returns its
# result. This is the mock seam — the Python analogue of herdr.ts's
# HerdrCommandRunner.
HerdrRunner = Callable[[list[str]], HerdrResult]


@dataclass(frozen=True)
class HerdrAgent:
    """One detected agent from `herdr agent list`.

    Fields mirror the live herdr 0.7.0 row shape: a detected agent bound to a
    pane, carrying its lifecycle `agent_status` (idle/working/blocked/done/...).
    """

    agent: str
    agent_status: str
    workspace_id: Optional[str]
    tab_id: Optional[str]
    pane_id: Optional[str]
    cwd: Optional[str]
    focused: bool
    terminal_id: Optional[str]
    label: Optional[str]


# Presence-first ordering: the states that CLAIM the human (blocked, then
# done — finished-but-unlooked-at) sort above the states that don't. An
# unrecognized status sinks below every known one, never above a real claim.
_STATUS_URGENCY = {
    "blocked": 0,
    "done": 1,
    "working": 2,
    "idle": 3,
    "unknown": 4,
}
_STATUS_SINK = len(_STATUS_URGENCY)


def agent_status_weight(status: str) -> int:
    """Sort weight for an agent status — lower is more urgent."""
    return _STATUS_URGENCY.get(status, _STATUS_SINK)


def sort_agents_by_urgency(agents: list[HerdrAgent]) -> list[HerdrAgent]:
    """Order agents presence-first: claiming states (blocked, done) to the top.

    Stable — agents sharing a status keep their input order.
    """
    return sorted(agents, key=lambda a: agent_status_weight(a.agent_status))


def resolve_herdr_bin() -> str:
    """Resolve the herdr binary: ``TIDE_HERDR_BIN`` env → ``herdr`` on PATH."""
    return os.environ.get("TIDE_HERDR_BIN", "").strip() or "herdr"


def _default_runner(command: list[str]) -> HerdrResult:
    proc = subprocess.run(command, capture_output=True, text=True, timeout=10)
    return HerdrResult(returncode=proc.returncode, stdout=proc.stdout, stderr=proc.stderr)


def _agent_from_row(row: dict) -> HerdrAgent:
    return HerdrAgent(
        agent=row.get("agent", ""),
        agent_status=row.get("agent_status", "unknown"),
        workspace_id=row.get("workspace_id"),
        tab_id=row.get("tab_id"),
        pane_id=row.get("pane_id"),
        cwd=row.get("cwd"),
        focused=bool(row.get("focused", False)),
        terminal_id=row.get("terminal_id"),
        label=row.get("label"),
    )


def list_agents(runner: Optional[HerdrRunner] = None) -> tuple[bool, list[HerdrAgent]]:
    """Return ``(available, agents)`` from ``herdr agent list``.

    herdr nests its payload under ``result`` (bare ``agents`` tolerated for
    forward compatibility).
    """
    import json

    run = runner or _default_runner
    try:
        result = run([resolve_herdr_bin(), "agent", "list"])
        if result.returncode != 0:
            return False, []
        payload = json.loads(result.stdout)
    except (FileNotFoundError, OSError, subprocess.SubprocessError, json.JSONDecodeError):
        # herdr not installed / not running / spoke garbage — the normal
        # "no herdr here" state. The observer degrades, it never crashes.
        return False, []
    rows = (payload.get("result") or {}).get("agents")
    if rows is None:
        rows = payload.get("agents") or []
    return True, [_agent_from_row(row) for row in rows]
