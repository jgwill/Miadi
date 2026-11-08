"""Hermes lifecycle visibility for Miadi session continuity.

The plugin records Hermes sessions in the shared sessiondata ledgers consumed by
IronSilk/Tide. A terminal binding is written only when the Hermes process really
occupies a tmux pane; messaging/gateway sessions remain visible in the session
index without fabricated pane coordinates.
"""

from __future__ import annotations

from datetime import datetime, timezone
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from typing import Callable, Mapping, Sequence


def _first_env(env: Mapping[str, str], *names: str, default: str) -> str:
    for name in names:
        value = env.get(name, "").strip()
        if value:
            return value
    return default


def sessiondata_root(env: Mapping[str, str] | None = None) -> Path:
    values = env or os.environ
    return Path(_first_env(
        values,
        "CLAUDE_SESSIONDATA_ROOT",
        "MIADI_SESSION_DIR",
        "MIADI_SESSIONDATA_ROOT",
        "SESSION_DATA_ROOT",
        default="/src/_sessiondata",
    ))


def _append_jsonl(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n")


def _tmux_binding(
    env: Mapping[str, str],
    run: Callable[..., subprocess.CompletedProcess[str]] = subprocess.run,
) -> dict | None:
    pane = env.get("TMUX_PANE", "").strip()
    if not pane or not shutil.which("tmux"):
        return None
    try:
        result = run(
            [
                "tmux", "display-message", "-p", "-t", pane,
                "#{session_name}\t#{window_index}\t#{pane_index}\t#{pane_id}\t#{socket_path}",
            ],
            capture_output=True,
            text=True,
            timeout=3,
            check=True,
        )
        session, window, pane_index, pane_id, socket = result.stdout.rstrip("\n").split("\t", 4)
        return {
            "session": session,
            "window": int(window),
            "pane": int(pane_index),
            "pane_id": pane_id,
            "socket": socket,
        }
    except (subprocess.SubprocessError, ValueError):
        return None


def record_session_lifecycle(
    event: str,
    payload: Mapping[str, object],
    *,
    env: Mapping[str, str] | None = None,
    pid: int | None = None,
    argv: Sequence[str] | None = None,
    run: Callable[..., subprocess.CompletedProcess[str]] = subprocess.run,
) -> dict:
    """Append one lifecycle record and return the exact recorded payload."""
    if event not in {"session.start", "session.end"}:
        raise ValueError(f"unsupported lifecycle event: {event}")
    session_id = str(payload.get("session_id") or "").strip()
    if not session_id or session_id in {".", ".."} or "/" in session_id or "\\" in session_id:
        raise ValueError(f"invalid session id: {session_id!r}")

    values = env or os.environ
    at = str(payload.get("at") or "") or datetime.now(timezone.utc).isoformat()
    root = sessiondata_root(values)
    platform = str(payload.get("platform") or "")
    model = str(payload.get("model") or "")
    tmux = _tmux_binding(values, run=run)

    if tmux is None:
        record = {
            "session_id": session_id,
            "agent": "hermes",
            "platform": platform or None,
            "source": "miadi-plugin",
            "model": model or None,
            "captured_at": at,
            "event": event,
        }
        if payload.get("reason"):
            record["reason"] = str(payload["reason"])
        _append_jsonl(root / session_id / "_hermes_lifecycle.jsonl", record)
        if event == "session.start":
            _append_jsonl(root / "data" / "session_index.jsonl", record)
        return record

    root.joinpath(session_id).mkdir(parents=True, exist_ok=True)
    name = values.get("MIADI_SESSION_NAME", "").strip()
    team = values.get("MIADI_TEAM", "").strip()
    record = {
        "at": at,
        "event": event,
        "source": str(payload.get("reason") or "miadi-plugin"),
        "agent": "hermes",
        "session_id": session_id,
        "cwd": os.getcwd(),
        "pid": pid if pid is not None else os.getpid(),
        "argv": list(argv if argv is not None else sys.argv),
        "launch_alias": values.get("MIADI_LAUNCH_ALIAS", "").strip(),
        "name": {
            "name": name,
            "source": "environment" if name else "none",
            "since": int(datetime.fromisoformat(at.replace("Z", "+00:00")).timestamp() * 1000),
            "former": [],
        },
        "tmux": tmux,
        "team": {
            "id": team or "unassigned",
            "source": "environment" if team else "no rule matched",
        },
        "episode": values.get("MIADI_EPISODE", "").strip() or None,
        "platform": platform or None,
        "model": model or None,
    }
    _append_jsonl(root / "data" / "terminal_bindings.jsonl", record)
    return record


def tide_agents_status(
    run: Callable[..., subprocess.CompletedProcess[str]] = subprocess.run,
) -> dict:
    tide = shutil.which("tide")
    if not tide:
        return {"available": False, "error": "tide CLI not found"}
    try:
        result = run(
            [tide, "agents", "list", "--json"],
            capture_output=True,
            text=True,
            timeout=15,
            check=True,
        )
    except (subprocess.SubprocessError, TimeoutError) as exc:
        return {"available": False, "error": f"tide agents list failed: {exc}"}
    agents = []
    for line in result.stdout.splitlines():
        if not line.strip():
            continue
        try:
            agents.append(json.loads(line))
        except json.JSONDecodeError:
            return {"available": False, "error": "tide returned non-JSON output"}
    return {"available": True, "count": len(agents), "agents": agents}
