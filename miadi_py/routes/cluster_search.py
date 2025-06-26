from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis
import re

router = APIRouter()

@router.get("")
async def search(term: str):
    if not term:
        raise HTTPException(status_code=400, detail="term required")
    pattern = f"*{term}*"
    keys = [k async for k in redis.scan_iter(match=pattern)]
    glyph_regex = re.compile("[\uFE0F\u1F3FB-\u1F3FF]", re.UNICODE)
    # simple search only
    return {"keys": keys, "timestamp": datetime.utcnow().isoformat()}
