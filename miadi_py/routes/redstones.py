from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis, validate_token
from ..redis_helper import smart_get

router = APIRouter()

@router.get("/{key}")
async def get_redstone(request: Request, key: str):
    validate_token(request)
    full_key = f"redstones:{key}"
    dtype, value = await smart_get(redis, full_key)
    if value is None:
        raise HTTPException(status_code=404, detail="RedStone not found")
    return {
        "key": key,
        "value": value,
        "timestamp": datetime.utcnow().isoformat()
    }

@router.post("/{key}")
async def store_redstone(request: Request, key: str, payload: dict):
    validate_token(request, require_writer=True)
    value = payload.get("value")
    if value is None:
        raise HTTPException(status_code=400, detail="value required")
    
    full_key = f"redstones:{key}"
    await redis.set(full_key, value)
    return {
        "key": key,
        "value": value,
        "timestamp": datetime.utcnow().isoformat(),
        "message": "RedStone stored successfully"
    }

@router.get("")
async def list_redstones(request: Request, pattern: str = "*", list: str = None, gather: str = None, limit: int = 100, scanLimit: int = 3000):
    validate_token(request)
    
    search_pattern = f"redstones:{pattern}"
    keys = await redis.keys(search_pattern)
    
    if list == "true":
        # Return just key names without values
        clean_keys = [k.replace("redstones:", "") for k in keys[:limit]]
        return {
            "pattern": pattern,
            "keys": clean_keys,
            "count": len(clean_keys),
            "total": len(keys),
            "limit": limit,
            "timestamp": datetime.utcnow().isoformat()
        }
    
    # Default behavior: gather RedStones with values
    scanned = keys[:scanLimit]
    selected = scanned[:limit]
    items = []
    
    for full_key in selected:
        clean_key = full_key.replace("redstones:", "")
        dtype, value = await smart_get(redis, full_key)
        items.append({"key": clean_key, "value": value})
    
    return {
        "pattern": pattern,
        "items": items,
        "count": len(items),
        "scanned": len(scanned),
        "total": len(keys),
        "limit": limit,
        "scanLimit": scanLimit,
        "timestamp": datetime.utcnow().isoformat()
    }

@router.post("")
async def collect_redstones(request: Request, payload: dict):
    validate_token(request)
    keys = payload.get("keys", [])
    limit = payload.get("limit", len(keys))
    
    if not keys:
        raise HTTPException(status_code=400, detail="keys required")
    
    selected = keys[:limit]
    items = []
    
    for key in selected:
        full_key = f"redstones:{key}" if not key.startswith("redstones:") else key
        clean_key = full_key.replace("redstones:", "")
        dtype, value = await smart_get(redis, full_key)
        items.append({"key": clean_key, "value": value})
    
    return {
        "items": items,
        "count": len(items),
        "total": len(keys),
        "limit": limit,
        "timestamp": datetime.utcnow().isoformat()
    }
