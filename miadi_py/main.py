from .utils import load_env_files

load_env_files()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Import existing routes
from .routes import memory, memory_meta, memory_ttl, gather_memory, collect_memory, scan
from .routes import openai_route, openai_config, ai
from .routes import forge_state, glyph_map, cluster_view_key, cluster_search

# Import new routes for feature parity
from .routes import redstones, lattices, lattice_singular
from .routes import session, agent_info, capabilities, cues
from .routes import workflow, workflow_notify, workflow_list

# Import enhanced narrative performance routes
from .routes import narrative_performance, narrative_performance_initialize
from .routes import narrative_performance_transition, narrative_performance_settings, narrative_performance_status

# Import GitHub webhook processing routes
from .routes import github_webhook, github_agent_notify

# Import MCP protocol support
from .routes import mcp_protocol

# Import advanced integration routes
from .routes import github_narrative_integration, database_intelligence, spiral_agents_coordinator

# Import health route
from .routes import health

# Import new parity routes (Dec 2024)
from .routes import hooks, newsession, labels, storytelling, ceremonial_diary

# Import STC routes (Jan 2026 parity)
from .routes import stc_workspaces, stc_charts, stc_mentions, stc_stats

# Import Narrative Bridge routes (Jan 2026 parity)
from .routes import narrative_bridge, narrative_bridge_beats, narrative_bridge_create_beat
from .routes import narrative_bridge_clustering

# Import Chatbot and A2A routes (Jan 2026 parity)
from .routes import chatbot, a2a_test, ia2a

app = FastAPI(
    title="Narrative Group Database API - Python Implementation",
    description="FastAPI implementation providing feature parity with Node.js version",
    version="0.2.0"
)

# Add CORS middleware for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify exact origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Existing routes
app.include_router(memory.router, prefix="/api/memory", tags=["Memory"])
app.include_router(memory_meta.router, prefix="/api/memory/meta", tags=["Memory"])
app.include_router(memory_ttl.router, prefix="/api/memory/ttl", tags=["Memory"])
app.include_router(gather_memory.router, prefix="/api/gather-memory", tags=["Memory"])
app.include_router(collect_memory.router, prefix="/api/collect-memory", tags=["Memory"])
app.include_router(scan.router, prefix="/api/scan", tags=["Memory"])

app.include_router(openai_route.router, prefix="/api/openai", tags=["AI"])
app.include_router(openai_config.router, prefix="/api/openai/config", tags=["AI"])
app.include_router(ai.router, prefix="/api/ai", tags=["AI"])

app.include_router(forge_state.router, prefix="/api/forge-state", tags=["System"])
app.include_router(glyph_map.router, prefix="/api/glyph-map", tags=["System"])
app.include_router(cluster_view_key.router, prefix="/api/cluster/view-key", tags=["Cluster"])
app.include_router(cluster_search.router, prefix="/api/cluster/search", tags=["Cluster"])

# New routes for feature parity
app.include_router(redstones.router, prefix="/api/redstones", tags=["Data Structures"])
app.include_router(lattices.router, prefix="/api/lattices", tags=["Data Structures"])
app.include_router(lattice_singular.router, prefix="/api/lattice", tags=["Data Structures"])

app.include_router(session.router, prefix="/api/session", tags=["Agent System"])
app.include_router(agent_info.router, prefix="/api/agent-info", tags=["Agent System"])
app.include_router(capabilities.router, prefix="/api/capabilities", tags=["Agent System"])
app.include_router(cues.router, prefix="/api/cues", tags=["Agent System"])

app.include_router(workflow.router, prefix="/api/workflow", tags=["Workflow"])
app.include_router(workflow_notify.router, prefix="/api/workflow/notify", tags=["Workflow"])
app.include_router(workflow_list.router, prefix="/api/workflow/list", tags=["Workflow"])

# Enhanced narrative performance routes
app.include_router(narrative_performance.router, prefix="/api/narrative-performance", tags=["Narrative Performance"])
app.include_router(narrative_performance_initialize.router, prefix="/api/narrative-performance/initialize", tags=["Narrative Performance"])
app.include_router(narrative_performance_transition.router, prefix="/api/narrative-performance/transition", tags=["Narrative Performance"])
app.include_router(narrative_performance_settings.router, prefix="/api/narrative-performance/update-settings", tags=["Narrative Performance"])
app.include_router(narrative_performance_status.router, prefix="/api/narrative-performance/update-status", tags=["Narrative Performance"])

# GitHub webhook processing routes
app.include_router(github_webhook.router, prefix="/api/workflow/webhook", tags=["GitHub Integration"])
app.include_router(github_agent_notify.router, prefix="/api/workflow/agent-notify", tags=["GitHub Integration"])

# MCP protocol support
app.include_router(mcp_protocol.router, prefix="/api/mcp", tags=["MCP Protocol"])

# Advanced integration routes
app.include_router(github_narrative_integration.router, prefix="/api/github-narrative", tags=["GitHub-Narrative Integration"])
app.include_router(database_intelligence.router, prefix="/api/database-intelligence", tags=["Database Intelligence"])
app.include_router(spiral_agents_coordinator.router, prefix="/api/spiral-agents", tags=["Spiral Agents Coordination"])

# Health endpoint
app.include_router(health.router, prefix="/api/health", tags=["System"])

# New parity routes (Dec 2024)
app.include_router(hooks.router, prefix="/api/hooks", tags=["Hooks"])
app.include_router(newsession.router, prefix="/api/session/newsession", tags=["Session"])
app.include_router(labels.router, prefix="/api/labels", tags=["Labels"])
app.include_router(storytelling.router, prefix="/api/storytelling", tags=["Storytelling"])
app.include_router(ceremonial_diary.router, prefix="/api/ceremonial-diary", tags=["Ceremonial Diary"])

# STC routes (Jan 2026 parity)
app.include_router(stc_workspaces.router, prefix="/api/stc/workspaces", tags=["STC"])
app.include_router(stc_charts.router, prefix="/api/stc/charts", tags=["STC"])
app.include_router(stc_mentions.router, prefix="/api/stc/mentions", tags=["STC"])
app.include_router(stc_stats.router, prefix="/api/stc/stats", tags=["STC"])

# Narrative Bridge routes (Jan 2026 parity)
app.include_router(narrative_bridge.router, prefix="/api/narrative-bridge", tags=["Narrative Bridge"])
app.include_router(narrative_bridge_beats.router, prefix="/api/narrative-bridge/beats", tags=["Narrative Bridge"])
app.include_router(narrative_bridge_create_beat.router, prefix="/api/narrative-bridge/create-beat", tags=["Narrative Bridge"])
app.include_router(narrative_bridge_clustering.router, prefix="/api/narrative-bridge/clustering", tags=["Narrative Bridge"])

# Chatbot and A2A routes (Jan 2026 parity)
app.include_router(chatbot.router, prefix="/api/chatbot", tags=["Chatbot"])
app.include_router(a2a_test.router, prefix="/api/a2a-test", tags=["A2A Testing"])
app.include_router(ia2a.router, prefix="/api/ia2a", tags=["IA2A"])

@app.get("/", tags=["System"])
async def root():
    return {
        "message": "Narrative Group Database API - Python Implementation",
        "version": "0.4.0",
        "docs": "/docs",
        "status": "running",
        "features": {
            "memory_api": True,
            "session_management": True,
            "agent_system": True,
            "workflow_engine": True,
            "data_structures": True,
            "ai_integration": True,
            "narrative_performance": True,
            "github_integration": True,
            "enhanced_agent_clarity": True,
            "mcp_protocol": True,
            "github_narrative_integration": True,
            "database_intelligence": True,
            "spiral_agents_coordination": True,
            "hooks": True,
            "newsession_webhook": True,
            "labels": True,
            "storytelling": True,
            "ceremonial_diary": True,
            "stc_workspaces": True,
            "stc_charts": True,
            "stc_mentions": True,
            "narrative_bridge": True,
            "narrative_beats": True,
            "narrative_clustering_simulation": True,
            "chatbot": True,
            "a2a_test": True
        }
    }

@app.get("/health", tags=["System"])
async def health_check():
    return {"status": "healthy", "timestamp": "2023-06-30T00:00:00Z"}

import os

def run(host: str = None, port: int = None, reload: bool = False):
    """Run the FastAPI server programmatically."""
    if host is None:
        host = os.getenv("MIADI_PY_API_URL", "0.0.0.0")
    if port is None:
        port = int(os.getenv("MIADI_PY_API_PORT", "8000"))
    
    import uvicorn
    uvicorn.run("miadi_py.main:app", host=host, port=port, reload=reload)

def main() -> None:
    """Command line entry point for ``miadi-server``."""
    import argparse

    parser = argparse.ArgumentParser(
        prog="miadi-server", 
        description="Run the Miadi FastAPI server with feature parity to Node.js implementation"
    )
    
    default_host = os.getenv("MIADI_PY_API_URL", "0.0.0.0")
    default_port = int(os.getenv("MIADI_PY_API_PORT", "8000"))
    
    parser.add_argument("--host", default=default_host, help="Host address to bind")
    parser.add_argument("--port", type=int, default=default_port, help="Port to listen on")
    parser.add_argument(
        "--reload", action="store_true", help="Enable auto reload while developing"
    )
    
    args = parser.parse_args()
    run(host=args.host, port=args.port, reload=args.reload)

if __name__ == "__main__":
    main()
