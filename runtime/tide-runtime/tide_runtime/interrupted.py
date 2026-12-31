# Ref: jgwill/gaia#97, jgwill/Miadi#869
"""Sessions a restore finds cut off, where each stood, and the first line each is told.

The miadi-session-observability plugin (0.1.27) writes ``<state>/miadi/working/<session_id>.json``
when a session takes a prompt, and removes it when the reply ends or the session exits. A file
older than the running tmux server names a session that was still working when that server ended,
by a reboot, a crash or a kill-server, unless its transcript ends with the person interrupting it.
``tide agents restore`` brings such a session back before the others, and its resume command
carries one line as the first prompt: the request it was working on, and to check the live state
and continue until it is finished (William, 2026-10-31). The line does not say why the work
stopped, because the agent's next step is the same whatever the cause (2026-11-05). Once that
command is sent the file moves to ``working/briefed/``, so a second restore says nothing.

The marker says a reply began and did not end, and a session waiting for the person has that too:
no Stop fires while a plan or a question is open. On 2026-11-09 a plan waiting for approval was
briefed to "continue until it is finished", came back in bypass mode, and was carried out and
pushed unaccepted (session ec176d84). So the transcript is read first (``turn_at_cut``): the
permission mode the session was in and the tool, if any, that was waiting for the person.
``first_prompt`` turns that into what the session is told. Nothing but the person answers a plan
or a question. A plan comes back in plan mode and is presented again unchanged. Miette's seat, when
the plan has one, is told to listen again. The insight she filed is named to the planner, who
reports it and changes nothing on her word.

``--dangerously-skip-permissions`` beats ``--permission-mode plan`` on the same command line, and
the launch aliases carry it, so a bypass launch enters plan mode through ``/plan``. Any other launch
resumes in plan mode by itself, and there ``/plan <text>`` shows the plan and drops the text
(measured on claude 2026-11-09), so it gets the text alone.

A session whose reply had ended can still be waiting on a shell, a monitor or a subagent it left in
the background. They end with the machine, and Claude Code says so only with the next prompt, so
the session would sit silent (2026-11-09: a fourth UI reading died with the reboot and its session
never committed). ``open_background`` names what the last prompt's turn left running, from the day
before the cut, and the session is woken with those names: it knows why it started them, so it
decides what to start again. tide restarts none of them.

A listener or a watch outlives the turn that started it: the person talks with the session
afterwards, or it waits for days. On 2026-11-24 seven sessions were listening when gaia rebooted,
five Mia companions on their episode and the factory's mail watch among them, and none was woken:
their launch was older than the last prompt, older than a day, or further back than the tail read.
Claude Code (2.1.331) wrote "Background shell command didn't finish before the previous session
ended" in each on resume, as a note that starts no reply. Claude Code's own status says which
sessions these are: ``shell`` is a session whose reply ended while a shell of its own still ran
(``SHELL_STATUS``, kept in tide's snapshot). Such a session is always woken, and its launches are
read from the start of its process, whatever was asked after them (jgwill/Miadi#869).

A Mia companion that had finished its reply is not woken (jgwill/Miadi#1207). Its open launch is the
companion's listener (``mia-listen.mjs await``, named ``LISTENER``), and the wake-up made it reload its
whole conversation to start the listener again and say nothing was left: on 2026-12-06 one such wake cost
about 9% of a five-hour window, and gaia reboots several times a night. It relaunches silent, and the
capture service wakes it when a take arrives in its episode. Until 2026-12-15 any other shell open beside
the listener still woke it: the seat of Episode 587 kept a mail watch, and was woken 14 times to say that
nothing was left, at about 200,000 tokens a time. Its listener says it had finished and was waiting for a
person, so that decides now, whatever else ran: a watch it left stays down until the person is back. A
session cut mid-reply keeps its line. A task the session stopped itself (``TaskStop``) has ended: no
notification names its end, only the call does. In code mode a shell command is recorded as a Bash call with an
id ``repl_…`` and no ``run_in_background``: one that moved to the background has a ``backgroundTaskId`` in
its result, and its end names that id. Before 2026-12-06 tide read neither, so every code-mode seat with a
shell got the line without names.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import datetime
import json
import os
from pathlib import Path
import re

REQUEST_CHARS = 400
# How every briefing begins. A briefing goes on the resume command line, so the agent's argv keeps
# it, and the next restore must not send it again (launchers.strip_resume_flags). The first form is
# what releases before 0.9.73 wrote, and agents still run with it on their command line.
BRIEFING_OPENING = (r"^(/plan$|\S+ powered off while you were working on my request of "
                    r"|(/plan )?You were cut off (while working on my request of |in the middle of your work"
                    r"|while your plan was waiting|while your question was waiting|while writing a plan"
                    r"|while background work you started"
                    r"|while the plan you serve"
                    r"|while holding the standing duty ))")  # duties.DUTY_OPENING, jgwill/Miadi#1183
_BRIEFING = re.compile(BRIEFING_OPENING)
# A prompt that came from the machine and not from the person: it is no request to quote back.
_MACHINE_PROMPTS = ("<task-notification", "<cross-session-message",
                    "Tide woke this session, and no person typed")  # session_message.WOKE, jgwill/Miadi#942
_TAIL_BYTES = 64 * 1024
_TURN_TAIL_BYTES = 1024 * 1024
# The tools that hold the turn until the person answers.
PLAN_TOOL = "ExitPlanMode"
QUESTION_TOOL = "AskUserQuestion"
_FINISHED_TASK = re.compile(r"<tool-use-id>((?:toolu|repl)_[\w-]+)</tool-use-id>")
# A Bash launch's result names its task: "Command running in background with ID: bx7k2. …"
_TASK_ID = re.compile(r"\bwith ID: ([\w-]+)")
_BACKGROUND_WINDOW_SECONDS = 24 * 3600
_BACKGROUND_NAMED = 5
# Claude Code's status for a session whose reply ended while a shell it started still runs. A week
# of snapshots on gaia (2026-11-17 to 24) held idle, shell, busy and waiting, and no other.
SHELL_STATUS = "shell"
# The mail watch of 2026-11-24 was launched 1.6 MiB before the end of its transcript, 15 hours earlier.
_SESSION_TAIL_BYTES = 16 * 1024 * 1024
# The Mia companion's listener (mia-episode-companion): what a seat waiting for the person's next take runs.
LISTENER = "mia-listen await"
_LISTENER_COMMAND = re.compile(r"mia-listen\.mjs['\"]?\s+await\b")
ACCEPTED_PLAN = "plan-accepted"  # a Turn.mode: the session had left plan mode with the person's yes
_PERSON_STOPPED = "[Request interrupted by user"


def working_dir() -> Path:
    state = os.environ.get("XDG_STATE_HOME") or str(Path.home() / ".local" / "state")
    return Path(state) / "miadi" / "working"


@dataclass
class Work:
    session_id: str
    started_at: str
    prompt: str
    transcript_path: str
    path: Path


def _epoch(iso: str) -> float:
    try:
        return datetime.fromisoformat(iso.replace("Z", "+00:00")).timestamp()
    except (AttributeError, ValueError):
        return 0.0


def _last_entries(transcript: Path, tail: int) -> list[dict]:
    """The transcript's last ``tail`` bytes as entries, newest first."""
    try:
        with transcript.open("rb") as handle:
            handle.seek(0, os.SEEK_END)
            handle.seek(max(0, handle.tell() - tail))
            data = handle.read()
    except OSError:
        return []
    entries: list[dict] = []
    # Split on newlines only: U+2028 and its kin stay raw inside JSON, and splitlines() cuts there.
    for line in reversed(data.split(b"\n")):
        try:
            entry = json.loads(line)
        except ValueError:
            continue
        if isinstance(entry, dict):
            entries.append(entry)
    return entries


def stopped_by_person(transcript: Path) -> bool:
    """True when the transcript's last user entry is the person interrupting the reply."""
    for entry in _last_entries(transcript, _TAIL_BYTES):
        if entry.get("type") != "user":
            continue
        content = (entry.get("message") or {}).get("content")
        texts = [content] if isinstance(content, str) else [
            part.get("text", "") for part in content or [] if isinstance(part, dict) and part.get("type") == "text"]
        if any(text.startswith(_PERSON_STOPPED) for text in texts):
            return True
        if texts:
            return False
    return False


def interrupted(before: float, directory: Path | None = None) -> dict[str, Work]:
    """The sessions that started a reply before ``before`` (the tmux server's start) and never ended it."""
    found: dict[str, Work] = {}
    for path in sorted((directory or working_dir()).glob("*.json")):
        try:
            data = json.loads(path.read_text())
        except (OSError, ValueError):
            continue
        session_id = str(data.get("session_id") or "")
        started_at = str(data.get("started_at") or "")
        if not session_id or not 0 < _epoch(started_at) < before:
            continue
        transcript = str(data.get("transcript_path") or "")
        if transcript and stopped_by_person(Path(transcript)):
            continue
        found[session_id] = Work(session_id, started_at, str(data.get("prompt") or ""), transcript, path)
    return found


@dataclass(frozen=True)
class Turn:
    """Where a session stood when it was cut off, read from its transcript."""

    mode: str = ""  # the last permission mode recorded; "" when none could be read
    waiting_on: str = ""  # PLAN_TOOL or QUESTION_TOOL when it held the turn for the person
    plan_file: str = ""
    person_answered: bool = False  # a plan or a question of this turn got the person's answer


def turn_at_cut(transcript: Path) -> Turn:
    """The mode, and the tool left open for the person, in a transcript no session is writing.

    Read before the resume: resuming writes an error result for the open tool and ends the dialog.
    """
    mode = waiting = plan_file = ""
    person_answered = False
    answered: set[str] = set()
    refused: set[str] = set()
    looking = True
    for entry in _last_entries(transcript, _TURN_TAIL_BYTES):
        kind = entry.get("type")
        if not mode and kind in ("permission-mode", "user"):
            mode = str(entry.get("permissionMode") or "")
        if looking and kind in ("user", "assistant"):
            content = (entry.get("message") or {}).get("content")
            if isinstance(content, str):
                looking = False
                continue
            for part in reversed(content or []):
                if not isinstance(part, dict):
                    continue
                if part.get("type") == "tool_result":
                    answered.add(str(part.get("tool_use_id")))
                    if part.get("is_error"):
                        refused.add(str(part.get("tool_use_id")))
                elif part.get("type") == "text" and kind == "user":
                    looking = False
                elif part.get("type") == "tool_use" and part.get("name") in (PLAN_TOOL, QUESTION_TOOL):
                    tool_id = str(part.get("id"))
                    if tool_id not in answered:
                        waiting = str(part.get("name"))
                        plan_file = str((part.get("input") or {}).get("planFilePath") or "")
                    else:
                        person_answered = True
                        if part.get("name") == PLAN_TOOL and tool_id not in refused and mode in ("", "plan"):
                            # The record is also written while the dialog is open, so "plan" here
                            # can be older than the person's yes.
                            mode = ACCEPTED_PLAN
                    looking = False
        if mode and not looking:
            break
    return Turn(mode, waiting, plan_file, person_answered)


_BRIEFED_PLAN = re.compile(r"^(/plan )?You were cut off while your plan was waiting for my answer\..*?"
                           r"Read the plan(?: at (.+?))? and present")
_BRIEFED_QUESTION = re.compile(r"^(/plan )?You were cut off while your question was waiting")


def still_unanswered(turn: Turn, work: Work | None) -> Turn:
    """A second cut before the model asked again: the resume closed the tool, the question stands.

    The marker then holds the briefing an earlier restore sent, and nobody has answered since.
    """
    if work is None or turn.waiting_on or turn.person_answered:
        return turn
    plan = _BRIEFED_PLAN.match(work.prompt)
    if plan:
        return replace(turn, waiting_on=PLAN_TOOL, plan_file=plan.group(2) or "")
    if _BRIEFED_QUESTION.match(work.prompt):
        return replace(turn, waiting_on=QUESTION_TOOL)
    return turn


def is_listener(tool_input: dict) -> bool:
    """True for the command that starts a Mia companion's listener."""
    return bool(_LISTENER_COMMAND.search(str(tool_input.get("command") or "")))


def waits_for_a_take(background: tuple[str, ...]) -> bool:
    """True when the Mia listener is among the work a session left open: a companion that had answered
    and was waiting for the person, whatever else it left running."""
    return LISTENER in background


def _task_id(entry: dict, content: object) -> str:
    """The id of the background task a launch's result names, as ``TaskStop`` takes it, or ""."""
    result = entry.get("toolUseResult")
    if isinstance(result, dict) and result.get("backgroundTaskId"):
        return str(result["backgroundTaskId"])
    match = _TASK_ID.search(str(content))
    return match.group(1) if match else ""


def _backgrounded(entry: dict) -> bool:
    """A shell command that moved to the background: code mode records its task id in the result."""
    result = entry.get("toolUseResult")
    return isinstance(result, dict) and bool(result.get("backgroundTaskId"))


def _is_prompt(entry: dict, content: object) -> bool:
    """True for a prompt from the person, or from a restore typing on the person's behalf."""
    if (entry.get("origin") or {}).get("kind") == "human":
        return True
    return isinstance(content, str) and not content.startswith("<")


def open_background(transcript: Path, cut_at: float, since: float | None = None) -> tuple[str, ...]:
    """What the session left running in the background, newest first.

    Without ``since``, only the turn of the last prompt is read, from the day before the cut: an
    older launch died in an earlier crash or was forgotten long ago. With ``since``, the session is
    known to have had a shell running at the cut (``SHELL_STATUS``): every launch from then on that
    nothing ended is named, whatever the person asked after it.
    """
    whole = since is not None
    floor = since if whole else cut_at - _BACKGROUND_WINDOW_SECONDS
    finished: set[str] = set()
    launched_async: set[str] = set()
    stopped: set[str] = set()  # the tasks the session stopped itself, read before their launch
    found: list[str] = []
    for entry in _last_entries(transcript, _SESSION_TAIL_BYTES if whole else _TURN_TAIL_BYTES):
        kind = entry.get("type")
        content = (entry.get("message") or {}).get("content")
        if kind == "queue-operation":
            # Every task's end is queued here first. One that arrives while a reply is being written
            # is never a user entry: 8 of the 53 ends in the mail watch's session were recorded here alone.
            queued = str(entry.get("content") or "")
            if "<status>" in queued:
                finished.update(_FINISHED_TASK.findall(queued))
        elif kind == "user":
            if _is_prompt(entry, content):
                if whole:
                    continue
                break
            if isinstance(content, str):
                if "<status>" in content:
                    finished.update(_FINISHED_TASK.findall(content))
                continue
            for part in content or []:
                if not isinstance(part, dict) or part.get("type") != "tool_result":
                    continue
                if part.get("is_error") or _task_id(entry, part.get("content")) in stopped:
                    finished.add(str(part.get("tool_use_id")))
                elif ("Async agent launched" in str(part.get("content")) or "ackgrounded" in str(part.get("content"))
                      or _backgrounded(entry)):
                    launched_async.add(str(part.get("tool_use_id")))
        elif kind == "assistant" and _epoch(str(entry.get("timestamp") or "")) >= floor:
            for part in reversed(content or []):
                if not isinstance(part, dict) or part.get("type") != "tool_use" or str(part.get("id")) in finished:
                    continue
                tool_input = part.get("input") or {}
                if part.get("name") == "TaskStop":
                    stopped.add(str(tool_input.get("task_id") or tool_input.get("shell_id") or "?"))
                    continue
                launched = str(part.get("id")) in launched_async
                if (part.get("name") == "Monitor"
                        or (part.get("name") == "Bash" and (tool_input.get("run_in_background") or launched))
                        or (part.get("name") in ("Agent", "Task") and launched)):
                    found.append(LISTENER if part.get("name") in ("Bash", "Monitor") and is_listener(tool_input)
                                 else " ".join(str(tool_input.get("description") or part.get("name")).split())[:80])
    named = found[:_BACKGROUND_NAMED]
    if LISTENER in found and LISTENER not in named:  # it decides whether the session is woken
        named[-1] = LISTENER
    return tuple(named)


def transcript_of(session_id: str, cwd: str) -> Path:
    """Where Claude Code keeps a session, for one that left no marker. Its folder is named after
    the folder it started in, and the snapshot may hold a later one."""
    projects = Path.home() / ".claude" / "projects"
    direct = projects / re.sub(r"[^a-zA-Z0-9]", "-", cwd) / f"{session_id}.jsonl"
    return direct if direct.exists() else next(projects.glob(f"*/{session_id}.jsonl"), direct)


@dataclass(frozen=True)
class PlanSeat:
    """The Miette seat that serves a planning session (the miette-plan-insight plugin)."""

    seat: str
    insight: str = ""  # her insight on the plan last presented, when she filed one


def plan_seat(session_id: str, root: Path | None = None) -> PlanSeat | None:
    if root is None:
        state = os.environ.get("XDG_STATE_HOME") or str(Path.home() / ".local" / "state")
        root = Path(os.environ.get("MIADI_MIETTE_STATE_DIR") or Path(state) / "miadi-miette-plan-insight")
    try:
        data = json.loads((root / session_id / "seat.json").read_text())
    except (OSError, ValueError):
        return None
    if not isinstance(data, dict) or not data.get("seat"):
        return None
    insights = [item for item in data.get("insights") or [] if isinstance(item, dict)]
    current = insights[-1] if insights and insights[-1].get("plan") == data.get("last_plan") else {}
    return PlanSeat(str(data["seat"]), str(current.get("file") or ""))


def _in_plan_mode(text: str, bypass: bool) -> str:
    return f"/plan {text}".strip() if bypass else text


def _plan_unanswered(turn: Turn, seat: PlanSeat | None) -> str:
    where = f" at {turn.plan_file}" if turn.plan_file else ""
    text = ("You were cut off while your plan was waiting for my answer. I never answered it, so it is not "
            f"accepted. Do not carry it out. Read the plan{where} and present it again with {PLAN_TOOL}, unchanged.")
    if seat is not None and seat.insight:
        text += (f" Miette filed an insight on it at {seat.insight}: read it and tell me her recommendation "
                 "before you present the plan, and change nothing in the plan on her word.")
    return text


_WHERE_UNKNOWN = ("I could not read where you stood: if a plan or a question of yours was still waiting for "
                  "my answer, present it again and do not carry it out.")


def plan_is_pending(turn: Turn, work: Work | None) -> bool:
    """True when the person still has a plan coming: presented and unanswered, or being written."""
    return turn.waiting_on == PLAN_TOOL or (turn.mode == "plan" and work is not None)


def first_prompt(turn: Turn, work: Work | None, seat: PlanSeat | None = None, bypass: bool = False,
                 background: tuple[str, ...] = (), running: bool = False) -> str:
    """What the resumed session is told first, from where it stood when it was cut off.

    ``running`` says the session had a shell of its own running at the cut (``SHELL_STATUS``): it is
    woken even when ``background`` could name none of it."""
    if turn.waiting_on == PLAN_TOOL:
        return _in_plan_mode(_plan_unanswered(turn, seat), bypass)
    if turn.waiting_on == QUESTION_TOOL:
        text = (f"You were cut off while your question was waiting for my answer. I never answered it. Ask it "
                f"again with {QUESTION_TOOL} and do not act on any of its options until I answer.")
        return _in_plan_mode(text, bypass) if turn.mode == "plan" else text
    if turn.mode == "plan":
        text = ("You were cut off while writing a plan. Finish it and present it with "
                f"{PLAN_TOOL}. Do not carry it out.") if work is not None else ""
        return _in_plan_mode(text, bypass)
    named = "; ".join(f'"{task}"' for task in background)
    named = f": {named}" if named else ""
    if work is None:
        if waits_for_a_take(background):
            return ""  # a companion that had answered: the capture service wakes it (jgwill/Miadi#1207)
        return (f"You were cut off while background work you started was still running{named}. It ended with the "
                "machine. Start again what still matters or finish what it was for, and if nothing does, say so "
                "in one line.") if background or running else ""
    text = briefing(work) if turn.mode else f"{briefing(work)} {_WHERE_UNKNOWN}"
    return f"{text} Background work of yours also ended with the machine{named}." if background or running else text


def seat_briefing(planning: str) -> str:
    """Miette's seat, whose listener ended with the machine, while the plan it serves is unanswered."""
    return (f"You were cut off while the plan you serve was waiting for my answer. Its session {planning} "
            "comes back in plan mode and presents the plan. Arm /miette-listen and write nothing to that session.")


def briefing(work: Work) -> str:
    """The first prompt of the resumed session: one line, so typing it into the pane sends no Enter."""
    request = " ".join(work.prompt.split())
    if len(request) > REQUEST_CHARS:
        request = request[:REQUEST_CHARS].rstrip() + "…"
    when = datetime.fromtimestamp(_epoch(work.started_at)).strftime("%Y-%m-%d %H:%M") if work.started_at else ""
    next_step = "Check the live state of what you had started, then continue until it is finished."
    if not request or request.startswith(_MACHINE_PROMPTS) or _BRIEFING.match(request):
        return f"You were cut off in the middle of your work{f' of {when}' if when else ''}. {next_step}"
    return f"You were cut off while working on my request of {when}: \"{request}\". {next_step}"


def mark_briefed(work: Work) -> None:
    """Move the file aside once the briefing was sent, so a second restore says nothing."""
    done = work.path.parent / "briefed"
    try:
        done.mkdir(mode=0o700, exist_ok=True)
        work.path.replace(done / work.path.name)
    except OSError:
        pass
