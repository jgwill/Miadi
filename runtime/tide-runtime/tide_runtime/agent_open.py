# Ref: jgwill/Miadi#868
"""Open one agent session by its id: the pane it runs in, or a plan that resumes it in tmux.

What /missions asks when a person opens a mission's session in /tide. The session's binding
lines (the capture hooks' ``terminal_bindings.jsonl``) say how it was launched, from which folder
and under which tmux name. The running tmux server says whether it runs now.

- ``running``: the pane it runs in. Nothing starts.
- ``resume``: the command that resumes it (``resume_argv``, the one ``tide agents restore``
  types), run in a new tmux session of its last tmux name, or in a new window of that session
  when a session of that name already exists. Nothing is typed into a pane that exists. The new
  pane keeps a shell after the agent exits (``pane_command``), as a companion seat's does.
- ``refused``: why it cannot be opened (no binding line, it runs outside tmux, its folder is gone,
  no rule resumes its kind).

A plan by default. ``execute_open_plan`` carries out a ``resume`` plan and answers the new pane.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
from typing import Callable

from tide_runtime.companion import pane_command
from tide_runtime.launchers import Launcher, resume_argv
from tide_runtime.pane_agents import CLAUDE_SESSIONS_DIR, agent_from_binding, bindings_path, running_agent

RUNNING = "running"
RESUME = "resume"
REFUSED = "refused"

NEW_SESSION = "new-session"
NEW_WINDOW = "new-window"

# A Claude session id, or the first 8 or more characters of one.
_SESSION_KEY = re.compile(r"^[0-9a-f]{8}(?:[0-9a-f-]{0,28})$")

# A headless call (`claude -p`) is opened as a conversation: these flags run one prompt and leave.
_HEADLESS = {"-p", "--print"}
_HEADLESS_DROP = {"--include-partial-messages", "--replay-user-messages", "--verbose"}
_HEADLESS_DROP_VALUES = {"--output-format", "--input-format", "--max-turns"}


@dataclass
class RunningPane:
    session: str
    window: int
    pane: int
    pane_id: str


@dataclass
class AgentOpenPlan:
    session_id: str
    state: str
    reason: str = ""
    kind: str = "claude"
    name: str = ""
    cwd: str = ""
    launch_alias: str = ""
    # the tmux session it runs in, or the one it will be resumed in
    tmux_session: str = ""
    # the pane it runs in; after a run, the pane it was resumed in
    pane_id: str = ""
    # resume only
    command: list[str] = field(default_factory=list)
    how: str = ""
    target: str = ""
    tmux_commands: list[str] = field(default_factory=list)
    last_seen: str = ""

    def to_dict(self) -> dict:
        return asdict(self)


def is_session_key(key: str) -> bool:
    return bool(_SESSION_KEY.match(key.strip().lower()))


def session_records(key: str, path: Path | None = None) -> tuple[str, list[dict]]:
    """The one session ``key`` names (a full id or a prefix of 8 or more), and its binding lines.

    Raises ``ValueError`` when no session or more than one matches.
    """
    key = key.strip().lower()
    if not is_session_key(key):
        raise ValueError(f"not a session id: {key!r}")
    by_id: dict[str, list[dict]] = {}
    try:
        with open(path or bindings_path(), encoding="utf-8", errors="replace") as handle:
            for line in handle:
                if key not in line:
                    continue
                try:
                    record = json.loads(line)
                except ValueError:
                    continue
                sid = str(record.get("session_id") or "") if isinstance(record, dict) else ""
                if sid.startswith(key):
                    by_id.setdefault(sid, []).append(record)
    except OSError as error:
        raise ValueError(f"the binding line could not be read: {error}") from error
    if not by_id:
        raise ValueError(f"no session {key} on the binding line")
    if len(by_id) > 1:
        raise ValueError(f"more than one session starts with {key}: {', '.join(sorted(by_id))}")
    sid, records = next(iter(by_id.items()))
    return sid, records


def is_headless(argv: list[str]) -> bool:
    words = argv[:argv.index("--")] if "--" in argv else argv
    return any(word in _HEADLESS for word in words)


def interactive(command: list[str]) -> list[str]:
    """``command`` without the flags that make a call headless, so it opens the conversation."""
    kept: list[str] = []
    index = 0
    while index < len(command):
        word = command[index]
        name = word.partition("=")[0]
        if word in _HEADLESS or word in _HEADLESS_DROP or (name != word and name in _HEADLESS_DROP_VALUES):
            index += 1
        elif word in _HEADLESS_DROP_VALUES:
            index += 2
        else:
            kept.append(word)
            index += 1
    return kept


def tmux_name_of(records: list[dict], session_id: str, headless: bool = False) -> str:
    """The tmux name the session last ran under, else its own name, else its id's first 8.

    A headless call's tmux is the pane of whoever made the call, never a seat of its own, so it
    is named after itself.
    """
    for record in reversed(records):
        tmux = record.get("tmux")
        if not headless and isinstance(tmux, dict) and tmux.get("session"):
            return safe_tmux_name(str(tmux["session"]))
    for record in reversed(records):
        name = record.get("name")
        name = name.get("name") if isinstance(name, dict) else name
        if name:
            return safe_tmux_name(str(name))
    return session_id[:8]


def safe_tmux_name(name: str) -> str:
    """tmux reads ``.`` and ``:`` in a target as window and pane, so a session name has neither."""
    return re.sub(r"[.:\s]+", "-", name.strip()).strip("-") or "agent"


def last_start(records: list[dict]) -> dict:
    """The record that says how the session was last launched: its last start, else its last line."""
    starts = [r for r in records if r.get("event") == "session.start" and r.get("argv")]
    return starts[-1] if starts else records[-1]


def running_elsewhere(session_id: str, sessions_dir: Path = CLAUDE_SESSIONS_DIR,
                      proc: Path = Path("/proc")) -> int | None:
    """The pid of a live Claude process that holds ``session_id``, wherever it runs."""
    try:
        entries = list(sessions_dir.glob("*.json"))
    except OSError:
        return None
    for entry in entries:
        if not entry.stem.isdigit():
            continue
        pid = int(entry.stem)
        if not (proc / str(pid)).exists():
            continue
        agent = running_agent(pid, sessions_dir, proc)
        if agent and agent.get("session_id") == session_id:
            return pid
    return None


def build_open_plan(
    key: str,
    *,
    find_running: Callable[[str], RunningPane | None],
    session_exists: Callable[[str], bool],
    launchers: Callable[[], list[Launcher]],
    bindings: Path | None = None,
    elsewhere: Callable[[str], int | None] = running_elsewhere,
    folder_exists: Callable[[str], bool] = os.path.isdir,
) -> AgentOpenPlan:
    """Where session ``key`` runs, or how it would be resumed. Raises ``ValueError`` for an unknown key."""
    session_id, records = session_records(key, bindings)
    start = last_start(records)
    agent = agent_from_binding(start)
    plan = AgentOpenPlan(
        session_id=session_id,
        state=REFUSED,
        kind=agent["kind"],
        name=agent["name"],
        cwd=agent["cwd"],
        launch_alias=agent["launch_alias"],
        last_seen=str(records[-1].get("at") or ""),
    )

    pane = find_running(session_id)
    if pane is not None:
        plan.state = RUNNING
        plan.tmux_session = pane.session
        plan.pane_id = pane.pane_id
        plan.reason = f"it runs in tmux {pane.session}:{pane.window}.{pane.pane} ({pane.pane_id})"
        return plan

    pid = elsewhere(session_id)
    if pid is not None:
        plan.reason = f"it runs outside tmux, in process {pid}: a resume would open it twice"
        return plan
    if not plan.cwd or not folder_exists(plan.cwd):
        plan.reason = f"its folder {plan.cwd or '(none recorded)'} does not exist"
        return plan

    command, how = resume_argv(agent, launchers())
    plan.how = how
    if not command:
        plan.reason = how
        return plan
    headless = is_headless(agent["argv"])
    if headless:
        command = interactive(command)
        plan.how = f"{how}, a headless call opened as a conversation"

    name = tmux_name_of(records, session_id, headless)
    launch = shlex.join(command)
    plan.state = RESUME
    plan.command = command
    plan.tmux_session = name
    if session_exists(name):
        plan.target = NEW_WINDOW
        plan.reason = f"a tmux session named {name} exists without it: it opens in a new window there"
        plan.tmux_commands = [
            f"tmux new-window -d -P -F '#{{pane_id}}' -t {shlex.quote('=' + name + ':')} "
            f"-c {shlex.quote(plan.cwd)} {shlex.quote(pane_command(launch))}"
        ]
    else:
        plan.target = NEW_SESSION
        plan.reason = f"it does not run: it is resumed in a new tmux session {name}"
        plan.tmux_commands = [
            f"tmux new-session -d -P -F '#{{pane_id}}' -s {shlex.quote(name)} "
            f"-c {shlex.quote(plan.cwd)} {shlex.quote(pane_command(launch))}"
        ]
    return plan


def tmux_argv(plan: AgentOpenPlan) -> list[str]:
    """The tmux call that carries out a ``resume`` plan, as an argument list (no shell)."""
    launch = pane_command(shlex.join(plan.command))
    if plan.target == NEW_WINDOW:
        return ["tmux", "new-window", "-d", "-P", "-F", "#{pane_id}", "-t", f"={plan.tmux_session}:",
                "-c", plan.cwd, launch]
    return ["tmux", "new-session", "-d", "-P", "-F", "#{pane_id}", "-s", plan.tmux_session,
            "-c", plan.cwd, launch]


def execute_open_plan(plan: AgentOpenPlan,
                      run: Callable[[list[str]], subprocess.CompletedProcess] | None = None) -> AgentOpenPlan:
    """Resume the session the plan names, and answer the pane it was resumed in."""
    if plan.state != RESUME:
        raise RuntimeError(f"nothing to run: the plan is {plan.state}")
    runner = run or (lambda argv: subprocess.run(argv, capture_output=True, text=True, timeout=15))
    result = runner(tmux_argv(plan))
    if result.returncode != 0:
        raise RuntimeError(f"tmux {plan.target} failed: {(result.stderr or '').strip() or result.returncode}")
    plan.pane_id = (result.stdout or "").strip().splitlines()[0] if (result.stdout or "").strip() else ""
    return plan


def find_running_pane(session_id: str) -> RunningPane | None:
    """The pane of the running tmux server in which ``session_id`` runs, or None."""
    from tide_runtime.agent_restore import current_panes, tmux_server
    from tide_runtime.pane_agents import PaneAgentResolver

    try:
        socket_path, started = tmux_server()
        panes = current_panes()
    except Exception:
        return None
    resolver = PaneAgentResolver(socket_path, started)
    for (session, window, pane), now in sorted(panes.items()):
        agent = resolver.agent_for(now.pane_pid, session, window, pane)
        if agent and agent.get("state") == RUNNING and agent.get("session_id") == session_id:
            return RunningPane(session, window, pane, now.pane_id)
    return None


def tmux_session_exists(name: str) -> bool:
    try:
        return subprocess.run(["tmux", "has-session", "-t", f"={name}"], capture_output=True,
                              timeout=5).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def format_open_plan(plan: AgentOpenPlan) -> str:
    lines = [f"{plan.kind} {plan.session_id} {plan.name}".rstrip(), f"  {plan.state}: {plan.reason}"]
    if plan.state == RESUME:
        lines.append(f"  from {plan.cwd} ({plan.how})")
        lines += [f"  {line}" for line in plan.tmux_commands]
    if plan.pane_id:
        lines.append(f"  pane {plan.pane_id} in tmux {plan.tmux_session}")
    return "\n".join(lines)

