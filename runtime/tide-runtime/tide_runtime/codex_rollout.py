# Ref: jgwill/Miadi#1194
"""The dialogue and the turn state of a Codex session, read from its rollout.

Codex writes each session to ``$CODEX_HOME/sessions/YYYY/MM/DD/rollout-<time>-<session id>.jsonl``
(``~/.codex`` when ``CODEX_HOME`` is not set), one record per line, from its first prompt on.
The records read here (codex-cli 0.174, gaia, 2026-12-13):

- ``response_item`` ``message``: role ``user`` (a prompt, or the harness's own context: the
  AGENTS.md text, ``<environment_context>``, a hook's ``<hook_prompt>``) and role ``assistant``
  (``output_text`` parts, with ``phase`` commentary or final_answer).
- ``response_item`` ``function_call`` (``arguments``, a JSON string) and ``custom_tool_call``
  (``input``, raw text: the JavaScript of an ``exec`` script, the patch of ``apply_patch``), each
  answered by a ``*_output`` record with the same ``call_id``.
- ``exec`` runs a script. Its output is ``Script completed``, ``Script failed``, or ``Script
  running with cell ID <cell>`` when it runs on; ``wait`` with that ``cell_id`` reads it later.
- ``event_msg`` ``task_started`` opens a turn, ``task_complete`` or ``turn_aborted`` closes it.
- ``compacted``: the conversation was compacted.

The entries have the shape ``transcript.read_dialogue`` gives a Claude Code transcript, so the
cockpit draws both the same way. Every field is read defensively: the format is Codex's own.
"""

from __future__ import annotations

from datetime import datetime
import json
import os
from pathlib import Path
import re

from tide_runtime.transcript import _brief, _input_text

ASK_TOOLS = frozenset({"request_user_input", "request_user_input_async"})
SCRIPT_TOOL = "exec"
WAIT_TOOL = "wait"
_BRIEF_MAX = 160
_TAIL_BYTES = 512 * 1024
_HARNESS_PREFIXES = ("<", "# AGENTS.md instructions for ")
_CELL_RUNNING = re.compile(r"^Script running with cell ID (\S+)")
_SCRIPT_CMD = re.compile(r"""\bcmd\s*:\s*(["'`])((?:\\.|(?!\1).)+)\1""", re.S)
_PATCH_FILE = re.compile(r"^\*\*\* (?:Update|Add|Delete) File: (.+)$", re.M)


def codex_sessions_dir() -> Path:
    return Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex") / "sessions"


def codex_rollout_path(session_id: str, recorded: str = "", sessions_dir: Path | None = None) -> Path | None:
    """The rollout of a Codex session: the path its binding line recorded, else the one found by its id."""
    if recorded and Path(recorded).is_file():
        return Path(recorded)
    if not session_id or "/" in session_id or session_id.startswith("."):
        return None
    root = sessions_dir or codex_sessions_dir()
    try:
        return next((p for p in root.glob(f"*/*/*/rollout-*-{session_id}.jsonl") if p.is_file()), None)
    except OSError:
        return None


def _line(text: str) -> str:
    line = " ".join(text.split())
    return line if len(line) <= _BRIEF_MAX else line[: _BRIEF_MAX - 1] + "…"


def _parts_text(content: object) -> str:
    """The words of a message or an output: its text parts joined, an image as ``[image]``."""
    if isinstance(content, str):
        return content
    if isinstance(content, dict):
        content = content.get("content") if "content" in content else [content]
    if not isinstance(content, list):
        return ""
    parts: list[str] = []
    for part in content:
        if not isinstance(part, dict):
            continue
        if isinstance(part.get("text"), str):
            parts.append(part["text"])
        elif part.get("type") in ("input_image", "image", "output_image"):
            parts.append("[image]")
    return "\n".join(parts)


def _arguments(raw: object) -> object:
    if isinstance(raw, str):
        try:
            return json.loads(raw)
        except ValueError:
            return raw
    return raw


def _script_brief(code: str) -> str:
    """The first command an ``exec`` script runs, else its first line."""
    command = _SCRIPT_CMD.search(code)
    if command:
        return _line(command.group(2).replace('\\"', '"'))
    return _line(next((line for line in code.splitlines() if line.strip()), ""))


def _tool_brief(name: str, payload: dict) -> str:
    if payload.get("type") == "custom_tool_call":
        text = payload.get("input") if isinstance(payload.get("input"), str) else ""
        if name == SCRIPT_TOOL:
            return _script_brief(text)
        files = _PATCH_FILE.findall(text)
        if files:
            return _line(", ".join(f.strip() for f in files))
        return _line(next((line for line in text.splitlines() if line.strip()), ""))
    args = _arguments(payload.get("arguments"))
    if not isinstance(args, dict):
        return _line(args) if isinstance(args, str) else ""
    brief = _brief(args)
    if brief:
        return brief
    command = args.get("cmd")
    if isinstance(command, list):
        command = " ".join(str(c) for c in command)
    if isinstance(command, str) and command.strip():
        return _line(command)
    for key in ("task_name", "target", "title"):
        if isinstance(args.get(key), str) and args[key].strip():
            return _line(args[key])
    return ""


def _tool_input(payload: dict) -> str:
    if payload.get("type") == "custom_tool_call":
        return payload.get("input") if isinstance(payload.get("input"), str) else ""
    args = _arguments(payload.get("arguments"))
    return args if isinstance(args, str) else _input_text(args)


def read_codex_dialogue(path: Path, verbatim: bool = False) -> list[dict]:
    """The dialogue entries of one Codex rollout, oldest first.

    A call with no output yet carries ``pending: True`` until its turn ends. An ``exec`` script that runs on after its
    call answered is numbered (``script``, in the order the scripts ran on; ``cell`` is Codex's own
    id) and stays pending until a ``wait`` reads its end. A question asked with
    ``request_user_input_async`` stays pending until the person writes again. A ``wait`` is the
    agent waiting for its scripts and is not listed. ``verbatim`` keeps each call's whole input and
    output, as ``transcript.read_dialogue`` does.
    """
    entries: list[dict] = []
    calls: dict[str, dict] = {}
    cells: dict[str, dict] = {}
    waits: dict[str, str] = {}  # call id of a wait -> the cell it reads
    asked: list[dict] = []  # questions that wait for the person's next words
    scripts = 0

    def add_human(text: str, at: str) -> None:
        text = text.strip()
        if not text or text.startswith(_HARNESS_PREFIXES):
            return
        if entries and entries[-1]["role"] == "human" and entries[-1]["text"] == text:
            return
        for tool in asked:
            tool.pop("pending", None)
        asked.clear()
        entries.append({"role": "human", "kind": "prompt", "text": text, "at": at})

    def settle(tool: dict, text: str) -> None:
        tool.pop("pending", None)
        if text.startswith("Script failed"):
            tool["is_error"] = True
            tool["status"] = "failed"
        elif tool.get("script"):
            tool["status"] = "completed"
        if verbatim:
            tool["result"] = text

    with path.open("r", encoding="utf-8", errors="replace") as handle:
        for line in handle:
            try:
                record = json.loads(line)
            except ValueError:
                continue
            if not isinstance(record, dict):
                continue
            kind = record.get("type")
            at = str(record.get("timestamp") or "")
            payload = record.get("payload")
            if kind == "compacted":
                message = payload.get("message") if isinstance(payload, dict) else ""
                text = message.strip() if isinstance(message, str) and message.strip() else "The conversation was compacted."
                entries.append({"role": "note", "kind": "compact", "text": text, "at": at})
                continue
            if kind == "event_msg" and isinstance(payload, dict) and payload.get("type") in ("task_complete", "turn_aborted"):
                # A turn's end answers every call it left open; an aborted turn also stops its scripts.
                for tool in calls.values():
                    tool.pop("pending", None)
                calls.clear()
                if payload.get("type") == "turn_aborted":
                    for tool in cells.values():
                        tool.pop("pending", None)
                        tool["status"] = "aborted"
                    cells.clear()
                continue
            if kind != "response_item" or not isinstance(payload, dict):
                continue
            item = payload.get("type")

            if item == "message":
                role = payload.get("role")
                if role == "user":
                    add_human(_parts_text(payload.get("content")), at)
                elif role == "assistant":
                    text = _parts_text(payload.get("content")).strip()
                    if text:
                        entries.append({"role": "agent", "kind": "text", "text": text, "at": at})

            elif item in ("function_call", "custom_tool_call"):
                name = str(payload.get("name") or "tool")
                call_id = str(payload.get("call_id") or "")
                if name == WAIT_TOOL:
                    args = _arguments(payload.get("arguments"))
                    cell = str(args.get("cell_id") or "") if isinstance(args, dict) else ""
                    if call_id and cell:
                        waits[call_id] = cell
                    continue
                tool: dict = {"name": name, "brief": _tool_brief(name, payload)}
                if verbatim:
                    tool["input"] = _tool_input(payload)
                if call_id:
                    tool["pending"] = True
                    calls[call_id] = tool
                if entries and entries[-1]["role"] == "tools":
                    entries[-1]["tools"].append(tool)
                else:
                    entries.append({"role": "tools", "kind": "tools", "text": "", "at": at, "tools": [tool]})

            elif item in ("function_call_output", "custom_tool_call_output"):
                call_id = str(payload.get("call_id") or "")
                text = _parts_text(payload.get("output")).strip()
                if call_id in waits:
                    cell = waits.pop(call_id)
                    tool = cells.get(cell)
                    if tool is not None and "pending" in tool and not _CELL_RUNNING.match(text):
                        settle(tool, text)
                        cells.pop(cell, None)
                    continue
                tool = calls.pop(call_id, None)
                if tool is None:
                    continue
                running = _CELL_RUNNING.match(text) if tool["name"] == SCRIPT_TOOL else None
                if running:
                    scripts += 1
                    tool["script"] = scripts
                    tool["cell"] = running.group(1)
                    cells[running.group(1)] = tool
                    continue
                if tool["name"] == "request_user_input_async":
                    asked.append(tool)
                    if verbatim:
                        tool["result"] = text
                    continue
                settle(tool, text)
    return entries


def _epoch(timestamp: str) -> float | None:
    try:
        return datetime.fromisoformat(timestamp.replace("Z", "+00:00")).timestamp()
    except (AttributeError, ValueError):
        return None


_STATUS_CACHE: dict[str, tuple[tuple[int, int], dict]] = {}


def _turn_event(chunk: bytes) -> dict | None:
    for line in reversed(chunk.decode(errors="replace").splitlines()):
        if '"event_msg"' not in line:
            continue
        try:
            record = json.loads(line)
        except ValueError:
            continue
        payload = record.get("payload") if isinstance(record, dict) else None
        event = payload.get("type") if isinstance(payload, dict) else None
        if event in ("task_started", "task_complete", "turn_aborted"):
            return {"status": "busy" if event == "task_started" else "idle",
                    "updated_at": _epoch(str(record.get("timestamp") or ""))}
    return None


def codex_turn_status(path: Path, chunk_bytes: int = _TAIL_BYTES, max_bytes: int = 16 * _TAIL_BYTES) -> dict:
    """``{status, updated_at}`` from the last turn event of a rollout: ``busy`` while a turn runs,
    ``idle`` once it completed or was aborted; ``{}`` when the last ``max_bytes`` hold none.

    Read backwards from the end, a chunk at a time, and kept until the file changes: the context
    daemon asks for every codex pane at every collection."""
    try:
        stat = path.stat()
    except OSError:
        return {}
    key = (stat.st_size, stat.st_mtime_ns)
    cached = _STATUS_CACHE.get(str(path))
    if cached and cached[0] == key:
        return dict(cached[1])
    found: dict = {}
    try:
        with path.open("rb") as handle:
            end = stat.st_size
            carry = b""
            while end > 0 and stat.st_size - end < max_bytes:
                start = max(0, end - chunk_bytes)
                handle.seek(start)
                block = handle.read(end - start) + carry
                # The first line of a block may be cut: it is read whole with the block before it.
                cut = block.find(b"\n") if start > 0 else -1
                if start > 0 and cut < 0:  # one line longer than the chunk: read it with the next
                    carry, end = block, start
                    continue
                event = _turn_event(block[cut + 1:] if cut >= 0 else block)
                if event:
                    found = event
                    break
                carry = block[: cut + 1] if cut >= 0 else b""
                end = start
    except OSError:
        return {}
    _STATUS_CACHE[str(path)] = (key, found)
    return dict(found)
