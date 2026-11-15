# Ref: jgwill/Miadi#1025
"""The factory judges the drafts a person flagged for its judgment.

A person flags a ``mctgo`` draft ready and leaves the moment to the factory (``tide drafts ready
<id> --judged``, Episode 548 R1). Until 2026-11-15 nothing read that flag: two of Guillaume's
drafts waited two days and he could not tell ("I told the factory that there are some draft that
she might decide to send and trigger a session. And I don't even know if that happens."). This is
the scheduler of Episode 548's ``pre-session-draft-ready.md``, R3, as a command and a timer, not
as a seat that has to be awake.

For each draft flagged judged, ``judge``:

1. Holds without asking when the act would be refused anyway: the draft belongs to an earlier tmux
   server, names no session ``mctgo`` can start, a session of that name already runs, or one of
   the checks ``tide drafts run --agent`` makes fails (its pane is gone or runs no shell, the pane
   does not show the flagged text, the pane-write-guard objects, a focused terminal shows it).
   No call, no cost.
2. Gathers what it reads, in code: the draft's team, target session, version and labels, the
   sessions of the same team that run an agent and whether each works or waits, the hour, and
   whether a person is at a terminal. No word of the draft: Jev receives labels, names and facts.
3. Asks Jev (``jev-1.14.0``, one call) whether now is the moment, the way Episode 564's
   ``advance-gate.mjs`` asks whether to advance: a pinned model, a versioned question set, one
   record per decision in a ledger beside the factory's others (``~/.miadi/decisions``).
4. Acts at the bar: ``now`` at 0.8 or more with no reason to wait read true, and the flag as the
   person's word, calls the act that exists (``pane_drafts.run`` with ``agent``). Below, it writes
   why and when it looks again.

Every decision is one ``tide.draft.scheduled`` event on the draft, with the score and the bar. A
hold that repeats the last one writes nothing.

The questions (version ``QUESTIONS_VERSION``). ``now`` is a noul, so its number is a probability
of yes and the 0.8 bar is a bar on that probability (Episode 564's study, 1.3). Its criteria say
what a good moment is: few of the team's sessions work now, whatever the hour and wherever the
person is. Version 0.1.0 asked the question without saying so and Jev answered that it could not
tell: 0.18 to 0.57 on five moments (2026-11-15), under the bar on every one. The reasons to
wait are nouls too; one read at 0.5 or more, or between 0.4 and 0.6, holds whatever ``now`` says
(the study's S5), and so does one Jev did not answer. The six triggers of the study's S1 are not
asked: they guard an act the person did not ask for, and here the flag is the person's word on
this exact text, by its digest. What the scheduler adds is the moment, and it reads no words to
judge anything else by.

The timer is off until ``tide drafts judge-timer on`` writes ``<state>/drafts/judge-timer.json``.
The daemon then calls ``tick`` when a look is due. Turning it on lets tide start agents by itself
and spend one Jev call per judged draft at each look.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import subprocess
import time
from typing import Callable
import urllib.error
import urllib.request

from tide_runtime import pane_drafts
from tide_runtime.pane_drafts import Draft, DraftStore, PaneView

MODEL = "jev-1.14.0"
QUESTIONS_VERSION = "0.2.0"
BAR = 0.8  # on `now`, a noul: a probability of yes
WAIT_AT = 0.5  # a reason to wait read at or above this holds whatever `now` says
UNSURE = (0.4, 0.6)  # a reason read in this band holds too
DEFAULT_LOOK_MINUTES = 60.0
MIN_LOOK_MINUTES = 5.0
MAX_RUNNING = 12  # same-team sessions named to Jev: its accuracy falls as the state grows
MAX_TOUCHES = 16
FLAG = "The person flagged this draft ready and asked the factory to choose the moment to start its session."
FACTORY_ENV = "MIADI_FACTORY_PERSON"
LEDGER_ENV = "TIDE_DRAFT_JUDGE_LEDGER"
TIMER_FILE = "judge-timer.json"

QUESTIONS: dict[str, dict] = {
    "now": {
        "type": "noul",
        "instructions": ("The person flagged `draft` and asked the factory to start `draft.session` at a good moment, "
                         "without asking them again. Is now a good moment?"),
        "criteria": {
            "true": ("A good moment: `moment.team_load` says few of the team's sessions work now, so a new session "
                     "has room. It does not matter that the person is away or that it is early or late: they asked "
                     "the factory to start it."),
            "false": ("Not a good moment: `moment.team_load` says many of the team's sessions work now, so a new "
                      "session would compete with them."),
        },
    },
    "same_work_running": {
        "type": "noul",
        "instructions": "Is a session in `running` named for the same work as `draft.session`?",
        "criteria": {
            "true": "A running session's name says it does the same work.",
            "false": "No running session's name says so.",
        },
    },
}
REASONS = tuple(name for name in QUESTIONS if name != "now")

# A key belongs to the service that issued it and is only ever sent to that service (the decider
# of jgwill/smcraft, examples/decision-gate/lane-check/lib/decider.mjs, which this follows).
PROVIDERS = (
    ("jev-ai.pro", "JEV_AI_API_KEY", "JEV_AI_BASE_URL", "https://jev-ai.pro/api"),
    ("typesafe.ai", "TYPESAFE_API_KEY", "TYPESAFE_BASE_URL", "https://api.typesafe.ai"),
)
RESENDABLE = (429, 502, 503, 529)  # confirmed failures: a resend cannot double a charge
FAILURES = {
    401: "the key is missing, invalid or revoked, or it was sent to the wrong service",
    402: "insufficient balance, or spending is paused",
    422: "the request is invalid; it is not resent unchanged",
    429: "rate or capacity limit",
}
MAX_BODY_BYTES = 256_000
_TEAM_IN_NAME = re.compile(r"^[tT](\d+)-")


class JevError(RuntimeError):
    """Jev gave no usable answer. The message never holds the key."""


# ---------------------------------------------------------------------------
# What the judgment reads
# ---------------------------------------------------------------------------


@dataclass
class Seat:
    """One tmux session that runs an agent."""

    session: str
    team: str
    status: str  # "working", "waiting" or "unknown"


@dataclass
class World:
    """What runs on this host at the moment of a judgment, gathered once for every draft."""

    server_started: float
    panes: dict[str, PaneView] = field(default_factory=dict)
    sessions: set[str] = field(default_factory=set)
    seats: list[Seat] = field(default_factory=list)
    focused: set[str] | None = None  # None: no terminal of this server ever reported focus
    last_key_at: float = 0.0  # the newest key pressed at any terminal, 0 when unknown


def _team_of(session: str, binding: dict | None) -> str:
    team = (binding or {}).get("team")
    team_id = str(team.get("id") or "") if isinstance(team, dict) else ""
    if team_id and team_id != "unassigned":
        return team_id
    named = _TEAM_IN_NAME.match(session)
    return f"T{named.group(1)}" if named else ""


def _status(agent: dict) -> str:
    return {"busy": "working", "idle": "waiting"}.get(str(agent.get("status") or ""), "unknown")


def gather(store: DraftStore) -> World:
    """Read tmux and the agents' records once: panes, sessions, who runs an agent, focus, the last key."""
    from tide_runtime.pane_agents import PaneAgentResolver, bindings_path, load_bindings

    started = pane_drafts.tmux_server_started()
    focused = pane_drafts.focus_for(store, started)
    panes = pane_drafts.list_panes(focused)
    socket_path = pane_drafts._tmux("display-message", "-p", "#{socket_path}").strip()
    resolver = PaneAgentResolver(socket_path, started)
    bindings = load_bindings(bindings_path(), socket_path, started)
    seats: dict[str, Seat] = {}
    for view in panes.values():
        try:
            agent = resolver.agent_for(view.pane_pid, view.session, view.window, view.pane)
        except Exception:  # an agent that cannot be read never costs the judgment
            agent = None
        if not (isinstance(agent, dict) and agent.get("state") == "running"):
            continue
        status = _status(agent)
        seat = seats.get(view.session)
        if seat is None:
            seats[view.session] = Seat(view.session, _team_of(view.session, bindings.get((view.session, view.window, view.pane))), status)
        elif status == "working" or seat.status == "unknown":
            seat.status = status
    last_key = 0.0
    try:
        for line in pane_drafts._tmux("list-clients", "-F", "#{client_activity}").splitlines():
            last_key = max(last_key, float(line.strip() or 0))
    except (RuntimeError, ValueError, OSError, subprocess.SubprocessError):
        pass
    return World(started, panes, {view.session for view in panes.values()}, list(seats.values()), focused, last_key)


def _ago(seconds: float) -> str:
    seconds = max(seconds, 0.0)
    if seconds < 5400:
        return f"{max(int(seconds // 60), 1)} minutes"
    if seconds < 48 * 3600:
        return f"{int(round(seconds / 3600))} hours"
    return f"{int(round(seconds / 86400))} days"


def part_of_day(hour: int) -> str:
    """The hour as words: Jev reads a time as text, not as a quantity it can compare."""
    for upto, name in ((6, "night"), (8, "early morning"), (12, "morning"), (18, "afternoon"), (22, "evening")):
        if hour < upto:
            return name
    return "late evening"


def flagged_at(store: DraftStore, draft_id: str) -> float:
    """When the draft was last flagged ready, from its events, or 0."""
    at = 0.0
    try:
        with open(store.events_path) as handle:
            for line in handle:
                if '"tide.draft.readied"' not in line or draft_id not in line:
                    continue
                try:
                    event = json.loads(line)
                    if event.get("subject", {}).get("id") == f"draft:{draft_id}":
                        at = datetime.fromisoformat(event["occurred_at"]).timestamp()
                except (ValueError, KeyError, TypeError):
                    continue
    except OSError:
        pass
    return at


def touches(draft: Draft) -> list[str]:
    """What the draft is about, as its labels name it: addresses, packages, capabilities, issues and
    repositories. Never its paths, which describe this host, and never its words."""
    target = draft.target or {}
    labels = pane_drafts.draft_labels(draft.text, target.get("team", ""), draft.cwd)
    found: list[str] = []
    for kind in ("addresses", "issues", "packages", "capabilities", "repositories"):
        for value in labels.get(kind, []):
            if value not in found:
                found.append(value)
    return found[:MAX_TOUCHES]


def name_words(session: str) -> set[str]:
    """The words of a session's name that say what it works on: no team prefix, no date stamp."""
    return {word for word in re.split(r"[^a-z0-9]+", session.lower())
            if len(word) >= 3 and not word.isdigit() and not re.fullmatch(r"[a-z]\d+", word)}


def closest_session(draft: Draft, world: World) -> str:
    """The same-team session whose name shares the most words with the draft's session, or ""."""
    target = draft.target or {}
    team, wanted = str(target.get("team") or ""), name_words(str(target.get("session") or ""))
    shared = [(len(wanted & name_words(seat.session)), seat.session) for seat in world.seats
              if team and seat.team.lower() == team.lower()]
    best = max(shared, key=lambda pair: (pair[0], pair[1]), default=(0, ""))
    return best[1] if best[0] else ""


def build_state(draft: Draft, world: World, now: float, *, flagged: float = 0.0) -> dict:
    """The state Jev reads for one draft. Everything in it is computed here: no word of the draft."""
    target = draft.target or {}
    team = str(target.get("team") or "")
    wanted = name_words(str(target.get("session") or ""))
    same_team = [seat for seat in world.seats if team and seat.team.lower() == team.lower()]
    # Filtered here, not by Jev: the sessions named most like the draft's first, then those working.
    same_team.sort(key=lambda seat: (-len(wanted & name_words(seat.session)), seat.status != "working", seat.session))
    working = sum(seat.status == "working" for seat in same_team)
    waiting = sum(seat.status == "waiting" for seat in same_team)
    load = (f"{team} has {len(same_team)} sessions with an agent running. {working} of them work now, "
            f"{waiting} wait for input." if same_team else f"{team} has no session with an agent running.")
    if len(same_team) > MAX_RUNNING:
        load += f" `running` names {MAX_RUNNING} of them: those named most like `draft.session` first, then those working."
    if world.focused is None:
        person = "Unknown: no terminal on this host reports focus."
    elif world.focused:
        person = "The person is at a terminal now: a terminal has focus."
    else:
        person = "The person is at no terminal: none has focus."
        if world.last_key_at:
            person += f" The last key pressed at a terminal was {_ago(now - world.last_key_at)} ago."
    local = datetime.fromtimestamp(now)
    described: dict = {"team": team, "session": str(target.get("session") or ""), "flag": FLAG, "version": draft.version}
    if flagged:
        described["flagged"] = f"{_ago(now - flagged)} ago"
    found = touches(draft)
    if found:
        described["touches"] = found
    return {
        "draft": described,
        "running": [{"session": seat.session, "agent": seat.status} for seat in same_team[:MAX_RUNNING]],
        "moment": {
            "time": local.strftime("%A %H:%M"),
            "part_of_day": part_of_day(local.hour),
            "team_load": load,
            "person": person,
        },
    }


# ---------------------------------------------------------------------------
# Asking Jev
# ---------------------------------------------------------------------------


def _env_file_value(name: str, env: dict) -> str:
    """One literal line of ``${TYPESAFE_ENV_FILE:-~/.env}``. The file is read, never sourced."""
    path = Path(env.get("TYPESAFE_ENV_FILE") or Path.home() / ".env")
    try:
        lines = path.read_text().splitlines()
    except OSError:
        return ""
    pattern = re.compile(rf"^\s*(?:export\s+)?{re.escape(name)}\s*=\s*(.*?)\s*$")
    for line in lines:
        match = pattern.match(line)
        if match:
            value = match.group(1)
            if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
                value = value[1:-1]
            return value
    return ""


def resolve_provider(env: dict | None = None) -> dict | None:
    """The service to call and its key: the environment first, then the env file."""
    env = dict(os.environ) if env is None else env
    for read in (lambda name: env.get(name, ""), lambda name: _env_file_value(name, env)):
        for service, key_name, base_name, base in PROVIDERS:
            key = read(key_name)
            if not key:
                continue
            root = (env.get(base_name) or _env_file_value(base_name, env) or base).rstrip("/")
            return {"service": service, "key": key, "url": f"{root}/v1/systemone"}
    return None


def _error_text(error: urllib.error.HTTPError) -> str:
    """The service's own message for a refused call, shortened."""
    try:
        body = json.loads(error.read().decode())
        message = (body.get("error") or {}).get("message") or (body.get("detail") or {}).get("message")
    except (ValueError, OSError, AttributeError):
        return ""
    return f": {str(message)[:200]}" if message else ""


def ask_jev(request: dict, *, provider: dict | None = None,
            opener: Callable[..., object] = urllib.request.urlopen, attempts: int = 3,
            sleep: Callable[[float], None] = time.sleep, timeout: float = 60.0) -> dict:
    """One decision call. It is resent only after a confirmed failure (429, 502, 503, 529). A
    timeout or a lost connection leaves the outcome uncertain and the call may already be charged,
    so it is reported and never replayed."""
    body = json.dumps(request).encode()
    if len(body) > MAX_BODY_BYTES:
        raise JevError(f"the request is {len(body)} bytes of JSON, the limit is {MAX_BODY_BYTES}")
    provider = provider or resolve_provider()
    if not provider:
        raise JevError("no JEV_AI_API_KEY or TYPESAFE_API_KEY in the environment or in ~/.env")
    url = provider["url"]
    last = ""
    for attempt in range(1, attempts + 1):
        call = urllib.request.Request(url, data=body, method="POST", headers={
            "Authorization": f"Bearer {provider['key']}", "Content-Type": "application/json",
            "Accept": "application/json", "User-Agent": "ironsilk-tide"})
        try:
            with opener(call, timeout=timeout) as response:  # type: ignore[attr-defined]
                answer = json.loads(response.read().decode())
                headers = response.headers
        except urllib.error.HTTPError as error:
            run_id = error.headers.get("x-jev-run-id") if error.headers else None
            last = (f"{error.code} from {url}" + _error_text(error)
                    + (f" ({FAILURES[error.code]})" if error.code in FAILURES else "")
                    + (f" [run {run_id}]" if run_id else ""))
            if error.code not in RESENDABLE or attempt == attempts:
                break
            try:
                after = float(error.headers.get("retry-after") or 0)
            except (TypeError, ValueError):
                after = 0.0
            sleep(after if after > 0 else float(2 ** (attempt - 1)))
            continue
        except (urllib.error.URLError, OSError, ValueError) as error:
            raise JevError(f"no answer from {url} ({type(error).__name__}); the outcome is uncertain, "
                           "so the call was not resent") from None
        if not isinstance(answer, dict) or not isinstance(answer.get("answers"), dict):
            raise JevError(f"{url} answered without an answers object")
        billing = dict(answer.get("billing") or {}) if isinstance(answer.get("billing"), dict) else {}
        for header, key in (("x-jev-run-id", "run_id"), ("x-jev-paid-input-tokens-used", "paid_input_tokens_used")):
            value = headers.get(header) if headers else None
            if value is not None:
                billing[key] = value
        return {"answers": answer["answers"], "model": answer.get("model"), "service": provider["service"], "billing": billing}
    raise JevError(last or f"no answer from {url}")


def read_noul(answer: object) -> float | None:
    """A noul's probability of yes, or None when the answer is missing or outside 0 to 1."""
    if not isinstance(answer, dict) or answer.get("type") != "noul":
        return None
    value = answer.get("noul")
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= value <= 1:
        return None
    return float(value)


def band(now_p: float | None, reasons: dict[str, float | None]) -> tuple[str, list[str], str]:
    """``("run" | "wait", the reasons that hold, why)``. Run only at the bar with no reason holding."""
    holding = [name for name, p in reasons.items()
               if p is None or p >= WAIT_AT or UNSURE[0] <= p < UNSURE[1]]
    parts: list[str] = []
    if now_p is None:
        parts.append("Jev did not answer whether now is the moment")
    elif now_p < BAR:
        parts.append(f"now {now_p:.2f} is under the bar {BAR}")
    for name in holding:
        p = reasons[name]
        parts.append(f"{name} was not answered" if p is None else f"{name} {p:.2f} is a reason to wait")
    if parts:
        return "wait", holding, "; ".join(parts)
    return "run", [], f"now {now_p:.2f} is at or above the bar {BAR} and no reason to wait read true"


# ---------------------------------------------------------------------------
# The ledger
# ---------------------------------------------------------------------------


def ledger_path(env: dict | None = None) -> Path:
    env = dict(os.environ) if env is None else env
    return Path(env.get(LEDGER_ENV) or Path.home() / ".miadi" / "decisions" / "draft-judge.jsonl")


def read_ledger(path: Path) -> list[dict]:
    try:
        lines = path.read_text().splitlines()
    except OSError:
        return []
    records = []
    for line in lines:
        try:
            record = json.loads(line)
        except ValueError:
            continue
        if isinstance(record, dict):
            records.append(record)
    return records


def _append(path: Path, record: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
    with os.fdopen(fd, "a") as handle:
        handle.write(json.dumps(record, separators=(",", ":")) + "\n")


def last_judgments(path: Path | None = None) -> dict[str, dict]:
    """The newest decision per draft id, as ``tide drafts list --json`` shows it: no state, no words."""
    newest: dict[str, dict] = {}
    for record in read_ledger(path or ledger_path()):
        if record.get("kind") != "decision" or not str(record.get("draft", "")).startswith("draft:"):
            continue
        newest[record["draft"][len("draft:"):]] = {
            key: record.get(key) for key in ("id", "at", "decision", "asked", "now", "bar", "reasons", "why",
                                             "next_look_at", "dry_run", "sent", "by")
            if record.get(key) is not None}
    return newest


# ---------------------------------------------------------------------------
# The judgment
# ---------------------------------------------------------------------------


def hold_without_asking(draft: Draft, world: World, store: DraftStore, *,
                        read_screen: Callable[[str, int], str], guard: Callable[[str], int],
                        prompt: re.Pattern[str]) -> str:
    """Why the act would be refused now, or "". A draft held here costs no call."""
    if draft.server_started != world.server_started:
        return "it belongs to an earlier tmux server: it waits for the restore"
    target = draft.target
    if not (target and target["session"] and pane_drafts.SESSION_NAME.fullmatch(target["session"])):
        return "it names no session mctgo can start"
    if target["session"] in world.sessions:
        return f"a session named {target['session']} already runs"
    # The checks `tide drafts run --agent` makes before Enter.
    return pane_drafts._hold_reason(draft, store, world.panes, read_screen, guard, prompt,
                                    expected=draft.ready_digest, focus=True)


def judge(
    store: DraftStore,
    *,
    only: str = "",
    dry_run: bool = False,
    by: str = "",
    next_look: float | None = None,
    world: World | None = None,
    ask: Callable[[dict], dict] = ask_jev,
    act: Callable[..., list[dict]] = pane_drafts.run,
    read_screen: Callable[[str, int], str] = pane_drafts.capture,
    guard: Callable[[str], int] = pane_drafts.pane_write_guard,
    now: float | None = None,
    prompt: re.Pattern[str] | None = None,
    ledger: Path | None = None,
) -> list[dict]:
    """Judge every draft flagged judged (or ``only``): one decision record each, newest last.

    ``by`` is the node that judges, the actor of each event and of the run. A real judgment needs
    it; a dry run without one is recorded as this command on this host. ``next_look`` is when the
    timer looks again, None when nothing is set to."""
    now = time.time() if now is None else now
    by = pane_drafts.person(by)
    if not by:
        if not dry_run:
            raise LookupError(f"name who judges: --by <node id>, or {FACTORY_ENV}")
        by = f"tide-drafts-judge@{store.instance}"
    ledger = ledger or ledger_path()
    prompt = prompt or pane_drafts.prompt_pattern()
    drafts = store.read()
    if only:
        chosen = pane_drafts.find(drafts, only)
        if not (chosen.state == "ready" and chosen.scheduler == "judged"):
            raise LookupError(f"draft {chosen.id} is not flagged judged: the factory judges only a draft its person flagged judged")
        judged = [chosen]
    else:
        judged = [d for d in drafts if d.state == "ready" and d.scheduler == "judged"]
    if not judged:
        return []
    world = gather(store) if world is None else world
    earlier = [r for r in read_ledger(ledger) if r.get("kind") == "decision"]
    records: list[dict] = []
    for draft in judged:
        target = draft.target or {}
        at = pane_drafts._now_iso(now)
        record: dict = {
            "kind": "decision",
            "id": f"dj-{datetime.fromtimestamp(now, timezone.utc).strftime('%Y%m%d%H%M%S')}{int(now * 1000) % 1000:03d}-{draft.id[:6]}",
            "at": at, "questions_version": QUESTIONS_VERSION, "requested_model": MODEL,
            "draft": f"draft:{draft.id}", "team": target.get("team") or None,
            "target_session": target.get("session") or None, "version": draft.version,
            "digest": draft.ready_digest, "flagged_by": draft.ready_by or None, "by": by, "dry_run": dry_run,
            "bar": BAR, "wait_at": WAIT_AT, "unsure": list(UNSURE),
        }
        hold = hold_without_asking(draft, world, store, read_screen=read_screen, guard=guard, prompt=prompt)
        if hold:
            record.update(asked=False, decision="wait", why=hold, holding=[])
            last = next((r for r in reversed(earlier) if r.get("draft") == record["draft"]), None)
            if last and not last.get("asked") and last.get("why") == hold and bool(last.get("dry_run")) == dry_run:
                records.append({**record, "id": last.get("id"), "at": last.get("at"), "unchanged": True})
                continue
        else:
            state = build_state(draft, world, now, flagged=flagged_at(store, draft.id))
            record.update(asked=True, state=state)
            try:
                result = ask({"state": state, "model": MODEL, "questions": QUESTIONS})
            except JevError as error:
                record.update(decision="wait", why=f"Jev gave no answer: {error}", holding=[], now=None, reasons={})
            else:
                answers = result.get("answers") or {}
                now_p = read_noul(answers.get("now"))
                reasons = {name: read_noul(answers.get(name)) for name in REASONS}
                decision, holding, why = band(now_p, reasons)
                closest = closest_session(draft, world)
                if "same_work_running" in holding and closest:
                    why += f" (the running session named most like it: {closest})"
                billing = result.get("billing") or {}
                record.update(decision=decision, why=why, holding=holding, now=now_p, reasons=reasons,
                              model=result.get("model"), service=result.get("service"),
                              paid_input_tokens=billing.get("paid_input_tokens_used"), run_id=billing.get("run_id"))
        if record["decision"] == "wait" and next_look:
            record["next_look_at"] = pane_drafts._now_iso(next_look)
        event = store.emit(
            draft, "scheduled", now, by=by, by_kind="agent", decision=record["decision"], asked=record["asked"],
            score=record.get("now"), bar=BAR, reason=record["why"],
            reasons={k: v for k, v in (record.get("reasons") or {}).items() if v is not None} or None,
            next_look_at=record.get("next_look_at"), dry_run=dry_run or None, scheduler="judged",
            flagged_by=draft.ready_by or None, model=record.get("model"),
            questions_version=QUESTIONS_VERSION if record["asked"] else None, decision_id=record["id"])
        record["event"] = event["id"]
        if record["decision"] == "run" and not dry_run:
            try:
                ran = act(store, draft.id, by=by, agent=True)[-1]["payload"]
                record.update(sent=bool(ran.get("sent")), run_reason=ran.get("reason"))
            except LookupError as error:
                record.update(sent=False, run_reason=str(error))
        _append(ledger, record)
        earlier.append(record)
        records.append(record)
    return records


def describe(record: dict) -> str:
    """One line per decision for ``tide drafts judge``."""
    score = "not asked" if not record.get("asked") else ("no answer" if record.get("now") is None else f"now {record['now']:.2f}")
    if record.get("unchanged"):
        outcome = "unchanged since " + str(record.get("at"))
    elif record["decision"] == "wait":
        outcome = f"looks again {record['next_look_at']}" if record.get("next_look_at") else "looks again when tide drafts judge runs"
    elif record.get("dry_run"):
        outcome = "dry run: nothing sent"
    else:
        outcome = "sent" if record.get("sent") else f"held: {record.get('run_reason') or ''}"
    return (f"tide.draft.scheduled  {record['draft']}  {record.get('target_session') or ''}  {record['decision']}  "
            f"{score} / bar {record['bar']}  {record['why']}  {outcome}")


# ---------------------------------------------------------------------------
# The timer: off until its switch file says on
# ---------------------------------------------------------------------------


@dataclass
class Timer:
    enabled: bool = False
    every_minutes: float = DEFAULT_LOOK_MINUTES
    by: str = ""
    turned_on_at: str = ""
    last_tick_at: float = 0.0


def timer_path(store: DraftStore) -> Path:
    return store.root / TIMER_FILE


def load_timer(store: DraftStore) -> Timer:
    """The switch. Without its file the timer is off."""
    try:
        raw = json.loads(timer_path(store).read_text())
    except (OSError, ValueError):
        return Timer()
    if not isinstance(raw, dict):
        return Timer()
    try:
        every = max(float(raw.get("every_minutes") or DEFAULT_LOOK_MINUTES), MIN_LOOK_MINUTES)
        last = float(raw.get("last_tick_at") or 0)
    except (TypeError, ValueError):
        every, last = DEFAULT_LOOK_MINUTES, 0.0
    return Timer(raw.get("enabled") is True, every, str(raw.get("by") or ""), str(raw.get("turned_on_at") or ""), last)


def _write_timer(store: DraftStore, timer: Timer) -> None:
    store.root.mkdir(parents=True, exist_ok=True, mode=0o700)
    path = timer_path(store)
    tmp = path.with_suffix(".json.tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as handle:
        json.dump({"enabled": timer.enabled, "every_minutes": timer.every_minutes, "by": timer.by,
                   "turned_on_at": timer.turned_on_at, "last_tick_at": timer.last_tick_at}, handle, indent=1)
    os.replace(tmp, path)


def set_timer(store: DraftStore, on: bool, *, every_minutes: float = DEFAULT_LOOK_MINUTES, by: str = "",
              now: float | None = None) -> Timer:
    """Turn the timer on or off. On needs the node that judges: the actor of every start it makes."""
    now = time.time() if now is None else now
    if not on:
        timer = load_timer(store)
        timer.enabled = False
        _write_timer(store, timer)
        return timer
    by = pane_drafts.person(by or os.environ.get(FACTORY_ENV, ""))
    if not by:
        raise LookupError(f"name who judges: --by <node id>, or {FACTORY_ENV}")
    timer = Timer(True, max(every_minutes, MIN_LOOK_MINUTES), by, pane_drafts._now_iso(now), 0.0)
    _write_timer(store, timer)
    return timer


def timer_due(timer: Timer, now: float) -> bool:
    return timer.enabled and bool(timer.by) and now - timer.last_tick_at >= timer.every_minutes * 60


def tick(store: DraftStore, *, now: float | None = None, **kwargs: object) -> list[dict]:
    """One look of the timer, when it is on and a look is due: the daemon calls this every minute.

    The look is stamped before it runs, so a look that fails is not repeated, and paid for, a
    minute later."""
    now = time.time() if now is None else now
    timer = load_timer(store)
    if not timer_due(timer, now):
        return []
    timer.last_tick_at = now
    _write_timer(store, timer)
    return judge(store, by=timer.by, next_look=now + timer.every_minutes * 60, now=now, **kwargs)  # type: ignore[arg-type]

