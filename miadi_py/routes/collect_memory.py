from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis, validate_token

router = APIRouter()

@router.post("")
async def collect(request: Request, payload: dict):
    validate_token(request)
    keys = payload.get("keys") or []
    limit = payload.get("limit", len(keys))
    if not keys:
        raise HTTPException(status_code=400, detail="keys required")
    selected = keys[:limit]
    items = []
    for k in selected:
        val = await redis.get(k)
        items.append({"key": k, "value": val})
    return {
        "items": items,
        "count": len(items),
        "total": len(keys),
        "limit": limit,
        "timestamp": datetime.utcnow().isoformat(),
    }
