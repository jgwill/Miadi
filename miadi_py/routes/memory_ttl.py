from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis, validate_token

router = APIRouter()

@router.post("")
async def update_ttl(request: Request, payload: dict):
    validate_token(request, require_writer=True)
    key = payload.get("key")
    ttl = payload.get("ttl", -1)
    if not key:
        raise HTTPException(status_code=400, detail="key required")
    if ttl == -1:
        result = await redis.persist(key)
    else:
        result = await redis.expire(key, ttl)
    return {
        "key": key,
        "ttl": ttl,
        "result": result,
        "timestamp": datetime.utcnow().isoformat(),
    }
