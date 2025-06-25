from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis, validate_token, WRITE_TOKEN

router = APIRouter()

@router.get("")
async def gather(request: Request, pattern: str = "*", regex: str | None = None, limit: int = 100, scanLimit: int = 3000):
    is_writer = False
    try:
        validate_token(request)
        auth = request.headers.get("Authorization")
        if auth and auth[7:] == WRITE_TOKEN:
            is_writer = True
    except HTTPException:
        raise
    if not is_writer:
        if not pattern.startswith("redstones:") and not pattern.startswith("lattice:") and not pattern.startswith("lattices:"):
            pattern = "{redstones:*,lattice:*,lattices:*}"
        if regex:
            raise HTTPException(status_code=403, detail="Regex only for writer")
    if regex and is_writer:
        all_keys = await redis.keys("*")
        import re
        try:
            r = re.compile(regex)
        except re.error as e:
            raise HTTPException(status_code=400, detail=f"Invalid regex: {e}")
        keys = [k for k in all_keys if r.search(k)]
    else:
        keys = await redis.keys(pattern)
    total = len(keys)
    scanned = keys[:scanLimit]
    selected = scanned[:limit]
    items = []
    for k in selected:
        val = await redis.get(k)
        items.append({"key": k, "value": val})
    return {
        "pattern": pattern,
        "regex": regex,
        "items": items,
        "count": len(items),
        "scanned": len(scanned),
        "total": total,
        "limit": limit,
        "scanLimit": scanLimit,
        "timestamp": datetime.utcnow().isoformat(),
    }
