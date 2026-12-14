# Ref: jgwill/Miadi#691
"""Which agent runs, or ran, in each tmux pane.

Two sources, in this order:

1. The pane's process tree. Claude Code keeps ``~/.claude/sessions/<pid>.json`` for each
   running process: session id, name, status. The pane's own process or its nearest
   descendant with such a file is the running agent. The file is internal to Claude Code
   (seen in 2.1.283), so every field is read defensively.
2. The binding lines the capture hooks write (jgwill/binscripts#158):
   ``<sessiondata>/data/terminal_bindings.jsonl``, one line per session start, end and
   rename, with the tmux ``session:window.pane``. The last line for a pane on this tmux
   server since it started says what the pane holds when Claude Code does not register it.
   Its ``pid`` still running the agent's program in the pane means the agent is running:
   this is how agents other than claude (hermes, pi) are seen. Otherwise ``session.end``
   means the agent exited, and anything else means it was lost.
3. A command line in the pane that names its session (``hermes --resume <id>``,
   ``pi --session <id>``): a resumed hermes writes no binding line until its first turn.
   A new ``codex``, whose command line names no session, runs with no session id until its
   first prompt writes one (jgwill/Miadi#1194).
4. The note a restore leaves on a pane whose agent was not running (the pane option
   ``@miadi-resume``), so an exited agent stays known across restores until it is resumed.

The result is a plain dict so it travels in snapshots unchanged:
``{kind, state, session_id, name, argv, launch_alias, cwd, ...}`` with ``state`` one of
``running``, ``exited`` or ``lost``.
"""

from __future__ import annotations

from datetime import datetime
import json
import os
from pathlib import Path
import subprocess

from tide_runtime.account import account_from_record, local_account
from tide_runtime.launchers import CODE_MODE_ENV, RESUME_RULES

CLAUDE_SESSIONS_DIR = Path.home() / ".claude" / "sessions"
_BINDINGS_TAIL_BYTES = 4 * 1024 * 1024
_MAX_DEPTH = 6


def sessiondata_root() -> Path:
    """The capture root, resolved in the same order as the hooks' ``lib.sh``."""
    for name in ("CLAUDE_SESSIONDATA_ROOT", "MIADI_SESSION_DIR", "MIADI_SESSIONDATA_ROOT", "SESSION_DATA_ROOT"):
        value = os.environ.get(name)
        if value:
            return Path(value)
    return Path("/src/_sessiondata")


def bindings_path() -> Path:
    return sessiondata_root() / "data" / "terminal_bindings.jsonl"


def process_children(proc: Path = Path("/proc")) -> dict[int, list[int]]:
    """Map each pid to its children, read once from ``/proc``."""
    children: dict[int, list[int]] = {}
    try:
        entries = list(proc.iterdir())
    except OSError:
        return children
    for entry in entries:
        if not entry.name.isdigit():
            continue
        try:
            stat = (entry / "stat").read_text()
            # The command name may hold spaces and parentheses; the fields after its
            # closing parenthesis are "state ppid ...".
            ppid = int(stat[stat.rindex(")") + 2:].split()[1])
        except (OSError, ValueError, IndexError):
            continue
        children.setdefault(ppid, []).append(int(entry.name))
    return children


def find_agent_pid(
    pane_pid: int,
    children: dict[int, list[int]],
    sessions_dir: Path = CLAUDE_SESSIONS_DIR,
) -> int | None:
    """The pane's own process, or its nearest descendant, that Claude Code registered."""
    if pane_pid <= 0:
        return None
    if (sessions_dir / f"{pane_pid}.json").is_file():
        return pane_pid
    frontier = [pane_pid]
    for _ in range(_MAX_DEPTH):
        following: list[int] = []
        for pid in frontier:
            for child in sorted(children.get(pid, [])):
                if (sessions_dir / f"{child}.json").is_file():
                    return child
                following.append(child)
        if not following:
            return None
        frontier = following
    return None


def in_pane(pid: int, pane_pid: int, children: dict[int, list[int]]) -> bool:
    """Whether ``pid`` is the pane's own process or a descendant, as deep as agents are looked for."""
    frontier = [pane_pid]
    for _ in range(_MAX_DEPTH + 1):
        if pid in frontier:
            return True
        frontier = [child for parent in frontier for child in children.get(parent, [])]
        if not frontier:
            return False
    return False


def runs_program(pid: int, program: str, proc: Path = Path("/proc")) -> bool:
    """Whether ``pid`` runs ``program``: by its process name, as the program an interpreter
    runs (``python3 .../bin/hermes``), or through the entry module its resume rule names
    (``python3 -I -c <script importing hermes_cli.main>``). A pid reused by another program does not."""
    try:
        stat = (proc / str(pid) / "stat").read_text()
    except OSError:
        return False
    if stat[stat.find("(") + 1:stat.rfind(")")] == program:
        return True
    full = _cmdline(pid, proc)
    for index, arg in enumerate(full[:4]):
        if index and arg.startswith("-"):
            continue
        if Path(arg).name == program:
            return True
        if index:
            break
    rule = next((rule for rule in RESUME_RULES.values() if rule.program == program), None)
    if rule is None or not rule.entry_modules or rule.program_start(full[:4]) is None:
        return False
    # Through an entry module only a session its rule resumes counts: ``python -m hermes_cli.main
    # gateway`` is the gateway service, not a conversation in a pane.
    return rule.resume(full, "-") is not None


def _read_json(path: Path) -> dict | None:
    try:
        data = json.loads(path.read_text())
    except (OSError, ValueError):
        return None
    return data if isinstance(data, dict) else None


def _cmdline(pid: int, proc: Path) -> list[str]:
    try:
        raw = (proc / str(pid) / "cmdline").read_bytes()
    except OSError:
        return []
    return [part.decode(errors="replace") for part in raw.split(b"\0") if part]


def _environ_value(pid: int, name: str, proc: Path) -> str:
    try:
        raw = (proc / str(pid) / "environ").read_bytes()
    except OSError:
        return ""
    prefix = name.encode() + b"="
    for part in raw.split(b"\0"):
        if part.startswith(prefix):
            return part[len(prefix):].decode(errors="replace")
    return ""


def running_agent(pid: int, sessions_dir: Path = CLAUDE_SESSIONS_DIR, proc: Path = Path("/proc")) -> dict | None:
    """The running agent registered under ``pid``, or None."""
    data = _read_json(sessions_dir / f"{pid}.json")
    if not data or not data.get("sessionId"):
        return None
    return {
        "kind": "claude",
        "state": "running",
        "session_id": str(data["sessionId"]),
        "name": str(data.get("name") or ""),
        "name_source": str(data.get("nameSource") or ""),
        "status": str(data.get("status") or ""),
        "updated_at": data.get("updatedAt") or data.get("statusUpdatedAt"),
        # A shell an agent left running cannot be older than its process: the restore names what a
        # listening session started from here on (interrupted.open_background).
        "started_at": data.get("startedAt"),
        "pid": pid,
        "cwd": str(data.get("cwd") or ""),
        "argv": _cmdline(pid, proc),
        "launch_alias": _environ_value(pid, "MIADI_LAUNCH_ALIAS", proc),
        # Its resume needs the variable again, and the command line does not hold it.
        "code_mode": _environ_value(pid, CODE_MODE_ENV, proc).lower() in ("1", "true", "yes", "on"),
    }


# Claude Code writes ``~/.claude/sessions/<pid>.json`` and runs its SessionStart hook only once its
# startup prompts are answered: a resume whose ``--add-dir`` names a repository the session has not
# worked in waits at "Adding a new directory … Yes, add it" with neither. jgi's coaia session waited
# there from its 01:53 relaunch on 2026-12-14, the 03:02 snapshot named the pane with no agent, and the
# 03:03 boot did not bring it back (jgwill/Miadi#1285). Its command line still names the session.
CLAUDE_SESSION_FLAGS = frozenset({"--resume", "-r", "--session-id"})


def claude_session_of(argv: list[str]) -> str:
    """The session a claude command line opens (``--resume <id>``, ``-r <id>``, ``--session-id <id>``,
    or ``--flag=<id>``), else ``""``. ``--resume`` alone opens a picker and names none."""
    for index, arg in enumerate(argv):
        name, equals, value = arg.partition("=")
        if name not in CLAUDE_SESSION_FLAGS:
            continue
        if equals:
            return value if value and not value.startswith("-") else ""
        if index + 1 < len(argv) and argv[index + 1] and not argv[index + 1].startswith("-"):
            return argv[index + 1]
    return ""


def claude_add_dirs(argv: list[str]) -> list[str]:
    """The directories a claude command line adds with ``--add-dir`` (each value up to the next flag)."""
    found: list[str] = []
    index = 0
    while index < len(argv):
        name, equals, value = argv[index].partition("=")
        if name == "--add-dir":
            if equals:
                found.append(value)
            else:
                index += 1
                while index < len(argv) and not argv[index].startswith("-"):
                    found.append(argv[index])
                    index += 1
                continue
        index += 1
    return [path.rstrip("/") or "/" for path in found if path]


def claude_in_pane(pane_pid: int, children: dict[int, list[int]], proc: Path = Path("/proc")) -> int | None:
    """The pane's own process or its nearest descendant that runs claude, or None."""
    frontier = [pane_pid]
    for _ in range(_MAX_DEPTH + 1):
        for pid in frontier:
            if runs_program(pid, "claude", proc):
                return pid
        frontier = [child for parent in frontier for child in sorted(children.get(parent, []))]
        if not frontier:
            return None
    return None


def claude_from_command_line(pane_pid: int, children: dict[int, list[int]],
                             proc: Path = Path("/proc")) -> dict | None:
    """A claude whose command line names its session but which Claude Code has not registered yet:
    running, waiting at a startup prompt (jgwill/Miadi#1285)."""
    if pane_pid <= 0:
        return None
    pid = claude_in_pane(pane_pid, children, proc)
    if pid is None:
        return None
    argv = _cmdline(pid, proc)
    session_id = claude_session_of(argv)
    if not session_id:
        return None
    try:
        cwd = os.readlink(proc / str(pid) / "cwd")
    except OSError:
        cwd = ""
    name = ""
    for flag, value in zip(argv, argv[1:]):
        if flag in ("-n", "--name"):
            name = value
    return {
        "kind": "claude",
        "state": "running",
        "session_id": session_id,
        "name": name,
        "pid": pid,
        "cwd": cwd,
        "argv": argv,
        "launch_alias": _environ_value(pid, "MIADI_LAUNCH_ALIAS", proc),
        "code_mode": _environ_value(pid, CODE_MODE_ENV, proc).lower() in ("1", "true", "yes", "on"),
        "reason": "starting",
    }


def _epoch(timestamp: str) -> float | None:
    try:
        return datetime.fromisoformat(timestamp.replace("Z", "+00:00")).timestamp()
    except (AttributeError, ValueError):
        return None


def load_bindings(path: Path, socket_path: str, since_epoch: float, *,
                  tail_bytes: int | None = _BINDINGS_TAIL_BYTES) -> dict[tuple[str, int, int], dict]:
    """The last binding line per ``(session, window, pane)`` on one tmux server since it started."""
    latest: dict[tuple[str, int, int], dict] = {}
    try:
        size = path.stat().st_size
        with path.open("rb") as handle:
            if tail_bytes is not None and size > tail_bytes:
                handle.seek(size - tail_bytes)
                handle.readline()
            raw = handle.read()
    except OSError:
        return latest
    for line in raw.decode(errors="replace").splitlines():
        try:
            record = json.loads(line)
        except ValueError:
            continue
        tmux = record.get("tmux") if isinstance(record, dict) else None
        if not isinstance(tmux, dict):
            continue
        if socket_path and tmux.get("socket") != socket_path:
            continue
        at = _epoch(str(record.get("at") or ""))
        if at is None or at < since_epoch:
            continue
        try:
            key = (str(tmux["session"]), int(tmux["window"]), int(tmux["pane"]))
        except (KeyError, TypeError, ValueError):
            continue
        latest[key] = record
    return latest


def agent_from_binding(record: dict) -> dict:
    """What a pane held, from its last binding line, when no agent runs in it any more."""
    name = record.get("name")
    if isinstance(name, dict):
        name = name.get("name")
    account = account_from_record(record)
    return {
        **({"account": account} if account else {}),
        "kind": str(record.get("agent") or "claude"),
        "state": "exited" if record.get("event") == "session.end" else "lost",
        "session_id": str(record.get("session_id") or ""),
        "name": str(name or ""),
        "argv": list(record.get("argv") or []),
        "launch_alias": str(record.get("launch_alias") or ""),
        "cwd": str(record.get("cwd") or ""),
        "at": str(record.get("at") or ""),
        "reason": str(record.get("source") or ""),
    }


# Agents that write no session and no binding line until their first prompt: codex 0.174 writes its
# rollout and runs its SessionStart hook then (gaia, 2026-12-13, jgwill/Miadi#1194).
STARTS_UNWRITTEN = frozenset({"codex"})


def codex_status(agent: dict) -> dict:
    """A running codex agent with its turn state, ``busy`` or ``idle``, read from its rollout as
    Claude Code's own session file gives it for claude (jgwill/Miadi#1194)."""
    if agent.get("kind") != "codex" or not agent.get("session_id"):
        return agent
    from tide_runtime.codex_rollout import codex_rollout_path, codex_turn_status

    path = codex_rollout_path(str(agent["session_id"]), str(agent.get("transcript_path") or ""))
    if path is not None:
        agent.update({key: value for key, value in codex_turn_status(path).items() if value is not None})
    return agent


def agent_from_command_line(
    pane_pid: int, children: dict[int, list[int]], proc: Path = Path("/proc"), *, starting: bool = False,
) -> dict | None:
    """A running agent other than claude whose command line names its session. With ``starting``,
    an agent of ``STARTS_UNWRITTEN`` whose command line names none: a session it has not written
    yet, ``session_id`` empty."""
    frontier = [pane_pid]
    for _ in range(_MAX_DEPTH + 1):
        for pid in frontier:
            argv = _cmdline(pid, proc)
            for kind, rule in RESUME_RULES.items():
                if not runs_program(pid, rule.program, proc):
                    continue
                session_id = rule.session_of(argv)
                if starting and kind in STARTS_UNWRITTEN and not session_id and rule.resume(argv, "-") is not None:
                    try:
                        cwd = os.readlink(proc / str(pid) / "cwd")
                    except OSError:
                        cwd = ""
                    return {
                        "kind": kind,
                        "state": "running",
                        "session_id": "",
                        "name": "",
                        "pid": pid,
                        "cwd": cwd,
                        "argv": argv,
                        "launch_alias": _environ_value(pid, "MIADI_LAUNCH_ALIAS", proc),
                        "reason": "starting",
                    }
                if session_id and not starting:
                    try:
                        cwd = os.readlink(proc / str(pid) / "cwd")
                    except OSError:
                        cwd = ""
                    return {
                        "kind": kind,
                        "state": "running",
                        "session_id": session_id,
                        "name": "",
                        "pid": pid,
                        "cwd": cwd,
                        "argv": argv,
                        "launch_alias": _environ_value(pid, "MIADI_LAUNCH_ALIAS", proc),
                        "reason": "command line",
                    }
        frontier = [child for parent in frontier for child in children.get(parent, [])]
        if not frontier:
            return None
    return None


RESUME_NOTE_OPTION = "@miadi-resume"


# Tools that are not agents but set @miadi-resume while they run, and the first word their command
# must have: a pane option can be set by any process, so only these are ever started again.
RESUMABLE_TOOLS = {"miadi-chronicle": "miadi-chronicle"}


def tool_note(note: object) -> dict | None:
    """A known tool's note, ``{kind, command}``, or None."""
    if not isinstance(note, dict) or note.get("session_id"):
        return None
    kind, command = str(note.get("kind") or ""), str(note.get("command") or "").strip()
    first = RESUMABLE_TOOLS.get(kind)
    if not first or not command or command.split()[0] != first:
        return None
    return {"kind": kind, "command": command}


def load_resume_notes(socket_path: str = "", tools: bool = False) -> dict[tuple[str, int, int], dict]:
    """The agent each pane held, as a restore noted it on the pane, keyed by address; with
    ``tools``, the known tools that noted themselves instead (``tool_note``)."""
    command = ["tmux"] + (["-S", socket_path] if socket_path else []) + [
        "list-panes", "-a", "-F",
        "#{session_name}\t#{window_index}\t#{pane_index}\t#{" + RESUME_NOTE_OPTION + "}"]
    try:
        out = subprocess.run(command, capture_output=True, text=True, timeout=5).stdout
    except (OSError, subprocess.SubprocessError):
        return {}
    notes: dict[tuple[str, int, int], dict] = {}
    for line in out.splitlines():
        parts = line.rsplit("\t", 3)
        if len(parts) != 4 or not parts[3]:
            continue
        try:
            note = json.loads(parts[3])
            key = (parts[0], int(parts[1]), int(parts[2]))
        except ValueError:
            continue
        if tools:
            found = tool_note(note)
            if found:
                notes[key] = found
        elif isinstance(note, dict) and note.get("session_id"):
            notes[key] = note
    return notes


class PaneAgentResolver:
    """Resolve the agent of each pane for one collection. Build it once per snapshot."""

    def __init__(
        self,
        socket_path: str = "",
        server_start: float = 0.0,
        *,
        sessions_dir: Path = CLAUDE_SESSIONS_DIR,
        bindings: Path | None = None,
        binding_records: dict[tuple[str, int, int], dict] | None = None,
        proc: Path = Path("/proc"),
        notes: dict[tuple[str, int, int], dict] | None = None,
        account: dict | None = None,
    ) -> None:
        # The reader's account: a running agent's, since it runs in the reader's pane (jgwill/Miadi#1162).
        self._account = local_account() if account is None else account
        self._sessions_dir = sessions_dir
        self._proc = proc
        self._children = process_children(proc)
        self._bindings = (binding_records if binding_records is not None else
                          load_bindings(bindings or bindings_path(), socket_path, server_start))
        self._notes = load_resume_notes(socket_path) if notes is None else notes
        self._tools = load_resume_notes(socket_path, tools=True) if notes is None else {}

    def tool_for(self, session: str, window: int | None, pane: int | None) -> dict | None:
        """The known tool this pane runs that asked to come back (@miadi-resume), or None."""
        return self._tools.get((session, window, pane))  # type: ignore[arg-type]

    def _running_here(self, agent: dict) -> dict:
        """A running agent, with the reader's account."""
        if self._account:
            agent["account"] = dict(self._account)
        return agent

    def agent_for(self, pane_pid: int, session: str, window: int | None, pane: int | None) -> dict | None:
        pid = find_agent_pid(pane_pid, self._children, self._sessions_dir)
        if pid is not None:
            agent = running_agent(pid, self._sessions_dir, self._proc)
            if agent:
                return self._running_here(agent)
        waiting = claude_from_command_line(pane_pid, self._children, self._proc)
        if waiting is not None:
            return self._running_here(waiting)
        if window is None or pane is None:
            return None
        record = self._bindings.get((session, window, pane))
        agent = agent_from_binding(record) if record and record.get("session_id") else None
        if agent is not None:
            pid = record.get("pid")
            if (agent["state"] == "lost" and isinstance(pid, int) and pane_pid > 0
                    and in_pane(pid, pane_pid, self._children)
                    and runs_program(pid, agent["kind"], self._proc)):
                agent.update(state="running", pid=pid, updated_at=_epoch(agent["at"]))
                if agent["kind"] == "codex" and record.get("transcript_path"):
                    agent["transcript_path"] = str(record["transcript_path"])
                return self._running_here(codex_status(agent))
        if pane_pid > 0:
            running = agent_from_command_line(pane_pid, self._children, self._proc)
            if running is not None:
                return self._running_here(codex_status(running))
            # Before its first prompt a codex has written neither its session nor a binding line. A
            # process the pane's line names already said what it holds: its session ended.
            starting = agent_from_command_line(pane_pid, self._children, self._proc, starting=True)
            if starting is not None and not (record and record.get("pid") == starting["pid"]):
                return self._running_here(starting)
        if agent is not None:
            return agent
        note = self._notes.get((session, window, pane))
        return dict(note) if note else None
