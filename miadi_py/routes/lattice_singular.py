from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis, validate_token
from ..redis_helper import smart_get

router = APIRouter()

@router.get("/{key}")
async def get_lattice_singular(request: Request, key: str):
    validate_token(request)
    full_key = f"lattice:{key}"
    dtype, value = await smart_get(redis, full_key)
    if value is None:
        raise HTTPException(status_code=404, detail="Lattice not found")
    return {
        "key": key,
        "value": value,
        "timestamp": datetime.utcnow().isoformat()
    }

@router.post("/{key}")
async def store_lattice_singular(request: Request, key: str, payload: dict):
    validate_token(request, require_writer=True)
    value = payload.get("value")
    if value is None:
        raise HTTPException(status_code=400, detail="value required")
    
    full_key = f"lattice:{key}"
    await redis.set(full_key, value)
    return {
        "key": key,
        "value": value,
        "timestamp": datetime.utcnow().isoformat(),
        "message": "Lattice stored successfully"
    }
