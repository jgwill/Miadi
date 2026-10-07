# Ref: jgwill/Miadi#691
"""Bring agents back after tmux restored its panes.

tmux, through tmux-resurrect, restores the sessions, their folders and their visible
screens, then its post-restore hook calls ``tide agents restore`` (jgwill/gaia#89). This
reads tide's last snapshot from before the running tmux server started and, for each pane
that held an agent:

- running at that snapshot: relaunch it with its launch alias and ``--resume``, one at a
  time, ``pace`` seconds apart. The most recently active agents that fit above
  ``memory_floor`` (``agent_memory`` each) are the ones started, and they start oldest
  first, so the last one started is the one that was active last: the sessions keep their
  order by last activity, which is the order of William's session list on his phone
  (2026-10-07). The others get their command typed without Enter, as does any agent
  reached once memory is under the floor.
- exited or lost: start nothing and type nothing. The pane keeps a note of the agent and
  its resume command (the pane option ``@miadi-resume``): ``tide agents list`` shows it,
  and ``tide agents resume`` in that pane brings it back when the person chooses
  (William, 2026-10-07: a session left exited must not start again by itself).

A pane the tmux save missed is recreated in the agent's folder first: the session when it
is missing, else a window in it. A pane that already runs something other than a shell is
left alone. The defaults are D4 on the Tmux Agent Restore page: 10 seconds, 16 GiB.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import shlex
import sqlite3
import subprocess
import time
from typing import Callable

from tide_runtime.launchers import Launcher, resume_argv
from tide_runtime.pane_agents import RESUME_NOTE_OPTION

SHELLS = {"bash", "zsh", "sh", "dash", "fish", "ksh"}
DEFAULT_PACE_SECONDS = 10.0
DEFAULT_MEMORY_FLOOR_BYTES = 16 * 1024**3
# A Claude agent on gaia, 2026-10-07: median 328 MiB resident, p90 416 MiB, MCP servers beside it.
DEFAULT_AGENT_MEMORY_BYTES = 512 * 1024**2
SNAPSHOT_MAX_AGE_SECONDS = 7 * 24 * 3600  # the snapshot store keeps 7 days
_SNAPSHOT_SCAN_ROWS = 20000

Address = tuple[str, int, int]


@dataclass
class PaneNow:
    session: str
    window: int
    pane: int
    pane_id: str
    command: str
    cwd: str
    pane_pid: int = 0
    session_ref: str = ""  # the session's id ($N): a name may hold colons, which tmux splits on


@dataclass
class RestoreStep:
    action: str  # relaunch | note | skip
    session: str
    window: int
    pane: int
    session_id: str
    name: str
    state: str
    command: str
    how: str = ""
    create: str = ""  # "", "session" or "window"
    cwd: str = ""
    reason: str = ""
    updated_at: float = 0.0
    pane_id: str = ""
    done: str = ""
    session_ref: str = ""
    kind: str = "claude"


def _tmux(*args: str, timeout: float = 5.0) -> str:
    result = subprocess.run(["tmux", *args], capture_output=True, text=True, timeout=timeout)
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip() or f"tmux {args[0]} failed")
    return result.stdout


def tmux_server() -> tuple[str, float]:
    """The running tmux server's socket path and start time."""
    socket_path, _, start = _tmux("display-message", "-p", "#{socket_path}|#{start_time}").strip().partition("|")
    return socket_path, float(start or 0)


def current_panes() -> dict[Address, PaneNow]:
    fmt = "\t".join(["#{session_name}", "#{window_index}", "#{pane_index}", "#{pane_id}",
                     "#{pane_current_command}", "#{pane_current_path}", "#{pane_pid}", "#{session_id}"])
    panes: dict[Address, PaneNow] = {}
    for line in _tmux("list-panes", "-a", "-F", fmt).splitlines():
        parts = line.split("\t")
        if len(parts) != 8:
            continue
        try:
            pane = PaneNow(parts[0], int(parts[1]), int(parts[2]), parts[3], parts[4], parts[5],
                           int(parts[6] or 0), parts[7])
        except ValueError:
            continue
        panes[(pane.session, pane.window, pane.pane)] = pane
    return panes


def snapshot_before(index_path: Path, before_epoch: float, max_age: float = SNAPSHOT_MAX_AGE_SECONDS) -> dict | None:
    """tide's last snapshot with panes in it, taken before ``before_epoch`` and recent enough.

    Snapshots with no panes are skipped: after a reboot the tide daemon starts before tmux
    and records empty snapshots until tmux runs again.
    """
    if not index_path.exists():
        return None
    try:
        conn = sqlite3.connect(f"file:{index_path}?mode=ro", uri=True, timeout=5)
        try:
            rows = conn.execute(
                "SELECT payload, timestamp_epoch FROM context_snapshots"
                " WHERE timestamp_epoch < ? AND timestamp_epoch >= ?"
                " ORDER BY timestamp_epoch DESC LIMIT ?",
                (before_epoch, before_epoch - max_age, _SNAPSHOT_SCAN_ROWS),
            )
            for payload, _epoch in rows:
                try:
                    snapshot = json.loads(payload)
                except ValueError:
                    continue
                if snapshot.get("terminals"):
                    return snapshot
        finally:
            conn.close()
    except sqlite3.Error:
        return None
    return None


def claim(marker: Path) -> bool:
    """Take the one restore allowed per tmux server start; False when another run has it.

    continuum's own restore and a manual restore both fire the post-restore hook, and two
    runs would type the same command twice, the second one into the agent the first started.
    """
    marker.parent.mkdir(parents=True, exist_ok=True)
    try:
        fd = os.open(marker, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o640)
    except FileExistsError:
        return False
    with os.fdopen(fd, "w") as handle:
        handle.write(datetime.now(timezone.utc).isoformat() + "\n")
    return True


def pane_command(pane_id: str) -> str:
    return _tmux("display-message", "-p", "-t", pane_id, "#{pane_current_command}").strip()


def _updated_epoch(agent: dict) -> float:
    value = agent.get("updated_at")
    try:
        number = float(value)
    except (TypeError, ValueError):
        return 0.0
    return number / 1000.0 if number > 1e11 else number


def plan(snapshot: dict, panes: dict[Address, PaneNow], launchers: list[Launcher]) -> list[RestoreStep]:
    """What to do for each pane that held an agent: notes first, then relaunches."""
    sessions_now = {address[0]: pane.session_ref for address, pane in panes.items()}
    seen: set[str] = set()
    noted: list[RestoreStep] = []
    relaunched: list[RestoreStep] = []
    for terminal in snapshot.get("terminals", []):
        agent = terminal.get("agent")
        window, pane = terminal.get("window_index"), terminal.get("pane_index")
        if not isinstance(agent, dict) or window is None or pane is None:
            continue
        session_id = str(agent.get("session_id") or "")
        state = str(agent.get("state") or "")
        if not session_id or session_id in seen or state not in {"running", "exited", "lost"}:
            continue
        seen.add(session_id)
        argv, how = resume_argv(agent, launchers)
        step = RestoreStep(
            action="relaunch" if state == "running" else "note",
            session=str(terminal.get("session_name") or ""),
            window=int(window),
            pane=int(pane),
            session_id=session_id,
            name=str(agent.get("name") or ""),
            state=state,
            command=shlex.join(argv),
            how=how,
            cwd=str(agent.get("cwd") or terminal.get("cwd") or ""),
            updated_at=_updated_epoch(agent),
            kind=str(agent.get("kind") or "claude"),
        )
        step.session_ref = sessions_now.get(step.session, "")
        now = panes.get((step.session, step.window, step.pane))
        if not argv:
            step.action, step.reason = "skip", how
        elif now is None:
            step.create = "window" if step.session in sessions_now else "session"
        elif now.command not in SHELLS:
            step.action, step.reason = "skip", f"the pane runs {now.command}"
        else:
            step.pane_id = now.pane_id
        (relaunched if step.action == "relaunch" else noted).append(step)
    relaunched.sort(key=lambda step: step.updated_at, reverse=True)
    return noted + relaunched


def arrange(steps: list[RestoreStep], room: int) -> list[RestoreStep]:
    """The order to carry out ``plan``'s steps when ``room`` agents fit above the floor.

    ``plan`` lists relaunches most recently active first. The first ``room`` of them start,
    oldest of them first, so every resume lands in the order the sessions were last active.
    The rest become ``type``: their command is typed without Enter."""
    others = [step for step in steps if step.action != "relaunch"]
    relaunches = [step for step in steps if step.action == "relaunch"]
    start, typed = relaunches[:max(room, 0)], relaunches[max(room, 0):]
    for step in typed:
        step.action, step.reason = "type", "more agents than fit above the memory floor"
    return others + start[::-1] + typed


def room_for_agents(available: int, memory_floor: int, agent_memory: int) -> int:
    """How many agents can start before available memory reaches the floor."""
    return max(0, available - memory_floor) // max(agent_memory, 1)


def memory_available() -> int:
    try:
        for line in Path("/proc/meminfo").read_text().splitlines():
            if line.startswith("MemAvailable:"):
                return int(line.split()[1]) * 1024
    except (OSError, ValueError, IndexError):
        pass
    return 0


def tmux_create(step: RestoreStep) -> str:
    """Create the missing session or window in the agent's folder; return its pane id."""
    cwd = step.cwd if step.cwd and Path(step.cwd).is_dir() else str(Path.home())
    if step.create == "session":
        return _tmux("new-session", "-d", "-s", step.session, "-c", cwd, "-P", "-F", "#{pane_id}").strip()
    target = step.session_ref or f"={step.session}"
    return _tmux("new-window", "-d", "-t", f"{target}:", "-c", cwd, "-P", "-F", "#{pane_id}").strip()


def resume_note(step: RestoreStep) -> str:
    """What a pane keeps about an agent that was not running: enough to resume it later."""
    return json.dumps({"kind": step.kind, "state": step.state, "session_id": step.session_id,
                       "name": step.name, "cwd": step.cwd, "command": step.command},
                      separators=(",", ":"))


def tmux_note(pane_id: str, note: str) -> None:
    _tmux("set-option", "-p", "-t", pane_id, RESUME_NOTE_OPTION, note)


def tmux_send(pane_id: str, command: str, enter: bool) -> None:
    _tmux("send-keys", "-t", pane_id, "-l", command)
    if enter:
        _tmux("send-keys", "-t", pane_id, "Enter")


def execute(
    steps: list[RestoreStep],
    *,
    pace: float = DEFAULT_PACE_SECONDS,
    memory_floor: int = DEFAULT_MEMORY_FLOOR_BYTES,
    settle: float = 2.0,
    available: Callable[[], int] = memory_available,
    create: Callable[[RestoreStep], str] = tmux_create,
    send: Callable[[str, str, bool], None] = tmux_send,
    note: Callable[[str, str], None] = tmux_note,
    current_command: Callable[[str], str] = pane_command,
    sleep: Callable[[float], None] = time.sleep,
    record: Callable[[RestoreStep], None] = lambda step: None,
) -> list[RestoreStep]:
    """Carry out ``steps`` in order; relaunches are paced and stop at the memory floor."""
    if any(step.action != "skip" for step in steps):
        sleep(settle)  # let the restored shells print their prompts
    relaunches = 0
    for step in steps:
        if step.action == "skip":
            step.done = "skipped"
            record(step)
            continue
        try:
            if step.create:
                step.pane_id = create(step)
                sleep(settle)
            else:
                # The pane may have started something since the plan was made.
                running = current_command(step.pane_id)
                if running not in SHELLS:
                    step.done = f"skipped: the pane runs {running}"
                    record(step)
                    continue
            if step.action == "type":
                send(step.pane_id, step.command, False)
                step.done = "typed: memory floor"
            elif step.action == "relaunch":
                if relaunches:
                    sleep(pace)
                if available() < memory_floor:
                    send(step.pane_id, step.command, False)
                    step.done = "typed: memory floor"
                else:
                    send(step.pane_id, step.command, True)
                    step.done = "relaunched"
                    relaunches += 1
            else:
                note(step.pane_id, resume_note(step))
                step.done = "noted"
        except (OSError, RuntimeError, subprocess.SubprocessError) as error:
            step.done = f"failed: {error}"
        record(step)
    return steps


def restore(
    state_dir: Path,
    index_path: Path,
    launchers_loader: Callable[[], list[Launcher]],
    *,
    dry_run: bool = False,
    force: bool = False,
    max_server_age: float = 600.0,
    pace: float = DEFAULT_PACE_SECONDS,
    memory_floor: int = DEFAULT_MEMORY_FLOOR_BYTES,
    agent_memory: int = DEFAULT_AGENT_MEMORY_BYTES,
    echo: Callable[[str], None] = print,
) -> list[RestoreStep]:
    """The whole restore for the running tmux server. Returns the steps it planned or ran."""
    socket_path, started = tmux_server()
    age = time.time() - started
    marker = state_dir / "restore" / f"agents-{int(started)}.done"
    if not dry_run:
        if not force and age > max_server_age:
            echo(f"tmux started {int(age)} s ago; nothing restored (use --force)")
            return []
        if not claim(marker) and not force:
            echo(f"agents already restored for this tmux server ({marker.name})")
            return []
    snapshot = snapshot_before(index_path, started)
    if snapshot is None:
        echo(f"no tide snapshot with panes from the 7 days before tmux started ({socket_path})")
        return []
    if not any(isinstance(t.get("agent"), dict) for t in snapshot.get("terminals", [])):
        echo(f"snapshot {snapshot.get('timestamp', '')} records no agent; nothing to restore")
        return []
    room = room_for_agents(memory_available(), memory_floor, agent_memory)
    steps = arrange(plan(snapshot, current_panes(), launchers_loader()), room)
    echo(f"snapshot {snapshot.get('timestamp', '')}: {len(steps)} panes held an agent; "
         f"room for {room} above the memory floor, started oldest first")
    if dry_run:
        for step in steps:
            echo(json.dumps(asdict(step)))
        return steps
    log_dir = state_dir / "restore"
    log_dir.mkdir(parents=True, exist_ok=True)
    log_path = log_dir / f"agents-{datetime.now().strftime('%y%m%d-%H%M%S')}.jsonl"

    def record(step: RestoreStep) -> None:
        line = json.dumps({"at": datetime.now(timezone.utc).isoformat(), **asdict(step)})
        with log_path.open("a") as handle:
            handle.write(line + "\n")
        echo(f"{step.done:<22} {step.session}:{step.window}.{step.pane}  {step.command or step.reason}")

    return execute(steps, pace=pace, memory_floor=memory_floor, record=record)
