from fastapi import APIRouter, Request, HTTPException, status
from datetime import datetime
from ..utils import redis, validate_token
from ..redis_helper import smart_get

router = APIRouter()

@router.post("")
async def store(request: Request, payload: dict):
    validate_token(request, require_writer=True)
    key = payload.get("key")
    value = payload.get("value")
    ttl = payload.get("ttl", -1)
    if key is None or value is None:
        raise HTTPException(status_code=400, detail="key and value required")
    if ttl == -1:
        await redis.set(key, value)
    else:
        await redis.set(key, value, ex=ttl)
    return {"key": key, "value": value, "ttl": ttl, "timestamp": datetime.utcnow().isoformat()}

@router.get("")
async def get(request: Request, key: str | None = None, list: str | None = None, pattern: str = "*", type: str = "auto", retries: int = 2, retryDelay: int = 100):
    if list == "true":
        validate_token(request, require_writer=True)
        keys = await redis.keys(pattern)
        return {"keys": keys, "count": len(keys), "timestamp": datetime.utcnow().isoformat()}
    validate_token(request)
    if not key:
        raise HTTPException(status_code=400, detail="key query required")
    async def fetch_once():
        t, value = await smart_get(redis, key, type)
        return t, value
    attempts = 0
    while attempts <= retries:
        t, value = await fetch_once()
        if value is not None and (value != [] and value != {}):
            break
        if attempts < retries:
            import asyncio; await asyncio.sleep(retryDelay/1000)
        attempts += 1
    if value is None or value == [] or value == {}:
        raise HTTPException(status_code=404, detail="Key not found")
    return {"key": key, "type": t, "value": value, "timestamp": datetime.utcnow().isoformat()}
