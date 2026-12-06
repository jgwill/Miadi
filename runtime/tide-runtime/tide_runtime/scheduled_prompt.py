"""The tmux delivery action for Tide's one-time scheduler."""
from __future__ import annotations

import json
import os
import re
import subprocess
import uuid
from dataclasses import asdict, dataclass
from functools import lru_cache
from pathlib import Path

from .agent_restore import current_panes, tmux_server
from .pane_agents import bindings_path, load_bindings, PaneAgentResolver, sessiondata_root
from .pane_drafts import read_agent_box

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


def prepare(payload):
    target = payload["target"]
    matches = [r for r in recipients() if (r.agent, r.session_id) == (target["agent"], target["session_id"])]
    if len(matches) != 1:
        return None, "waiting for unique live binding"
    recipient = matches[0]
    result = subprocess.run(["bash", str(GUARD), recipient.pane, "--quiet"], timeout=8)
    if result.returncode:
        return None, {1: "composing", 2: "busy", 3: "no pane"}.get(result.returncode, "guard unavailable")
    # The dispatch guard detects activity. Tide's existing box reader also identifies
    # a Claude dialog/menu, which has no writable input box.
    if read_agent_box(recipient.pane) != "":
        return None, "waiting for empty agent input"
    flags = subprocess.run(["tmux", "display-message", "-p", "-t", recipient.pane,
                            "#{pane_in_mode}|#{bracket_paste_flag}"],
                           capture_output=True, text=True, timeout=5)
    if flags.returncode or flags.stdout.strip() != "0|1":
        return None, "waiting for agent paste mode"
    return recipient.pane, ""


def prompt_text(text: str) -> str:
    if not text.strip() or any((ch < " " and ch not in "\n\t") or ch == "\x7f" for ch in text):
        raise ValueError("Supply nonempty prompt text without terminal control characters")
    return text


def send(pane, payload):
    buffer = "tide-schedule-" + uuid.uuid4().hex
    subprocess.run(["tmux", "load-buffer", "-b", buffer, "-"], input=prompt_text(payload["text"]).encode(),
                   check=True, timeout=5)
    try:
        current, reason = prepare(payload)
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
                if isinstance(event, dict) and event.get("prompt") == payload["text"]:
                    return True
    except FileNotFoundError:
        pass
    return False
