from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis, validate_token

router = APIRouter()

@router.get("")
async def get_state(request: Request):
    validate_token(request, require_writer=True)
    val = await redis.get("Forge:Open")
    is_open = val in (1, "1")
    return {"isOpen": is_open, "timestamp": datetime.utcnow().isoformat()}

@router.post("")
async def update_state(request: Request, payload: dict):
    validate_token(request, require_writer=True)
    if "state" not in payload:
        raise HTTPException(status_code=400, detail="state required")
    new_state = 1 if payload["state"] else 0
    await redis.set("Forge:Open", new_state)
    return {
        "isOpen": new_state == 1,
        "timestamp": datetime.utcnow().isoformat(),
        "message": f"Forge is now {'open' if new_state == 1 else 'closed'}",
    }
