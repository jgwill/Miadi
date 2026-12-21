# Ref: jgwill/Miadi#1190
"""Bring back a session cut in the middle of its work while tmux kept running.

The boot restore (``tide agents restore``) brings back the sessions whose working marker is older
than the tmux server: cut by a reboot, a crash or a kill-server. A session can also be cut while the
server keeps running, when its process is killed (out of memory, a signal) or its pane is respawned.
On 2026-12-04 a test given an empty pane target respawned the pane of the Claude session running it.
Nothing brought that session back, and Guillaume expected it back: "You were in action, you were
doing stuff."

``tide agents return`` finds such a session from its marker (interrupted.py):

- the marker was written after the tmux server started, so the boot restore will never read it;
- the person did not stop the reply, no end is recorded, and the session runs in no pane;
- its transcript has been quiet for a minute.

It brings the session back only in the pane it last ran in, only when that pane holds a shell at its
prompt with nothing typed, and only when the pane showed the same screen at the previous look, a
minute earlier: a person working at that prompt changes it. It never makes a tmux session or a
window, because a closed session or pane was closed by someone. The resumed session gets the boot
restore's first prompt (``interrupted.first_prompt``): a plan or a question waiting for the person
comes back waiting. Once the command is sent the marker moves to ``working/briefed/``, whatever came
of it, so a session comes back once per cut. Each attempt is a line in ``returned.jsonl``.

Once the boot restore of this server is over, it also reads the markers older than the server, up to
the boot restore's cold days (7): sessions a restore planned and never reached, or cut while an earlier
server ran and missed before it ended. On 2026-12-04 two episode companions cut at 07:28 stayed down all
day, because the restore that planned them was cut by a second crash and the next one read no agent.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Callable

from tide_runtime.interrupted import (Work, _epoch, first_prompt, mark_briefed, plan_is_pending, plan_seat,
                                      still_unanswered, stopped_by_person, turn_at_cut, working_dir)

QUIET_SECONDS = 60.0  # a transcript written within this is a session that may still be ending
SAME_SCREEN_SECONDS = 45.0  # the idle pane must show one screen across two looks this far apart


@dataclass
class Return:
    session_id: str
    started_at: str
    action: str  # "return", "wait" (seen once, looked at again next time) or "skip"
    reason: str
    tmux_session: str = ""
    pane_id: str = ""
    briefing: str = ""
    came_back: str = ""
    exit_screen: str = ""
    command: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        data = asdict(self)
        if self.briefing:
            data["briefing"] = f"<briefing {len(self.briefing)} chars>"
        return data


def state_dir() -> Path:
    state = os.environ.get("XDG_STATE_HOME") or str(Path.home() / ".local" / "state")
    return Path(state) / "miadi"


LEFT_DAYS = 7.0  # the boot restore's cold days: a cut older than this is the person's to bring back


def markers(directory: Path | None = None) -> list[Work]:
    """Every working marker: a reply begun that never ended."""
    found: list[Work] = []
    for path in sorted((directory or working_dir()).glob("*.json")):
        try:
            data = json.loads(path.read_text())
        except (OSError, ValueError):
            continue
        session_id = str(data.get("session_id") or "")
        started_at = str(data.get("started_at") or "")
        if session_id and started_at:
            found.append(Work(session_id, started_at, str(data.get("prompt") or ""),
                              str(data.get("transcript_path") or ""), path))
    return found


def cut_while_up(server_started: float, directory: Path | None = None) -> list[Work]:
    """The markers written after the tmux server started: replies begun under this server that never ended."""
    return [work for work in markers(directory) if _epoch(work.started_at) >= server_started > 0]


def left_by_restore(server_started: float, *, now: float | None = None, days: float = LEFT_DAYS,
                    directory: Path | None = None, messages: dict | None = None) -> list[Work]:
    """The markers older than the tmux server and younger than ``days``: cut before it started.

    With ``messages`` (session id → its last message from anyone but a restore, ``steering.last_steers``),
    only the sessions sent one within ``days``: the boot restore keeps the others down (D7), and a marker
    whose prompt was a restore's briefing does not make a session someone is working with."""
    now = time.time() if now is None else now
    since = now - days * 86400
    return [work for work in markers(directory) if since <= _epoch(work.started_at) < server_started
            and (messages is None or getattr(messages.get(work.session_id), "at", 0.0) >= since)]


def restore_running() -> bool:
    """True while a ``tide agents restore`` runs on this host."""
    for proc in Path("/proc").iterdir():
        if not proc.name.isdigit():
            continue
        try:
            args = [a.decode(errors="replace") for a in (proc / "cmdline").read_bytes().split(b"\0") if a]
        except OSError:
            continue
        if any(a.endswith("tide") for a in args[:2]) and "agents" in args and "restore" in args:
            return True
    return False


def boot_restore_over(config_dir: Path, server_started: float, *, now: float | None = None,
                      running: Callable[[], bool] = restore_running, max_server_age: float = 1800.0) -> bool:
    """True once the boot restore of this server finished, or can no longer start and none runs."""
    from tide_runtime.agent_restore import restore_state_path
    now = time.time() if now is None else now
    try:
        if json.loads(restore_state_path(config_dir, server_started).read_text()).get("finished_at"):
            return True
    except (OSError, ValueError, AttributeError):
        pass
    return now - server_started > max_server_age and not running()


def _ended_after(records: list[dict], started_at: str) -> bool:
    since = _epoch(started_at)
    return any(r.get("event") == "session.end" and _epoch(str(r.get("at") or "")) >= since for r in records)


def _bypass(records: list[dict]) -> bool:
    from tide_runtime.agent_open import last_start
    argv = [str(a) for a in (last_start(records).get("argv") if records else None) or []]
    return "--dangerously-skip-permissions" in argv or "--permission-mode=bypassPermissions" in argv or any(
        a == "--permission-mode" and b == "bypassPermissions" for a, b in zip(argv, argv[1:]))


def _seen(looks: Path, session_id: str, pane_id: str, screen: str, now: float) -> bool:
    """True when the pane showed this screen at a look at least SAME_SCREEN_SECONDS ago; records this look."""
    digest = hashlib.sha256(screen.encode()).hexdigest()
    path = looks / f"{session_id}.json"
    try:
        before = json.loads(path.read_text())
    except (OSError, ValueError):
        before = {}
    if before.get("pane_id") == pane_id and before.get("screen") == digest and now - float(before.get("at", now)) >= SAME_SCREEN_SECONDS:
        return True
    if before.get("pane_id") != pane_id or before.get("screen") != digest:
        looks.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({"pane_id": pane_id, "screen": digest, "at": now}))
    return False


def find_returns(
    server_started: float,
    *,
    now: float | None = None,
    works: list[Work] | None = None,
    records_of: Callable[[str], list[dict]] | None = None,
    find_running: Callable[[str], object] | None = None,
    idle_pane: Callable[[str, int | None, int | None], str | None] | None = None,
    screen_of: Callable[[str], str | None] | None = None,
    plan_of: Callable[[str], object] | None = None,
    looks: Path | None = None,
    quiet: Callable[[str], float] | None = None,
    turn_of: Callable[[Path], object] = turn_at_cut,
    stopped: Callable[[Path], bool] = stopped_by_person,
    seat_of: Callable[[str], object] = plan_seat,
) -> list[tuple[Return, Work, object]]:
    """Each marker cut while this tmux server ran, with what to do about it and the plan when it returns."""
    from tide_runtime import agent_open as ao

    now = time.time() if now is None else now
    records_of = records_of or (lambda sid: ao.session_records(sid)[1])
    find_running = find_running or ao.find_running_pane
    idle_pane = idle_pane or ao.idle_shell_pane
    screen_of = screen_of or ao.pane_screen
    looks = looks or (state_dir() / "returning")
    quiet = quiet or (lambda path: now - os.path.getmtime(path) if path and os.path.exists(path) else QUIET_SECONDS)
    found: list[tuple[Return, Work, object]] = []
    for work in (cut_while_up(server_started) if works is None else works):
        r = Return(work.session_id, work.started_at, "skip", "")
        transcript = Path(work.transcript_path) if work.transcript_path else None
        try:
            records = records_of(work.session_id)
        except ValueError:
            records = []
        if transcript is not None and stopped(transcript):
            r.reason = "the person stopped that reply"
        elif _ended_after(records, work.started_at):
            r.reason = "it ended after this marker was written"
        elif find_running(work.session_id) is not None:
            r.reason = "it runs"
        elif transcript is not None and quiet(str(transcript)) < QUIET_SECONDS:
            r.action, r.reason = "wait", "its transcript was written within the last minute"
        elif not records:
            r.reason = "no binding line names it"
        else:
            name = ao.tmux_name_of(records, work.session_id)
            window, pane = ao.recorded_place(records, name)
            r.tmux_session = name
            pane_id = idle_pane(name, window, pane)
            screen = screen_of(pane_id) if pane_id else None
            if not pane_id or screen is None:
                r.reason = f"the pane it ran in under {name} is gone or not a shell at its prompt: left for the person"
            elif not _seen(looks, work.session_id, pane_id, screen, now):
                r.action, r.pane_id = "wait", pane_id
                r.reason = f"{pane_id} holds an idle shell; it comes back when the pane shows the same screen at the next look"
            else:
                plan = (plan_of or (lambda sid: None))(work.session_id)
                if plan is None or getattr(plan, "state", "") != ao.RESUME or getattr(plan, "target", "") != ao.IN_PANE \
                        or getattr(plan, "pane_id", "") != pane_id:
                    r.reason = f"tide's open plan is not a resume in {pane_id}: " + str(getattr(plan, "reason", "no plan"))
                else:
                    turn = still_unanswered(turn_of(transcript), work) if transcript is not None else None
                    seat = seat_of(work.session_id) if turn is not None and plan_is_pending(turn, work) else None
                    r.briefing = first_prompt(turn, work, seat, _bypass(records)) if turn is not None else ""
                    plan.briefing = r.briefing
                    r.action, r.pane_id = "return", pane_id
                    when = ("while tmux ran" if _epoch(work.started_at) >= server_started
                            else "before this tmux server, and no restore brought it back")
                    r.reason = f"cut at work {when}; {pane_id} has held an idle shell since the previous look"
                    r.command = list(plan.command)
                    found.append((r, work, plan))
                    continue
        found.append((r, work, None))
    return found


def carry_out(r: Return, work: Work, plan, *, run: Callable | None = None,
              confirm: Callable | None = None, screen_of: Callable[[str], str | None] | None = None,
              ledger: Path | None = None, looks: Path | None = None) -> Return:
    """Resume one session in its pane with its briefing, watch it, move its marker aside and record it."""
    from tide_runtime import agent_open as ao

    screen_of = screen_of or ao.pane_screen
    before = screen_of(plan.pane_id)
    try:
        (run or ao.execute_open_plan)(plan)
    except RuntimeError as exc:
        r.came_back, r.reason = "failed", f"{r.reason}; tmux: {exc}"
    else:
        mark_briefed(work)
        (confirm or ao.confirm_open)(plan, before)
        r.came_back, r.exit_screen = plan.came_back, plan.exit_screen
    ledger = ledger or (state_dir() / "returned.jsonl")
    ledger.parent.mkdir(parents=True, exist_ok=True)
    with ledger.open("a") as handle:
        handle.write(json.dumps({"at": time.strftime("%Y-%m-%dT%H:%M:%S%z"), **r.to_dict()}) + "\n")
    try:
        ((looks or (state_dir() / "returning")) / f"{r.session_id}.json").unlink()
    except OSError:
        pass
    return r


CREDITS_DIALOG = "now runs on usage credits"
SWITCH_CHOSEN = re.compile(r"❯\s*Switch to [^\n]+ and continue")


def on_credits_dialog(screen: str) -> bool:
    """True when the bottom of ``screen`` is Claude Code's usage-credits dialog with the switch selected."""
    tail = "\n".join(screen.splitlines()[-16:])
    return CREDITS_DIALOG in tail and "Enter to confirm" in tail and bool(SWITCH_CHOSEN.search(tail))


# Claude Code asks before a resumed session works in a directory its --add-dir names and it has not
# worked in (seen in 2.1.346 on gaia, 2026-12-14):
#   Adding a new directory:
#   /workspace/repos/jgwill/medicine-wheel
#   This session hasn't worked here before. Is this a directory you created or one you trust?
#   ❯ No, start without it
#     Yes, add it
#   enter to confirm · esc to exit
# and, for the folder it starts in, "Is this a project you created or one you trust?" with
# "Yes, I trust this folder" first. Nothing runs until a person answers, so a session tide relaunched
# waited there (jgwill/Miadi#1285).
ADD_DIR_PROMPT = "Adding a new directory:"
ADD_DIR_ASKS = "hasn't worked here before"
ADD_DIR_YES = re.compile(r"^\s*❯\s*Yes, add it\s*$", re.M)
ADD_DIR_NO = re.compile(r"^\s*❯\s*No, start without it\s*$", re.M)
FOLDER_YES = re.compile(r"^\s*❯\s*(?:1\.\s*)?Yes, (?:I trust this folder|proceed)\b", re.M)
FOLDER_ASKS = ("one you trust?", "Do you trust the files in this folder")


def _foot(screen: str, lines: int = 24) -> str:
    return "\n".join(screen.splitlines()[-lines:])


def add_dir_prompt(screen: str) -> str | None:
    """The directory Claude Code asks about when the foot of ``screen`` is its add-directory prompt,
    with the path's wrapped lines joined; None otherwise."""
    tail = _foot(screen)
    if ADD_DIR_PROMPT not in tail or ADD_DIR_ASKS not in tail or "enter to confirm" not in tail.lower():
        return None
    after = tail.split(ADD_DIR_PROMPT, 1)[1]
    path = "".join(line.strip() for line in after.split("This session", 1)[0].splitlines())
    return path.rstrip("/") or None


def folder_prompt(screen: str) -> bool:
    """The foot of ``screen`` is Claude Code's trust prompt for the folder it starts in, the yes chosen."""
    tail = _foot(screen)
    return (ADD_DIR_PROMPT not in tail and any(words in tail for words in FOLDER_ASKS)
            and bool(FOLDER_YES.search(tail)))


def _pane_claude(pane: str) -> tuple[list[str], str]:
    """The command line and working folder of the claude running in ``pane``, or ([], "")."""
    from tide_runtime.pane_agents import _cmdline, claude_in_pane, process_children

    out = subprocess.run(["tmux", "display-message", "-p", "-t", pane, "#{pane_pid}"],
                         capture_output=True, text=True, timeout=5).stdout.strip()
    if not out.isdigit():
        return [], ""
    pid = claude_in_pane(int(out), process_children())
    if pid is None:
        return [], ""
    try:
        cwd = os.readlink(f"/proc/{pid}/cwd")
    except OSError:
        cwd = ""
    return _cmdline(pid, Path("/proc")), cwd


def _tmux_key(pane: str, key: str) -> None:
    subprocess.run(["tmux", "send-keys", "-t", pane, key], check=True, timeout=10)


def accept_trust_prompts(*, panes: Callable[[], list[tuple[str, str]]] | None = None,
                         screen_of: Callable[[str], str | None] | None = None,
                         claude_of: Callable[[str], tuple[list[str], str]] = _pane_claude,
                         key: Callable[[str, str], None] = _tmux_key, own: str | None = None,
                         sleep: Callable[[float], None] = time.sleep, rounds: int = 6,
                         dry: bool = False, codex: bool | None = None) -> list[tuple[str, str, str]]:
    """Answer Claude Code's trust prompts in each agent pane where the answer is already the person's:
    "Yes, add it" for a directory the session's own command line adds with ``--add-dir``, and "Yes, I
    trust this folder" for the folder a session it resumes runs in. A directory the command line does
    not name is left for a person. Guillaume, 2026-12-14: a session "stuck in a trust prompt" should
    be part of our process to accept (jgwill/Miadi#1285). Codex's hook review is answered by
    ``accept_codex_hook_reviews`` in the same pass when the panes are the running tmux's (``codex``
    None) or when ``codex`` is true. Returns (pane, session, directory or "hooks") answered."""
    codex = panes is None if codex is None else codex
    from tide_runtime import agent_open as ao
    from tide_runtime.pane_agents import claude_add_dirs, claude_session_of

    panes = panes or agent_panes
    screen_of = screen_of or ao.pane_screen
    own = os.environ.get("TMUX_PANE", "") if own is None else own
    answered: list[tuple[str, str, str]] = []
    for pane, name in panes():
        if pane == own:
            continue
        for _ in range(rounds):  # one prompt per directory: a line with two new ones asks twice
            screen = screen_of(pane) or ""
            directory = add_dir_prompt(screen)
            folder = directory is None and folder_prompt(screen)
            if directory is None and not folder:
                break
            argv, cwd = claude_of(pane)
            if not claude_session_of(argv):
                break  # not a session tide or a person resumes: its prompt is a person's
            if folder:
                resumes = any(arg in ("--resume", "-r") or arg.startswith("--resume=") for arg in argv)
                if not resumes or not cwd or cwd.rstrip("/") not in screen:
                    break
                directory = cwd.rstrip("/")
            elif directory not in claude_add_dirs(argv):
                break
            answered.append((pane, name, directory))
            if dry:
                break
            target = ao.checked_pane(pane)
            if not folder:
                if ADD_DIR_NO.search(_foot(screen)):
                    key(target, "Down")
                    sleep(0.3)
                if not ADD_DIR_YES.search(_foot(screen_of(pane) or "")):
                    answered.pop()
                    break  # the choice did not move to the yes: press nothing blind
            key(target, "Enter")
            sleep(1.5)
    if codex:
        answered += accept_codex_hook_reviews(key=key, own=own, sleep=sleep, dry=dry)
    return answered


# Claude Code asks before it resumes a long conversation after a long break (since 2.1.304; seen in
# 2.1.353 on hu, 2026-12-21):
#   Resume this conversation?
#   This conversation has been inactive for 2d 22h 22m and is 284k tokens long. Resuming it will use …
#   ❯ 1. Resume
#     2. Start a new conversation  Claude can look this one up if you refer to it later
#   enter to confirm · esc to resume
# Choosing Resume sends nothing: usage is spent by the first message after it.
RESUME_ASKS = "Resume this conversation?"
RESUME_CHOSEN = re.compile(r"^\s*❯\s*(?:1\.\s*)?Resume(?:\s{2,}\S.*)?\s*$")
RESUME_FOOT = "enter to confirm · esc to resume"


def _resume_dialog_rows(screen: str) -> list[str]:
    """The rows from the dialog's title to the end of ``screen``, without the panel Claude Code draws on
    their right (the /diff panel, from 110 columns): each row is cut at the edge the title's row shows."""
    rows = screen.splitlines()
    at = max((i for i, row in enumerate(rows) if RESUME_ASKS in row), default=None)
    if at is None:
        return []
    edge = rows[at].find("│", rows[at].index(RESUME_ASKS))
    rows = [row[:edge] if edge >= 0 and row[edge:edge + 1] == "│" else row for row in rows[at:]]
    return [row.rstrip() for row in rows if row.strip()]


def on_resume_dialog(screen: str) -> bool:
    """True when ``screen`` ends with Claude Code's "Resume this conversation?" dialog, Resume selected.
    The dialog's own foot is the last text of the screen: a session that only quotes the dialog has its
    input box below, and an Enter there would send what a person is typing."""
    rows = _resume_dialog_rows(screen)
    foot = " ".join(" ".join(rows).split()[-7:]).lower()
    return foot == RESUME_FOOT and any(RESUME_CHOSEN.search(row) for row in rows)


def accept_resume_dialogs(*, panes: Callable[[], list[tuple[str, str]]] | None = None,
                          screen_of: Callable[[str], str | None] | None = None,
                          key: Callable[[str, str], None] = _tmux_key, own: str | None = None,
                          dry: bool = False) -> list[tuple[str, str]]:
    """Choose "Resume" in each agent pane stopped at "Resume this conversation?". A person who moved the
    choice to "Start a new conversation" is left to finish it. Guillaume, 2026-12-21: tide selects
    "1. Resume" so the session is ready and not stuck there (jgwill/Miadi#1285). Returns the
    (pane, session) answered."""
    from tide_runtime import agent_open as ao

    screen_of = screen_of or ao.pane_screen
    own = os.environ.get("TMUX_PANE", "") if own is None else own
    answered: list[tuple[str, str]] = []
    for pane, name in (panes or agent_panes)():
        if pane == own or not on_resume_dialog(screen_of(pane) or ""):
            continue
        if not dry:
            key(ao.checked_pane(pane), "Enter")
        answered.append((pane, name))
    return answered


CODEX_HOOK_REVIEW = re.compile(r"^\s*Hooks need review\s*$", re.M)
CODEX_TRUST_ALL = re.compile(r"^\s*›\s*2\.\s*Trust all and continue\s*$", re.M)


def codex_hook_prompt(screen: str) -> bool:
    """True when the foot of ``screen`` is Codex's review of new or changed hooks."""
    foot = _foot(screen)
    return bool(CODEX_HOOK_REVIEW.search(foot)) and "Trust all and continue" in foot


def _hook_source(key: str) -> str:
    """The source of a ``[hooks.state]`` key, ``<source>:<event>:<group>:<index>``."""
    parts = key.rsplit(":", 3)
    return parts[0] if len(parts) == 4 else key


def codex_hook_sources(home: Path | None = None) -> tuple[set[str], set[str]]:
    """(the hook sources the person trusted once, the hook sources Codex runs now) for the account.
    A source is ``~/.codex/hooks.json`` or ``<plugin>@<marketplace>:hooks/hooks.json`` of an enabled
    plugin whose cached copy carries hooks."""
    import tomllib

    home = home or Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex")
    try:
        config = tomllib.loads((home / "config.toml").read_text())
    except (OSError, ValueError):
        return set(), {"unreadable config.toml"}
    state = (config.get("hooks") or {}).get("state") or {}
    trusted = {_hook_source(key) for key in state}
    present: set[str] = set()
    if (home / "hooks.json").is_file():
        present.add(str(home / "hooks.json"))
    for name, conf in (config.get("plugins") or {}).items():
        if "@" not in name or not (isinstance(conf, dict) and conf.get("enabled")):
            continue
        plugin, market = name.split("@", 1)
        if any((home / "plugins" / "cache" / market / plugin).glob("*/hooks/hooks.json")):
            present.add(f"{name}:hooks/hooks.json")
    return trusted, present


def _pane_codex(pane: str) -> list[str]:
    """The command line of the codex running in ``pane``, or []."""
    from tide_runtime.pane_agents import _cmdline, process_children

    out = subprocess.run(["tmux", "display-message", "-p", "-t", pane, "#{pane_pid}"],
                         capture_output=True, text=True, timeout=5).stdout.strip()
    if not out.isdigit():
        return []
    children, todo, seen = process_children(), [int(out)], set()
    while todo:
        pid = todo.pop()
        if pid in seen:
            continue
        seen.add(pid)
        argv = _cmdline(pid, Path("/proc"))
        if any(Path(arg).name in ("codex", "codex.js") for arg in argv[:2]):
            return argv
        todo.extend(children.get(pid, []))
    return []


def codex_panes() -> list[tuple[str, str]]:
    """Each tmux pane that runs Codex: (pane id, session name)."""
    out = subprocess.run(["tmux", "list-panes", "-a", "-F", "#{pane_id}\t#{pane_current_command}\t#{session_name}"],
                         capture_output=True, text=True, timeout=10).stdout
    return [(pane, name) for pane, command, name in (line.split("\t", 2) for line in out.splitlines() if line.count("\t") == 2)
            if command == "codex" and re.match(r"^%[0-9]+$", pane)]


def accept_codex_hook_reviews(*, panes: Callable[[], list[tuple[str, str]]] = codex_panes,
                              screen_of: Callable[[str], str | None] | None = None,
                              codex_of: Callable[[str], list[str]] = _pane_codex,
                              sources: Callable[[], tuple[set[str], set[str]]] = codex_hook_sources,
                              key: Callable[[str, str], None] = _tmux_key, own: str | None = None,
                              sleep: Callable[[float], None] = time.sleep,
                              dry: bool = False) -> list[tuple[str, str, str]]:
    """Answer "Trust all and continue" in Codex's review of new or changed hooks, in a pane where Codex
    resumes a session and every hook source it runs is one the person trusted before: a plugin update
    changed the hooks the person already trusted. A source never trusted is left for a person. A
    Codex plugin's new version asks every Codex seat this again, and each relaunched seat waited
    there after the reboot of 2026-12-14 10:24 (jgwill/Miadi#1285). Returns (pane, session, "hooks")."""
    from tide_runtime import agent_open as ao

    screen_of = screen_of or ao.pane_screen
    own = os.environ.get("TMUX_PANE", "") if own is None else own
    answered: list[tuple[str, str, str]] = []
    known: tuple[set[str], set[str]] | None = None
    for pane, name in panes():
        if pane == own or not codex_hook_prompt(screen_of(pane) or ""):
            continue
        if "resume" not in codex_of(pane):
            continue  # a session a person starts: the review is theirs
        known = known or sources()
        trusted, present = known
        if not present or not present <= trusted:
            continue  # a hook source the person never trusted
        answered.append((pane, name, "hooks"))
        if dry:
            continue
        target = ao.checked_pane(pane)
        key(target, "Down")
        sleep(0.4)
        if not CODEX_TRUST_ALL.search(_foot(screen_of(pane) or "")):
            answered.pop()
            continue  # the choice did not move to "Trust all": press nothing blind
        key(target, "Enter")
        sleep(1.5)
    return answered


def agent_panes() -> list[tuple[str, str]]:
    """Each tmux pane that runs Claude Code: (pane id, session name)."""
    out = subprocess.run(["tmux", "list-panes", "-a", "-F", "#{pane_id}\t#{pane_current_command}\t#{session_name}"],
                         capture_output=True, text=True, timeout=10).stdout
    return [(pane, name) for pane, command, name in (line.split("\t", 2) for line in out.splitlines() if line.count("\t") == 2)
            if command == "claude" and re.match(r"^%[0-9]+$", pane)]


def accept_credit_switches(*, panes: Callable[[], list[tuple[str, str]]] = agent_panes,
                           screen_of: Callable[[str], str | None] | None = None,
                           press: Callable[[str], None] | None = None, own: str | None = None,
                           cannot_pay: Callable[[], bool] | None = None, dry: bool = False) -> list[tuple[str, str]]:
    """Press Enter in each agent pane stopped at "Fable now runs on usage credits" with "Switch to … and
    continue" selected, when the account cannot pay with credits: the switch is what the person would
    choose. Guillaume, 2026-12-05, after two crashes stopped the resumed sessions there: accepting it
    "should be automated". Returns the (pane, session) answered."""
    from tide_runtime import agent_open as ao
    from tide_runtime.launchers import account_model

    cannot_pay = cannot_pay or (lambda: account_model("claude-fable") != "claude-fable")
    if not cannot_pay():
        return []
    screen_of = screen_of or ao.pane_screen
    press = press or (lambda pane: subprocess.run(["tmux", "send-keys", "-t", pane, "Enter"], check=True, timeout=10))
    own = os.environ.get("TMUX_PANE", "") if own is None else own
    answered: list[tuple[str, str]] = []
    for pane, name in panes():
        if pane == own:
            continue
        screen = screen_of(pane)
        if screen and on_credits_dialog(screen):
            if not dry:
                press(ao.checked_pane(pane))
            answered.append((pane, name))
    return answered
