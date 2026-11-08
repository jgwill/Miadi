"""Miadi platform helpers for the MightyEagle hermes plugin.

Stdlib only. All functions return plain dicts; the tool layer json.dumps them.

File contracts mirrored here (source of truth in the mightyeagle repo):
- @miadi/hermes-conductor sessiondata layout:
    <CONDUCTOR_SESSION_ROOT>/<session_id>/_conductor_snapshot.json
    <CONDUCTOR_SESSION_ROOT>/<session_id>/_conductor_<channel>.jsonl
- TerminalEventContract (packages/hermes-conductor/src/types.ts): closed
  kind/channel unions, required eventId/timestamp/message/traceId/runId/
  correlationId.
- hooksSink line shape (packages/hermes-conductor/src/hooksSink.ts):
  {...event, captured_at, captured_by}.
- Session root precedence (packages/hermes-conductor/src/env.ts, v0.2.0):
  MIADI_CONDUCTOR_SESSION_ROOT → CONDUCTOR_SESSION_ROOT → MIADI_SESSIONDATA_ROOT.
- API tokens (lib/api-tokens.ts): Bearer MIADI_API_TOKEN_READER for reads,
  MIADI_API_TOKEN_WRITER for writes. Steer routes refuse loopback without one.
- Medicine-wheel precedence (packages/inquiry-weave/src/env.ts):
  MIADI_CHRONICLE_MW_URL is the variable of record; MW_API_URL_OVERRIDE and
  MW_API_URL are legacy fallbacks.
"""

import json
import os
import shlex
import shutil
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

def _first_env(*names: str, default: str) -> str:
    """First non-empty variable among names, else default."""
    for name in names:
        value = os.environ.get(name, "").strip()
        if value:
            return value
    return default


SESSION_ROOT = _first_env(
    "MIADI_CONDUCTOR_SESSION_ROOT", "CONDUCTOR_SESSION_ROOT", "MIADI_SESSIONDATA_ROOT",
    default="/src/_sessiondata",
)
MIADI_API_URL = _first_env("MIADI_API_URL", default="http://localhost:3335")
MW_API_URL = _first_env(
    "MIADI_CHRONICLE_MW_URL", "MW_API_URL_OVERRIDE", "MW_API_URL",
    default="http://127.0.0.1:8040",
).rstrip("/")
CAPTURED_BY = "mightyeagle_hermes"
# A dev-mode Miadi (gaia) compiles routes on first hit; parallel tool calls
# were measured stalling past 8 s on it.
API_TIMEOUT = 30
MEMORY_SCOPE_FIELDS = {
    "ceremonies", "subject_id", "circle_id", "episode_path", "participant", "exclude_ceremonies",
}

# Read-only path prefixes reachable through miadi_api_read (webhook tier).
API_READ_PREFIXES = (
    "/api/health",
    "/api/hooks",
    "/api/stc",
    "/api/session",
    "/api/tide",
    "/api/pde",
    "/api/lattice",
    "/api/lattices",
    "/api/glyph-map",
)

BOARD_KINDS = {
    "plan_updated", "tasks_planned", "board_metrics_changed",
    "board_started", "board_stopped",
}
AGENT_KINDS = {
    "builder_started_task", "builder_completed_task", "builder_failed_task",
    "reviewer_requested_review", "reviewer_approved", "reviewer_rejected",
    "scout_scaled_builders", "conductor_replanned",
    "human_input_required", "human_input_received", "human_input_resumed",
}
FILE_KINDS = {"file_locked", "file_unlocked", "lock_conflict_detected", "lock_expired"}
KIND_CHANNEL = (
    {k: "board" for k in BOARD_KINDS}
    | {k: "agent" for k in AGENT_KINDS}
    | {k: "file" for k in FILE_KINDS}
)


def _session_dir(session_id: str) -> str:
    if not session_id or "/" in session_id or session_id.startswith("."):
        raise ValueError(f"invalid session_id: {session_id!r}")
    return os.path.join(SESSION_ROOT, session_id)


def _now_iso() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime()) + time.strftime("%z")


def board_status(session_id: str) -> dict:
    path = os.path.join(_session_dir(session_id), "_conductor_snapshot.json")
    if not os.path.exists(path):
        available = []
        if os.path.isdir(SESSION_ROOT):
            available = sorted(
                d for d in os.listdir(SESSION_ROOT)
                if os.path.exists(os.path.join(SESSION_ROOT, d, "_conductor_snapshot.json"))
            )[:20]
        return {
            "error": f"no conductor snapshot for session {session_id!r}",
            "sessions_with_boards": available,
        }
    with open(path) as f:
        return {"session_id": session_id, "snapshot": json.load(f)}


def events_tail(session_id: str, channel: str = "agent", limit: int = 20) -> dict:
    sdir = _session_dir(session_id)
    path = os.path.join(sdir, f"_conductor_{channel}.jsonl")
    if not os.path.exists(path):
        channels = []
        if os.path.isdir(sdir):
            channels = sorted(
                f[len("_conductor_"):-len(".jsonl")]
                for f in os.listdir(sdir)
                if f.startswith("_conductor_") and f.endswith(".jsonl")
            )
        return {
            "error": f"no _conductor_{channel}.jsonl in session {session_id!r}",
            "available_channels": channels,
        }
    limit = max(1, min(int(limit), 200))
    with open(path) as f:
        lines = f.readlines()[-limit:]
    events = []
    for line in lines:
        line = line.strip()
        if not line:
            continue
        try:
            events.append(json.loads(line))
        except json.JSONDecodeError:
            events.append({"unparseable": line[:200]})
    return {"session_id": session_id, "channel": channel, "count": len(events), "events": events}


def event_append(
    session_id: str,
    kind: str,
    message: str,
    detail: dict | None = None,
    agent_id: str | None = None,
    task_id: str | None = None,
    trace_id: str | None = None,
    run_id: str | None = None,
    correlation_id: str | None = None,
) -> dict:
    if kind not in KIND_CHANNEL:
        return {
            "error": f"kind {kind!r} is not in the TerminalEventContract union",
            "allowed_kinds": sorted(KIND_CHANNEL),
        }
    if not message:
        return {"error": "message is required"}
    channel = KIND_CHANNEL[kind]
    run_id = run_id or f"mightyeagle-{session_id}"
    event = {
        "eventId": uuid.uuid4().hex,
        "channel": channel,
        "kind": kind,
        "timestamp": _now_iso(),
        "message": message,
        "traceId": trace_id or uuid.uuid4().hex,
        "runId": run_id,
        "correlationId": correlation_id or run_id,
    }
    if agent_id:
        event["agentId"] = agent_id
    if task_id:
        event["taskId"] = task_id
    if detail:
        event["detail"] = detail
    sdir = _session_dir(session_id)
    os.makedirs(sdir, exist_ok=True)
    os.makedirs(os.path.join(SESSION_ROOT, "data"), exist_ok=True)
    line = {**event, "captured_at": event["timestamp"], "captured_by": CAPTURED_BY}
    with open(os.path.join(sdir, f"_conductor_{channel}.jsonl"), "a") as f:
        f.write(json.dumps(line) + "\n")
    return {"appended": True, "session_id": session_id, "event": event}


def api_token(readonly: bool) -> str:
    """The Miadi API token for a tier; the read tier never carries the writer token."""
    return os.environ.get("MIADI_API_TOKEN_READER" if readonly else "MIADI_API_TOKEN_WRITER", "").strip()


def http_json(method: str, url: str, body: dict | None = None, timeout: int = 8, token: str = "") -> dict:
    data = json.dumps(body).encode() if body is not None else None
    headers = {"Content-Type": "application/json", "User-Agent": "mightyeagle-miadi-plugin/0.2.3"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            text = resp.read().decode(errors="replace")
            try:
                payload = json.loads(text)
            except json.JSONDecodeError:
                payload = text[:2000]
            return {"status": resp.status, "body": payload}
    except urllib.error.HTTPError as e:
        return {"status": e.code, "error": e.reason, "body": e.read().decode(errors="replace")[:2000]}
    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
        return {"error": f"unreachable: {url} ({e})", "hint": "service may be down; this is a graceful degradation, not a crash"}


def api(path: str, method: str = "GET", body: dict | None = None, readonly: bool = False) -> dict:
    if not path.startswith("/"):
        return {"error": "path must start with '/'"}
    if readonly:
        if method != "GET":
            return {"error": "read tier allows GET only"}
        if not _read_path_allowed(path):
            return {"error": f"path not in read allowlist", "allowed_prefixes": list(API_READ_PREFIXES)}
    return http_json(method, MIADI_API_URL + path, body, timeout=API_TIMEOUT, token=api_token(readonly))


def _read_path_allowed(path: str) -> bool:
    """Allowlist check on whole segments of the decoded route.

    The server resolves dot-segments (measured: /api/health/%2e%2e/lattices
    reaches the lattices gate), so a raw startswith() let the read tier carry
    its token to any route.
    """
    route = urllib.parse.urlsplit(path).path
    decoded = route
    while True:
        once = urllib.parse.unquote(decoded)
        if once == decoded:
            break
        decoded = once
    if "\\" in decoded or any(seg in (".", "..") for seg in decoded.split("/")):
        return False
    return any(route == p or route.startswith(p + "/") for p in API_READ_PREFIXES)


def memory_query(
    mode: str,
    text: str,
    scope: dict,
    *,
    limit: int = 12,
    peer: str | None = None,
    reasoning_level: str | None = None,
) -> dict:
    """Ask or search the wheel's memory inside an explicit relational scope."""
    if mode not in {"ask", "search"}:
        return {"error": "mode must be ask or search"}
    if not isinstance(scope, dict) or not any(scope.get(key) for key in MEMORY_SCOPE_FIELDS):
        return {
            "error": "an explicit non-empty memory scope is required; the whole wheel is never the default",
            "scope_fields": sorted(MEMORY_SCOPE_FIELDS),
        }
    unknown = sorted(set(scope) - MEMORY_SCOPE_FIELDS)
    if unknown:
        return {"error": "unknown memory scope fields", "unknown": unknown}
    text = str(text or "").strip()
    if not text:
        return {"error": "question is required" if mode == "ask" else "query is required"}
    key = "question" if mode == "ask" else "query"
    body = {key: text, "scope": scope, "limit": max(1, min(int(limit), 50))}
    if mode == "ask" and peer:
        body["peer"] = peer
    if mode == "ask" and reasoning_level:
        body["reasoning_level"] = reasoning_level
    return http_json("POST", f"{MW_API_URL}/api/memory/{mode}", body, timeout=API_TIMEOUT)


def episode_register(record: dict, mw_url: str | None = None) -> dict:
    """POST a MedicineWheelWeaveRecord-shaped record to /api/inquiry-weaves (no Miadi token: another service)."""
    base = (mw_url or MW_API_URL).rstrip("/")
    return http_json("POST", base + "/api/inquiry-weaves", record)


def ilex_task(prompt: str, session_id: str = "ep141") -> dict:
    """Delegate a oneshot task to Yaupon on Ilex via the receipted caller."""
    runtime_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.realpath(__file__))))
    script = os.path.normpath(os.path.join(os.path.dirname(runtime_dir), "scripts", "ilex_oneshot.sh"))
    if not os.access(script, os.X_OK):
        return {"error": f"ilex_oneshot.sh not executable at {script}"}
    if not prompt:
        return {"error": "prompt is required"}
    try:
        run = subprocess.run(
            [script, prompt, session_id],
            capture_output=True, text=True, timeout=300,
        )
    except subprocess.TimeoutExpired:
        return {"error": "Yaupon call timed out after 300s — the phone may be asleep; the miss is receipted in the conductor session"}
    result = {
        "exit_code": run.returncode,
        "answer": run.stdout.strip()[-1500:],
        "session_id": session_id,
    }
    if run.returncode != 0:
        result["error"] = run.stderr.strip()[-500:]
    return result


def herdr_route(
    prompt: str,
    tab_label: str = "mightyeagle-route",
    workspace: str | None = None,
    episode: str | None = None,
    session_id: str | None = None,
    cwd: str | None = None,
    mcp_config: str | None = None,
    idempotency_key: str | None = None,
) -> dict:
    """Open a herdr tab and start a claude session — launch-contract aware.

    Carries the launch-contract fields the raw v1 lacked (MightyEagle's own
    field diagnosis): episode + conductor session identity (exported as env
    into the routed session), working directory, MCP profile, and an
    idempotency key so one routed intent never opens two tabs. When
    session_id is given, the routing itself is receipted as a
    TerminalEventContract event.
    """
    if not shutil.which("herdr"):
        return {"error": "herdr CLI not found in PATH — is this host running herdr?"}
    if not prompt:
        return {"error": "prompt is required"}

    dedup_path = os.path.join(
        os.environ.get("HERMES_HOME", os.path.expanduser("~/.hermes")),
        "miadi-herdr-route.dedup",
    )
    if idempotency_key:
        try:
            with open(dedup_path) as f:
                if idempotency_key in {line.strip() for line in f}:
                    return {"routed": False, "duplicate": True, "idempotency_key": idempotency_key}
        except FileNotFoundError:
            pass

    if cwd and not os.path.isdir(cwd):
        return {"error": f"cwd does not exist: {cwd}"}
    if mcp_config and not os.path.isfile(mcp_config):
        return {"error": f"mcp_config file not found: {mcp_config}"}

    ws = workspace or os.environ.get("MIADI_HERDR_WORKSPACE", "")
    if not ws:
        try:
            out = subprocess.run(
                ["herdr", "workspace", "list"], capture_output=True, text=True, timeout=10, check=True
            ).stdout
            workspaces = json.loads(out)["result"]["workspaces"]
            ws = next((w["workspace_id"] for w in workspaces if w.get("focused")), workspaces[0]["workspace_id"])
        except (subprocess.SubprocessError, KeyError, IndexError, json.JSONDecodeError) as e:
            return {"error": f"could not resolve herdr workspace: {e}"}
    try:
        out = subprocess.run(
            ["herdr", "tab", "create", "--workspace", ws, "--label", tab_label, "--no-focus"],
            capture_output=True, text=True, timeout=10, check=True,
        ).stdout
        created = json.loads(out)["result"]
        pane_id = created["root_pane"]["pane_id"]
        tab_id = created["tab"]["tab_id"]
    except (subprocess.SubprocessError, KeyError, json.JSONDecodeError) as e:
        return {"error": f"herdr tab create failed: {e}"}

    # `tab create --label` names the tab only; tide re-resolves panes by label
    # (hermes-conductor 0.1.2, #494), so the root pane gets the label too.
    try:
        subprocess.run(
            ["herdr", "pane", "rename", pane_id, tab_label],
            capture_output=True, text=True, timeout=10, check=True,
        )
        pane_labeled = True
    except subprocess.SubprocessError:
        pane_labeled = False

    cmd_parts = []
    if cwd:
        cmd_parts.append(f"cd {shlex.quote(cwd)}")
    env_bits = []
    if episode:
        env_bits.append(f"MIADI_EPISODE={shlex.quote(episode)}")
    if session_id:
        env_bits.append(f"CONDUCTOR_SESSION_ID={shlex.quote(session_id)}")
    claude_bits = env_bits + ["claude"]
    if mcp_config:
        claude_bits += ["--mcp-config", shlex.quote(mcp_config)]
    claude_bits.append(shlex.quote(prompt))
    cmd_parts.append(" ".join(claude_bits))
    try:
        subprocess.run(
            ["herdr", "pane", "run", pane_id, " && ".join(cmd_parts)],
            capture_output=True, text=True, timeout=10, check=True,
        )
    except subprocess.SubprocessError as e:
        return {"error": f"herdr pane run failed: {e}", "tab_id": tab_id, "pane_id": pane_id}

    correlation_id = idempotency_key or uuid.uuid4().hex
    receipt = {
        "routed": True,
        "workspace_id": ws,
        "tab_id": tab_id,
        "pane_id": pane_id,
        "label": tab_label,
        "pane_labeled": pane_labeled,
        "episode": episode,
        "session_id": session_id,
        "cwd": cwd,
        "mcp_config": mcp_config,
        "correlation_id": correlation_id,
    }
    if idempotency_key:
        with open(dedup_path, "a") as f:
            f.write(idempotency_key + "\n")
    if session_id:
        event_append(
            session_id,
            "builder_started_task",
            f"herdr route opened tab {tab_id} ({tab_label})" + (f" for episode {episode}" if episode else ""),
            detail={k: v for k, v in receipt.items() if v is not None},
            agent_id="mightyeagle",
            correlation_id=correlation_id,
        )
    return receipt
