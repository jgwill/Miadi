"""
POST /api/session/newsession
Webhook endpoint for receiving new Claude session creation events from newsessionuuid bash function
This receives session context (prompts, tooling, directories) when a new session is created
"""
from fastapi import APIRouter, Request, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import os
import subprocess
import json

from ..utils import redis

router = APIRouter()

class NewSessionPayload(BaseModel):
    event: str = "new_session"
    session_id: str
    namespace: str
    prompt: Optional[str] = None
    mcp_configs: Optional[List[str]] = []
    add_dirs: Optional[List[str]] = []
    executed_in_folder: Optional[str] = None
    created_at: Optional[str] = None
    launcher_path: Optional[str] = None
    session_dir: Optional[str] = None

def validate_token(request: Request) -> bool:
    """Validate bearer token."""
    auth_header = request.headers.get("authorization", "")
    if not auth_header.startswith("Bearer "):
        return False
    
    token = auth_header[7:]
    expected_token = os.getenv("THREEWAY_EH_TOKEN")
    
    if not expected_token:
        # In non-production, skip auth if token not configured
        return os.getenv("NODE_ENV") != "production"
    
    return token == expected_token

@router.post("")
async def newsession_webhook(request: Request, payload: NewSessionPayload):
    """Handle new session webhook."""
    # Validate auth token
    if not validate_token(request):
        raise HTTPException(status_code=401, detail="Unauthorized: Invalid or missing bearer token")
    
    # Validate required fields
    if not payload.session_id or not payload.namespace:
        raise HTTPException(status_code=400, detail="session_id and namespace are required")
    
    try:
        # Create timestamp for Redis key
        now = datetime.now()
        timestamp = now.strftime("%y%m%d%H%M%S")
        
        # Create structured key for the session event
        structured_key = f"Session.claude.{payload.namespace}:newsession.{payload.session_id[:8]}.{timestamp}"
        
        # Prepare agent-friendly session data
        agent_data = {
            "eventType": "newsession",
            "eventId": f"session:newsession:{payload.session_id}",
            "timestamp": payload.created_at or datetime.now().isoformat(),
            "session": {
                "id": payload.session_id,
                "namespace": payload.namespace,
                "prompt": payload.prompt,
                "mcpConfigs": payload.mcp_configs or [],
                "addDirs": payload.add_dirs or [],
                "executedInFolder": payload.executed_in_folder,
                "launcherPath": payload.launcher_path,
                "sessionDir": payload.session_dir,
            },
            "sender": {
                "login": os.getenv("USER", "agent"),
                "type": "User",
                "url": "",
            },
            "action": "created",
        }
        
        # Store in Redis with TTL
        session_ttl = int(os.getenv("EH_SESSION_TTL", "2592000"))  # 30 days default
        redis_data = json.dumps({
            "originalEventId": agent_data["eventId"],
            "agentData": agent_data,
            "processedAt": timestamp,
            "workflow": "newsession-webhook",
        })
        
        await redis.set(structured_key, redis_data, ex=session_ttl)
        
        # Push to events queue for agents to discover
        await redis.lpush("session:events:queue", structured_key)
        
        # Execute hooks (non-blocking) - similar to github webhook hooks
        execute_session_hooks(payload, structured_key, agent_data)
        
        return {
            "message": "New session event received and stored",
            "session_id": payload.session_id,
            "namespace": payload.namespace,
            "structuredKey": structured_key,
            "timestamp": datetime.now().isoformat(),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

def execute_session_hooks(payload: NewSessionPayload, structured_key: str, agent_data: dict):
    """Execute session hooks (non-blocking)."""
    hooks_dir = os.path.join(os.getcwd(), ".github-hooks")
    hook_name = "newsessionuuid"
    hook_path = os.path.join(hooks_dir, hook_name)
    
    try:
        # Check if hook exists and is executable
        if not os.path.isfile(hook_path) or not os.access(hook_path, os.X_OK):
            return []
        
        # Prepare environment variables
        env = os.environ.copy()
        env.update({
            "WEBHOOK_EVENT_TYPE": "newsession",
            "WEBHOOK_SESSION_ID": payload.session_id,
            "WEBHOOK_NAMESPACE": payload.namespace,
            "WEBHOOK_STRUCTURED_KEY": structured_key,
            "WEBHOOK_TIMESTAMP": payload.created_at or datetime.now().isoformat(),
            "WEBHOOK_EXECUTED_IN": payload.executed_in_folder or "",
            "WEBHOOK_LAUNCHER_PATH": payload.launcher_path or "",
            "WEBHOOK_SESSION_DIR": payload.session_dir or "",
        })
        
        # Execute hook with payload via stdin (non-blocking)
        process = subprocess.Popen(
            [hook_path],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            env=env,
            cwd=os.getcwd(),
        )
        
        # Send agent data via stdin
        process.stdin.write(json.dumps(agent_data, indent=2).encode())
        process.stdin.close()
        
        return [{"hook": hook_name, "success": True}]
    except FileNotFoundError:
        return []
    except Exception as e:
        return [{"hook": hook_name, "success": False, "error": str(e)}]
