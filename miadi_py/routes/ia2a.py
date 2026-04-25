"""
Minimal IA2A receiver routes for alpha runtime readiness.
"""

from __future__ import annotations

import os
from typing import Any, Dict, Optional

from fastapi import APIRouter, Header, HTTPException, Query
from pydantic import BaseModel

from ..ia2a import (
    DEFAULT_ARMY_ID,
    SUPPORTED_TYPES,
    bootstrap_process_message,
    build_ack_message,
    store,
    validate_envelope,
)

router = APIRouter()


class AckRequest(BaseModel):
    message_id: str
    from_army_id: str = DEFAULT_ARMY_ID
    from_agent_id: str


class ProcessRequest(BaseModel):
    message_id: str
    from_army_id: str = DEFAULT_ARMY_ID
    from_agent_id: str


def _require_auth(authorization: Optional[str], x_ia2a_key: Optional[str]) -> None:
    bearer = os.getenv("IA2A_BEARER_TOKEN")
    shared = os.getenv("IA2A_SHARED_SECRET")
    if not bearer and not shared:
        return

    if bearer:
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(status_code=401, detail="auth_failed")
        if authorization[7:] != bearer:
            raise HTTPException(status_code=401, detail="auth_failed")
        return

    if shared and x_ia2a_key != shared:
        raise HTTPException(status_code=401, detail="auth_failed")


@router.get("")
async def ia2a_info() -> Dict[str, Any]:
    return {
        "ok": True,
        "status": "ready",
        "protocol": "ia2a/0.1-alpha",
        "local_army_id": store.local_army_id,
        "supported_types": sorted(SUPPORTED_TYPES),
        "routes": {
            "post_message": "/api/ia2a/message",
            "get_messages": "/api/ia2a/messages",
            "post_ack": "/api/ia2a/ack",
            "post_process": "/api/ia2a/process",
        },
    }


@router.post("/message")
async def post_message(
    envelope: Dict[str, Any],
    authorization: Optional[str] = Header(default=None),
    x_ia2a_key: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    _require_auth(authorization, x_ia2a_key)
    try:
        validate_envelope(envelope, local_army_id=store.local_army_id)
    except ValueError as exc:
        detail = str(exc)
        status = 404 if detail == "unknown_army" else 400
        raise HTTPException(status_code=status, detail=detail)

    result = store.accept_message(envelope)
    return {
        "ok": True,
        "accepted": result["accepted"],
        "duplicate": result["duplicate"],
        "message_id": result["message_id"],
        "receiver_message_id": result["receiver_message_id"],
        "status": result["status"],
    }


@router.get("/messages")
async def get_messages(
    armyId: str = Query(...),
    agentId: Optional[str] = Query(default=None),
    inbox: str = Query(default="default"),
    authorization: Optional[str] = Header(default=None),
    x_ia2a_key: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    _require_auth(authorization, x_ia2a_key)
    messages = store.get_messages(army_id=armyId, agent_id=agentId, inbox=inbox)
    return {
        "ok": True,
        "armyId": armyId,
        "agentId": agentId,
        "inbox": inbox,
        "messages": messages,
    }


@router.post("/ack")
async def post_ack(
    request: AckRequest,
    authorization: Optional[str] = Header(default=None),
    x_ia2a_key: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    _require_auth(authorization, x_ia2a_key)
    original = store.get_message(request.message_id)
    if not original:
        raise HTTPException(status_code=404, detail="unknown_message")

    transitioned = store.transition_state(
        request.message_id,
        allowed_from=["queued"],
        new_state="claimed",
    )
    if not transitioned:
        raise HTTPException(status_code=404, detail="unknown_message")
    if transitioned.get("previous_state") != "queued":
        return {"ok": True, "duplicate": True, "status": transitioned.get("state")}

    ack = build_ack_message(
        original,
        from_army_id=request.from_army_id,
        from_agent_id=request.from_agent_id,
    )
    store.accept_message(ack)
    return {"ok": True, "duplicate": False, "ack": ack}


@router.post("/process")
async def process_message(
    request: ProcessRequest,
    authorization: Optional[str] = Header(default=None),
    x_ia2a_key: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    _require_auth(authorization, x_ia2a_key)
    original = store.get_message(request.message_id)
    if not original:
        raise HTTPException(status_code=404, detail="unknown_message")

    transitioned = store.transition_state(
        request.message_id,
        allowed_from=["queued", "claimed"],
        new_state="handled",
    )
    if not transitioned:
        raise HTTPException(status_code=404, detail="unknown_message")
    if transitioned.get("previous_state") not in {"queued", "claimed"}:
        return {
            "ok": True,
            "duplicate": True,
            "processed_message_id": request.message_id,
            "status": transitioned.get("state"),
            "emitted": [],
        }

    outbound = bootstrap_process_message(
        original,
        from_army_id=request.from_army_id,
        from_agent_id=request.from_agent_id,
    )
    for item in outbound:
        store.accept_message(item)

    return {
        "ok": True,
        "duplicate": False,
        "processed_message_id": request.message_id,
        "emitted": outbound,
    }
