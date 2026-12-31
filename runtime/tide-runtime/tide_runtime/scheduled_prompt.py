"""The tmux delivery action for Tide's one-time scheduler."""
from __future__ import annotations

import json
import os
import re
import subprocess
import time
import uuid
from dataclasses import asdict, dataclass
from functools import lru_cache
from pathlib import Path

from .agent_restore import current_panes, tmux_server
from .pane_agents import bindings_path, load_bindings, PaneAgentResolver, sessiondata_root
from .pane_drafts import read_agent_box, read_folded_box
from . import subscriptions, usage_limit
from .codex_rollout import codex_rollout_path

GUARD = Path(__file__).with_name("pane-write-guard.sh")


@dataclass(frozen=True)
class Recipient:
    session: str
    agent: str
    session_id: str
    pane: str


@lru_cache(maxsize=1)
def _binding_records(path, socket, started, fingerprint):
    # Old quiet sessions can precede the inventory's normal tail window.
    return load_bindings(path, socket, started, tail_bytes=None)


class NotReady(Exception):
    """No terminal input has been sent; a later attempt is safe."""


class Settled(Exception):
    """Nothing is left to send: the job ends without typing, for the reason given."""

# How long after the reset a seat stopped by the usage limit is left to Claude Code's own
# "continue automatically" before it is told to continue.
CONTINUE_GRACE_SECONDS = 180.0
# How long a briefed seat that recorded nothing since the restore is left before it is told again.
SILENT_SECONDS = 120.0


def recipients():
    try:
        socket, started = tmux_server()
    except RuntimeError:
        return []
    if not socket or not started:
        return []
    path = bindings_path()
    try:
        stat = path.stat()
    except FileNotFoundError:
        return []
    records = _binding_records(path, socket, started, (stat.st_ino, stat.st_size, stat.st_mtime_ns))
    resolver = PaneAgentResolver(socket, started, notes={}, binding_records=records)
    found = []
    for key, pane in current_panes().items():
        binding = records.get(key, {})
        if binding.get("event") == "session.end" or not binding.get("session_id"):
            continue
        live = resolver.agent_for(pane.pane_pid, *key)
        if (live and live.get("state") == "running" and live.get("kind") == binding.get("agent")
                and live.get("session_id") == binding["session_id"]):
            found.append(Recipient(pane.session, live["kind"], live["session_id"], pane.pane_id))
    return found


def bind(session, pane=None):
    matches = [r for r in recipients() if r.session == session and (pane is None or pane == r.pane)]
    if len(matches) != 1:
        panes = ", ".join(r.pane for r in matches)
        raise ValueError(f"Select one verified agent in {session}: {panes or 'no matching live binding'}")
    return asdict(matches[0])


def _recipient(target):
    matches = [r for r in recipients() if (r.agent, r.session_id) == (target["agent"], target["session_id"])]
    return matches[0] if len(matches) == 1 else None


ASKS = "a question is open there for a person, and it goes on once that is answered"
# The selected row of a menu. An input box draws a no-break space after its ❯, so a person's own "1. ..." is not one.
_CHOICE = re.compile(r"^\s*❯ \d+\. ")


def _question_open(pane):
    """The pane shows a question and no input box: a plan to approve, a permission, a choice (jgwill/Miadi#942)."""
    if read_agent_box(pane) is not None or read_folded_box(pane) is not None:
        return False
    rows = [row for row in usage_limit.pane_text(pane).splitlines() if row.strip()]
    return any(_CHOICE.match(row) for row in rows[-30:])


def _ready(pane):
    """'' when the pane takes a prompt now, else why to wait."""
    result = subprocess.run(["bash", str(GUARD), pane, "--quiet"], timeout=8)
    if result.returncode:
        why = {1: "composing", 2: "busy", 3: "no pane"}.get(result.returncode, "guard unavailable")
        # The guard takes the rows of a question for words in the box.
        return ASKS if why == "composing" and _question_open(pane) else why
    # The dispatch guard detects activity. Tide's existing box reader also identifies
    # a Claude dialog/menu, which has no writable input box.
    if read_agent_box(pane) != "":
        return ASKS if _question_open(pane) else "waiting for empty agent input"
    flags = subprocess.run(["tmux", "display-message", "-p", "-t", pane,
                            "#{pane_in_mode}|#{bracket_paste_flag}"],
                           capture_output=True, text=True, timeout=5)
    if flags.returncode or flags.stdout.strip() != "0|1":
        return "waiting for agent paste mode"
    return ""


def through_limit_dialog(pane):
    """'' when the pane shows no usage-limit dialog, or showed one that was closed because the limit has
    reset; else why to wait. The dialog is closed only after the reset (jgwill/Miadi#1207)."""
    if not usage_limit.limit_dialog(pane):
        return ""
    until = usage_limit.account_limit()
    if until:
        return f"waiting for the usage limit to reset at {usage_limit.clock(until)}"
    return "" if usage_limit.close_dialog(pane) else "the usage-limit dialog did not close"


def limit_wait(recipient, now=None):
    """Why a seat the usage limit stopped takes no prompt yet, or ''. A prompt typed there meets the limit
    again, and Claude Code's "Continuing automatically at" is the seat's own next step (jgwill/Miadi#942)."""
    now = time.time() if now is None else now
    path = (usage_limit.transcript_of(recipient.session_id) if recipient.agent == "claude"
            else codex_rollout_path(recipient.session_id) if recipient.agent == "codex" else None)
    limit = usage_limit.stopped(path) if path else None
    if limit is None or limit[1] + CONTINUE_GRACE_SECONDS <= now:
        return ""
    waits = recipient.agent != "claude" or usage_limit.waits_to_continue(recipient.pane, usage_limit.pane_text(recipient.pane))
    if waits is False:
        return ""  # a person pressed Esc there, or signed in with another subscription: they decided
    if limit[1] > now:
        return f"waiting for the usage limit to reset at {usage_limit.clock(limit[1])}"
    return "the limit has reset; leaving Claude Code its own continue first" if recipient.agent == "claude" else ""


def prepare(payload):
    recipient = _recipient(payload["target"])
    if recipient is None:
        return None, "waiting for unique live binding"
    if payload.get("after_limit"):
        waiting = through_limit_dialog(recipient.pane)
        if waiting:
            return None, waiting
    waiting = limit_wait(recipient) or _ready(recipient.pane)
    return (None, waiting) if waiting else (recipient.pane, "")


def prepare_continue(payload, now=None):
    """A seat the restore briefed: told once to continue when the usage limit stopped it after the restore.

    It ends without typing once the seat replied after the restore (it went on by itself, or Claude Code
    continued it), when its answer was another API error, or when the watch expires. While the limit holds
    it waits. A usage-limit dialog is closed after the reset, and the seat is told at a later pass if it
    stays idle. A seat stopped without the dialog is left CONTINUE_GRACE_SECONDS past the reset to Claude
    Code's own continue first. A seat that recorded nothing since the restore, idle at an empty prompt for
    SILENT_SECONDS, never received its briefing and is told."""
    now = time.time() if now is None else now
    if now > payload.get("expires", float("inf")):
        raise Settled("expired: the usage limit never stopped the seat after the restore")
    recipient = _recipient(payload["target"])
    if recipient is None:
        return None, "waiting for unique live binding"
    state, reset = usage_limit.after(Path(payload["transcript"]), payload["since"])
    if state == "replied":
        raise Settled("the seat replied after the restore")
    if state == "error":
        raise Settled("the seat's answer after the restore was an API error other than the usage limit")
    if recipient.agent == "claude":
        until = usage_limit.account_limit(now)
    else:
        until = reset if reset > now else subscriptions.spent_until(recipient.agent, now)
    if until:
        return None, f"waiting for the usage limit to reset at {usage_limit.clock(until)}"
    if usage_limit.limit_dialog(recipient.pane):
        if not usage_limit.close_dialog(recipient.pane):
            return None, "the usage-limit dialog did not close"
        return None, "usage-limit dialog closed; the seat is told at the next pass if it stays idle"
    if recipient.agent == "claude" and state == "limited" and now < reset + CONTINUE_GRACE_SECONDS:
        return None, "the limit has reset; leaving Claude Code its own continue first"
    if state == "nothing" and now < payload["since"] + SILENT_SECONDS:
        return None, "waiting for the seat's first answer after the restore"
    waiting = _ready(recipient.pane)
    return (None, waiting) if waiting else (recipient.pane, "")


def prompt_text(text: str) -> str:
    if not text.strip() or any((ch < " " and ch not in "\n\t") or ch == "\x7f" for ch in text):
        raise ValueError("Supply nonempty prompt text without terminal control characters")
    return text


def send(pane, payload, check=None):
    buffer = "tide-schedule-" + uuid.uuid4().hex
    subprocess.run(["tmux", "load-buffer", "-b", buffer, "-"], input=prompt_text(payload["text"]).encode(),
                   check=True, timeout=5)
    try:
        try:
            current, reason = (check or prepare)(payload)
        except Settled as settled:
            raise NotReady(str(settled)) from settled
        if current != pane:
            raise NotReady(reason or "agent moved")
        subprocess.run(["tmux", "paste-buffer", "-p", "-d", "-b", buffer, "-t", pane,
                        ";", "send-keys", "-t", pane, "Enter"], check=True, timeout=5)
    finally:
        subprocess.run(["tmux", "delete-buffer", "-b", buffer], capture_output=True, timeout=5)


def capture_path(payload):
    target = payload["target"]
    if not all(re.fullmatch(r"[A-Za-z0-9_-]+", target[key]) for key in ("agent", "session_id")):
        return None
    return sessiondata_root() / target["session_id"] / f"_{target['agent']}_user_inputs.jsonl"


def cursor(payload):
    path = capture_path(payload)
    if path:
        try:
            stat = path.stat()
            return [stat.st_ino, stat.st_size]
        except FileNotFoundError:
            return [0, 0]
    return None


# Claude Code records a paste of several lines inside this element (2.1.353).
_PASTED = re.compile(r"</?pasted_content\b[^>]*>")


def same_prompt(recorded, text):
    """The words tide typed, whatever the agent did to the line breaks around them."""
    return isinstance(recorded, str) and _PASTED.sub(" ", recorded).split() == text.split()


def received(payload, start):
    path = capture_path(payload)
    if not path or start is None:
        return False
    try:
        with path.open("rb") as source:
            if start[0] and os.fstat(source.fileno()).st_ino != start[0]:
                return False
            source.seek(start[1])
            for line in source:
                try:
                    event = json.loads(line)
                except (ValueError, UnicodeError):
                    continue
                if isinstance(event, dict) and same_prompt(event.get("prompt"), payload["text"]):
                    return True
    except FileNotFoundError:
        pass
    return False


def send_continue(pane, payload):
    send(pane, payload, check=prepare_continue)


def continue_text(briefing: str) -> str:
    """The one line a seat stopped by the usage limit after the restore is told: its briefing, on one line
    (a pasted line break arrives as pasted content, which a model reads as someone else's words)."""
    return ("The usage limit stopped you after the restart and has reset now. " + " ".join(briefing.split()))
