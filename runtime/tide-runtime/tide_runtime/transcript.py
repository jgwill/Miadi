# Ref: jgwill/Miadi#726
"""The dialogue of the agent in a tmux pane, read from its transcript.

A Claude Code pane draws on the alternate screen, so tmux keeps about one screenful of it
and ``operator peek`` can never return the conversation, whatever line count it asks for.
The whole conversation is in the agent's transcript,
``~/.claude/projects/<project>/<session_id>.jsonl``. The pane's session id comes from
``pane_agents`` (jgwill/Miadi#691).

What the dialogue holds, in transcript order:

- ``human``: a prompt typed at the agent's input, a slash command, and a message typed
  while the agent was working. The last kind is stored as a ``queued_command`` attachment,
  not a user message, and a reader that skips it loses most of what the human said.
- ``agent``: the text the agent wrote.
- ``tools``: one entry per run of consecutive tool calls, each named with a short brief.
- ``note``: the summary that opens a conversation continued after a compaction.

Tool results, thinking, hook and reminder records, and background task notifications are
left out. Every field is read defensively: the transcript format is Claude Code's own.
A Codex session is read from its rollout by ``codex_rollout`` into the same entries.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

CLAUDE_PROJECTS_DIR = Path.home() / ".claude" / "projects"
_BRIEF_KEYS = ("description", "command", "file_path", "path", "pattern", "url", "query", "prompt", "skill")
_BRIEF_MAX = 160
_COMPACT_PREFIX = "This session is being continued from a previous conversation"
_COMMAND_NAME = re.compile(r"<command-name>(.*?)</command-name>", re.S)
_COMMAND_ARGS = re.compile(r"<command-args>(.*?)</command-args>", re.S)
# Code Mode (jgwill/Miadi#1113). The agent has two tools: REPL runs a script and answers at once
# with a receipt, "(dispatched #N)"; the script's output arrives later as an event, in a
# queue-operation record and in the result of a Poll call. Every call the script makes is written
# as a virtual assistant record (isVirtual, an id "repl_<uuid>"), with no field naming its script.
SCRIPT_TOOL = "REPL"
WAIT_TOOL = "Poll"
_DISPATCHED = re.compile(r"^\(dispatched #(\d+)\)")
_SCRIPT_EVENT = re.compile(r"<event\b([^>]*\bkind=\"repl-eval\"[^>]*)>(.*?)</event>", re.S)
_EVENT_ATTR = re.compile(r'\b(eval|status|ms)="([^"]*)"')
_EVENT_PART = re.compile(r"<(log|result|error|refused)>(.*?)</\1>", re.S)


def claude_transcript_path(session_id: str, cwd: str = "", projects_dir: Path = CLAUDE_PROJECTS_DIR) -> Path | None:
    """The transcript file of a Claude Code session, or None.

    The project folder is the session's start directory with every character outside
    ``[A-Za-z0-9]`` replaced by ``-``. A session resumed from elsewhere lives under another
    folder, so the folders are searched when the guess misses.
    """
    if not session_id or "/" in session_id or session_id.startswith("."):
        return None
    name = f"{session_id}.jsonl"
    if cwd:
        guess = projects_dir / re.sub(r"[^A-Za-z0-9]", "-", cwd) / name
        if guess.is_file():
            return guess
    try:
        return next((p for p in projects_dir.glob(f"*/{name}") if p.is_file()), None)
    except OSError:
        return None


def _questions(tool_input: dict) -> str:
    """The question texts of an ``AskUserQuestion`` call, or of Codex's ``request_user_input``
    (each question's ``title``), joined, or ``""``."""
    questions = tool_input.get("questions")
    if not isinstance(questions, list):
        return ""
    texts = []
    for q in questions:
        text = (q.get("question") or q.get("title")) if isinstance(q, dict) else None
        if isinstance(text, str) and text.strip():
            texts.append(text.strip())
    return " · ".join(texts)


def _brief(tool_input: object) -> str:
    if not isinstance(tool_input, dict):
        return ""
    # What an agent asks the person, and the plan it asks them to approve (jgwill/Miadi#1031).
    asked = _questions(tool_input)
    if not asked and isinstance(tool_input.get("plan"), str):
        asked = next((line.strip("# ").strip() for line in tool_input["plan"].splitlines() if line.strip("# ").strip()), "")
    if asked:
        line = " ".join(asked.split())
        return line if len(line) <= _BRIEF_MAX else line[: _BRIEF_MAX - 1] + "…"
    for key in _BRIEF_KEYS:
        value = tool_input.get(key)
        if isinstance(value, str) and value.strip():
            line = " ".join(value.split())
            return line if len(line) <= _BRIEF_MAX else line[: _BRIEF_MAX - 1] + "…"
    return ""


def _human_text(content: object) -> str:
    """The words of a user message: text blocks joined, an image as ``[image]``."""
    if isinstance(content, str):
        return content
    if not isinstance(content, list):
        return ""
    parts: list[str] = []
    for block in content:
        if not isinstance(block, dict):
            continue
        if block.get("type") == "text" and isinstance(block.get("text"), str):
            parts.append(block["text"])
        elif block.get("type") == "image":
            parts.append("[image]")
    return "\n".join(parts)


def _command_text(text: str) -> str | None:
    """``/name args`` for a slash-command record, else None."""
    name = _COMMAND_NAME.search(text)
    if not name:
        return None
    args = _COMMAND_ARGS.search(text)
    return f"{name.group(1).strip()} {args.group(1).strip() if args else ''}".strip()


def _result_text(content: object) -> str:
    """The words of a tool result: its text blocks joined, an image as ``[image]``."""
    if isinstance(content, str):
        return content
    return _human_text(content)


def _input_text(tool_input: object) -> str:
    """A tool call's whole input, as JSON a person can read."""
    try:
        return json.dumps(tool_input, indent=2, ensure_ascii=False)
    except (TypeError, ValueError):
        return str(tool_input)


def _script_events(text: str) -> list[dict]:
    """The script outcomes an event delivery carries: eval number, status, error, and the text."""
    found: list[dict] = []
    for attrs, body in _SCRIPT_EVENT.findall(text):
        values = dict(_EVENT_ATTR.findall(attrs))
        if not values.get("eval", "").isdigit():
            continue
        parts = _EVENT_PART.findall(body)
        found.append({
            "eval": int(values["eval"]),
            "status": values.get("status", ""),
            "error": any(name == "error" for name, _ in parts),
            "text": "\n".join(f"── {name} ──\n{part.strip()}" if name != "result" else part.strip()
                              for name, part in parts).strip(),
        })
    return found


_CD_PREFIX = re.compile(r"^(?:cd (?:'[^']*'|\S+) && )+")
_QUOTED = re.compile(r"'[^']*'|\"[^\"]*\"")


def call_key(name: str, tool_input: object) -> str:
    """Text of a call that its script's code holds literally, or "": the longest unquoted run of a
    shell command (values a script interpolates arrive quoted), or a file's name (jgwill/Miadi#1113)."""
    if not isinstance(tool_input, dict):
        return ""
    if name == "Bash" and isinstance(tool_input.get("command"), str):
        command = _CD_PREFIX.sub("", tool_input["command"].strip())
        runs = [run.strip() for run in _QUOTED.split(command.splitlines()[0] if command else "")]
        best = max(runs, key=len, default="")
        return best if len(best) >= 8 else ""
    for key in ("file_path", "notebook_path", "path"):
        value = tool_input.get(key)
        if isinstance(value, str) and value.strip():
            base = value.rstrip("/").rsplit("/", 1)[-1]
            return base if len(base) >= 4 else ""
    return ""


def _is_inner_call(record: dict, block: dict) -> bool:
    """A call a Code Mode script made: the harness writes it as a virtual record."""
    return bool(record.get("isVirtual")) or str(block.get("id") or "").startswith("repl_")


def _typed_by_a_person(record: dict) -> bool:
    """Claude Code marks what a person sent with ``origin: {"kind": "human"}`` (2.1.x)."""
    origin = record.get("origin")
    return isinstance(origin, dict) and origin.get("kind") == "human"


def read_dialogue(path: Path, verbatim: bool = False) -> list[dict]:
    """The dialogue entries of one Claude Code transcript, oldest first.

    ``verbatim`` keeps each tool call's whole input and whole result (jgwill/Miadi#1031). Either
    way a call that has no result yet carries ``pending: True``: the agent is running it, or it
    waits for the person (a question, a plan to approve, a permission).

    In Code Mode (jgwill/Miadi#1113) a script is one tool entry named ``REPL``, briefed by its
    description, with ``script: N`` and the calls it made in ``calls`` (name, brief, pending,
    is_error). It stays pending until its output arrives; the verbatim reading gives its code as
    input and that output as its result. A Poll is the agent waiting for its scripts and is not
    listed. A call is given to the newest script, since nothing in the transcript names its script.
    """
    entries: list[dict] = []
    calls: dict[str, dict] = {}
    scripts: dict[int, dict] = {}  # eval number -> its tool entry
    outcomes: dict[int, dict] = {}  # an output that arrived before its receipt was read
    waits: set[str] = set()
    newest_script: dict | None = None
    codes: dict[int, str] = {}  # id() of a script's tool entry -> its code
    open_scripts: list[dict] = []  # every script, oldest first
    last_settled: list[dict] = []  # the script whose output arrived last

    def deliver(delivered: list[dict]) -> None:
        """One delivery of outputs: the calls that follow are its scripts'. The same output comes
        twice, queued and then in a Poll result, and only its first delivery counts."""
        fresh = [o for o in delivered if "status" not in (scripts.get(o["eval"]) or {})]
        if fresh:
            last_settled.clear()
        for outcome in delivered:
            settle(outcome)

    def script_of(name: str, tool_input: object) -> dict | None:
        """The script a call belongs to (critic U16, jgwill/Miadi#1113).

        Claude Code writes a script's calls to the transcript after the script's output event,
        all at once, not while they run (measured on session 3623a66e: `eval="164"` at line 3745,
        its calls from 3759; a script that ran three minutes had its calls written after the next
        two scripts were dispatched). So a call belongs to the script whose output arrived last,
        and when several outputs arrived together, the one whose code holds the call's own text.
        Before any output (a permission mode that answers in place), the newest script.
        """
        if not last_settled:
            return newest_script
        if len(last_settled) > 1:
            # Outputs that arrived together: the one whose code holds the call's text.
            key = call_key(name, tool_input)
            holders = [s for s in last_settled if key and key in codes.get(id(s), "")]
            if len(holders) == 1:
                return holders[0]
        return last_settled[-1]

    def settle(outcome: dict) -> None:
        tool = scripts.get(outcome["eval"])
        if tool is None:
            outcomes.setdefault(outcome["eval"], outcome)
            return
        if not tool.pop("pending", False) and "status" in tool:
            return  # the first delivery of an output wins
        tool["status"] = outcome["status"] or "settled"
        last_settled.append(tool)
        if outcome["error"]:
            tool["is_error"] = True
        if verbatim:
            tool["result"] = outcome["text"]

    def add_human(kind: str, text: str, at: str) -> None:
        text = text.strip()
        if not text:
            return
        # A message removed from the queue and sent again is written twice.
        if entries and entries[-1]["role"] == "human" and entries[-1]["text"] == text:
            return
        entries.append({"role": "human", "kind": kind, "text": text, "at": at})

    with path.open("r", encoding="utf-8", errors="replace") as handle:
        for line in handle:
            try:
                record = json.loads(line)
            except ValueError:
                continue
            if not isinstance(record, dict) or record.get("isSidechain"):
                continue
            kind = record.get("type")
            at = str(record.get("timestamp") or "")

            if kind == "queue-operation":
                queued = record.get("content")
                if isinstance(queued, str) and "repl-eval" in queued:
                    deliver(_script_events(queued))
                continue

            if kind == "attachment":
                attachment = record.get("attachment")
                if not isinstance(attachment, dict) or attachment.get("type") != "queued_command":
                    continue
                prompt = _human_text(attachment.get("prompt"))
                origin = attachment.get("origin")
                human = origin.get("kind") == "human" if isinstance(origin, dict) else not prompt.lstrip().startswith("<")
                if human:
                    add_human("queued", prompt, at)
                continue

            message = record.get("message")
            if not isinstance(message, dict):
                continue
            content = message.get("content")

            if kind == "user":
                if record.get("isMeta"):
                    continue
                if isinstance(content, list) and any(
                    isinstance(b, dict) and b.get("type") == "tool_result" for b in content
                ):
                    for block in content:
                        if not isinstance(block, dict) or block.get("type") != "tool_result":
                            continue
                        use_id = str(block.get("tool_use_id") or "")
                        if use_id in waits:
                            deliver(_script_events(_result_text(block.get("content"))))
                            continue
                        tool = calls.pop(use_id, None)
                        if tool is None:
                            continue
                        if tool.get("name") == SCRIPT_TOOL and "script" in tool:
                            text = _result_text(block.get("content"))
                            receipt = _DISPATCHED.match(text.strip())
                            if receipt:
                                # Still running: the output comes with its event.
                                tool["script"] = int(receipt.group(1))
                                scripts[tool["script"]] = tool
                                if tool["script"] in outcomes:
                                    settle(outcomes.pop(tool["script"]))
                                continue
                            tool.pop("script", None)  # answered in place: the output is this result
                        tool.pop("pending", None)
                        # A call inside a script is short already, so its error shows in either reading.
                        if block.get("is_error") and (verbatim or "calls_of" in tool):
                            tool["is_error"] = True
                        if verbatim and "calls_of" not in tool:
                            tool["result"] = _result_text(block.get("content"))
                    continue
                text = _human_text(content)
                stripped = text.lstrip()
                if record.get("isCompactSummary") or stripped.startswith(_COMPACT_PREFIX):
                    entries.append({"role": "note", "kind": "compact", "text": text.strip(), "at": at})
                elif stripped.startswith("<command-name>"):
                    command = _command_text(stripped)
                    if command:
                        add_human("command", command, at)
                elif stripped.startswith("<") and not _typed_by_a_person(record):
                    # task notifications, command output, caveats: written by the harness.
                    # A pasted brief starts with `<pasted_content>` too, and its record says a person sent it.
                    continue
                else:
                    add_human("prompt", text, at)

            elif kind == "assistant" and isinstance(content, list):
                for block in content:
                    if not isinstance(block, dict):
                        continue
                    if block.get("type") == "text" and isinstance(block.get("text"), str) and block["text"].strip():
                        entries.append({"role": "agent", "kind": "text", "text": block["text"].strip(), "at": at})
                    elif block.get("type") == "tool_use":
                        name = str(block.get("name") or "tool")
                        if name == WAIT_TOOL:
                            if block.get("id"):
                                waits.add(str(block["id"]))
                            continue
                        tool = {"name": name, "brief": _brief(block.get("input"))}
                        owner = script_of(name, block.get("input")) if _is_inner_call(record, block) else None
                        if owner is not None:
                            # A call inside a script: listed under it, not as a call of its own.
                            if block.get("id"):
                                tool["pending"] = True
                                tool["calls_of"] = True
                                calls[str(block["id"])] = tool
                            owner.setdefault("calls", []).append(tool)
                            continue
                        if verbatim:
                            code = (block.get("input") or {}).get("code") if name == SCRIPT_TOOL else None
                            tool["input"] = code if isinstance(code, str) else _input_text(block.get("input"))
                        if name == SCRIPT_TOOL:
                            tool["script"] = 0  # its number comes with the receipt
                            tool["calls"] = []
                            newest_script = tool
                            code = (block.get("input") or {}).get("code")
                            codes[id(tool)] = code if isinstance(code, str) else ""
                            open_scripts.append(tool)
                        if block.get("id"):
                            tool["pending"] = True
                            calls[str(block["id"])] = tool
                        if entries and entries[-1]["role"] == "tools":
                            entries[-1]["tools"].append(tool)
                        else:
                            entries.append({"role": "tools", "kind": "tools", "text": "", "at": at, "tools": [tool]})
    for tool in calls.values():
        tool.pop("calls_of", None)
    for entry in entries:
        for tool in entry.get("tools") or []:
            for call in tool.get("calls") or []:
                call.pop("calls_of", None)
    return entries


def _redacted(entry: dict) -> dict:
    """The entry with credentials redacted from its text and tool briefs (jgwill/Miadi#745)."""
    from tide_runtime.secret_sanitizer import sanitize_secrets

    out = dict(entry, text=sanitize_secrets(entry.get("text") or ""))
    if entry.get("tools"):
        tools = []
        for tool in entry["tools"]:
            clean = dict(tool, brief=sanitize_secrets(tool.get("brief") or ""))
            for key in ("input", "result"):
                if isinstance(tool.get(key), str):
                    clean[key] = sanitize_secrets(tool[key])
            tools.append(clean)
        out["tools"] = tools
    return out


def _read(kind: str, path: Path, verbatim: bool) -> list[dict]:
    """The dialogue of a transcript, by the reader of its agent's kind."""
    if kind == "codex":
        from tide_runtime.codex_rollout import read_codex_dialogue

        return read_codex_dialogue(path, verbatim=verbatim)
    return read_dialogue(path, verbatim=verbatim)


def _find_pane(target: str):
    """The current pane named by ``%id``, a bare id, or ``session:window.pane``."""
    from tide_runtime.agent_restore import current_panes

    panes = current_panes()
    want = target if target.startswith("%") or not target.isdigit() else f"%{target}"
    for (session, window, index), pane in panes.items():
        if pane.pane_id == want or f"{session}:{window}.{index}" == target:
            return pane
    return None


def pane_dialogue(target: str, limit: int = 0, verbatim: bool = False) -> dict:
    """The dialogue of the agent in a tmux pane, newest ``limit`` entries (0 means all)."""
    from tide_runtime.agent_restore import tmux_server
    from tide_runtime.pane_agents import PaneAgentResolver

    result: dict = {"target": target, "pane_id": None, "agent": None, "transcript": None,
                    "total": 0, "entries": [], "error": None}
    try:
        pane = _find_pane(target)
        socket_path, started = tmux_server()
    except Exception as error:  # no tmux server, or tmux refused
        result["error"] = f"no tmux server to read: {error}"
        return result
    if pane is None:
        result["error"] = f"no tmux pane {target}"
        return result
    result["pane_id"] = pane.pane_id
    agent = PaneAgentResolver(socket_path, started).agent_for(pane.pane_pid, pane.session, pane.window, pane.pane)
    result["agent"] = agent
    if agent and agent.get("state") == "running" and not agent.get("session_id"):
        # Codex writes its session, and its first binding line, at its first prompt (jgwill/Miadi#1194).
        result["error"] = f"no transcript found: {agent.get('kind')} writes its session at its first prompt"
        return result
    if not agent or not agent.get("session_id"):
        result["error"] = "no agent session is known for this pane"
        return result
    kind = agent.get("kind") or "claude"
    if kind not in ("claude", "codex"):
        result["error"] = f"no transcript reader for {kind} agents"
        return result
    if kind == "codex":
        from tide_runtime.codex_rollout import codex_rollout_path, codex_turn_status

        path = codex_rollout_path(agent["session_id"], str(agent.get("transcript_path") or ""))
        if path is not None and agent.get("state") == "running":
            agent.update(codex_turn_status(path))
    else:
        path = claude_transcript_path(agent["session_id"], str(agent.get("cwd") or ""))
    if path is None:
        result["error"] = f"no transcript found for session {agent['session_id']}"
        return result
    result["transcript"] = str(path)
    try:
        entries = _read(kind, path, verbatim)
    except OSError as error:
        result["error"] = f"transcript unreadable: {error}"
        return result
    result["total"] = len(entries)
    result["entries"] = [_redacted(entry) for entry in (entries[-limit:] if limit > 0 else entries)]
    return result


def session_dialogue(key: str, limit: int = 0, verbatim: bool = False, bindings: Path | None = None,
                     projects_dir: Path | None = None) -> dict:
    """The dialogue of an agent session named by its id or an 8-character prefix, whether it runs or
    not: the binding line names its folder and transcript, read as for a pane. Guillaume, 2026-12-04,
    before restoring or closing a session: to be "in relation to what was there, not just the name"."""
    from tide_runtime.agent_open import last_start, session_records
    from tide_runtime.pane_agents import agent_from_binding

    result: dict = {"target": key, "pane_id": None, "agent": None, "transcript": None,
                    "total": 0, "entries": [], "error": None}
    try:
        session_id, records = session_records(key, bindings)
    except ValueError as error:
        result["error"] = str(error)
        return result
    agent = agent_from_binding(last_start(records))
    result["agent"] = {key_: agent.get(key_) for key_ in ("session_id", "kind", "name", "cwd", "launch_alias")}
    if agent["kind"] not in ("claude", "codex"):
        result["error"] = f"no transcript reader for {agent['kind']} agents"
        return result
    recorded = next((str(r["transcript_path"]) for r in reversed(records) if r.get("transcript_path")), "")
    if agent["kind"] == "codex":
        from tide_runtime.codex_rollout import codex_rollout_path

        path = codex_rollout_path(session_id, recorded)
    else:
        path = Path(recorded) if recorded and Path(recorded).is_file() else claude_transcript_path(
            session_id, agent["cwd"], **({"projects_dir": projects_dir} if projects_dir else {}))
    if path is None:
        result["error"] = f"no transcript found for session {session_id}"
        return result
    result["transcript"] = str(path)
    try:
        entries = _read(agent["kind"], path, verbatim)
    except OSError as error:
        result["error"] = f"transcript unreadable: {error}"
        return result
    result["total"] = len(entries)
    result["entries"] = [_redacted(entry) for entry in (entries[-limit:] if limit > 0 else entries)]
    return result


def format_dialogue(entries: list[dict], verbatim: bool = False) -> str:
    """Plain text for a terminal: one block per entry. ``verbatim`` prints each tool call's
    input and result whole, as ``read_dialogue(verbatim=True)`` kept them."""
    marks = {"human": "›", "agent": "⏺", "note": "·"}
    blocks: list[str] = []
    for entry in entries:
        if entry["role"] == "tools" and verbatim:
            for tool in entry.get("tools", []):
                state = " (waiting)" if tool.get("pending") else " (error)" if tool.get("is_error") else ""
                number = f" #{tool['script']}" if tool.get("script") else ""
                block = [f"⎿ {tool['name']}{number}{state}"]
                if tool.get("input"):
                    block.append(tool["input"])
                for call in tool.get("calls") or []:
                    mark = " (waiting)" if call.get("pending") else " (error)" if call.get("is_error") else ""
                    block.append(f"  · {call['name']}{mark}{': ' + call['brief'] if call.get('brief') else ''}")
                if "result" in tool:
                    block.append("── result ──")
                    block.append(tool["result"])
                blocks.append("\n".join(block))
        elif entry["role"] == "tools":
            names = ", ".join(f"{t['name']} ({len(t['calls'])} calls)" if t.get("calls") else t["name"]
                              for t in entry.get("tools", []))
            blocks.append(f"  ⎿ {len(entry.get('tools', []))} tool calls: {names}")
        else:
            blocks.append(f"{marks.get(entry['role'], '·')} {entry['text']}")
    return "\n\n".join(blocks)
