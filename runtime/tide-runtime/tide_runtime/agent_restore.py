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
  reached once memory is under the floor, and at the end of the pass they start while the
  available memory, measured then, stays above the floor (2026-11-05).
- exited or lost: start nothing and type nothing. The pane keeps a note of the agent and
  its resume command (the pane option ``@miadi-resume``): ``tide agents list`` shows it,
  and ``tide agents resume`` in that pane brings it back when the person chooses
  (William, 2026-10-07: a session left exited must not start again by itself).

A pane the tmux save missed is recreated in the agent's folder first: the session when it
is missing, else a window in it. A pane that already runs something other than a shell is
left alone. The defaults are D4 on the Tmux Agent Restore page: 10 seconds, 16 GiB.

Returning Tide (jgwill/Miadi#1183): before anything else, the sessions a person steered last come
back, the last steered first: at most ``first_wave`` (6) of the running ones steered within
``steered_within`` (24 h) before the snapshot. A steer is a prompt a person sent, read by
``steering.py`` from Claude Code's prompt history and the capture's steering ledger; a briefing
this restore sends is written to the ledger and never counts. A first-wave agent's unsent words are
typed back into its box as soon as it shows one. Each step's log line carries its last steer and
where it was read. On 2026-12-03 the session steered last came back at 14:15, 43 minutes after boot
and 48th of 48, behind 26 minutes of drafts.

A standing duty (``duties.py``, ``tide agents duty``) comes back before the first wave: a session
bound by its exact id because it holds a function of the factory, such as the mail watch, which nobody
steers for days. A claude duty gets its instruction as its first prompt, ahead of what it would be told
anyway; a plan or a question waiting for the person keeps its own briefing. A duty whose session had
exited is not started, and one the snapshot does not name is reported.

A session closed after the last tmux save, up to 15 minutes before tmux stopped, comes
back from that save as a shell. When the snapshot is newer than the save and no longer
names the session, the restore closes it again, unless one of its panes runs something
other than a shell or it may have been renamed (William, 2026-10-08: no dead bodies). Closed
means seen: tide saw it alive under that tmux server, then gone (``seen_under_its_server``).

Before the agents, the unsent drafts tide kept from before tmux started (``pane_drafts``) are
typed back without Enter at the prompt of the pane at their address, created when it is missing: one
per address, its newest; the older ones are skipped at once and dismissed (jgwill/Miadi#1156). A session a
draft is waiting for is never closed. Logs carry a draft's length, never its words.

A session cut off mid-reply, by a reboot, a crash or a kill-server (``interrupted``: its marker from
the session-capture plugin outlived the tmux server), is relaunched before the other agents, with
one line as its first prompt: the request it was working on, and to check the live state and
continue until it is finished. A session that was waiting for the person, or in plan mode, is told
something else (``interrupted.first_prompt``): an unanswered plan or question is presented again and
never carried out. Logs carry the line's length, never its words (jgwill/gaia#97).

A session whose reply had ended while a shell it started still ran (a listener, a watch: Claude
Code's status ``shell`` in the snapshot) is woken the same way, with the names of what it left
running since its process started. It decides what to start again (jgwill/Miadi#869). A Mia companion
whose only open work was its listener is the exception: it relaunches silent, and a take wakes it
(jgwill/Miadi#1207).

A session started in Code Mode is resumed with its variable in front of the command: without it
Claude Code refuses the resume, and on 2026-11-24 two seats stayed at their shell prompt.

Each restore writes its state beside its log (``agents-<server start>.state.json``): the snapshot it
worked from and, at its end, when it finished. A restore that finds the previous one unfinished, cut by a
second crash, carries the agents of the snapshot that one worked from (``carry``). On 2026-12-04 gaia went
down at 07:28 with 60 agents running and again at 07:36 while the restore typed drafts; the 07:37 restore
read a snapshot with no agent and nothing came back all day. A server cut before its restore wrote that
state leaves only restore-at-start.sh's marker (``unrecorded_restores``), and counts as unfinished too. What
tide saw under an unfinished restore never shows that a session was closed: on 2026-12-17 gaia went down
at 10:02, 75 s into a restore that had 4 of 21 sessions back, and the 10:21 restore closed the 17 others. The last
snapshot from before the cut server is the one that judges (``closing_evidence``). A completed pass also retains running
agents blocked by their panes, so a subsequent sparse snapshot cannot erase them (jgwill/Miadi#1276).
``tide agents restore --base-before`` catches up a missed restore by hand.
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
import tempfile
import time
from typing import Callable

from tide_runtime.interrupted import (SHELL_STATUS, PlanSeat, Turn, Work, first_prompt, interrupted, waits_for_a_take,
                                      mark_briefed, open_background, plan_is_pending, plan_seat, seat_briefing, still_unanswered,
                                      transcript_of, turn_at_cut)
from tide_runtime import codex_box
from tide_runtime.launchers import CODE_MODE_ENV, Launcher, claude_in_code_mode, resume_argv
from tide_runtime.pane_agents import RESUME_NOTE_OPTION, tool_note
from tide_runtime.pane_drafts import TYPED_OPTION, SHELL_WAITS, shell_waiting  # noqa: F401
from tide_runtime.pane_drafts import (AGENT_BOXES, IMAGE, LOST, RETYPE_AFTER_SECONDS, Draft, DraftStore,
                                      claim as claim_draft, dismiss as dismiss_draft, kept_images, key_pressed, mark_restored,
                                      put_back_session_id, read_agent_box, release, wait_for_prompt, waiting, was_sent)
from tide_runtime.pane_drafts import _same as same_words
from tide_runtime.duties import Duty, DutyStore, briefing_for, enabled_here
from tide_runtime.steering import Steer, last_steers, record_briefing

SHELLS = {"bash", "zsh", "sh", "dash", "fish", "ksh"}
DEFAULT_PACE_SECONDS = 10.0
# Returning Tide (jgwill/Miadi#1183): the sessions a person steered within this long before the cut come
# back first, newest first, at most this many. On 2026-12-03 at 13:31, 4 of 48 were steered within 6 h
# and 6 within 24 h.
DEFAULT_FIRST_WAVE = 6
DEFAULT_STEERED_WITHIN_SECONDS = 24 * 3600.0
# Guillaume, 2026-12-14, after gaia rebooted under a seat mid-turn: the agents that were working come
# back first, and the idle ones some time later, so a working agent can finish its turn before the rest
# take the machine. On that boot 27 idle agents relaunched behind 6 of the first wave, at load 60.
# MIADI_TIDE_IDLE_DELAY_SECONDS sets it; 0 starts them right after (jgwill/Miadi#1285).
DEFAULT_IDLE_DELAY_SECONDS = 300.0
# Guillaume, 2026-12-14, after the 10:24 reboot: a seat that waits for a prompt a person scheduled
# (`tide schedule add`) comes back with the first wave, so it is ready when the prompt falls due. A prompt
# due this long after the cut or sooner, or already overdue, counts. It takes no place among the steered.
DEFAULT_SCHEDULED_WITHIN_SECONDS = 24 * 3600.0
SCHEDULED = "scheduled"  # the wave of a seat a pending scheduled prompt waits for
WORKING_STATUSES = {"busy", "shell", "waiting"}
# How long the restore waits for a first-wave agent to show its input box before typing its draft back;
# the rest wait at the end of the restore.
FIRST_WAVE_BOX_WAIT = 60.0
AGENT_NOT_BACK = "skipped: its agent did not come back with an input box"
SUPERSEDED = "a newer draft at this address is typed back"
SEND_TIMEOUT_SECONDS = 30.0
# Guillaume, 2026-12-03, on the Pro plan: "Sessions that have not been sent any message for about a week
# would not be restored, but we would have a place where the user can restore them with a CLI."
DEFAULT_COLD_DAYS = 7.0
PARKED = "parked"  # the state of a pane's note when the restore kept its session down on purpose
# tmux-resurrect took 4 min 10 s to bring back 120 panes on 2026-11-05, so 10 minutes left little
# room on a loaded machine, and a refusal here brings no agent back. A server restores once anyway.
DEFAULT_MAX_SERVER_AGE_SECONDS = 1800.0
DEFAULT_MEMORY_FLOOR_BYTES = 16 * 1024**3
# A Claude agent on gaia, 2026-10-07: median 328 MiB resident, p90 416 MiB, MCP servers beside it.
# 2026-11-05: 322 MiB resident on average, and 69 relaunches took available memory from 49 to 33 GiB,
# about 240 MiB each with their MCP servers. 512 MiB held six agents back with 36 GiB still free.
DEFAULT_AGENT_MEMORY_BYTES = 384 * 1024**2
SNAPSHOT_MAX_AGE_SECONDS = 7 * 24 * 3600  # the snapshot store keeps 7 days
_SNAPSHOT_SCAN_ROWS = 20000
_SEEN_SCAN_ROWS = 600  # ten hours of snapshots; a session last seen before them is kept
STARTUP_WAIT_SECONDS = 30.0
# How long, over the whole restore, drafts wait for their panes' login shells to reach a prompt. On
# 2026-12-14 at load 60, jgi's shell still ran its startup (flatpak) when the restore planned at 06:55,
# and the draft was skipped (jgwill/Miadi#1285).
DRAFT_SHELL_WAIT_SECONDS = 120.0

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
    action: str  # relaunch | type | note | close | draft | tool | skip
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
    draft_session_id: str = ""  # a draft's agent id chosen by mctdraft, given back to its tmux session
    briefing: str = ""  # first prompt of a session cut off, by where it stood (interrupted.py)
    bypass: bool = False  # launched with bypass permissions, which outrank --permission-mode plan
    status: str = ""  # Claude Code's own status at the snapshot: idle, busy, shell or waiting
    started_at: float = 0.0  # when the agent's process started, when the snapshot holds it
    steered_at: float = 0.0  # when a person last sent this session a prompt, before the cut (steering.py)
    steer_source: str = ""  # where that was read: "history" or "ledger"
    wave: str = ""  # "duty": a standing duty; "scheduled": a prompt is scheduled for it; "first": steered
    # recently. Each comes back before the rest
    scheduled_at: float = 0.0  # when the earliest prompt a person scheduled for this session falls due
    duty: str = ""  # the key of the standing duty this session holds (duties.py)
    held: str = ""  # the wake-up message a silent relaunch did not send (``quiet``)
    last_message: float = 0.0  # when anyone but a restore last sent the session a prompt (``park_cold``)
    listening: bool = False  # its reply had ended and its Mia listener was open: relaunched silent (#1207)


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


def wait_for_startup(panes: dict[Address, PaneNow], blocked: set[Address], *,
                     timeout: float = STARTUP_WAIT_SECONDS) -> dict[Address, PaneNow]:
    """Give all agent panes one shared window for login startup to finish."""
    deadline = time.monotonic() + timeout
    while any(key in panes and panes[key].command not in SHELLS for key in blocked):
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            break
        time.sleep(min(0.5, remaining))
        panes = current_panes()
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


def seconds_asleep() -> float:
    """Seconds this machine has spent suspended since it booted.

    CLOCK_BOOTTIME counts the time asleep and CLOCK_MONOTONIC does not. The tmux server starts
    seconds after boot, so this is, close enough, the time asleep since it started.
    """
    try:
        return max(0.0, time.clock_gettime(time.CLOCK_BOOTTIME) - time.clock_gettime(time.CLOCK_MONOTONIC))
    except (AttributeError, OSError):
        return 0.0


CARRY_SEEN_SECONDS = 90.0  # a snapshot taken this long after a relaunch shows the agent if it still ran


def restore_state_path(state_dir: Path, started: float) -> Path:
    """Where the restore of the tmux server started at ``started`` says what it used and whether it finished."""
    return state_dir / "restore" / f"agents-{int(started)}.state.json"


def write_restore_state(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as handle:
        tmp = Path(handle.name)
        try:
            handle.write(json.dumps(data) + "\n")
            handle.flush()
            os.fsync(handle.fileno())
            os.replace(tmp, path)
        finally:
            tmp.unlink(missing_ok=True)
    directory = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)


def previous_restore(state_dir: Path, started: float, max_age: float = SNAPSHOT_MAX_AGE_SECONDS) -> dict | None:
    """The state of the restore of the last tmux server that started before this one, within the snapshot
    store's 7 days. Restores older than ironsilk 0.9.101 wrote none."""
    best: dict | None = None
    for path in (state_dir / "restore").glob("agents-*.state.json"):
        try:
            data = json.loads(path.read_text())
            server = float(data.get("server_started") or 0)
        except (OSError, ValueError, TypeError):
            continue
        if started - max_age <= server < started and (best is None or server > float(best["server_started"])):
            best = data
    return best


def unrecorded_restores(state_dir: Path, started: float, after: float = 0.0,
                        max_age: float = SNAPSHOT_MAX_AGE_SECONDS) -> list[float]:
    """The starts, oldest first, of the tmux servers between ``after`` and ``started`` whose restore began and
    never wrote its state: the machine went down while tmux-resurrect still made the sessions.

    restore-at-start.sh leaves ``tmux-restore-<server start>.started`` before it calls tmux-resurrect; ``tide
    agents restore`` writes the state once tmux-resurrect has finished."""
    starts: list[float] = []
    for path in (state_dir / "restore").glob("tmux-restore-*.started"):
        try:
            server = float(path.name.removeprefix("tmux-restore-").removesuffix(".started"))
        except ValueError:
            continue
        if (max(after, started - max_age) < server < started
                and not restore_state_path(state_dir, server).exists()):
            starts.append(server)
    return sorted(starts)


def relaunched_since(log_dir: Path, since: float) -> dict[str, float]:
    """Session id → when a restore log written since ``since`` shows it relaunched or started, by the
    session's latest line: an agent that did not start after its relaunch is not counted (jgwill/Miadi#1299)."""
    latest: dict[str, tuple[float, bool]] = {}
    for path in log_dir.glob("agents-*.jsonl"):
        try:
            if path.stat().st_mtime < since:
                continue
            lines = path.read_text().splitlines()
        except OSError:
            continue
        for line in lines:
            try:
                data = json.loads(line)
            except ValueError:
                continue
            done = str(data.get("done") or "")
            session_id = str(data.get("session_id") or "")
            at = _iso_epoch(data.get("at"))
            if not session_id or at < since or not done.startswith(("relaunched", "started", "failed:")):
                continue
            if at >= latest.get(session_id, (0.0, False))[0]:
                latest[session_id] = (at, not done.startswith("failed:"))
    return {session_id: at for session_id, (at, started) in latest.items() if started}


def _terminal_key(terminal: dict) -> tuple[str, int, int]:
    return (str(terminal.get("session_name") or ""), int(terminal.get("window_index") or 0),
            int(terminal.get("pane_index") or 0))


def _terminal_session_id(terminal: dict) -> str:
    agent = terminal.get("agent")
    return str(agent.get("session_id") or "") if isinstance(agent, dict) else ""


def carry(older: dict, newer: dict, *, live_sessions: set[str], relaunched: dict[str, float],
          live_addresses: set[Address] | None = None,
          running_now: set[str] = frozenset(), seen_after: float = CARRY_SEEN_SECONDS) -> tuple[dict, list[dict]]:
    """``newer`` with the agents of ``older`` that a restore cut short never brought back (jgwill/Miadi#1183).

    On 2026-12-04 gaia went down at 07:28 with 60 agents running, and again at 07:36 while the restore
    was still typing drafts. The 07:37 restore read the snapshot of 07:36, which held no agent, and
    brought nothing back: the sessions, the mail watch among them, stayed down all day.

    An agent of ``older`` is carried when no agent of ``newer`` has its session or its pane, when its
    tmux session runs now (a session closed since was closed by someone), when it does not run now in
    another pane (``running_now``: a catch-up runs hours later), and when no restore log shows it
    relaunched early enough for ``newer`` to have seen it: one relaunched and then gone had ended.
    """
    newer_at = _iso_epoch(newer.get("timestamp"))
    terminals = list(newer.get("terminals") or [])
    at = {_terminal_key(terminal): i for i, terminal in enumerate(terminals)}
    running = {_terminal_session_id(terminal) for terminal in terminals} - {""}
    taken = {_terminal_key(terminal) for terminal in terminals if isinstance(terminal.get("agent"), dict)}
    carried: list[dict] = []
    for terminal in older.get("terminals") or []:
        session_id = _terminal_session_id(terminal)
        key = _terminal_key(terminal)
        if (not session_id or session_id in running or session_id in running_now or key in taken
                or key[0] not in live_sessions or (live_addresses is not None and key not in live_addresses)):
            continue
        back = relaunched.get(session_id)
        if back is not None and newer_at >= back + seen_after:
            continue
        if key in at:
            terminals[at[key]] = terminal
        else:
            at[key] = len(terminals)
            terminals.append(terminal)
        taken.add(key)
        running.add(session_id)
        carried.append(terminal)
    return {**newer, "terminals": terminals}, carried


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


def _updated_epoch(agent: dict, field: str = "updated_at") -> float:
    value = agent.get(field)
    try:
        number = float(value)
    except (TypeError, ValueError):
        return 0.0
    return number / 1000.0 if number > 1e11 else number


def _launched_in_bypass(agent: dict) -> bool:
    argv = [str(arg) for arg in agent.get("argv") or []]
    return "--dangerously-skip-permissions" in argv or "--permission-mode=bypassPermissions" in argv or any(
        arg == "--permission-mode" and value == "bypassPermissions" for arg, value in zip(argv, argv[1:]))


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
        if not session_id or session_id in seen or state not in {"running", "exited", "lost", PARKED}:
            continue
        seen.add(session_id)
        argv, how = resume_argv(agent, launchers)
        command = shlex.join(argv)
        if argv and claude_in_code_mode(agent):
            command = f"{CODE_MODE_ENV}=1 {command}"  # for this command alone; bash still expands the alias
        step = RestoreStep(
            action="relaunch" if state == "running" else "note",
            session=str(terminal.get("session_name") or ""),
            window=int(window),
            pane=int(pane),
            session_id=session_id,
            name=str(agent.get("name") or ""),
            state=state,
            command=command,
            how=how,
            cwd=str(agent.get("cwd") or terminal.get("cwd") or ""),
            updated_at=_updated_epoch(agent),
            kind=str(agent.get("kind") or "claude"),
            bypass=_launched_in_bypass(agent),
            status=str(agent.get("status") or ""),
            started_at=_updated_epoch(agent, "started_at"),
        )
        step.session_ref = sessions_now.get(step.session, "")
        now = panes.get((step.session, step.window, step.pane))
        if not argv:
            step.action, step.reason = "skip", how
        elif now is None:
            step.create = "window" if step.session in sessions_now else "session"
        else:
            step.pane_id = now.pane_id
            if now.command not in SHELLS:
                step.action, step.reason = "skip", f"the pane runs {now.command}"
        (relaunched if step.action == "relaunch" else noted).append(step)
    relaunched.sort(key=lambda step: step.updated_at, reverse=True)
    return noted + relaunched


def pending_terminals(snapshot: dict, done: list[RestoreStep], cut: float) -> list[dict]:
    """Keep the source bindings of running agents the pass could not start in their old panes."""
    missed = {(step.session, step.window, step.pane, step.session_id) for step in done
              if step.state == "running" and step.command and step.pane_id and (
                  (step.action == "skip" and step.reason.startswith("the pane runs "))
                  or (step.action in AGENT_ACTIONS and step.done.startswith(("skipped:", "failed:"))))}
    pending = []
    for terminal in snapshot.get("terminals", []):
        session, window, pane = _terminal_key(terminal)
        if (session, window, pane, _terminal_session_id(terminal)) in missed:
            pending.append({"session_name": session, "window_index": window, "pane_index": pane,
                            "cwd": terminal.get("cwd"), "agent": terminal["agent"],
                            "restore_since": terminal.get("restore_since", cut)})
    return pending


def resurrect_last_save() -> Path | None:
    """The save tmux-resurrect restores from: the file its ``last`` link names."""
    home = str(Path.home())
    try:
        folder = _tmux("show-options", "-gqv", "@resurrect-dir").strip()
    except (OSError, RuntimeError, subprocess.SubprocessError):
        folder = ""
    if folder:  # tmux-resurrect expands $HOME, $HOSTNAME and ~ in its option
        folder = folder.replace("$HOME", home).replace("$HOSTNAME", os.uname().nodename).replace("~", home)
    elif Path(home, ".tmux", "resurrect").is_dir():
        folder = str(Path(home, ".tmux", "resurrect"))
    else:
        folder = str(Path(os.environ.get("XDG_DATA_HOME") or Path(home, ".local", "share"), "tmux", "resurrect"))
    try:
        return Path(folder, "last").resolve(strict=True)
    except (OSError, RuntimeError):
        return None


def saved_sessions(save: Path) -> set[str]:
    """The session names in a tmux-resurrect save, from its ``pane`` lines."""
    names: set[str] = set()
    for line in save.read_text(errors="replace").splitlines():
        fields = line.split("\t")
        if len(fields) > 1 and fields[0] == "pane":
            names.add(fields[1])
    return names


def _iso_epoch(value: object) -> float:
    try:
        return datetime.fromisoformat(str(value)).timestamp()
    except ValueError:
        return 0.0


def _clock(epoch: float) -> str:
    return datetime.fromtimestamp(epoch).strftime("%m-%d %H:%M") if epoch else "-"


def closures(snapshot: dict, panes: dict[Address, PaneNow], save: Path | None) -> list[RestoreStep]:
    """The sessions the restore brought back although they were closed before tmux stopped.

    Only a save older than the snapshot can be judged: a session in the save that the
    snapshot no longer names was closed between the two. It stays when a pane runs something
    other than a shell, or when it shares a folder with a snapshot session tmux lacks now,
    since it may be that session under the name it had before a rename.
    """
    if save is None:
        return []
    try:
        saved_at, saved = save.stat().st_mtime, saved_sessions(save)
    except OSError:
        return []
    if _iso_epoch(snapshot.get("timestamp")) <= saved_at:
        return []
    terminals = snapshot.get("terminals", [])
    named = {str(t.get("session_name") or "") for t in terminals}
    by_session: dict[str, list[PaneNow]] = {}
    for pane in panes.values():
        by_session.setdefault(pane.session, []).append(pane)
    folders_of_missing = {str(t.get("cwd")): str(t.get("session_name")) for t in terminals
                          if t.get("cwd") and t.get("session_name") not in by_session}
    steps: list[RestoreStep] = []
    for session, its_panes in sorted(by_session.items()):
        if session in named or session not in saved:
            continue
        first = min(its_panes, key=lambda pane: (pane.window, pane.pane))
        step = RestoreStep(action="close", session=session, window=first.window, pane=first.pane,
                           session_id="", name="", state="", command="", pane_id=first.pane_id,
                           session_ref=first.session_ref,
                           reason="closed after the last tmux save, before tmux stopped")
        busy = sorted({pane.command for pane in its_panes if pane.command not in SHELLS})
        renamed = sorted({folders_of_missing[pane.cwd] for pane in its_panes if pane.cwd in folders_of_missing})
        if busy:
            step.action, step.reason = "skip", f"not in the snapshot, but it runs {', '.join(busy)}"
        elif renamed:
            step.action, step.reason = "skip", f"not in the snapshot, may be {', '.join(renamed)} renamed"
        steps.append(step)
    return steps


def closing_evidence(snapshot: dict, older: dict | None, save: Path | None, last_cut: float) -> dict:
    """The snapshot that can tell which sessions of ``save`` were closed.

    A snapshot taken while a restore was still making the sessions names only those it had made. When the
    server started at ``last_cut`` never finished its restore and ``save`` is from before it, the last
    snapshot from before the cut judges, and without one nothing is judged closed."""
    if not last_cut or save is None:
        return snapshot
    try:
        saved_at = save.stat().st_mtime
    except OSError:
        return snapshot
    return (older or {}) if saved_at < last_cut else snapshot


def _shells(terminals: list[dict]) -> set[tuple[str, int]]:
    """Each pane with its shell's process: no pane of another tmux server has the same pair."""
    return {(str(t.get("tmux_pane") or ""), int(t.get("pid") or 0)) for t in terminals}


def seen_under_its_server(index_path: Path, judge: dict, sessions: set[str]) -> set[str]:
    """Those of ``sessions`` tide saw alive before ``judge``, under the tmux server it was taken under.

    Only these were closed: there, then gone. A session missing from a snapshot that this server never
    showed was not brought back, whatever the reason, and is kept (jgwill/Miadi#1312). The server is read
    from the snapshots alone, back to the first that is empty or shares no pane and shell with the next."""
    seen: set[str] = set()
    if not sessions or not index_path.exists():
        return seen
    shells = _shells(judge.get("terminals") or [])
    try:
        conn = sqlite3.connect(f"file:{index_path}?mode=ro", uri=True, timeout=5)
        try:
            rows = conn.execute("SELECT payload FROM context_snapshots WHERE timestamp_epoch < ?"
                                " ORDER BY timestamp_epoch DESC LIMIT ?",
                                (_iso_epoch(judge.get("timestamp")), _SEEN_SCAN_ROWS))
            for (payload,) in rows:
                terminals = json.loads(payload).get("terminals") or []
                if not shells & _shells(terminals):
                    break
                shells = _shells(terminals)
                seen |= sessions & {str(t.get("session_name") or "") for t in terminals}
                if seen == sessions:
                    break
        finally:
            conn.close()
    except (sqlite3.Error, ValueError):
        pass
    return seen


def plan_tools(snapshot: dict, panes: dict[Address, PaneNow]) -> list[RestoreStep]:
    """Start again each known tool the snapshot saw in a pane (its @miadi-resume note), in the pane
    at the same address: miadi-chronicle keeps its place by that address (jgwill/Miadi#643). A pane
    tmux did not bring back is left as it is: a new window would have another address."""
    steps: list[RestoreStep] = []
    for terminal in snapshot.get("terminals", []):
        tool = tool_note(terminal.get("tool"))
        window, pane = terminal.get("window_index"), terminal.get("pane_index")
        if tool is None or window is None or pane is None or isinstance(terminal.get("agent"), dict):
            continue
        step = RestoreStep(action="tool", session=str(terminal.get("session_name") or ""), window=int(window),
                           pane=int(pane), session_id="", name=tool["kind"], state="running",
                           command=tool["command"], kind=tool["kind"], cwd=str(terminal.get("cwd") or ""))
        now = panes.get((step.session, step.window, step.pane))
        if now is None:
            step.action, step.reason = "skip", "tmux did not bring its pane back"
        elif now.command not in SHELLS:
            step.action, step.reason = "skip", f"the pane runs {now.command}"
        else:
            step.pane_id = now.pane_id
        steps.append(step)
    return steps


AGENT_ACTIONS = {"relaunch", "type"}  # an agent that ran until tmux stopped; a "note" one had exited


def launch_lines(drafts: list[Draft], steps: list[RestoreStep]) -> list[Draft]:
    """The drafts that are the line which launched an agent this restore brings back.

    The shell keeps no line while an agent runs in front of it, so the observer holds the line that
    started the agent open until the prompt returns, and after a power-off it never does. Typed back,
    it sat at the prompt the relaunch then typed its resume onto: from 2026-11-05 every restore ran
    the two lines as one and the agents received ``claudeissue`` as a first prompt. Such a line is
    a shell draft at the agent's own pane, or any draft that names the agent's session.
    """
    agents = [step for step in steps if step.session_id and (
        step.action in AGENT_ACTIONS or (step.action == "note" and step.state == PARKED))]
    at = {(step.session, step.window, step.pane) for step in agents}
    ids = {step.session_id for step in agents}
    return [draft for draft in drafts if draft.kind != "agent" and (
        (draft.kind == "shell" and (draft.session, draft.window, draft.pane) in at)
        or any(sid in draft.text for sid in ids))]


def plan_drafts(drafts: list[Draft], panes: dict[Address, PaneNow]) -> list[RestoreStep]:
    """Type each unsent draft back at the prompt of the pane at its address, oldest first.

    One prompt holds one draft, the newest at its address by ``changed_at``: the person gets back their
    latest words (jgwill/Miadi#1156: on 2026-12-01 the oldest was typed and the newer versions refused).
    Every older draft there is skipped at once (``SUPERSEDED``) and dismissed once the newest is typed.
    Each used to wait 30 s for a prompt already filled: after the reboot of 2026-12-03 13:32, 52 of them
    took 26 minutes before any agent started. They were up to 7 at one address, because a draft typed
    back and never sent stays open, and the observer opens one more from the screen tmux-resurrect
    brings back (jgwill/Miadi#1183).

    The draft id rides in ``session_id`` and the words in ``command``; ``shown`` hides them."""
    sessions_now = {address[0]: pane.session_ref for address, pane in panes.items()}
    planned = set(sessions_now)
    newest: dict[Address, Draft] = {}
    for draft in drafts:
        address = (draft.session, draft.window, draft.pane)
        if address not in newest or (draft.changed_at, draft.opened_at) > (newest[address].changed_at,
                                                                            newest[address].opened_at):
            newest[address] = draft
    steps: list[RestoreStep] = []
    for draft in sorted(drafts, key=lambda d: d.changed_at):
        step = RestoreStep(action="draft", session=draft.session, window=draft.window, pane=draft.pane,
                           session_id=draft.id, name=draft.kind, state=draft.state, command=draft.text,
                           cwd=draft.cwd, updated_at=draft.changed_at, kind="draft",
                           draft_session_id=draft.session_id)
        step.session_ref = sessions_now.get(step.session, "")
        address = (draft.session, draft.window, draft.pane)
        now = panes.get(address)
        if newest[address] is not draft:
            step.action, step.reason = "skip", SUPERSEDED
        elif now is None:
            step.create = "window" if step.session in planned else "session"
            planned.add(step.session)
        elif now.command in AGENT_BOXES:
            step.action, step.reason = "skip", f"the pane runs {now.command}"
        else:
            # Another command may be the login shell still starting: execute waits for its prompt.
            step.pane_id = now.pane_id
        steps.append(step)
    return steps


def superseded_typed(steps: list[RestoreStep]) -> list[RestoreStep]:
    """The older drafts of an address whose newest draft was typed back: dismissed, so they stop piling
    up. Where the newest could not be typed, the older ones stay open for the next restore."""
    typed = {(step.session, step.window, step.pane) for step in steps
             if step.kind == "draft" and step.done.startswith("typed: draft")}
    return [step for step in steps if step.kind == "draft" and step.reason == SUPERSEDED
            and (step.session, step.window, step.pane) in typed]


def shown(step: RestoreStep) -> dict:
    """A step as logs and ``--dry-run`` print it: a draft's length, never its words."""
    data = asdict(step)
    if step.kind == "draft":
        data["command"] = f"<draft {len(step.command)} chars>"
    if step.briefing:
        data["briefing"] = f"<briefing {len(step.briefing)} chars>"
    if step.held:
        data["held"] = f"<held {len(step.held)} chars>"
    return data


def _starts_first(step: RestoreStep) -> bool:
    """A bare ``/plan`` only restores the mode of a session that was idle: it waits its turn."""
    return step.briefing not in ("", "/plan")


def background_at_cut(transcript: Path, step: RestoreStep, cut_at: float) -> tuple[str, ...]:
    """The names of what a session left running. One that had a shell running at the cut is read
    from the start of its process, or over the days the snapshots reach when that is not known."""
    if step.status != SHELL_STATUS:
        return open_background(transcript, cut_at)
    return open_background(transcript, cut_at, since=step.started_at or cut_at - SNAPSHOT_MAX_AGE_SECONDS)


def brief(
    steps: list[RestoreStep],
    works: dict[str, Work],
    turn_of: Callable[[Path], Turn] = turn_at_cut,
    seat_of: Callable[[str], PlanSeat | None] = plan_seat,
    background_of: Callable[[Path, RestoreStep], tuple[str, ...]] = lambda transcript, step: (),
) -> list[RestoreStep]:
    """Tell each claude relaunch what it must know from where it stood when it was cut off, and put
    the ones with work waiting first among the relaunches, so ``arrange`` keeps room for them
    whatever the memory floor allows."""
    relaunches = [step for step in steps if step.action == "relaunch" and step.kind == "claude"]
    seats_to_wake: dict[str, str] = {}
    for step in relaunches:
        work = works.get(step.session_id)
        transcript = Path(work.transcript_path) if work is not None and work.transcript_path else (
            transcript_of(step.session_id, step.cwd))
        turn = still_unanswered(turn_of(transcript), work)
        seat = seat_of(step.session_id) if plan_is_pending(turn, work) else None
        background = background_of(transcript, step)
        step.briefing = first_prompt(turn, work, seat, step.bypass, background, running=step.status == SHELL_STATUS)
        step.listening = not step.briefing and waits_for_a_take(background)
        if seat is not None:
            seats_to_wake[seat.seat] = step.session
    for step in relaunches:
        if step.session in seats_to_wake and not step.briefing:
            step.briefing = seat_briefing(seats_to_wake[step.session])
    first = [step for step in steps if _starts_first(step)]
    rest = [step for step in steps if not _starts_first(step)]
    at = next((i for i, step in enumerate(rest) if step.action == "relaunch"), len(rest))
    return rest[:at] + first + rest[at:]


def briefed_first(steps: list[RestoreStep]) -> list[RestoreStep]:
    """After ``arrange``: the briefed relaunches start before the other agents."""
    first = [step for step in steps if _starts_first(step) and step.action == "relaunch"]
    rest = [step for step in steps if not (_starts_first(step) and step.action == "relaunch")]
    at = next((i for i, step in enumerate(rest) if step.action in ("relaunch", "type")), len(rest))
    return rest[:at] + first + rest[at:]


def sent_command(step: RestoreStep) -> str:
    """The command typed into the pane: the resume, then the briefing as its first prompt."""
    return f"{step.command} {shlex.quote(step.briefing)}" if step.briefing else step.command


def working(step: RestoreStep) -> bool:
    """A relaunch of a session that was working at the cut: a standing duty, a session cut off mid-turn
    (its wake-up message, sent or held), one that waited for a take (a Mia companion), or one Claude Code called
    busy, running a shell or waiting at the snapshot."""
    return step.action in ("relaunch", "type") and (
        step.wave == "duty" or step.briefing not in ("", "/plan") or bool(step.held) or step.listening
        or step.status in WORKING_STATUSES)


def _lead_rank(step: RestoreStep) -> int:
    """0 for a standing duty, 1 for a seat a scheduled prompt waits for, 2 for the first wave, 3 for every
    other step."""
    return {"duty": 0, SCHEDULED: 1, "first": 2}.get(step.wave, 3)


def leads(step: RestoreStep) -> bool:
    """A relaunch that comes back before the drafts and every other agent: a duty, a seat a scheduled
    prompt waits for, or the first wave."""
    return step.action == "relaunch" and _lead_rank(step) < 3


def scheduled_prompts(jobs: list[dict] | None = None) -> dict[str, float]:
    """The agent session ids that a pending prompt in tide's schedule waits for, each with the time its
    earliest one falls due. Only a person's ``deliver_prompt`` counts: a ``continue_after_limit`` is the
    restore's own. A schedule that cannot be read waits for nothing."""
    if jobs is None:
        try:
            from tide_runtime.schedule import Schedule
            jobs = Schedule().list()
        except Exception:  # the restore never stops on the schedule
            return {}
    due: dict[str, float] = {}
    for job in jobs:
        if job.get("kind") != "deliver_prompt" or job.get("status") not in ("pending", "dispatching", "uncertain"):
            continue
        target = (job.get("payload") or {}).get("target") or {}
        session_id = str(target.get("session_id") or "")
        try:
            at = float(job.get("due") or 0)
        except (TypeError, ValueError):
            continue
        if session_id:
            due[session_id] = min(due.get(session_id, at), at)
    return due


def mark_scheduled(steps: list[RestoreStep], prompts: dict[str, float], cut: float, *,
                   within: float = DEFAULT_SCHEDULED_WITHIN_SECONDS) -> list[RestoreStep]:
    """Bring back before the first wave every relaunch that a scheduled prompt waits for, due before
    ``cut`` plus ``within`` or already overdue, the soonest due first. A duty already leads. It takes no
    place among the steered, and it is never parked nor relaunched silent. Returns the marked steps."""
    marked: list[RestoreStep] = []
    for step in steps:
        if step.kind == "draft" or step.action != "relaunch" or step.wave:
            continue
        due = prompts.get(step.session_id)
        if due is None or due > cut + within:
            continue
        step.wave, step.scheduled_at = SCHEDULED, due
        marked.append(step)
    return sorted(marked, key=lambda step: step.scheduled_at)


def mark_duties(steps: list[RestoreStep], duties: dict[str, Duty]) -> list[Duty]:
    """Mark the standing duties among the agent steps, each by its session's exact id, and give a claude
    duty its instruction as its briefing (``duties.briefing_for``). A duty whose session had exited, or
    whose pane cannot take it, keeps its step and says why. Returns the duties no step names."""
    found: set[str] = set()
    for step in steps:
        duty = duties.get(step.session_id) if step.kind != "draft" else None
        if duty is None:
            continue
        found.add(step.session_id)
        step.duty = duty.key
        if step.action == "relaunch":
            step.wave = "duty"
            if step.kind == "claude":
                step.briefing = briefing_for(duty, step.briefing)
        elif step.action == "note":
            step.reason = (f"its session had {step.state} before the cut, so it is not started; "
                           "`tide agents resume` in its pane brings it back")
    return [duty for sid, duty in duties.items() if sid not in found]


def mark_steered(steps: list[RestoreStep], steers: dict[str, Steer], cut: float, *,
                 within: float = DEFAULT_STEERED_WITHIN_SECONDS, limit: int = DEFAULT_FIRST_WAVE) -> list[RestoreStep]:
    """Give each agent step its last steer, and mark the first wave: the ``limit`` relaunches a person
    steered most recently, within ``within`` seconds before ``cut`` (the snapshot's time). A duty already
    leads and takes no place in it."""
    for step in steps:
        steer = steers.get(step.session_id) if step.kind != "draft" else None
        if steer is not None:
            step.steered_at, step.steer_source = steer.at, steer.source
    recent = sorted((step for step in steps if step.action == "relaunch" and not step.wave and step.steered_at
                     and step.steered_at >= cut - within), key=lambda step: step.steered_at, reverse=True)
    for step in recent[:max(limit, 0)]:
        step.wave = "first"
    return steps


def park_cold(steps: list[RestoreStep], messages: dict[str, Steer], cut: float, *,
               days: float = DEFAULT_COLD_DAYS) -> list[RestoreStep]:
    """Keep down the sessions no one sent a message for ``days`` before the cut: their relaunch becomes a
    note on the pane in state ``parked``, which ``tide agents recovery`` lists and opens. A duty and the
    first wave are never parked. A claude session with no message on record is parked; a session of a
    kind whose messages tide cannot read yet (hermes, pi) comes back. ``days`` 0 parks nothing."""
    if days <= 0:
        return []
    parked: list[RestoreStep] = []
    for step in steps:
        if step.action != "relaunch" or step.wave:
            continue
        message = messages.get(step.session_id)
        step.last_message = message.at if message else 0.0
        if message is None and step.kind != "claude":
            continue
        if message is None or message.at < cut - days * 86400:
            step.action, step.state = "note", PARKED
            step.reason = (f"no message for {days:g} days before the cut"
                           + (f" (last {_clock(message.at)})" if message else " (none on record)")
                           + ": kept down; `tide agents recovery open` brings it back")
            step.briefing = ""
            parked.append(step)
    return parked


def quiet(steps: list[RestoreStep], *, wake_all: bool = False) -> list[RestoreStep]:
    """Hold the wake-up message of every relaunch that is neither a duty nor the first wave: it relaunches
    silent, and costs no turn until a person writes to it. The message is kept in ``held`` for the log.
    A plan or a question waiting for the person keeps a bare ``/plan``, the mode its session was in, so a
    session launched with bypass permissions cannot act on an unanswered plan. ``wake_all`` holds none."""
    if wake_all:
        return []
    silent: list[RestoreStep] = []
    for step in steps:
        if step.action != "relaunch" or step.wave or not step.briefing or step.briefing == "/plan":
            continue
        step.held = step.briefing
        step.briefing = "/plan" if step.briefing.startswith("/plan") else ""
        silent.append(step)
    return silent


def steered_first(steps: list[RestoreStep]) -> list[RestoreStep]:
    """After ``briefed_first``: the standing duties start before every other agent, then the seats a
    scheduled prompt waits for (the soonest due first), then the first wave,
    the ones that were working first, each part the one steered last first, each with its own briefing
    when it was cut off."""
    first = sorted((step for step in steps if leads(step)),
                   key=lambda step: (_lead_rank(step), step.scheduled_at, not working(step), -step.steered_at))
    rest = [step for step in steps if not leads(step)]
    at = next((i for i, step in enumerate(rest) if step.action in ("relaunch", "type")), len(rest))
    return rest[:at] + first + rest[at:]


def arrange(steps: list[RestoreStep], room: int) -> list[RestoreStep]:
    """The order to carry out ``plan``'s steps when ``room`` agents fit above the floor.

    ``plan`` lists relaunches most recently active first. The duties and then the first wave go before
    them all, so memory is kept for them. The first ``room`` of them start,
    oldest of them first, so every resume lands in the order the sessions were last active.
    The rest become ``type``: their command is typed without Enter."""
    others = [step for step in steps if step.action != "relaunch"]
    relaunches = sorted((step for step in steps if step.action == "relaunch"), key=_lead_rank)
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


def tmux_show_agent(pane_id: str) -> None:
    """Make the window of an agent just relaunched the one its session shows, when the session shows a
    window where only shells run. A window the restore creates opens in the background (``new-window -d``):
    on 2026-12-14 10:31 episode-587-mia-companion's agent came back in window 1 while the session kept
    showing the idle bash of window 0, and the person read it as not restored. The save then remembered
    window 0, so every later restore did the same. A window where something else runs stays shown."""
    try:
        if _tmux("display-message", "-p", "-t", pane_id, "#{window_active}").strip() == "1":
            return
        session = _tmux("display-message", "-p", "-t", pane_id, "#{session_id}").strip()
        shown = _tmux("list-panes", "-t", f"{session}:", "-F", "#{pane_current_command}").split()
        if shown and all(command in SHELLS for command in shown):
            _tmux("select-window", "-t", pane_id)
    except (OSError, RuntimeError, subprocess.SubprocessError):
        pass  # the agent runs either way; only the window shown first is left as it was


def resume_note(step: RestoreStep) -> str:
    """What a pane keeps about an agent that was not running: enough to resume it later."""
    return json.dumps({"kind": step.kind, "state": step.state, "session_id": step.session_id,
                       "name": step.name, "cwd": step.cwd, "command": step.command},
                      separators=(",", ":"))


def tmux_note(pane_id: str, note: str) -> None:
    _tmux("set-option", "-p", "-t", pane_id, RESUME_NOTE_OPTION, note)


def tmux_mark_typed(pane_id: str, command: str) -> None:
    """Mark a line tide typed for an agent without Enter, so tide's drafts never take it for a
    person's: after 2026-10-31 01:52, 24 such resume lines were kept and typed back as drafts."""
    try:
        _tmux("set-option", "-p", "-t", pane_id, TYPED_OPTION, command)
    except (OSError, RuntimeError, subprocess.SubprocessError):
        pass  # a mark that cannot be set never costs the agent its command


def tmux_paste(pane_id: str, text: str) -> None:
    """Put a draft back at the prompt as a bracketed paste, as the person would: a newline inside it
    stays in the line instead of acting as Enter. Typed key by key, the newlines of a quoted primer
    made bash accept its first lines (2026-10-31 08:29), and a newline after a closed quote would
    have run it."""
    buffer = f"tide-draft-{os.getpid()}"
    subprocess.run(["tmux", "load-buffer", "-b", buffer, "-"], input=text, text=True, check=True,
                   capture_output=True, timeout=5)
    _tmux("paste-buffer", "-p", "-d", "-b", buffer, "-t", pane_id)


def tmux_send(pane_id: str, command: str, enter: bool) -> None:
    """Type ``command`` into the pane, and Enter when asked. A resume line of 800 characters took more
    than the 5 s other tmux calls get on the loaded machine of 2026-12-03 14:14, and the session it
    resumed stayed at its prompt (jgwill/Miadi#1183)."""
    if command:
        _tmux("send-keys", "-t", pane_id, "-l", command, timeout=SEND_TIMEOUT_SECONDS)
    if enter:
        _tmux("send-keys", "-t", pane_id, "Enter", timeout=SEND_TIMEOUT_SECONDS)


def pane_holds(pane_id: str, text: str) -> bool:
    """True when the pane's screen shows ``text``, its wrapped lines joined."""
    try:
        return text in _tmux("capture-pane", "-p", "-J", "-t", pane_id)
    except (OSError, RuntimeError, subprocess.SubprocessError):
        return False


# A login shell at boot can take minutes to reach its prompt: on 2026-12-14 at 20:25 gaia's restored panes
# ran .bashrc for up to 3 min 20 s. The lead pass typed into five of jgi's panes 1 to 2 minutes before that
# end; three shells ran the line minutes late and one lost it to a program its .bashrc ran, while the restore
# recorded all five as relaunched (jgwill/Miadi#1299). A shell is ready when it waits for a key: it sleeps on
# its terminal, holds the terminal's foreground and runs no child. That holds for SHELL_SETTLE_SECONDS.
SHELL_SETTLE_SECONDS = 1.5
AGENT_COMMANDS = {"claude", "codex", "node", "gemini"}  # a pane running one is not a shell still starting
SHELL_READY_WAIT_SECONDS = 240.0  # how long a restore waits, at most, for its shells before typing anyway
CONFIRM_WAIT_SECONDS = 20.0  # how long a relaunched agent gets to show in its pane, before one retype
STAYS_SECONDS = 6.0  # an agent that refuses its command line shows for a moment, says why and ends


def pane_shell_waiting(pane_id: str) -> bool:
    """``shell_waiting`` for the shell of a tmux pane."""
    try:
        pid = int(_tmux("display-message", "-p", "-t", pane_id, "#{pane_pid}").strip() or 0)
    except (OSError, RuntimeError, subprocess.SubprocessError, ValueError):
        return False
    return shell_waiting(pid)


def retype_relaunch(step: RestoreStep, *,
                    prompt_of: Callable[[str], bool | None] = lambda pane_id: wait_for_prompt(pane_id, timeout=0),
                    screen: Callable[[str], str] = lambda pane_id: _tmux("capture-pane", "-p", "-J", "-t", pane_id),
                    send: Callable[[str, str, bool], None] | None = None) -> str:
    """Type a relaunch again into a shell that waits at its prompt with no agent: "retyped", "entered" when
    the line is at the prompt and lacked its Enter, or "" when the prompt holds someone else's text."""
    send = send or tmux_send
    ready = prompt_of(step.pane_id)
    if ready is not True:
        lines = [line for line in screen(step.pane_id).splitlines() if line.strip()]
        if step.session_id and lines and step.session_id in lines[-1]:
            send(step.pane_id, "", True)
            return "entered"
        if ready is False:
            return ""
    send(step.pane_id, sent_command(step), True)
    return "retyped"


def confirm_started(steps: list[RestoreStep], *, current_command: Callable[[str], str],
                    shell_waits: Callable[[str], bool], retype: Callable[[RestoreStep], str],
                    record: Callable[[RestoreStep], None], show: Callable[[str], None],
                    sleep: Callable[[float], None], clock: Callable[[], float],
                    wait: float = CONFIRM_WAIT_SECONDS) -> None:
    """Each agent relaunched shows in its pane, or its shell waits at the prompt again and the line is typed
    once more; one that still does not show ends ``failed: the agent did not start``, which the restore's
    state keeps for the next restore (``pending_terminals``). One that shows and ends within
    ``STAYS_SECONDS`` is not back either: ``failed: the agent ended as it started``. On 2026-12-25 a codex
    that refused a flag was counted as running."""
    def started(step: RestoreStep) -> bool:
        try:
            return current_command(step.pane_id) not in SHELLS
        except (OSError, RuntimeError, subprocess.SubprocessError):
            return False

    pending = [step for step in steps if step.action in AGENT_ACTIONS and step.pane_id
               and step.done.startswith("relaunched")]
    relaunched = list(pending)
    for attempt in (1, 2):
        by = clock() + wait
        while True:
            pending = [step for step in pending if not started(step)]
            if not pending or clock() >= by:
                break
            sleep(0.5)
        for step in pending:
            if attempt == 1 and not step.done.endswith(("retyped", "entered")) and shell_waits(step.pane_id):
                try:
                    how = retype(step)
                except (OSError, RuntimeError, subprocess.SubprocessError):
                    how = ""
                if how:
                    step.done = f"relaunched: {how}"
                    show(step.pane_id)
                    record(step)
                continue
            if attempt == 2:
                step.done = "failed: the agent did not start"
                record(step)
        if not pending:
            break
    relaunched = [step for step in relaunched if step.done.startswith("relaunched")]
    if relaunched:
        sleep(STAYS_SECONDS)
    for step in relaunched:
        if not started(step):
            step.done = "failed: the agent ended as it started"
            record(step)


def session_commands(target: str) -> list[str]:
    return _tmux("list-panes", "-s", "-t", target, "-F", "#{pane_current_command}").splitlines()


def tmux_close(target: str) -> None:
    _tmux("kill-session", "-t", target)


def execute(
    steps: list[RestoreStep],
    *,
    pace: float = DEFAULT_PACE_SECONDS,
    memory_floor: int = DEFAULT_MEMORY_FLOOR_BYTES,
    agent_memory: int = DEFAULT_AGENT_MEMORY_BYTES,
    settle: float = 2.0,
    available: Callable[[], int] = memory_available,
    create: Callable[[RestoreStep], str] = tmux_create,
    send: Callable[[str, str, bool], None] = tmux_send,
    note: Callable[[str, str], None] = tmux_note,
    mark_typed: Callable[[str, str], None] = lambda pane_id, command: None,
    paste: Callable[[str, str], str | None] | None = None,
    current_command: Callable[[str], str] = pane_command,
    commands_in_session: Callable[[str], list[str]] = session_commands,
    close: Callable[[str], None] = tmux_close,
    holds: Callable[[str, str], bool] = pane_holds,
    prompt_ready: Callable[[str], bool] = wait_for_prompt,
    before_typing: Callable[[RestoreStep], None] = lambda step: None,
    sleep: Callable[[float], None] = time.sleep,
    record: Callable[[RestoreStep], None] = lambda step: None,
    relaunch_prompt: Callable[[str], bool | None] | None = None,
    shell_wait: float = DRAFT_SHELL_WAIT_SECONDS,
    clock: Callable[[], float] = time.monotonic,
    show: Callable[[str], None] = lambda pane_id: None,
    shell_waits: Callable[[str], bool] | None = None,
    shell_ready_wait: float = SHELL_READY_WAIT_SECONDS,
    retype: Callable[[RestoreStep], str] = retype_relaunch,
    confirm_wait: float = CONFIRM_WAIT_SECONDS,
) -> list[RestoreStep]:
    """Carry out ``steps`` in order; relaunches are paced and stop at the memory floor.

    ``relaunch_prompt`` guards a pane whose shell may be starting or holding input. A guard can
    return None for panes following the ordinary boot path. ``show`` is called with the pane of every
    agent relaunched (``tmux_show_agent``). With ``shell_waits`` (``pane_shell_waiting``), a relaunch
    is typed once its shell waits at its prompt, ``shell_ready_wait`` seconds at most for the whole
    pass, and each agent relaunched is confirmed in its pane (``confirm_started``, jgwill/Miadi#1299)."""
    if any(step.action != "skip" for step in steps):
        sleep(settle)  # let the restored shells print their prompts
    relaunches = 0
    shell_by: list[float] = []  # one deadline shared by every draft that waits for its shell

    ready_by: list[float] = []  # one deadline shared by every relaunch that waits for its shell

    def shell_settled(pane_id: str) -> bool:
        if shell_waits is None:
            return True
        if not ready_by:
            ready_by.append(clock() + shell_ready_wait)
        since = None
        while True:
            if shell_waits(pane_id):
                since = clock() if since is None else since
                if clock() - since >= SHELL_SETTLE_SECONDS:
                    return True
            else:
                since = None
            if clock() >= ready_by[0]:
                return False  # typed anyway; confirm_started types it again when the shell lost it
            sleep(0.5)

    def shell_in(pane_id: str, running: str) -> str:
        if not shell_by:
            shell_by.append(clock() + shell_wait)
        while running not in SHELLS and clock() < shell_by[0]:
            sleep(0.5)
            running = current_command(pane_id)
        return running

    for step in steps:
        if step.action == "skip":
            step.done = "skipped"
            record(step)
            continue
        try:
            if step.action == "close":
                target = step.session_ref or f"={step.session}"
                # Someone may have started something in it since the plan was made.
                busy = [command for command in commands_in_session(target) if command not in SHELLS]
                if busy:
                    step.done = f"skipped: the session runs {busy[0]}"
                else:
                    close(target)
                    step.done = "closed"
                record(step)
                continue
            if step.create:
                step.pane_id = create(step)
                sleep(settle)
            else:
                if step.action == "relaunch" and relaunches:
                    sleep(pace)
                # The pane may have started something since the plan was made.
                running = current_command(step.pane_id)
                # A login shell's startup runs programs of its own (flatpak at 20:27:59 on 2026-12-14).
                if running not in SHELLS and running not in AGENT_BOXES | AGENT_COMMANDS and (
                        step.action == "draft" or (shell_waits is not None and step.action in AGENT_ACTIONS)):
                    running = shell_in(step.pane_id, running)
                if running not in SHELLS:
                    step.done = f"skipped: the pane runs {running}"
                    record(step)
                    continue
            if step.action in AGENT_ACTIONS:
                if step.create and step.action == "relaunch" and relaunches:
                    sleep(pace)
                shell_settled(step.pane_id)
                if relaunch_prompt is not None and relaunch_prompt(step.pane_id) is False:
                    step.done = "skipped: the shell prompt is not empty and ready"
                    record(step)
                    continue
            if step.action == "type":
                mark_typed(step.pane_id, sent_command(step))
                send(step.pane_id, sent_command(step), False)
                step.done = "typed: memory floor"
            elif step.action == "tool":
                shell_settled(step.pane_id)
                if prompt_ready(step.pane_id) is False:
                    step.done = "skipped: the prompt already holds text"
                    record(step)
                    continue
                send(step.pane_id, step.command, True)
                step.done = f"started: {step.kind}"
            elif step.action == "draft":
                # Typed while .bashrc ran, a draft was echoed above the banner and read back with it
                # as the draft's words, after every reboot from 2026-12-13 (jgwill/Miadi#1299).
                shell_settled(step.pane_id)
                ready = prompt_ready(step.pane_id)
                if ready is False:
                    step.done = "skipped: the prompt already holds text"
                    record(step)
                    continue
                before_typing(step)
                how = None
                if paste is not None:
                    how = paste(step.pane_id, step.command)  # draft_whole.place says how sure it is there
                else:
                    send(step.pane_id, step.command, False)
                step.done = ("typed: draft" if ready else "typed: draft, no prompt seen") + (f", {how}" if how else "")
            elif step.action == "relaunch":
                if available() < memory_floor:
                    mark_typed(step.pane_id, sent_command(step))
                    send(step.pane_id, sent_command(step), False)
                    step.done = "typed: memory floor"
                else:
                    send(step.pane_id, sent_command(step), True)
                    step.done = "relaunched"
                    relaunches += 1
                    show(step.pane_id)
            else:
                note(step.pane_id, resume_note(step))
                step.done = "noted"
        except (OSError, RuntimeError, subprocess.SubprocessError) as error:
            step.done = f"failed: {error}"
        record(step)
    # How many agents fit was an estimate made before any started. Measure now, and start the ones it
    # held back while the floor holds: on 2026-11-05 six waited for a person's Enter with 36 GiB free.
    for step in steps:
        if step.done != "typed: memory floor":
            continue
        try:
            if available() < memory_floor + agent_memory:
                break
            if current_command(step.pane_id) not in SHELLS or not holds(step.pane_id, step.session_id):
                continue
            sleep(pace)
            send(step.pane_id, "", True)
            step.done = "relaunched"
            show(step.pane_id)
            record(step)
        except (OSError, RuntimeError, subprocess.SubprocessError):
            continue
    # A relaunch whose keys tmux did not take in time gets one more try, once the pass is over: on
    # 2026-12-03 a session steered that morning stayed at its prompt after one timeout (jgwill/Miadi#1183).
    for step in steps:
        if step.action != "relaunch" or not step.done.startswith("failed:"):
            continue
        try:
            sleep(pace)
            if current_command(step.pane_id) not in SHELLS:
                continue
            ready = relaunch_prompt(step.pane_id) if relaunch_prompt is not None else None
            if ready is False:
                continue
            if ready is None and holds(step.pane_id, step.session_id):
                send(step.pane_id, "", True)  # the command is at the prompt: it lacked its Enter
            else:
                send(step.pane_id, sent_command(step), True)
            step.done = "relaunched: second try"
            show(step.pane_id)
            record(step)
        except (OSError, RuntimeError, subprocess.SubprocessError):
            continue
    if shell_waits is not None:
        confirm_started(steps, current_command=current_command, shell_waits=shell_waits, retype=retype,
                        record=record, show=show, sleep=sleep, clock=clock, wait=confirm_wait)
    return steps


def restore(
    state_dir: Path,
    index_path: Path,
    launchers_loader: Callable[[], list[Launcher]],
    *,
    dry_run: bool = False,
    force: bool = False,
    max_server_age: float = DEFAULT_MAX_SERVER_AGE_SECONDS,
    pace: float = DEFAULT_PACE_SECONDS,
    memory_floor: int = DEFAULT_MEMORY_FLOOR_BYTES,
    agent_memory: int = DEFAULT_AGENT_MEMORY_BYTES,
    first_wave: int = DEFAULT_FIRST_WAVE,
    steered_within: float = DEFAULT_STEERED_WITHIN_SECONDS,
    steers_of: Callable[[float], dict[str, Steer]] = last_steers,
    duties: list[Duty] | None = None,
    cold_days: float = DEFAULT_COLD_DAYS,
    wake_all: bool = False,
    idle_delay: float = DEFAULT_IDLE_DELAY_SECONDS,
    messages_of: Callable[[float], dict[str, Steer]] = lambda before: last_steers(before, any_message=True),
    base_before: float | None = None,
    echo: Callable[[str], None] = print,
    scheduled_of: Callable[[], dict[str, float]] = scheduled_prompts,
    scheduled_within: float = DEFAULT_SCHEDULED_WITHIN_SECONDS,
) -> list[RestoreStep]:
    """The whole restore for the running tmux server. Returns the steps it planned or ran.

    ``base_before`` is a catch-up, for a restore a crash cut short before restores recorded their state
    (ironsilk 0.9.101): the agents of tide's last snapshot before that time that no restore brought back
    are restored now, under this server, whatever its own restore did. It types no draft, closes no
    session and brings back no tool: the server's own restore did those."""
    socket_path, started = tmux_server()
    catch_up = base_before is not None
    force = force or catch_up
    # The age is counted awake: on 2026-10-25 gaia suspended 23 s after a boot with its lid closed,
    # tmux finished its restore on waking 5 hours later, and a wall-clock age of 17497 s turned
    # the restore away, so no agent came back.
    age = max(0.0, time.time() - started - seconds_asleep())
    marker = state_dir / "restore" / f"agents-{int(started)}.done"
    if not dry_run:
        if not force and age > max_server_age:
            echo(f"tmux started {int(age)} s ago; nothing restored (use --force)")
            return []
        if not claim(marker) and not force:
            echo(f"agents already restored for this tmux server ({marker.name})")
            return []
    # The agents the lead pass already relaunched (``restore_lead``): read once it relaunches none.
    lead = [] if catch_up else read_lead(state_dir, started)
    lead_ids = {str(entry["session_id"]) for entry in lead}
    lead_keys = {(str(entry.get("session")), int(entry.get("window") or 0), int(entry.get("pane") or 0))
                 for entry in lead}
    if lead:
        echo(f"{len(lead)} came back in the lead pass, as soon as their pane was back: "
             + ", ".join(f"{entry.get('session')}:{entry.get('window')}.{entry.get('pane')}" for entry in lead))
    panes = current_panes()
    store = DraftStore(state_dir)
    if not dry_run:
        mend_drafts(store, started, echo)
    drafts = waiting(store, started)
    boxed = [draft for draft in drafts if draft.kind == "agent"]  # typed once their agents are back
    drafts = [draft for draft in drafts if draft.kind != "agent"]
    if catch_up:
        drafts, boxed = [], []
    if boxed:
        echo(f"{len(boxed)} words left in an agent's input box; typed back once the agent runs again")
    steps: list[RestoreStep] = []
    works: dict[str, Work] = {}
    on_duty = enabled_here(DutyStore(state_dir).read() if duties is None else duties)
    snapshot = snapshot_before(index_path, started)
    base_at = _iso_epoch(snapshot.get("timestamp")) if snapshot else 0.0
    older: dict | None = None
    previous = previous_restore(state_dir, started)
    last_cut = 0.0  # when the last tmux server that never finished its restore started
    if catch_up:
        older = snapshot_before(index_path, float(base_before))
        if older is None:
            echo(f"no tide snapshot with panes in the 7 days before {_clock(float(base_before))}: nothing to carry")
    else:
        if previous and not previous.get("finished_at") and float(previous.get("base") or 0) > 0:
            older = snapshot_before(index_path, float(previous["base"]) + 1.0)
            last_cut = float(previous["server_started"])
            echo(f"the restore of the tmux server started {_clock(float(previous['server_started']))} did not "
                 f"finish; the agents of the snapshot it worked from are carried into this one")
        unrecorded = unrecorded_restores(state_dir, started, float(previous["server_started"]) if previous else 0.0)
        if unrecorded:
            last_cut = unrecorded[-1]
            if older is None:
                older = snapshot_before(index_path, unrecorded[0])
            echo(f"the tmux server started {_clock(last_cut)} went down before its sessions were all back; "
                 f"the last snapshot from before it says what ran and what was closed")
    carried: list[dict] = []
    if older is not None and (snapshot is None or _iso_epoch(older.get("timestamp")) < base_at):
        base_at = _iso_epoch(older.get("timestamp"))
        newer = snapshot if snapshot is not None else {**older, "terminals": []}
        snapshot, carried = carry(older, newer, live_sessions={pane.session for pane in panes.values()},
                                  relaunched=relaunched_since(state_dir / "restore", base_at),
                                  running_now={sid for _, sid in agents_now(started, commands=None)} if catch_up else set())
        echo(f"{len(carried)} agents of snapshot {older.get('timestamp', '')} that no restore brought back are "
             f"carried: " + ", ".join(str(t.get("session_name") or "?") for t in carried))
    pending = [terminal for terminal in (previous or {}).get("pending", [])
               if float(terminal.get("restore_since") or 0) >= started - SNAPSHOT_MAX_AGE_SECONDS]
    if pending:
        newer = snapshot if snapshot is not None else {"timestamp": "", "terminals": []}
        snapshot, kept = carry({"terminals": pending}, newer,
                               live_sessions={pane.session for pane in panes.values()}, live_addresses=set(panes),
                               relaunched={}, running_now={sid for _, sid in agents_now(started, commands=None)})
        carried.extend(kept)
        echo(f"{len(kept)} agents whose panes blocked the previous restore are still eligible")
    state_path = restore_state_path(state_dir, started)
    state = {"server_started": started, "snapshot": _iso_epoch(snapshot.get("timestamp")) if snapshot else 0.0,
             "base": base_at, "carried": len(carried), "catch_up": catch_up, "begun_at": time.time(),
             "finished_at": None, "pending": pending}
    if not dry_run and not catch_up:
        write_restore_state(state_path, state)

    def finished(done: list[RestoreStep]) -> None:
        if not dry_run and not catch_up:
            missed = pending_terminals(snapshot or {}, done, state["snapshot"] or started)
            write_restore_state(state_path, {**state, "finished_at": time.time(), "pending": missed})
            if missed:
                echo(f"{len(missed)} running agents retained for the next restore: "
                     + ", ".join(t["session_name"] for t in missed))

    guarded = {_terminal_key(terminal) for terminal in carried}
    if snapshot is None:
        echo(f"no tide snapshot with panes from the 7 days before tmux started ({socket_path})")
        for duty in on_duty.values():
            echo(f"standing duty {duty.key}: not restored, no snapshot names session {duty.session_id} "
                 f"({duty.name or '?'})")
    else:
        save = resurrect_last_save()
        drafted = {draft.session for draft in drafts}
        judge = closing_evidence(snapshot, older, save, last_cut)
        steps = [] if catch_up else [step for step in closures(judge, panes, save) if step.session not in drafted]
        seen = seen_under_its_server(index_path, judge, {step.session for step in steps})
        unseen = sorted({step.session for step in steps} - seen)
        steps = [step for step in steps if step.session in seen]
        if unseen:
            echo(f"{len(unseen)} sessions of the tmux save were never back when tide last looked: kept: "
                 + ", ".join(unseen))
        if steps:
            echo(f"{len(steps)} sessions of the tmux save {save.name if save else ''} were closed "
                 f"before snapshot {judge.get('timestamp', '')}")
        if not any(isinstance(t.get("agent"), dict) for t in snapshot.get("terminals", [])):
            echo(f"snapshot {snapshot.get('timestamp', '')} records no agent; nothing to restore")
        else:
            blocked = {_terminal_key(t) for t in snapshot["terminals"]
                       if isinstance(t.get("agent"), dict) and t["agent"].get("state") == "running"}
            blocked = {key for key in blocked if key in panes and panes[key].command not in SHELLS} - lead_keys
            guarded.update(blocked)
            if blocked and not dry_run and not catch_up:
                panes = wait_for_startup(panes, blocked)
            room = room_for_agents(memory_available(), memory_floor, agent_memory)
            works = interrupted(started)
            cut = _iso_epoch(snapshot.get("timestamp")) or started
            steers = steers_of(started)
            briefed_plan = brief(plan(snapshot, panes, launchers_loader()), works,
                                 background_of=lambda path, step: background_at_cut(path, step, started))
            for step in briefed_plan:
                if step.session_id in lead_ids and step.kind != "draft":
                    step.action, step.reason = "skip", "relaunched by the lead pass as soon as its pane was back"
                    step.briefing = ""
            missing = mark_duties(briefed_plan, on_duty)
            awaited = mark_scheduled(briefed_plan, scheduled_of(), cut, within=scheduled_within)
            led = sum(1 for entry in lead if entry.get("wave") == "first")
            planned = mark_steered(briefed_plan, steers, cut, within=steered_within, limit=max(first_wave - led, 0))
            parked = park_cold(planned, messages_of(started) if cold_days > 0 else {}, cut, days=cold_days)
            silent = quiet(planned, wake_all=wake_all)
            agent_steps = steered_first(briefed_first(arrange(planned, room)))
            echo(f"snapshot {snapshot.get('timestamp', '')}: {len(agent_steps)} panes held an agent; "
                 f"room for {room} above the memory floor, started oldest first")
            held = [step for step in agent_steps if step.duty]
            back = [step for step in held if step.action == "relaunch"]
            if back:
                echo(f"{len(back)} standing duties come back before everything else: " + ", ".join(
                    f"{step.duty} ({step.session})" for step in back))
            for step in held:
                if step.action != "relaunch":
                    echo(f"standing duty {step.duty} is not started: {step.reason or step.action}")
                elif step.kind != "claude":
                    echo(f"standing duty {step.duty}: {step.kind} takes no first prompt on its command line; "
                         "resumed without its instruction")
            for duty in missing:
                echo(f"standing duty {duty.key}: not restored, snapshot {snapshot.get('timestamp', '')} does not "
                     f"name session {duty.session_id} ({duty.name or '?'})")
            awaited = [step for step in awaited if step.action == "relaunch"]
            if awaited:
                echo(f"{len(awaited)} that a scheduled prompt waits for come back before the first wave, the "
                     "soonest due first: " + ", ".join(
                         f"{step.session} (due {_clock(step.scheduled_at)})" for step in awaited))
            wave = [step for step in agent_steps if step.wave == "first" and step.action == "relaunch"]
            if wave:
                echo(f"{len(wave)} steered by a person in the {steered_within / 3600:g} h before the cut come back "
                     "first, the last steered first: " + ", ".join(
                         f"{step.session} ({_clock(step.steered_at)}, {step.steer_source})" for step in wave))
            else:
                echo(f"no session was steered by a person in the {steered_within / 3600:g} h before the cut "
                     f"({len(steers)} steers read)")
            if parked:
                echo(f"{len(parked)} sent no message for {cold_days:g} days before the cut stay down; "
                     "`tide agents recovery list` shows them, `tide agents recovery open` brings them back: "
                     + ", ".join(step.session for step in parked))
            if silent:
                echo(f"{len(silent)} relaunch silent, their wake-up message held (neither a duty nor the first "
                     "wave): " + ", ".join(step.session for step in silent))
            briefed = [step for step in agent_steps if step.briefing]
            if briefed:
                echo(f"{len(briefed)} cut off; started first, each told what it was doing or waiting for")
            companions = [step for step in agent_steps if step.listening]
            if companions:
                echo(f"{len(companions)} had answered and waited for a take (the Mia listener): relaunched silent, "
                     "a take in their episode wakes them: " + ", ".join(step.session for step in companions))
            listening = [step for step in briefed if step.status == SHELL_STATUS]
            if listening:
                echo(f"{len(listening)} of them had a shell of their own running (a listener, a watch); "
                     "each is told it ended with the machine")
            steps += agent_steps
    if snapshot is not None and not catch_up:
        tools = plan_tools(snapshot, panes)
        if tools:
            echo(f"{len(tools)} panes ran a tool that asked to come back (miadi-chronicle)")
            steps += tools
    launched = launch_lines(drafts, steps)
    if launched:
        echo(f"{len(launched)} drafts are the line that launched an agent this restore brings back; "
             "dismissed, not typed back")
        drafts = [draft for draft in drafts if draft not in launched]
        if not dry_run:
            for draft in launched:
                try:
                    dismiss_draft(store, draft.id, "the line that launched the agent this restore brings back")
                except LookupError:
                    pass
    if drafts:
        # After the first wave and the closures: typing costs seconds once one draft is typed per prompt,
        # and behind 78 paced relaunches the person's draft came back 18 minutes after the boot of
        # 2026-10-30 20:34. The sessions a person steered last come before it (jgwill/Miadi#1183).
        echo(f"{len(drafts)} unsent drafts from before tmux started; typed back without Enter")
        closing = [step for step in steps if step.action == "close"]
        first = [step for step in steps if leads(step)]
        firsts = {id(step) for step in first}
        rest = [step for step in steps if step.action != "close" and id(step) not in firsts]
        steps = closing + first + plan_drafts(drafts, panes) + rest
        superseded = [step for step in steps if step.reason == SUPERSEDED]
        if superseded:
            echo(f"{len(superseded)} of them are older than the newest draft at their address: skipped without "
                 "waiting, and dismissed once the newest is typed (jgwill/Miadi#1156)")
    if not steps and not boxed:
        if not dry_run:
            for entry in lead:
                tmux_show_agent(str(entry.get("pane_id") or ""))
        finished([])
        return []
    if dry_run:
        for step in steps:
            echo(json.dumps(shown(step)))
        for draft in boxed:
            echo(f"agent-draft {draft.session}:{draft.window}.{draft.pane} <draft {len(draft.text)} chars> "
                 f"for session {draft.agent_session_id or '?'}")
        return steps
    began = time.time()
    guarded_panes = {panes[key].pane_id for key in guarded if key in panes}

    def ready(pane_id: str) -> bool | None:
        if not catch_up and pane_id not in guarded_panes:
            return None
        return pane_command(pane_id) in SHELLS and wait_for_prompt(pane_id, timeout=0) is True

    done = run_steps(steps, state_dir, store, started, pace=pace, memory_floor=memory_floor, echo=echo,
                     boxed=boxed, relaunch_prompt=ready if catch_up or guarded_panes else None,
                     idle_delay=0.0 if catch_up else idle_delay, back_already=lead_ids)
    for step in done:
        # A silent relaunch told the session nothing: its marker stays, for a restore that wakes it.
        if step.briefing and not step.held and (step.done.startswith("relaunched")
                                                or step.done == "typed: memory floor") and step.session_id in works:
            mark_briefed(works[step.session_id])
    try:
        watch_for_limit(done, began, echo=echo)
    except (OSError, sqlite3.Error, ValueError) as error:
        echo(f"usage-limit watch not written: {error}")
    # tmux-resurrect selected each session's saved window after the lead pass had shown its agent.
    for entry in lead:
        tmux_show_agent(str(entry.get("pane_id") or ""))
    finished(done)
    return done


# The lead pass (jgwill/Miadi#1287). On 2026-12-14 tmux-resurrect made gaia's 121 sessions from 10:25:06 to
# 10:28:38 and finished at 10:30:43; only then did `tide agents restore` start any agent, so
# episode-587-mia-companion, whose pane was back at 10:25:16, waited five minutes. `tide agents restore
# --lead`, started beside resurrect, relaunches the duties, the seats a scheduled prompt waits for and the
# first wave as soon as each one's pane shows an empty shell prompt. It stops when the full restore begins.
LEAD_WAIT_SECONDS = 900.0
LEAD_POLL_SECONDS = 2.0
LEAD_LOCK_WAIT_SECONDS = 120.0


def lead_paths(state_dir: Path, started: float) -> tuple[Path, Path]:
    """The lead pass's record and its lock, for the tmux server started at ``started``."""
    folder = state_dir / "restore"
    return folder / f"lead-{int(started)}.json", folder / f"lead-{int(started)}.lock"


class _Lock:
    """An exclusive flock on ``path``, waited for at most ``wait`` seconds; ``held`` says whether it was got."""

    def __init__(self, path: Path, wait: float = LEAD_LOCK_WAIT_SECONDS,
                 sleep: Callable[[float], None] = time.sleep):
        self.path, self.wait, self.sleep, self.handle, self.held = path, wait, sleep, None, False

    def __enter__(self) -> "_Lock":
        import fcntl

        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.handle = self.path.open("a")
        end = time.monotonic() + self.wait
        while True:
            try:
                fcntl.flock(self.handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
                self.held = True
                return self
            except OSError:
                if time.monotonic() >= end:
                    return self
                self.sleep(0.2)

    def __exit__(self, *exc) -> None:
        if self.handle is not None:
            self.handle.close()  # closing releases the flock


def read_lead(state_dir: Path, started: float, *, wait: float = LEAD_LOCK_WAIT_SECONDS) -> list[dict]:
    """The agents the lead pass of this tmux server relaunched, read once it is not relaunching one.
    Each is ``{"session_id", "session", "window", "pane", "pane_id", "wave"}``."""
    record, lock = lead_paths(state_dir, started)
    if not record.exists() and not lock.exists():
        return []
    with _Lock(lock, wait):
        try:
            data = json.loads(record.read_text())
        except (OSError, ValueError):
            return []
    return [entry for entry in data.get("relaunched", []) if isinstance(entry, dict) and entry.get("session_id")]


def lead_ready(pane: PaneNow, idle_since: dict[str, float], now: float,
               prompt_of: Callable[[str], bool | None] = lambda pane_id: wait_for_prompt(pane_id, timeout=0),
               waiting_of: Callable[[int], bool] = shell_waiting) -> bool:
    """A pane the lead pass can type into: its login shell waits at its prompt (``shell_waiting``) for
    SHELL_SETTLE_SECONDS, and the prompt holds no text. A restored pane first runs ``cat`` of the screen
    tmux saved, then its login shell, whose startup ran for minutes at boot on 2026-12-14; the screen
    alone cannot tell it, since the saved screen can end with an old prompt (jgwill/Miadi#1299).
    ``idle_since`` keeps, per pane, when its shell was first seen waiting."""
    if pane.command not in SHELLS or pane.command == "sh" or not waiting_of(pane.pane_pid):
        idle_since.pop(pane.pane_id, None)  # sh: resurrect's ``cat ...; exec bash``
        return False
    if now - idle_since.setdefault(pane.pane_id, now) < SHELL_SETTLE_SECONDS:
        return False
    return prompt_of(pane.pane_id) is not False  # False: someone's text at the prompt


def restore_lead(
    state_dir: Path,
    index_path: Path,
    launchers_loader: Callable[[], list[Launcher]],
    *,
    dry_run: bool = False,
    max_server_age: float = DEFAULT_MAX_SERVER_AGE_SECONDS,
    pace: float = DEFAULT_PACE_SECONDS,
    memory_floor: int = DEFAULT_MEMORY_FLOOR_BYTES,
    first_wave: int = DEFAULT_FIRST_WAVE,
    steered_within: float = DEFAULT_STEERED_WITHIN_SECONDS,
    steers_of: Callable[[float], dict[str, Steer]] = last_steers,
    duties: list[Duty] | None = None,
    scheduled_of: Callable[[], dict[str, float]] = scheduled_prompts,
    scheduled_within: float = DEFAULT_SCHEDULED_WITHIN_SECONDS,
    wait: float = LEAD_WAIT_SECONDS,
    poll: float = LEAD_POLL_SECONDS,
    panes_of: Callable[[], dict[Address, PaneNow]] = current_panes,
    ready: Callable[[PaneNow, dict[str, float], float], bool] = lead_ready,
    run: Callable[..., list[RestoreStep]] = execute,
    available: Callable[[], int] = memory_available,
    server: Callable[[], tuple[str, float]] = tmux_server,
    type_boxes: Callable[..., list[RestoreStep]] | None = None,
    sleep: Callable[[float], None] = time.sleep,
    clock: Callable[[], float] = time.monotonic,
    echo: Callable[[str], None] = print,
) -> list[RestoreStep]:
    """Relaunch the agents that lead a restore while tmux-resurrect still makes the other sessions: the
    standing duties, the seats a scheduled prompt waits for and the first wave, each as soon as its pane
    is back and its shell waits at an empty prompt, the duties first. It never creates a session or a
    window and closes nothing. The words a person had left unsent in the input box of one of these agents
    are typed back as soon as it shows its box: on 2026-12-15 that waited for the end of the full restore,
    13 minutes after the agent was back, when its person was already writing in the box. It types no other
    draft. Only an agent seen running in its pane is recorded as
    relaunched (jgwill/Miadi#1299). It stops when they are all back, when ``tide agents restore`` begins
    (its marker), or after ``wait`` seconds; that restore brings back the rest, those of the lead whose pane
    never came back and those whose agent did not start. Runs once per tmux server start."""
    _, started = server()
    age = max(0.0, time.time() - started - seconds_asleep())
    marker = state_dir / "restore" / f"agents-{int(started)}.done"
    record_path, lock_path = lead_paths(state_dir, started)
    if not dry_run:
        if age > max_server_age:
            echo(f"lead pass: tmux started {int(age)} s ago; nothing to lead")
            return []
        if marker.exists():
            echo("lead pass: the restore of this tmux server has begun; nothing to lead")
            return []
        if not claim(state_dir / "restore" / f"lead-{int(started)}.claimed"):
            echo("lead pass: already run for this tmux server")
            return []
    snapshot = snapshot_before(index_path, started)
    if snapshot is None or not any(isinstance(t.get("agent"), dict) for t in snapshot.get("terminals", [])):
        echo("lead pass: no tide snapshot with agents from before tmux started")
        return []
    steps = [step for step in plan(snapshot, {}, launchers_loader()) if step.action == "relaunch"]
    cut = _iso_epoch(snapshot.get("timestamp")) or started
    mark_duties(steps, enabled_here(DutyStore(state_dir).read() if duties is None else duties))
    mark_scheduled(steps, scheduled_of(), cut, within=scheduled_within)
    mark_steered(steps, steers_of(started), cut, within=steered_within, limit=first_wave)
    lead = [step for step in steps if leads(step)]
    if not lead:
        echo("lead pass: no duty, scheduled prompt or recent steer leads this restore")
        return []
    works = interrupted(started)
    lead = steered_first(brief(lead, works, background_of=lambda path, step: background_at_cut(path, step, started)))
    echo(f"lead pass: {len(lead)} come back as soon as their pane is back, before tmux finishes its restore: "
         + ", ".join(f"{step.session}:{step.window}.{step.pane}" for step in lead))
    if dry_run:
        for step in lead:
            echo(json.dumps(shown(step)))
        return lead
    record = recorder(state_dir, echo)
    state = {"server_started": started, "begun_at": time.time(), "finished_at": None, "relaunched": []}
    with _Lock(lock_path):
        write_restore_state(record_path, state)
    waiting_for = list(lead)
    idle_since: dict[str, float] = {}
    done: list[RestoreStep] = []
    unstarted: list[RestoreStep] = []
    began, last_start = time.time(), None
    end = clock() + wait
    type_boxes = type_boxes or restore_agent_drafts
    store = DraftStore(state_dir)
    leading = {step.session_id for step in lead}
    boxed = [draft for draft in waiting(store, started) if draft.kind == "agent"
             and draft.agent_session_id in leading]

    def boxes_due() -> list[Draft]:
        """The unsent words of the agents relaunched so far, while one may still be drawing its box."""
        back = {step.session_id for step in done}
        recent = last_start is not None and clock() - last_start < FIRST_WAVE_BOX_WAIT
        return [draft for draft in boxed if draft.agent_session_id in back] if recent else []

    while (waiting_for or boxes_due()) and clock() < end:
        with _Lock(lock_path) as lock:
            if not lock.held or marker.exists():
                break
            try:
                panes = panes_of()
            except (OSError, RuntimeError, subprocess.SubprocessError):
                panes = {}
            now = clock()
            for step in list(waiting_for):
                pane = panes.get((step.session, step.window, step.pane))
                if pane is None:
                    continue
                if not ready(pane, idle_since, now):
                    continue
                if last_start is not None and now - last_start < pace:
                    break  # paced like every restore; the next poll takes it
                if available() < memory_floor:
                    continue  # the full restore types it at the floor and starts it when memory allows
                step.pane_id, step.create = pane.pane_id, ""
                run([step], pace=pace, memory_floor=memory_floor, available=available, record=record,
                    mark_typed=tmux_mark_typed, show=tmux_show_agent, sleep=sleep, settle=0.0,
                    shell_waits=pane_shell_waiting)
                waiting_for.remove(step)
                if step.done.startswith("failed:"):
                    unstarted.append(step)  # not in the lead's record: the full restore takes it
                    last_start = clock()
                elif step.done.startswith("relaunched") or step.done == "typed: memory floor":
                    last_start = clock()
                    done.append(step)
                    state["relaunched"].append({"session_id": step.session_id, "session": step.session,
                                                "window": step.window, "pane": step.pane,
                                                "pane_id": step.pane_id, "wave": step.wave})
                    write_restore_state(record_path, state)
            due = boxes_due()
            if due:
                typed = [step for step in type_boxes(store, started, due, wait=0.0, trust=accept_trust)
                         if not step.done.startswith(AGENT_NOT_BACK)]
                for step in typed:
                    record(step)
                settled = {step.session_id for step in typed}
                boxed = [draft for draft in boxed if draft.id not in settled]
        if waiting_for or boxes_due():
            sleep(poll)
    for step in done:
        if step.briefing and not step.held and step.session_id in works:
            mark_briefed(works[step.session_id])
    try:
        watch_for_limit(done, began, echo=echo)
    except (OSError, sqlite3.Error, ValueError) as error:
        echo(f"usage-limit watch not written: {error}")
    with _Lock(lock_path):
        write_restore_state(record_path, {**state, "finished_at": time.time()})
    left = ", ".join(step.session for step in waiting_for + unstarted)
    echo(f"lead pass: {len(done)} relaunched" + (f"; left to the restore: {left}" if left else ""))
    return done


LIMIT_WATCH_SECONDS = 12 * 3600.0


LIMIT_WATCH_SECONDS = 12 * 3600.0


def limit_watches(done: list[RestoreStep], since: float) -> list[dict]:
    """One usage-limit watch for each seat the restore relaunched with its briefing as first prompt
    (jgwill/Miadi#1207, phase 2). A restore that starts many seats at once can meet the account's usage
    limit: a seat started then opens Claude Code's usage-limit dialog and never continues by itself. The
    watch (``scheduled_prompt.prepare_continue``) tells such a seat once, after the reset, to continue;
    it ends without typing when the seat replied. A silent relaunch (held, or waiting for a take) is not
    watched: nothing is sent to it, and a take wakes a companion through the capture service."""
    from tide_runtime.interrupted import transcript_of
    from tide_runtime.scheduled_prompt import continue_text

    watches = []
    for step in done:
        if (step.kind != "claude" or not step.session_id or not step.briefing or step.held
                or step.briefing.startswith("/plan") or not step.done.startswith("relaunched")):
            continue
        watches.append({
            "target": {"session": step.session, "agent": "claude", "session_id": step.session_id,
                       "pane": step.pane_id},
            "text": continue_text(step.briefing),
            "transcript": str(transcript_of(step.session_id, step.cwd)),
            "since": since,
            "expires": since + LIMIT_WATCH_SECONDS,
        })
    return watches


def watch_for_limit(done: list[RestoreStep], since: float, *, echo: Callable[[str], None] = print,
                    add: Callable[[dict], object] | None = None) -> int:
    """Save ``limit_watches`` in tide's schedule, which the daemon works through."""
    watches = limit_watches(done, since)
    if not watches:
        return 0
    if add is None:
        from tide_runtime.schedule import Schedule

        queue = Schedule()

        def add(payload: dict) -> object:
            return queue.add("continue_after_limit", payload, since + 30)
    for payload in watches:
        add(payload)
    echo(f"{len(watches)} briefed seats are watched for the usage limit: one the limit stops after the restore "
         "is told once to continue when it resets (`tide schedule list`)")
    return len(watches)


def accept_trust() -> object:
    """The prompts that hold a relaunched agent before its input box: "Resume this conversation?", and the
    trust prompts its own command line answers (jgwill/Miadi#1285)."""
    from tide_runtime.agent_return import accept_resume_dialogs, accept_trust_prompts

    return accept_resume_dialogs() + accept_trust_prompts()


def recorder(state_dir: Path, echo: Callable[[str], None] = print) -> Callable[[RestoreStep], None]:
    """Write each step carried out to a log beside the others (``agents-<time>.jsonl``, which
    ``relaunched_since`` and ``tide agents duty list`` read), note a briefing sent, and say it."""
    log_dir = state_dir / "restore"
    log_dir.mkdir(parents=True, exist_ok=True)
    log_path = log_dir / f"agents-{datetime.now().strftime('%y%m%d-%H%M%S')}.jsonl"

    def record(step: RestoreStep) -> None:
        data = shown(step)
        line = json.dumps({"at": datetime.now(timezone.utc).isoformat(), **data})
        with log_path.open("a") as handle:
            handle.write(line + "\n")
        if step.briefing and step.done.startswith("relaunched"):
            record_briefing(step.session_id, f"{step.session}:{step.window}.{step.pane}", at=time.time())
        steered = (f"steered {_clock(step.steered_at)} via {step.steer_source}" if step.steered_at else "")
        label = ", ".join(part for part in (f"duty {step.duty}" if step.duty else "",
                                            "first wave" if step.wave == "first" else "",
                                            f"prompt due {_clock(step.scheduled_at)}"
                                            if step.wave == SCHEDULED else "",
                                            "silent" if step.held else "", steered) if part)
        echo(f"{step.done:<22} {step.session}:{step.window}.{step.pane}  {f'[{label}] ' if label else ''}"
             f"{data['command'] or step.reason}")

    return record


def run_steps(
    steps: list[RestoreStep],
    state_dir: Path,
    store: DraftStore,
    started: float,
    *,
    pace: float = DEFAULT_PACE_SECONDS,
    memory_floor: int = DEFAULT_MEMORY_FLOOR_BYTES,
    echo: Callable[[str], None] = print,
    boxed: list[Draft] | None = None,
    box_wait: float = 120.0,
    relaunch_prompt: Callable[[str], bool | None] | None = None,
    idle_delay: float = 0.0,
    back_already: set[str] | None = None,
    sleep: Callable[[float], None] = time.sleep,
    run_part: Callable[..., list[RestoreStep]] | None = None,
) -> list[RestoreStep]:
    """Carry out ``steps`` with a log beside the others, then move typed drafts onto their new panes,
    then type each agent's draft back into its input box once that agent runs again.

    After the first wave, the agents that were working at the cut start before the idle ones, and the
    idle ones wait ``idle_delay`` seconds once one that was working started (jgwill/Miadi#1285).

    The first wave runs on its own: its agents' drafts are typed back as soon as they show their input
    box, before the rest of the restore begins (jgwill/Miadi#1183). So are those of ``back_already``, the
    agents the lead pass brought back."""
    from tide_runtime.draft_whole import place, prompt_empty

    record = recorder(state_dir, echo)
    claimed: dict[str, tuple[float, str]] = {}

    def hold(step: RestoreStep) -> None:
        # claim_draft, not this module's claim(marker): the same name once hid it, and the restore of
        # 2026-10-31 07:27 stopped at the first draft with "claim() takes 1 positional argument".
        before = claim_draft(store, step.session_id, step.pane_id, started)
        if before:
            claimed[step.session_id] = before
        if step.draft_session_id:
            try:
                put_back_session_id(step.pane_id, step.draft_session_id)
            except (OSError, RuntimeError, subprocess.SubprocessError):
                pass  # mct new then starts the agent with an id of its own

    split = max((i for i, step in enumerate(steps) if leads(step)), default=-1) + 1
    head, tail = steps[:split], steps[split:]
    wave_ids = {step.session_id for step in head if leads(step)} | (back_already or set())
    boxed = boxed or []
    boxed_first = [draft for draft in boxed if draft.agent_session_id in wave_ids]
    boxed = [draft for draft in boxed if draft.agent_session_id not in wave_ids]

    def run(part: list[RestoreStep]) -> list[RestoreStep]:
        if not part:
            return []
        if run_part is not None:
            return run_part(part)
        return execute(part, pace=pace, memory_floor=memory_floor, record=record, before_typing=hold,
                       mark_typed=tmux_mark_typed, paste=lambda pane_id, text: place(store, pane_id, text),
                       prompt_ready=lambda pane_id: prompt_empty(store, pane_id), relaunch_prompt=relaunch_prompt,
                       show=tmux_show_agent, shell_waits=pane_shell_waiting)

    idle = [step for step in tail if step.action in ("relaunch", "type") and not working(step)]
    idle_ids = {id(step) for step in idle}
    tail = [step for step in tail if id(step) not in idle_ids]
    done = run(head)
    if boxed_first:
        boxes = restore_agent_drafts(store, started, boxed_first, wait=min(box_wait, FIRST_WAVE_BOX_WAIT),
                                     record=record, trust=accept_trust)
        late = {step.session_id for step in boxes if step.done.startswith(AGENT_NOT_BACK)}
        boxed += [draft for draft in boxed_first if draft.id in late]  # tried again at the end
        done += [step for step in boxes if step.session_id not in late]
    done += run(tail)
    worked = [step for step in done if working(step) and step.done.startswith("relaunched")]
    if idle and worked and idle_delay > 0:
        echo(f"{len(idle)} agents idle at the cut wait {idle_delay:g} s, so the {len(worked)} that were working "
             "finish their turn first (MIADI_TIDE_IDLE_DELAY_SECONDS)")
        sleep(idle_delay)
    done += run(idle)
    for step in done:
        if step.kind == "draft" and step.session_id in claimed and not step.done.startswith("typed: draft"):
            release(store, step.session_id, claimed[step.session_id])
    for step in superseded_typed(done):
        try:
            dismiss_draft(store, step.session_id, "a newer draft for this pane was typed back (jgwill/Miadi#1156)")
        except LookupError:
            pass
    typed = []
    for step in done:
        if step.kind == "draft" and step.done.startswith("typed: draft"):
            try:
                session, window, pane = pane_address(step.pane_id)
            except (OSError, RuntimeError, ValueError, subprocess.SubprocessError):
                session, window, pane = step.session, step.window, step.pane
            typed.append((step.session_id, step.pane_id, session, window, pane))
    if typed:
        mark_restored(store, typed, started)
    if boxed:
        done += restore_agent_drafts(store, started, boxed, wait=box_wait, record=record, trust=accept_trust)
    return done


def agents_now(started: float, *, commands: set[str] | None = AGENT_BOXES) -> list[tuple[PaneNow, str]]:
    """Find running agent session ids. Draft recovery defaults to providers with readable input boxes."""
    from tide_runtime.pane_agents import PaneAgentResolver

    socket_path, _ = tmux_server()
    resolver = PaneAgentResolver(socket_path, started)
    found = []
    for pane in current_panes().values():
        if commands is not None and pane.command not in commands:
            continue
        agent = resolver.agent_for(pane.pane_pid, pane.session, pane.window, pane.pane)
        if isinstance(agent, dict) and agent.get("state") == "running" and agent.get("session_id"):
            found.append((pane, str(agent["session_id"])))
    return found


BOX_PIECE = 120  # characters typed at once into an agent's input box
BOX_PIECE_GAP = 0.03
BOX_TYPED_MAX = 20_000  # characters: a longer text would take more than seconds to type, and is pasted


def type_into_box(pane_id: str, text: str, *, send: Callable[..., object] = _tmux,
                  sleep: Callable[[float], None] = time.sleep) -> None:
    """Type words into an agent's input box as a person does, never with Enter: in short pieces, with
    Ctrl-J for a newline, which adds a line to the box and sends nothing.

    Pasted, or typed at once, more than about 800 characters or a few lines show in Claude Code's box as
    "[Pasted text #1 +3 lines]": the person cannot go on from their words there, and tide cannot read
    them for the next restore (measured on Claude Code 2.1.347, 2026-12-15). Past BOX_TYPED_MAX it is pasted
    all the same: folded on the screen, whole in the box."""
    if len(text) > BOX_TYPED_MAX:
        buffer = f"tide-box-{pane_id.lstrip('%')}"
        for at in range(0, len(text), BOX_PIECE * 100):  # a command line holds so much
            piece = text[at:at + BOX_PIECE * 100]
            send("set-buffer", *(("-a",) if at else ()), "-b", buffer, "--", piece)
        send("paste-buffer", "-p", "-d", "-r", "-b", buffer, "-t", pane_id)
        return
    for number, line in enumerate(text.split("\n")):
        if number:
            send("send-keys", "-t", pane_id, "C-j")
            sleep(BOX_PIECE_GAP)
        for at in range(0, len(line), BOX_PIECE):
            piece = line[at:at + BOX_PIECE]
            if piece.endswith(";"):
                piece = piece[:-1] + "\\;"  # tmux reads a last ";" as the end of its command
            send("send-keys", "-t", pane_id, "-l", "--", piece)
            sleep(BOX_PIECE_GAP)


def paste_image(pane_id: str, path: Path, *, send: Callable[..., object] = _tmux,
                read_box: Callable[[str], str | None] = read_agent_box,
                sleep: Callable[[float], None] = time.sleep) -> None:
    """Paste a picture into an agent's input box, by its path: Claude Code reads the file and shows
    "[Image #1]". Wait until it does, so the words after it come after it."""
    def shown() -> int:
        return len(IMAGE.findall(read_box(pane_id) or ""))

    before, buffer = shown(), f"tide-image-{pane_id.lstrip('%')}"
    send("set-buffer", "-b", buffer, "--", str(path))
    send("paste-buffer", "-p", "-d", "-b", buffer, "-t", pane_id)
    for _ in range(40):
        sleep(0.25)
        if shown() > before:
            return


def type_with_images(pane_id: str, text: str, images: dict[str, Path],
                     type_text: Callable[[str, str], None] = type_into_box,
                     paste: Callable[[str, Path], None] = paste_image) -> None:
    """Type words back with the pictures that were among them, each pasted where its "[Image #1]" stood.
    Typed as letters, "[Image #1]" would look like a picture and hold none: a picture tide has no copy
    of says so."""
    for at, part in enumerate(IMAGE.split(text)):  # words, a picture's number, words, ...
        if at % 2 and part in images:
            paste(pane_id, images[part])
        elif at % 2:
            type_text(pane_id, f"[Image #{part}: lost at the restart]")
        elif part:
            type_text(pane_id, part)


def box_words(pane_id: str, command: str) -> str | None:
    """What the input box of the agent in a pane holds: "" when empty, None when it shows no box."""
    return codex_box.words(pane_id) if command == codex_box.COMMAND else read_agent_box(pane_id)


def start_agent(draft: Draft, store: DraftStore) -> str | None:
    """Start again, in its own pane, an agent that had no prompt yet when the machine went down: it left no
    session to resume, and its unsent words have no other box to go to. Returns the pane, or None when something
    else runs there or its prompt holds words."""
    from tide_runtime.draft_whole import prompt_empty

    pane = current_panes().get((draft.session, draft.window, draft.pane))
    if pane is None or pane.command not in SHELLS or not pane_shell_waiting(pane.pane_id) \
            or memory_available() < DEFAULT_MEMORY_FLOOR_BYTES or prompt_empty(store, pane.pane_id, timeout=5.0) is not True:
        return None
    tmux_send(pane.pane_id, draft.start, True)
    return pane.pane_id


def restore_agent_drafts(
    store: DraftStore,
    started: float,
    drafts: list[Draft],
    *,
    wait: float = 120.0,
    record: Callable[[RestoreStep], None] = lambda step: None,
    agents: Callable[[float], list[tuple[PaneNow, str]]] = agents_now,
    read_box: Callable[[str], str | None] | None = None,
    type_text: Callable[[str, str], None] = type_into_box,
    paste: Callable[[str, Path], None] = paste_image,
    sleep: Callable[[float], None] = time.sleep,
    clock: Callable[[], float] = time.monotonic,
    trust: Callable[[], object] = lambda: None,
    type_codex: Callable[[str, str, dict[str, Path]], None] = codex_box.type_back,
    arrived: Callable[[str, str], bool] = codex_box.arrived,
    start: Callable[[Draft, DraftStore], str | None] = start_agent,
    panes: Callable[[], dict] = current_panes,
) -> list[RestoreStep]:
    """Type each agent draft back into its agent's empty input box, once that agent runs again.
    While it waits it answers the trust prompts the agents' own command lines already answered
    (``agent_return.accept_trust_prompts``, jgwill/Miadi#1285).

    An agent that does not come back within ``wait``, and a box that already holds words, are left
    as they are: the draft waits, and ``give_back`` types it once that agent runs with an empty box."""
    steps = {draft.id: RestoreStep(action="agent-draft", session=draft.session, window=draft.window,
                                   pane=draft.pane, session_id=draft.id, name=draft.box, state=draft.state,
                                   command=draft.text, kind="draft", draft_session_id=draft.agent_session_id)
             for draft in drafts}
    pending = [draft for draft in drafts if draft.agent_session_id]
    begun: dict[str, str] = {}  # drafts whose agent has no session: the pane it was started again in
    for draft in drafts:
        if draft.agent_session_id:
            continue
        try:
            pane_id = start(draft, store) if draft.start else None
        except (OSError, RuntimeError, subprocess.SubprocessError):
            pane_id = None
        if pane_id is None:
            steps[draft.id].done = "skipped: no agent session is known for it"
        else:
            begun[draft.id] = pane_id
            pending.append(draft)
    end = clock() + wait
    rounds = 0
    while pending:
        last = clock() >= end
        if rounds % 3 == 0:
            try:
                trust()
            except (OSError, RuntimeError, subprocess.SubprocessError):
                pass
        rounds += 1
        try:
            running = {sid: pane for pane, sid in agents(started)}
            by_pane = {pane.pane_id: pane for pane in panes().values() if pane.command in AGENT_BOXES} if begun else {}
        except (OSError, RuntimeError, subprocess.SubprocessError):
            running, by_pane = {}, {}
        for draft in list(pending):
            pane = by_pane.get(begun[draft.id]) if draft.id in begun else running.get(draft.agent_session_id)
            if pane is None:
                continue
            try:
                box = read_box(pane.pane_id) if read_box else box_words(pane.pane_id, pane.command)
            except (OSError, RuntimeError, subprocess.SubprocessError):
                box = None
            if box is None:
                continue  # the agent is still drawing its screen
            there = same_words(box, draft.text)
            if there and not last:
                continue  # the draft's own words, with nobody yet to type them: the screen tmux saved
            step = steps[draft.id]
            step.session, step.window, step.pane, step.pane_id = pane.session, pane.window, pane.pane, pane.pane_id
            pending.remove(draft)
            if there:
                mark_restored(store, [(draft.id, pane.pane_id, pane.session, pane.window, pane.pane)], started)
                step.done = "there: its input box holds these words"
                continue
            if box:
                step.done = "skipped: its input box already holds words"
                continue
            before = claim_draft(store, draft.id, pane.pane_id, started)
            whole = True
            try:
                if pane.command == codex_box.COMMAND:
                    type_codex(pane.pane_id, draft.text, kept_images(store, draft))
                    whole = arrived(pane.pane_id, draft.text)
                else:
                    type_with_images(pane.pane_id, draft.text, kept_images(store, draft), type_text, paste)
            except (OSError, RuntimeError, subprocess.SubprocessError) as error:
                if before:
                    release(store, draft.id, before)
                step.done = f"failed: {error}"
                continue
            mark_restored(store, [(draft.id, pane.pane_id, pane.session, pane.window, pane.pane)], started)
            step.done = "typed: agent draft" + ("" if whole else ", not seen whole in its box")
        if not pending or last:
            break
        sleep(2.0)
    for draft in pending:
        steps[draft.id].done = AGENT_NOT_BACK
    for step in steps.values():
        record(step)
    return list(steps.values())


def retype_lost(store: DraftStore, started: float, *, now: float | None = None, **kw: object) -> list[RestoreStep]:
    """Type back, once, the words a restored box lost with nobody at its keys (``pane_drafts.LOST``,
    jgwill/Miadi#1300). One look: an agent not ready, or a box that holds words, is left for the next."""
    now = time.time() if now is None else now
    lost = [draft for draft in store.read() if draft.box and draft.state == "parked" and draft.reason == LOST
            and draft.server_started == started and now - draft.lost_at >= RETYPE_AFTER_SECONDS]
    return restore_agent_drafts(store, started, lost, wait=0.0, **kw) if lost else []  # type: ignore[arg-type]


GIVE_BACK_LOOK_SECONDS = 60.0  # between two looks at which session runs in which pane
GIVE_BACK_QUIET_SECONDS = 10.0  # nobody pressed a key there for this long


def give_back(store: DraftStore, started: float, looked: dict, *, now: float | None = None,
              over: Callable[[Path, float], bool] | None = None, panes: Callable[[], dict] = current_panes,
              agents: Callable[[float], list[tuple[PaneNow, str]]] = agents_now,
              read_box: Callable[[str], str | None] | None = None,
              pressed: Callable[[str, float], bool] = key_pressed,
              sent: Callable[[Draft], bool] = was_sent, **kw: object) -> list[RestoreStep]:
    """Type back the unsent words of an agent that returned after the restore: one kept down because nobody
    had written to it for a week, one slower than the restore waited, one resumed by hand. The restore typed
    into the agents it found, and nothing looked again: words waited in the store beside the running agent, and
    expired after a week (draft:a9ea038c927a at the restart of 2026-12-22 05:19, jgwill/Miadi#1300).

    Once for each draft, into an empty box, with nobody at its keys. Words the person wrote again and sent
    meanwhile are not typed: the draft is dismissed. ``looked`` remembers between two calls which session runs
    where, so a look costs one list of panes."""
    now = time.time() if now is None else now
    held = {draft.agent_session_id: draft for draft in sorted(waiting(store, started), key=lambda d: d.changed_at)
            if draft.box and draft.agent_session_id and draft.server_started < started}
    if not held:
        return []
    if over is None:
        from tide_runtime.agent_return import boot_restore_over as over
    if not over(store.root.parent, started):
        return []
    seen = frozenset((pane.pane_id, pane.pane_pid, pane.command) for pane in panes().values() if pane.command in AGENT_BOXES)
    if looked.get("seen") != seen or now - looked.get("at", 0.0) >= GIVE_BACK_LOOK_SECONDS:
        looked.update(seen=seen, at=now, agents=agents(started))
    ready = []
    for pane, sid in looked["agents"]:
        if sid not in held or held[sid] in ready:
            continue
        if sent(held[sid]):
            dismiss_draft(store, held[sid].id, "the same words were sent in its session since the restart")
            continue
        box = read_box(pane.pane_id) if read_box else box_words(pane.pane_id, pane.command)
        if box is not None and (not box or same_words(box, held[sid].text)) and not pressed(pane.pane_id, now - GIVE_BACK_QUIET_SECONDS):
            ready.append(held[sid])
    return restore_agent_drafts(store, started, ready, wait=0.0, agents=agents, read_box=read_box,
                                panes=panes, **kw) if ready else []  # type: ignore[arg-type]


def pane_address(pane_id: str) -> tuple[str, int, int]:
    session, window, pane = _tmux("display-message", "-p", "-t", pane_id,
                                  "#{session_name}\t#{window_index}\t#{pane_index}").rstrip("\n").split("\t")
    return session, int(window), int(pane)


def mend_drafts(store: DraftStore, started: float, echo: Callable[[str], None]) -> None:
    """``draft_whole.mend`` before drafts are typed back. A failure there never stops a restore."""
    from tide_runtime.draft_whole import mend

    try:
        changed = mend(store, started)
    except (OSError, ValueError) as error:
        echo(f"drafts not mended: {error}")
        return
    if changed:
        echo(f"{len(changed)} drafts had been read from a screen that held their line twice; one copy kept: "
             + ", ".join(changed))


def restore_drafts(state_dir: Path, *, dry_run: bool = False,
                   echo: Callable[[str], None] = print) -> list[RestoreStep]:
    """``tide drafts restore``: the drafts part alone, for when the restore after a start did not run."""
    _, started = tmux_server()
    store = DraftStore(state_dir)
    if not dry_run:
        mend_drafts(store, started, echo)
    drafts = waiting(store, started)
    if not drafts:
        echo("no unsent draft from before this tmux server started")
        return []
    boxed = [draft for draft in drafts if draft.kind == "agent"]
    steps = plan_drafts([draft for draft in drafts if draft.kind != "agent"], current_panes())
    if dry_run:
        for step in steps:
            echo(json.dumps(shown(step)))
        for draft in boxed:
            echo(f"agent-draft {draft.session}:{draft.window}.{draft.pane} <draft {len(draft.text)} chars> "
                 f"for session {draft.agent_session_id or '?'}")
        return steps
    return run_steps(steps, state_dir, store, started, echo=echo, boxed=boxed, box_wait=5.0)
