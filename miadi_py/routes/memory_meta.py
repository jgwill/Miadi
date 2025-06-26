from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis, validate_token
from ..redis_helper import smart_get

router = APIRouter()


def infer_type(key: str) -> str:
    if key.startswith("redstones:"):
        return "redstone"
    if key.startswith("lattices:") or key.startswith("lattice:"):
        return "lattice"
    if key.startswith("Forge:"):
        return "forge"
    if key.startswith("Current:"):
        return "current"
    return "unknown"


@router.get("")
async def get_meta(request: Request, key: str):
    validate_token(request)
    exists = await redis.exists(key)
    if not exists:
        raise HTTPException(status_code=404, detail="Key not found")
    ttl = await redis.ttl(key)
    dtype, value = await smart_get(redis, key)
    preview = None
    if isinstance(value, str):
        preview = value[:120] + ("..." if len(value) > 120 else "")
    elif value is not None:
        import json
        js = json.dumps(value)
        preview = js[:120] + ("..." if len(js) > 120 else "")
    return {
        "key": key,
        "exists": True,
        "ttl": None if ttl == -1 else ttl,
        "type": infer_type(key),
        "dataType": dtype,
        "preview": preview,
        "lastModified": datetime.utcnow().isoformat(),
    }
