from .utils import load_env_files

load_env_files()

from fastapi import FastAPI
from .routes import memory, memory_meta, memory_ttl, gather_memory, collect_memory, scan
from .routes import openai_route, openai_config, ai
from .routes import forge_state, glyph_map, cluster_view_key, cluster_search

app = FastAPI(title="Narrative Group Database API", version="0.1.0")

app.include_router(memory.router, prefix="/api/memory")
app.include_router(memory_meta.router, prefix="/api/memory/meta")
app.include_router(memory_ttl.router, prefix="/api/memory/ttl")
app.include_router(gather_memory.router, prefix="/api/gather-memory")
app.include_router(collect_memory.router, prefix="/api/collect-memory")
app.include_router(scan.router, prefix="/api/scan")
app.include_router(openai_route.router, prefix="/api/openai")
app.include_router(openai_config.router, prefix="/api/openai/config")
app.include_router(ai.router, prefix="/api/ai")
app.include_router(forge_state.router, prefix="/api/forge-state")
app.include_router(glyph_map.router, prefix="/api/glyph-map")
app.include_router(cluster_view_key.router, prefix="/api/cluster/view-key")
app.include_router(cluster_search.router, prefix="/api/cluster/search")


import os


def run(host: str = os.getenv("MIADI_PY_API_URL", "0.0.0.0"), port: int = int(os.getenv("MIADI_PY_API_PORT", "8000")), reload: bool = False):
    """Run the FastAPI server programmatically."""
    import uvicorn
    uvicorn.run("miadi_py.main:app", host=host, port=port, reload=reload)


def main() -> None:
    """Command line entry point for ``miadi-server``."""
    import argparse

    parser = argparse.ArgumentParser(
        prog="miadi-server", description="Run the Miadi FastAPI server"
    )
    import os
    default_host = os.getenv("MIADI_PY_API_URL", "0.0.0.0")
    default_port = int(os.getenv("MIADI_PY_API_PORT", "8000"))
    parser.add_argument("--host", default=default_host, help="Host address to bind")
    parser.add_argument("--port", type=int, default=default_port, help="Port to listen on")
    parser.add_argument(
        "--reload", action="store_true", help="Enable auto reload while developing"
    )
    args = parser.parse_args()

    run(host=args.host, port=args.port, reload=args.reload)
