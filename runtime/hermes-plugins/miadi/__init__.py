"""Miadi platform bridge plugin — registers MightyEagle's herd tools.

Capability tiering (ep141 amendment A2): tools split across two toolsets so
platform_toolsets in config.yaml decides who gets what by channel of origin:

  miadi-readonly  — board_status, events_tail, api_read (safe for webhook-borne
                    conversations carrying outsider-authored text)
  miadi           — event_append, api, episode_register, ilex_task, herdr_route
                    (authenticated channels only: Telegram, CLI)
"""

import json

from . import miadi_client as mc
from . import session_observability as so


def _dump(result: dict) -> str:
    return json.dumps(result, ensure_ascii=False)


# ── handlers ────────────────────────────────────────────────────────────────

def _board_status(args, **_kw) -> str:
    try:
        return _dump(mc.board_status(args.get("session_id", "")))
    except Exception as e:
        return _dump({"error": str(e)})


def _events_tail(args, **_kw) -> str:
    try:
        return _dump(mc.events_tail(
            args.get("session_id", ""),
            args.get("channel", "agent"),
            args.get("limit", 20),
        ))
    except Exception as e:
        return _dump({"error": str(e)})


def _api_read(args, **_kw) -> str:
    try:
        return _dump(mc.api(args.get("path", ""), "GET", None, readonly=True))
    except Exception as e:
        return _dump({"error": str(e)})


def _memory(args, **_kw) -> str:
    try:
        return _dump(mc.memory_query(
            args.get("mode", "search"),
            args.get("text", ""),
            args.get("scope"),
            limit=args.get("limit", 12),
            peer=args.get("peer"),
            reasoning_level=args.get("reasoning_level"),
        ))
    except Exception as e:
        return _dump({"error": str(e)})


def _agents_status(_args, **_kw) -> str:
    return _dump(so.tide_agents_status())


def _record_lifecycle(event: str, kwargs: dict) -> None:
    try:
        so.record_session_lifecycle(event, kwargs)
    except Exception:
        # Observability must never prevent a Hermes session from starting or
        # closing. Tide and the ledgers expose the missing record afterwards.
        return


def _on_session_start(**kwargs) -> None:
    _record_lifecycle("session.start", kwargs)


def _on_session_finalize(**kwargs) -> None:
    _record_lifecycle("session.end", kwargs)


def _on_session_reset(**kwargs) -> None:
    _record_lifecycle("session.end", {**kwargs, "reason": kwargs.get("reason") or "session_reset"})


def _event_append(args, **_kw) -> str:
    try:
        return _dump(mc.event_append(
            args.get("session_id", ""),
            args.get("kind", ""),
            args.get("message", ""),
            detail=args.get("detail"),
            agent_id=args.get("agent_id"),
            task_id=args.get("task_id"),
            trace_id=args.get("trace_id"),
            run_id=args.get("run_id"),
            correlation_id=args.get("correlation_id"),
        ))
    except Exception as e:
        return _dump({"error": str(e)})


def _api(args, **_kw) -> str:
    try:
        return _dump(mc.api(
            args.get("path", ""),
            args.get("method", "GET"),
            args.get("body"),
        ))
    except Exception as e:
        return _dump({"error": str(e)})


def _episode_register(args, **_kw) -> str:
    try:
        record = args.get("record")
        if isinstance(record, str):
            record = json.loads(record)
        if not isinstance(record, dict):
            return _dump({"error": "record must be a JSON object"})
        return _dump(mc.episode_register(record, args.get("mw_url")))
    except Exception as e:
        return _dump({"error": str(e)})


def _ilex_task(args, **_kw) -> str:
    try:
        return _dump(mc.ilex_task(
            args.get("prompt", ""),
            args.get("session_id", "ep141"),
        ))
    except Exception as e:
        return _dump({"error": str(e)})


def _herdr_route(args, **_kw) -> str:
    try:
        return _dump(mc.herdr_route(
            args.get("prompt", ""),
            args.get("tab_label", "mightyeagle-route"),
            args.get("workspace"),
            episode=args.get("episode"),
            session_id=args.get("session_id"),
            cwd=args.get("cwd"),
            mcp_config=args.get("mcp_config"),
            idempotency_key=args.get("idempotency_key"),
        ))
    except Exception as e:
        return _dump({"error": str(e)})


def _miadi_status_command(_argv, **_kw) -> str:
    health = mc.api("/api/health", "GET", None, readonly=True)
    wheel = mc.http_json("GET", mc.MW_API_URL + "/api/nodes?limit=1", timeout=3)
    tokens = {tier: "set" if mc.api_token(tier == "reader") else "missing" for tier in ("reader", "writer")}
    lines = [
        f"Miadi API ({mc.MIADI_API_URL}): "
        + (f"HTTP {health.get('status')}" if "status" in health else health.get("error", "?")),
        f"API tokens: reader {tokens['reader']}, writer {tokens['writer']}",
        f"Conductor session root: {mc.SESSION_ROOT}",
        "Yaupon/Ilex task: experimental — Android device support is not operational",
        f"Medicine-wheel ({mc.MW_API_URL}): "
        + (f"HTTP {wheel.get('status')}" if "status" in wheel else wheel.get("error", "?")),
    ]
    return "\n".join(lines)


# ── schemas ─────────────────────────────────────────────────────────────────

_SESSION_ID = {"type": "string", "description": "Conductor session id under the sessiondata root (e.g. 'ep141')"}

SCHEMAS = {
    "miadi_board_status": {
        "name": "miadi_board_status",
        "description": "Read the hermes-conductor board snapshot (_conductor_snapshot.json) for a Miadi session. Lists sessions with boards when the id is unknown.",
        "parameters": {
            "type": "object",
            "properties": {"session_id": _SESSION_ID},
            "required": ["session_id"],
        },
    },
    "miadi_events_tail": {
        "name": "miadi_events_tail",
        "description": "Tail TerminalEventContract JSONL events from a conductor session channel (board|agent|file).",
        "parameters": {
            "type": "object",
            "properties": {
                "session_id": _SESSION_ID,
                "channel": {"type": "string", "enum": ["board", "agent", "file"], "description": "Event channel (default agent)"},
                "limit": {"type": "integer", "description": "Max events, newest last (default 20, max 200)"},
            },
            "required": ["session_id"],
        },
    },
    "miadi_api_read": {
        "name": "miadi_api_read",
        "description": "GET a read-allowlisted Miadi platform API path (for example /api/health or /api/hooks/list; also stc, session, tide, pde, lattice, glyph-map prefixes). Degrades gracefully when the platform is down.",
        "parameters": {
            "type": "object",
            "properties": {"path": {"type": "string", "description": "API path starting with /api/..."}},
            "required": ["path"],
        },
    },
    "miadi_memory": {
        "name": "miadi_memory",
        "description": "Search or ask the Medicine Wheel's memory inside an explicit relational scope. Read-only: every source is a wheel record; an empty scope reaches nothing, never the whole wheel.",
        "parameters": {
            "type": "object",
            "properties": {
                "mode": {"type": "string", "enum": ["search", "ask"]},
                "text": {"type": "string", "description": "Search query or question"},
                "scope": {
                    "type": "object",
                    "description": "Required reach: ceremonies, subject_id, circle_id, episode_path, participant, and/or exclude_ceremonies",
                    "properties": {
                        "ceremonies": {}, "subject_id": {}, "circle_id": {}, "episode_path": {},
                        "participant": {"type": "string"},
                        "exclude_ceremonies": {"type": "array", "items": {"type": "string"}},
                    },
                },
                "limit": {"type": "integer", "minimum": 1, "maximum": 50},
                "peer": {"type": "string", "description": "Ask mode only: whose memory is asked"},
                "reasoning_level": {"type": "string", "enum": ["minimal", "low", "medium", "high", "max"]},
            },
            "required": ["mode", "text", "scope"],
        },
    },
    "miadi_agents_status": {
        "name": "miadi_agents_status",
        "description": "Read Tide's current agent-to-tmux-pane inventory. Observer-only: this tool never restores, steers, or closes an agent. Degrades truthfully when Tide is unavailable.",
        "parameters": {"type": "object", "properties": {}},
    },
    "miadi_event_append": {
        "name": "miadi_event_append",
        "description": "Append a TerminalEventContract event into a conductor session's JSONL stream. kind must be from the contract union (e.g. builder_started_task, builder_completed_task, human_input_required); channel derives from kind. Use a shared correlation_id to link request/result pairs across agents.",
        "parameters": {
            "type": "object",
            "properties": {
                "session_id": _SESSION_ID,
                "kind": {"type": "string", "description": "TerminalEventContract kind (closed union; invalid kinds are rejected with the allowed list)"},
                "message": {"type": "string", "description": "Human-readable event message"},
                "detail": {"type": "object", "description": "Structured detail for machine consumers"},
                "agent_id": {"type": "string"},
                "task_id": {"type": "string"},
                "trace_id": {"type": "string"},
                "run_id": {"type": "string"},
                "correlation_id": {"type": "string"},
            },
            "required": ["session_id", "kind", "message"],
        },
    },
    "miadi_api": {
        "name": "miadi_api",
        "description": "Call the Miadi platform API (any method/path on the local 3335 app). Degrades gracefully when the platform is down.",
        "parameters": {
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "API path starting with /"},
                "method": {"type": "string", "enum": ["GET", "POST", "PUT", "PATCH", "DELETE"]},
                "body": {"type": "object", "description": "JSON body for write methods"},
            },
            "required": ["path"],
        },
    },
    "miadi_episode_register": {
        "name": "miadi_episode_register",
        "description": "Register/upsert an episode weave card in medicine-wheel (POST /api/inquiry-weaves with a MedicineWheelWeaveRecord-shaped object).",
        "parameters": {
            "type": "object",
            "properties": {
                "record": {"type": "object", "description": "MedicineWheelWeaveRecord-shaped payload"},
                "mw_url": {"type": "string", "description": "Override medicine-wheel base URL"},
            },
            "required": ["record"],
        },
    },
    "miadi_ilex_task": {
        "name": "miadi_ilex_task",
        "description": "Delegate a oneshot task to Yaupon, the hermes-agent herd-mate on Ilex (Termux, over tailscale SSH). Request, result, and misses are all receipted as correlated TerminalEventContract events in the conductor session. The phone may be asleep — a timeout is a receipt, not a failure of the herd.",
        "parameters": {
            "type": "object",
            "properties": {
                "prompt": {"type": "string", "description": "Task prompt for Yaupon's oneshot run"},
                "session_id": {"type": "string", "description": "Conductor session for the receipts (default ep141)"},
            },
            "required": ["prompt"],
        },
    },
    "miadi_herdr_route": {
        "name": "miadi_herdr_route",
        "description": "Route work into the running herdr multiplexer: create a labeled tab and start a claude session with the given prompt — launch-contract aware. This is the landing strip for routed compositions and delegated tasks. When session_id is given, the routing is receipted as a conductor event; pass idempotency_key so one routed intent never opens two tabs.",
        "parameters": {
            "type": "object",
            "properties": {
                "prompt": {"type": "string", "description": "Initial prompt for the routed claude session"},
                "tab_label": {"type": "string", "description": "herdr tab label (default mightyeagle-route)"},
                "workspace": {"type": "string", "description": "herdr workspace id (defaults to the focused workspace)"},
                "episode": {"type": "string", "description": "Episode identity — exported as MIADI_EPISODE into the routed session"},
                "session_id": {"type": "string", "description": "Conductor session — exported as CONDUCTOR_SESSION_ID and used to receipt the routing"},
                "cwd": {"type": "string", "description": "Working directory for the routed session (must exist)"},
                "mcp_config": {"type": "string", "description": "Path to an MCP config file passed to claude --mcp-config"},
                "idempotency_key": {"type": "string", "description": "Dedup key — a repeated key returns duplicate:true instead of opening another tab"},
            },
            "required": ["prompt"],
        },
    },
}

_READONLY_TOOLS = {
    "miadi_board_status": _board_status,
    "miadi_events_tail": _events_tail,
    "miadi_api_read": _api_read,
    "miadi_memory": _memory,
    "miadi_agents_status": _agents_status,
}
_FULL_TOOLS = {
    "miadi_event_append": _event_append,
    "miadi_api": _api,
    "miadi_episode_register": _episode_register,
    "miadi_ilex_task": _ilex_task,
    "miadi_herdr_route": _herdr_route,
}


def register(ctx) -> None:
    for name, handler in _READONLY_TOOLS.items():
        ctx.register_tool(
            name=name,
            toolset="miadi-readonly",
            schema=SCHEMAS[name],
            handler=handler,
            emoji="🦅",
        )
    for name, handler in _FULL_TOOLS.items():
        ctx.register_tool(
            name=name,
            toolset="miadi",
            schema=SCHEMAS[name],
            handler=handler,
            emoji="🦅",
        )
    ctx.register_hook("on_session_start", _on_session_start)
    ctx.register_hook("on_session_finalize", _on_session_finalize)
    ctx.register_hook("on_session_reset", _on_session_reset)
    ctx.register_command(
        "miadi-status",
        handler=_miadi_status_command,
        description="Show Miadi platform, conductor root, and medicine-wheel reachability.",
    )
