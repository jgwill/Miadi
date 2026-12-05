# Ref: jgwill/Miadi#868
"""Open one agent session by its id: the pane it runs in, or a plan that resumes it in tmux.

What /missions asks when a person opens a mission's session in /tide. The session's binding
lines (the capture hooks' ``terminal_bindings.jsonl``) say how it was launched, from which folder
and under which tmux name. The running tmux server says whether it runs now.

- ``running``: the pane it runs in. Nothing starts.
- ``resume``: the command that resumes it (``resume_argv``, the one ``tide agents restore``
  types), run in a new tmux session of its last tmux name. When a session of that name exists,
  it runs in the pane the agent last ran in, when that pane holds an idle shell with nothing
  typed at its prompt (tmux-resurrect brings a pane back that way after a crash): the shell is
  replaced by the agent and the pane keeps its id. Otherwise it runs in a new window of that
  session. Nothing is typed into a pane that exists. The new
  pane keeps a shell after the agent exits (``pane_command``), as a companion seat's does.
- ``refused``: why it cannot be opened (no binding line, it runs outside tmux, its folder is gone,
  no rule resumes its kind).

A plan by default. ``execute_open_plan`` carries out a ``resume`` plan and answers the new pane.
"""

from __future__ import annotations

from contextlib import contextmanager
from dataclasses import asdict, dataclass, field
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
import time
from typing import Callable

from tide_runtime.companion import pane_command
from tide_runtime.launchers import CODE_MODE_ENV, Launcher, resume_argv, started_in_code_mode
from tide_runtime.pane_agents import CLAUDE_SESSIONS_DIR, agent_from_binding, bindings_path, running_agent

RUNNING = "running"
RESUME = "resume"
REFUSED = "refused"

NEW_SESSION = "new-session"
NEW_WINDOW = "new-window"
# the pane it last ran in, an idle shell, respawned with the agent (Guillaume, 2026-12-04: "I don't want
# a new one to be created" when the session's tmux session came back from a crash holding shells)
IN_PANE = "in-pane"

# A Claude session id, or the first 8 or more characters of one.
_SESSION_KEY = re.compile(r"^[0-9a-f]{8}(?:[0-9a-f-]{0,28})$")

# A headless call (`claude -p`) is opened as a conversation. Its words are read the way claude
# reads them: a variadic flag takes every word up to the next flag, a value flag takes one, and a
# word left over is the prompt, which is never sent again.
_HEADLESS = {"-p", "--print"}
_HEADLESS_DROP = _HEADLESS | {"--include-partial-messages", "--replay-user-messages", "--verbose"}
_HEADLESS_DROP_VALUES = {"--output-format", "--input-format", "--max-turns", "--max-budget-usd", "--json-schema"}
_CARRY_VARIADIC = {"--add-dir", "--mcp-config", "--allowedTools", "--allowed-tools", "--disallowedTools",
                   "--disallowed-tools", "--tools", "--betas", "--plugin-dir", "--file"}
_CARRY_VALUE = {"--model", "--fallback-model", "--settings", "--setting-sources", "--permission-mode",
                "--append-system-prompt", "--system-prompt", "--append-system-prompt-file",
                "--system-prompt-file", "-n", "--name", "--agents", "--agent", "--effort", "--debug-file"}
_NO_TRANSCRIPT = "--no-session-persistence"
# A session resumed this long ago whose pane still lives is still starting: it is answered, not resumed again.
OPENING_SECONDS = 180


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
    # started in Code Mode: resumed with CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 for that command alone, or
    # Claude refuses ("This session was started in Code Mode (experimental), which is off", 2026-12-04)
    code_mode: bool = False
    tmux_commands: list[str] = field(default_factory=list)
    last_seen: str = ""
    # a headless call, opened as a conversation without its prompt
    headless: bool = False
    # what the person approves (`plan_fingerprint`); a run given another one does not start
    fingerprint: str = ""
    # set on a run whose plan is not the one approved
    changed: bool = False
    # after a run: `running` (its agent runs in the pane), `exited` (the pane came back to its shell
    # prompt, so the agent stopped at once: `exit_screen` holds the pane's last lines) or `unconfirmed`
    came_back: str = ""
    exit_screen: str = ""
    # the first prompt of a session brought back by `tide agents return` (agent_return.py); never the person's open
    briefing: str = ""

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


def conversation_of(command: list[str]) -> list[str]:
    """A headless call's resume command as a conversation: ``program [flags] --resume <id>``.

    The headless flags go, the flags that load its model and tools stay with their values, and
    every other word (the prompt) goes. A flag this does not know is kept alone, or dropped with
    the word after it, so it can never take ``--resume`` as its value.
    """
    program, words, tail = command[:1], command[1:-2], command[-2:]
    kept: list[str] = []
    index = 0
    while index < len(words):
        word = words[index]
        name, inline = word.partition("=")[0], "=" in word
        follows = index + 1 < len(words) and not words[index + 1].startswith("-")
        if name in _HEADLESS_DROP:
            index += 1
        elif name in _HEADLESS_DROP_VALUES:
            index += 1 if inline else 2
        elif name in _CARRY_VARIADIC and not inline:
            end = index + 1
            while end < len(words) and not words[end].startswith("-"):
                end += 1
            if end > index + 1:
                kept.extend(words[index:end])
            index = end
        elif name in _CARRY_VALUE | _CARRY_VARIADIC:
            if inline:
                kept.append(word)
                index += 1
            elif follows:
                kept.extend(words[index:index + 2])
                index += 2
            else:
                index += 1
        elif word.startswith("-"):
            if follows:
                index += 2
            else:
                kept.append(word)
                index += 1
        else:
            index += 1
    return program + kept + tail


def transcript_refusal(records: list[dict], session_id: str, home: Path,
                       exists: Callable[[str], bool] = os.path.exists) -> str:
    """Why this account cannot resume the session's conversation, or ``""`` when it can.

    Claude resumes a session from the transcript it wrote under the account that ran it, so a
    session of another account, or one that kept no transcript, has nothing to resume here.
    """
    argv = [str(a) for a in last_start(records).get("argv") or []]
    if _NO_TRANSCRIPT in argv:
        return f"it kept no transcript ({_NO_TRANSCRIPT}): there is no conversation to resume"
    path = next((str(r["transcript_path"]) for r in reversed(records) if r.get("transcript_path")), "")
    if not path:
        found = sorted(home.glob(f".claude/projects/*/{session_id}.jsonl"))
        if found:
            return ""
        return "its transcript is not recorded and none is under this account"
    if not (path == str(home) or path.startswith(str(home).rstrip("/") + "/")):
        return f"it belongs to another account: its transcript is {path}"
    if not exists(path):
        return f"its transcript {path} does not exist"
    return ""


def transcript_path_of(records: list[dict], session_id: str, home: Path) -> str:
    """The session's transcript as its binding lines record it, or the one under this account."""
    path = next((str(r["transcript_path"]) for r in reversed(records) if r.get("transcript_path")), "")
    if path:
        return path
    found = sorted(home.glob(f".claude/projects/*/{session_id}.jsonl"))
    return str(found[0]) if found else ""


def resume_line(plan: "AgentOpenPlan") -> str:
    """The shell line that resumes the plan's session: its command, with Code Mode's variable set
    for that command alone when it was started in Code Mode (bash still expands the alias)."""
    launch = shlex.join(plan.command)
    if plan.briefing:
        launch = f"{launch} {shlex.quote(plan.briefing)}"
    return f"{CODE_MODE_ENV}=1 {launch}" if plan.code_mode else launch


def plan_fingerprint(plan: "AgentOpenPlan") -> str:
    """What the person approves: where it opens, from where, with which command."""
    body = json.dumps([plan.target, plan.tmux_session, plan.cwd, plan.command] + ([plan.pane_id] if plan.target == IN_PANE else [])
                      + (["code-mode"] if plan.code_mode else []))
    return hashlib.sha256(body.encode()).hexdigest()[:16]


def recent_open(opened: Path | None, session_id: str, pane_alive: Callable[[str], bool],
                now: float | None = None) -> dict | None:
    """The pane this session was resumed in moments ago, while its agent is still starting."""
    if opened is None:
        return None
    try:
        mark = json.loads((opened / f"{session_id}.json").read_text())
    except (OSError, ValueError):
        return None
    age = (now if now is not None else time.time()) - float(mark.get("at") or 0)
    if 0 <= age <= OPENING_SECONDS and mark.get("pane_id") and pane_alive(str(mark["pane_id"])):
        return {**mark, "age": int(age)}
    return None


def mark_opened(opened: Path, plan: "AgentOpenPlan", now: float | None = None) -> None:
    opened.mkdir(parents=True, exist_ok=True)
    (opened / f"{plan.session_id}.json").write_text(json.dumps(
        {"pane_id": plan.pane_id, "tmux_session": plan.tmux_session, "at": now if now is not None else time.time()}))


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
    home: Path | None = None,
    transcript_exists: Callable[[str], bool] = os.path.exists,
    opened: Path | None = None,
    pane_alive: Callable[[str], bool] = lambda pane_id: False,
    code_mode: Callable[[str], bool] = started_in_code_mode,
    idle_pane: Callable[[str, int | None, int | None], str | None] = lambda name, window, pane: None,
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

    starting = recent_open(opened, session_id, pane_alive)
    if starting is not None:
        plan.state = RUNNING
        plan.tmux_session = str(starting.get("tmux_session") or "")
        plan.pane_id = str(starting["pane_id"])
        plan.reason = f"it was resumed {starting['age']}s ago in {plan.pane_id} and is starting"
        return plan

    pid = elsewhere(session_id)
    if pid is not None:
        plan.reason = f"it runs outside tmux, in process {pid}: a resume would open it twice"
        return plan
    if not plan.cwd or not folder_exists(plan.cwd):
        plan.reason = f"its folder {plan.cwd or '(none recorded)'} does not exist"
        return plan

    if plan.kind == "claude":
        refusal = transcript_refusal(records, session_id, home or Path.home(), transcript_exists)
        if refusal:
            plan.reason = refusal
            return plan

    command, how = resume_argv(agent, launchers())
    plan.how = how
    if not command:
        plan.reason = how
        return plan
    headless = plan.kind == "claude" and is_headless(agent["argv"])
    if headless:
        command = conversation_of(command)
        plan.headless = True
        plan.how = f"{how}, a headless call opened as a conversation without its prompt"

    name = tmux_name_of(records, session_id, headless)
    plan.state = RESUME
    plan.command = command
    if plan.kind == "claude":
        plan.code_mode = code_mode(transcript_path_of(records, session_id, home or Path.home()))
        if plan.code_mode:
            plan.how = f"{plan.how}, in Code Mode as it was started"
    launch = resume_line(plan)
    plan.tmux_session = name
    idle = idle_pane(name, *recorded_place(records, name)) if session_exists(name) else None
    if idle:
        plan.target = IN_PANE
        plan.pane_id = idle
        plan.reason = (f"a tmux session named {name} exists without it, and the pane it last ran in ({idle}) "
                       f"holds an idle shell: it comes back in that pane")
        plan.tmux_commands = [
            f"tmux respawn-pane -k -t {shlex.quote(idle)} -c {shlex.quote(plan.cwd)} {shlex.quote(pane_command(launch))}"
        ]
    elif session_exists(name):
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
    plan.fingerprint = plan_fingerprint(plan)
    return plan


# A pane id as tmux prints it. tmux reads an empty target as the pane the command runs in, so a
# respawn given "" replaces its caller: on 2026-12-04 a test did that to the Claude session running it.
PANE_ID = re.compile(r"^%[0-9]+$")


def checked_pane(pane_id: str) -> str:
    """``pane_id`` when it names one pane other than the caller's own; raises otherwise."""
    if not PANE_ID.match(pane_id or ""):
        raise RuntimeError(f"not a pane id: {pane_id!r}")
    if pane_id == os.environ.get("TMUX_PANE"):
        raise RuntimeError(f"{pane_id} is the pane this runs in: it would replace itself")
    return pane_id


def tmux_argv(plan: AgentOpenPlan) -> list[str]:
    """The tmux call that carries out a ``resume`` plan, as an argument list (no shell)."""
    launch = pane_command(resume_line(plan))
    if plan.target == IN_PANE:
        checked_pane(plan.pane_id)
        return ["tmux", "respawn-pane", "-k", "-t", plan.pane_id, "-c", plan.cwd, launch]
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
    if plan.target != IN_PANE:  # respawn-pane prints nothing, and the pane keeps its id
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


def tmux_pane_alive(pane_id: str) -> bool:
    try:
        result = subprocess.run(["tmux", "display-message", "-p", "-t", pane_id, "#{pane_id}"],
                                capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return False
    return result.returncode == 0 and result.stdout.strip() == pane_id


@contextmanager
def opening_lock(opened: Path, session_id: str):
    """One resume of a session at a time on this host: a second waits, then finds the first's pane."""
    opened.mkdir(parents=True, exist_ok=True)
    with open(opened / f"{session_id}.lock", "w") as handle:
        fcntl.flock(handle, fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(handle, fcntl.LOCK_UN)


def recorded_place(records: list[dict], name: str) -> tuple[int | None, int | None]:
    """The window and pane the session last ran in under tmux session ``name``, from its binding lines."""
    for record in reversed(records):
        tmux = record.get("tmux") if isinstance(record.get("tmux"), dict) else None
        if tmux and tmux.get("session") == name:
            window, pane = tmux.get("window"), tmux.get("pane")
            return (window if isinstance(window, int) else None, pane if isinstance(pane, int) else None)
    return (None, None)


CAME_BACK_RUNNING, CAME_BACK_EXITED, CAME_BACK_UNCONFIRMED = "running", "exited", "unconfirmed"


def pane_screen(pane_id: str) -> str | None:
    """The visible screen of one pane, or None when tmux cannot read it."""
    if not PANE_ID.match(pane_id or ""):
        return None
    try:
        screen = subprocess.run(["tmux", "capture-pane", "-p", "-J", "-t", pane_id],
                                capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return None
    return screen.stdout if screen.returncode == 0 else None


def screen_to_cursor(pane_id: str) -> str | None:
    """The pane's screen up to its cursor: the lines above it, and its own line cut where it stands.

    An agent killed in its pane leaves its screen behind: the shell's prompt is drawn on a line that
    still holds the agent's frame, and the agent's footer stays below it (2026-12-04, a SIGKILL). What
    is typed at the prompt is what lies between the prompt and the cursor; the rest is old paint.
    """
    if not PANE_ID.match(pane_id or ""):
        return None
    try:
        where = subprocess.run(["tmux", "display-message", "-p", "-t", pane_id, "#{cursor_x} #{cursor_y}"],
                               capture_output=True, text=True, timeout=5)
        screen = subprocess.run(["tmux", "capture-pane", "-p", "-t", pane_id], capture_output=True, text=True,
                                timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return None
    try:
        x, y = (int(v) for v in where.stdout.split())
    except ValueError:
        return None
    if screen.returncode != 0:
        return None
    lines = screen.stdout.split("\n")
    if y >= len(lines):
        return None
    return "\n".join(lines[:y] + [lines[y][:x]])


def pane_at_prompt(pane_id: str, screen: str | None = None) -> bool:
    """True when the pane holds a shell at its prompt with nothing typed there. ``screen`` defaults to
    the pane's screen up to its cursor (``screen_to_cursor``)."""
    from tide_runtime.pane_drafts import SHELLS, draft_from_screen, prompt_pattern
    if not PANE_ID.match(pane_id or ""):
        return False
    try:
        shown = subprocess.run(["tmux", "display-message", "-p", "-t", pane_id, "#{pane_current_command}"],
                               capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return False
    if shown.returncode != 0 or shown.stdout.strip() not in SHELLS:
        return False
    screen = screen_to_cursor(pane_id) if screen is None else screen
    draft = draft_from_screen(screen, prompt_pattern()) if screen is not None else None
    return draft is not None and not draft.strip()


def confirm_open(plan: AgentOpenPlan, before: str | None, *, wait: float = 45.0, step: float = 1.5,
                 find_running: Callable[[str], "RunningPane | None"] | None = None,
                 screen: Callable[[str], str | None] = pane_screen,
                 at_prompt: Callable[[str, str | None], bool] = pane_at_prompt,
                 clock: Callable[[], float] = time.monotonic,
                 sleep: Callable[[float], None] = time.sleep) -> AgentOpenPlan:
    """Watch the pane a run resumed in until its agent runs, or it stops at once.

    The pane runs ``bash -ic '<resume>; exec bash -i'``: that bash draws no prompt of its own, so a
    prompt in the pane, on a screen other than the one it had before the run, means the agent
    exited and the last shell took its place (a refused resume, 2026-12-04). ``before`` is the
    pane's screen before the run, for a run in its own pane; None for a new pane.
    """
    find = find_running or find_running_pane
    deadline = clock() + wait
    while True:
        if find(plan.session_id) is not None:
            plan.came_back = CAME_BACK_RUNNING
            return plan
        now = screen(plan.pane_id) if plan.pane_id else None
        if now is not None and now != before and at_prompt(plan.pane_id, None):
            plan.came_back = CAME_BACK_EXITED
            plan.exit_screen = "\n".join(line.rstrip() for line in now.rstrip().splitlines()[-16:])
            return plan
        if clock() >= deadline:
            plan.came_back = CAME_BACK_UNCONFIRMED
            return plan
        sleep(step)


def idle_shell_pane(name: str, window: int | None, pane: int | None) -> str | None:
    """The pane of tmux session ``name`` an agent can come back in: the one at ``window.pane``, or the
    session's only pane, when it holds a shell at its prompt with nothing typed there. None otherwise."""
    from tide_runtime.pane_drafts import SHELLS, draft_from_screen, prompt_pattern
    try:
        listed = subprocess.run(["tmux", "list-panes", "-s", "-t", f"={name}", "-F",
                                 "#{window_index} #{pane_index} #{pane_id} #{pane_current_command}"],
                                capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return None
    if listed.returncode != 0:
        return None
    panes = [line.split(" ", 3) for line in listed.stdout.splitlines() if line.count(" ") >= 3]
    chosen = next((p for p in panes if window is not None and pane is not None and p[0] == str(window) and p[1] == str(pane)), None)
    if chosen is None and len(panes) == 1:
        chosen = panes[0]
    if chosen is None or chosen[3].strip() not in SHELLS:
        return None
    screen = screen_to_cursor(chosen[2])
    draft = draft_from_screen(screen, prompt_pattern()) if screen is not None else None
    if draft is None or draft.strip():
        return None  # not at a prompt it can read, or a person's words typed there: never replaced
    return chosen[2]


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
    if plan.came_back == CAME_BACK_RUNNING:
        lines.append("  its agent runs")
    elif plan.came_back == CAME_BACK_UNCONFIRMED:
        lines.append("  not seen running yet: look at the pane")
    elif plan.came_back == CAME_BACK_EXITED:
        lines.append("  it stopped at once; the pane's last lines:")
        lines += [f"    {line}" for line in plan.exit_screen.splitlines()]
    return "\n".join(lines)

