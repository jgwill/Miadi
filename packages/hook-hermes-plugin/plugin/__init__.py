"""Native Hermes lifecycle adapter into @miadi/hooks-core.

The plugin records locally through the miadi-hooks CLI. It is intentionally
opt-in and performs no outbound publication.
"""

from __future__ import annotations

import json
import logging
import os
import shutil
import subprocess
from typing import Any

logger = logging.getLogger("miadi_hooks_core")

HOOK_EVENTS = (
    "on_session_start",
    "on_session_end",
    "pre_llm_call",
    "pre_tool_call",
    "post_tool_call",
    "subagent_stop",
    "pre_approval_request",
    "post_approval_response",
)

_SENSITIVE_KEY_PARTS = (
    "api_key",
    "apikey",
    "authorization",
    "cookie",
    "credential",
    "password",
    "secret",
    "token",
)


def _redact(value: Any) -> Any:
    """Make callback data JSON-safe while redacting obvious secret-bearing keys."""
    if isinstance(value, dict):
        redacted: dict[str, Any] = {}
        for key, item in value.items():
            normalized = str(key).lower().replace("-", "_")
            redacted[str(key)] = (
                "[REDACTED]"
                if any(part in normalized for part in _SENSITIVE_KEY_PARTS)
                else _redact(item)
            )
        return redacted
    if isinstance(value, (list, tuple)):
        return [_redact(item) for item in value]
    try:
        json.dumps(value)
        return value
    except (TypeError, ValueError):
        return str(value)


def _dispatch(
    event: str,
    *,
    tool_name: str | None = None,
    tool_input: dict[str, Any] | None = None,
    session_id: str = "",
    **extra: Any,
) -> dict[str, str] | None:
    binary = shutil.which("miadi-hooks")
    if not binary:
        logger.warning("miadi-hooks unavailable; %s was not recorded", event)
        return None

    payload = {
        "hook_event_name": event,
        "tool_name": tool_name,
        "tool_input": _redact(tool_input),
        "session_id": session_id,
        "cwd": os.getcwd(),
        "extra": _redact(extra),
    }
    try:
        completed = subprocess.run(
            [binary, "hermes", event],
            input=json.dumps(payload),
            text=True,
            capture_output=True,
            timeout=30,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as exc:
        logger.warning("miadi-hooks %s failed open: %s", event, exc)
        return None

    if event == "pre_tool_call" and completed.returncode == 2:
        return {
            "action": "block",
            "message": completed.stderr.strip() or "Blocked by @miadi/hooks-core",
        }
    if completed.returncode != 0:
        logger.warning(
            "miadi-hooks %s exited %s: %s",
            event,
            completed.returncode,
            completed.stderr.strip(),
        )
    return None


def _session_callback(event: str):
    def callback(session_id: str = "", **kwargs: Any):
        return _dispatch(event, session_id=session_id, **kwargs)

    return callback


def _pre_tool_call(
    tool_name: str,
    args: dict[str, Any],
    task_id: str = "",
    **kwargs: Any,
):
    return _dispatch(
        "pre_tool_call",
        tool_name=tool_name,
        tool_input=args,
        session_id=task_id,
        **kwargs,
    )


def _post_tool_call(
    tool_name: str,
    args: dict[str, Any],
    result: str,
    task_id: str = "",
    duration_ms: int = 0,
    **kwargs: Any,
):
    # Results may contain arbitrary model/tool output. V0 records the timing and
    # request metadata, but does not persist the result body.
    return _dispatch(
        "post_tool_call",
        tool_name=tool_name,
        tool_input=args,
        session_id=task_id,
        duration_ms=duration_ms,
        result_captured=False,
        **kwargs,
    )


def register(ctx) -> None:
    for event in HOOK_EVENTS:
        if event == "pre_tool_call":
            callback = _pre_tool_call
        elif event == "post_tool_call":
            callback = _post_tool_call
        else:
            callback = _session_callback(event)
        ctx.register_hook(event, callback)
