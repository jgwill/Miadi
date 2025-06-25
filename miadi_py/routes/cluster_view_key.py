from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis
from ..redis_helper import smart_get

router = APIRouter()

@router.get("")
async def view_key(key: str):
    if not key:
        raise HTTPException(status_code=400, detail="key required")
    dtype, value = await smart_get(redis, key)
    if value is None:
        raise HTTPException(status_code=404, detail="Key not found")
    return {"key": key, "type": dtype, "value": value, "timestamp": datetime.utcnow().isoformat()}
