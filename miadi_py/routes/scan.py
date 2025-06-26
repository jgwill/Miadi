from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis, validate_token, WRITE_TOKEN

router = APIRouter()

@router.get("")
async def scan_route(request: Request, pattern: str = "*", regex: str | None = None, limit: int = 3500):
    auth = request.headers.get("Authorization")
    is_writer = bool(auth and auth[7:] == WRITE_TOKEN)
    validate_token(request)
    if not is_writer:
        if not pattern.startswith("redstones:") and not pattern.startswith("lattice:") and not pattern.startswith("lattices:"):
            pattern = "{redstones:*,lattice:*,lattices:*}"
        if regex:
            raise HTTPException(status_code=403, detail="Regex only for writer")

    if regex and is_writer:
        all_keys = await redis.scan_iter(match="*", count=10000)
        import re
        try:
            r = re.compile(regex)
        except re.error as e:
            raise HTTPException(status_code=400, detail=f"Invalid regex: {e}")
        keys = [k async for k in all_keys if r.search(k)]
    else:
        keys = [k async for k in redis.scan_iter(match=pattern, count=10000)]

    keys = keys[:limit]
    return {
        "pattern": pattern,
        "regex": regex,
        "keys": keys,
        "count": len(keys),
        "limit": limit,
        "timestamp": datetime.utcnow().isoformat(),
    }
