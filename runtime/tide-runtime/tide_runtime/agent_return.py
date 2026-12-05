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
"""
from __future__ import annotations

import hashlib
import json
import os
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


def cut_while_up(server_started: float, directory: Path | None = None) -> list[Work]:
    """The markers written after the tmux server started: replies begun under this server that never ended."""
    found: list[Work] = []
    for path in sorted((directory or working_dir()).glob("*.json")):
        try:
            data = json.loads(path.read_text())
        except (OSError, ValueError):
            continue
        session_id = str(data.get("session_id") or "")
        started_at = str(data.get("started_at") or "")
        if session_id and _epoch(started_at) >= server_started > 0:
            found.append(Work(session_id, started_at, str(data.get("prompt") or ""),
                              str(data.get("transcript_path") or ""), path))
    return found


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
                    r.reason = f"cut at work while tmux ran; {pane_id} has held an idle shell since the previous look"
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
