import os
from upstash_redis import Redis
from fastapi import HTTPException, status, Request

redis = Redis(url=os.getenv("KV_REST_API_URL"), token=os.getenv("KV_REST_API_TOKEN"))

READ_TOKEN = os.getenv("ITERAX_TOKEN")
WRITE_TOKEN = os.getenv("ITERAX_TOKEN_WRITER")


def validate_token(request: Request, require_writer: bool = False) -> None:
    auth = request.headers.get("Authorization")
    if not auth or not auth.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
    token = auth[7:]
    if require_writer:
        if token != WRITE_TOKEN:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
    else:
        if token not in {READ_TOKEN, WRITE_TOKEN}:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
