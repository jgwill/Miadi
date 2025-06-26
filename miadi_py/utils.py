import os
from upstash_redis import Redis
from fastapi import HTTPException, status, Request


def load_env_files() -> None:
    """Load environment variables from .env in cwd or home if present."""
    for p in [os.path.join(os.getcwd(), ".env"), os.path.join(os.path.expanduser("~"), ".env")]:
        if os.path.exists(p):
            with open(p) as f:
                for line in f:
                    if "=" in line and not line.strip().startswith("#"):
                        k, v = line.strip().split("=", 1)
                        os.environ.setdefault(k, v.strip().strip('"').strip("'"))


load_env_files()

redis = Redis(url=os.getenv("KV_REST_API_URL"), token=os.getenv("KV_REST_API_TOKEN"))

# Writer token takes precedence and may also be provided via EH_TOKEN or TOKEN
WRITE_TOKEN = (
    os.getenv("ITERAX_TOKEN_WRITER")
    or os.getenv("EH_TOKEN")
    or os.getenv("TOKEN")
)
# Read token falls back to the writer token when not explicitly provided
READ_TOKEN = os.getenv("ITERAX_TOKEN") or WRITE_TOKEN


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
