# Ref: jgwill/Miadi#1183
"""What a restore did not bring back, and bringing it back on demand: ``tide agents recovery``.

A restore leaves a note on the pane of every session it does not relaunch (the pane option
``@miadi-resume``): the sessions that had exited before the cut, and the ones it keeps down because no
one sent them a message for a week (state ``parked``, ``agent_restore.park_cold``). The notes live on
the panes, so the list is true for the running tmux server whichever restore wrote them, and a later
restore keeps them. Listing reads tmux and the steering records and starts nothing. Opening types the
noted resume command with Enter into the session's own pane, then removes the note, as ``tide agents
resume`` does for one pane.
"""

from __future__ import annotations

from dataclasses import dataclass
import subprocess
import time
from typing import Callable

from tide_runtime.agent_restore import (DEFAULT_AGENT_MEMORY_BYTES, DEFAULT_MEMORY_FLOOR_BYTES, DEFAULT_PACE_SECONDS,
                                        PARKED, SHELLS, PaneNow, _tmux, current_panes, memory_available,
                                        pane_command, tmux_send, tmux_server)
from tide_runtime.pane_agents import RESUME_NOTE_OPTION, load_resume_notes


@dataclass
class Noted:
    pane: PaneNow
    note: dict

    @property
    def state(self) -> str:
        return str(self.note.get("state") or "")

    @property
    def session_id(self) -> str:
        return str(self.note.get("session_id") or "")

    @property
    def name(self) -> str:
        return str(self.note.get("name") or "")

    @property
    def command(self) -> str:
        return str(self.note.get("command") or "")

    @property
    def address(self) -> str:
        return f"{self.pane.session}:{self.pane.window}.{self.pane.pane}"


def noted(panes: dict | None = None, notes: dict | None = None) -> list[Noted]:
    """Every pane of the running tmux server that holds a note for an agent, parked ones first."""
    if notes is None:
        socket_path, _ = tmux_server()
        notes = load_resume_notes(socket_path)
    panes = current_panes() if panes is None else panes
    found = [Noted(panes[address], note) for address, note in notes.items() if address in panes]
    return sorted(found, key=lambda item: (item.state != PARKED, item.address))


def resolve(targets: list[str], items: list[Noted]) -> list[Noted]:
    """The noted panes a person named: a pane id (%12), a tmux session name, or a session id or its
    first 6 or more characters. A name that matches nothing or more than one is refused."""
    chosen: list[Noted] = []
    for target in targets:
        matches = [item for item in items if target in (item.pane.pane_id, item.pane.session, item.session_id)]
        if not matches and len(target) >= 6:
            matches = [item for item in items if item.session_id.startswith(target)]
        if not matches:
            raise LookupError(f"no noted session for {target}: `tide agents recovery list` shows them")
        if len(matches) > 1:
            raise LookupError(f"{target} names {len(matches)} noted sessions: give a pane id or a full session id")
        if matches[0] not in chosen:
            chosen.append(matches[0])
    return chosen


def tmux_unnote(pane_id: str) -> None:
    _tmux("set-option", "-p", "-u", "-t", pane_id, RESUME_NOTE_OPTION)


def bring_back(
    items: list[Noted],
    *,
    pace: float = DEFAULT_PACE_SECONDS,
    memory_floor: int = DEFAULT_MEMORY_FLOOR_BYTES,
    agent_memory: int = DEFAULT_AGENT_MEMORY_BYTES,
    available: Callable[[], int] = memory_available,
    current_command: Callable[[str], str] = pane_command,
    send: Callable[[str, str, bool], None] = tmux_send,
    unnote: Callable[[str], None] = tmux_unnote,
    sleep: Callable[[float], None] = time.sleep,
    echo: Callable[[str], None] = print,
) -> list[tuple[Noted, str]]:
    """Resume each noted session in its own pane, ``pace`` seconds apart, while memory stays above the
    floor. A pane that runs something other than a shell is left alone."""
    done: list[tuple[Noted, str]] = []
    for item in items:
        try:
            if not item.command:
                outcome = "skipped: the note holds no command"
            elif (running := current_command(item.pane.pane_id)) not in SHELLS:
                outcome = f"skipped: the pane runs {running}"
            elif available() < memory_floor + agent_memory:
                outcome = "held: memory is at the floor"
            else:
                if any(result == "opened" for _, result in done):
                    sleep(pace)
                send(item.pane.pane_id, item.command, True)
                unnote(item.pane.pane_id)
                outcome = "opened"
        except (OSError, RuntimeError, subprocess.SubprocessError) as error:
            outcome = f"failed: {error}"
        done.append((item, outcome))
        echo(f"{outcome:<28} {item.address}  {item.session_id[:8]} {item.name}")
    return done
