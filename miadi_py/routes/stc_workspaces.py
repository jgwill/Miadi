"""
STC Workspaces API
CRUD operations for workspace mappings
Provides Python parity with app/api/stc/workspaces/route.ts
"""

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime
from ..utils import redis

router = APIRouter()

# Redis key prefix for workspaces
WORKSPACE_KEY_PREFIX = "stc:workspace"
WORKSPACE_INDEX_KEY = f"{WORKSPACE_KEY_PREFIX}:index"


class STCBotConfig(BaseModel):
    enabled: bool = True
    autoSync: bool = False


class STCFileConfig(BaseModel):
    enabled: bool = True
    files: List[str] = ["STC.md", "STCGOAL.md", "STCISSUE.md", "STCMASTERY.md"]
    autoCreate: bool = False


class STCWorkspace(BaseModel):
    id: Optional[str] = None
    repository: str
    localPath: str
    description: str = ""
    stcFiles: Optional[STCFileConfig] = None
    bots: Optional[Dict[str, STCBotConfig]] = None
    createdAt: Optional[str] = None
    updatedAt: Optional[str] = None


class WorkspaceCreateRequest(BaseModel):
    repository: str
    localPath: str
    description: Optional[str] = ""
    stcFiles: Optional[STCFileConfig] = None
    bots: Optional[Dict[str, STCBotConfig]] = None


def generate_workspace_id(repository: str) -> str:
    """Generate workspace ID from repository name."""
    return repository.replace("/", "-").lower()


@router.get("")
async def list_workspaces(repository: Optional[str] = Query(None)):
    """
    GET /api/stc/workspaces - List all workspaces or resolve one
    Query params:
      - repository: Resolve specific repository
    """
    try:
        if repository:
            # Resolve specific workspace
            workspace_id = generate_workspace_id(repository)
            workspace_key = f"{WORKSPACE_KEY_PREFIX}:{workspace_id}"
            
            workspace_data = await redis.hgetall(workspace_key)
            
            if not workspace_data:
                raise HTTPException(
                    status_code=404,
                    detail={"error": "Workspace not found", "repository": repository}
                )
            
            # Parse nested JSON fields
            if isinstance(workspace_data.get("stcFiles"), str):
                import json
                workspace_data["stcFiles"] = json.loads(workspace_data["stcFiles"])
            if isinstance(workspace_data.get("bots"), str):
                import json
                workspace_data["bots"] = json.loads(workspace_data["bots"])
            
            return {
                "success": True,
                "workspace": workspace_data,
                "exists": True,
                "stcFiles": workspace_data.get("stcFiles", {})
            }
        
        # List all workspaces
        workspace_ids = await redis.smembers(WORKSPACE_INDEX_KEY)
        workspaces = []
        
        for ws_id in workspace_ids or []:
            workspace_key = f"{WORKSPACE_KEY_PREFIX}:{ws_id}"
            workspace_data = await redis.hgetall(workspace_key)
            if workspace_data:
                # Parse nested JSON fields
                if isinstance(workspace_data.get("stcFiles"), str):
                    import json
                    workspace_data["stcFiles"] = json.loads(workspace_data["stcFiles"])
                if isinstance(workspace_data.get("bots"), str):
                    import json
                    workspace_data["bots"] = json.loads(workspace_data["bots"])
                workspaces.append(workspace_data)
        
        return {
            "success": True,
            "count": len(workspaces),
            "workspaces": workspaces
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list workspaces: {str(e)}")


@router.post("")
async def create_workspace(request: WorkspaceCreateRequest):
    """
    POST /api/stc/workspaces - Create or update workspace
    """
    try:
        import json
        
        # Validate required fields
        if not request.repository or not request.localPath:
            raise HTTPException(
                status_code=400,
                detail="Missing required fields: repository, localPath"
            )
        
        workspace_id = generate_workspace_id(request.repository)
        now = datetime.utcnow().isoformat()
        
        # Build workspace data
        stc_files = request.stcFiles or STCFileConfig()
        bots = request.bots or {
            "stcgoal": {"enabled": True, "autoSync": False},
            "stcissue": {"enabled": True, "autoSync": False},
            "stcmastery": {"enabled": True, "autoSync": False}
        }
        
        workspace_data = {
            "id": workspace_id,
            "repository": request.repository,
            "localPath": request.localPath,
            "description": request.description or "",
            "stcFiles": json.dumps(stc_files.model_dump() if hasattr(stc_files, 'model_dump') else stc_files.__dict__),
            "bots": json.dumps(bots),
            "createdAt": now,
            "updatedAt": now
        }
        
        # Store workspace
        workspace_key = f"{WORKSPACE_KEY_PREFIX}:{workspace_id}"
        await redis.hset(workspace_key, mapping=workspace_data)
        
        # Add to index
        await redis.sadd(WORKSPACE_INDEX_KEY, workspace_id)
        
        # Return parsed workspace
        workspace_data["stcFiles"] = json.loads(workspace_data["stcFiles"])
        workspace_data["bots"] = json.loads(workspace_data["bots"])
        
        return {
            "success": True,
            "workspace": workspace_data,
            "message": "Workspace saved successfully"
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save workspace: {str(e)}")


@router.delete("")
async def delete_workspace(id: str = Query(..., description="Workspace ID or repository name")):
    """
    DELETE /api/stc/workspaces - Delete workspace
    Query params:
      - id: Workspace ID or repository name
    """
    try:
        # Try both formats
        workspace_id = id
        workspace_key = f"{WORKSPACE_KEY_PREFIX}:{workspace_id}"
        
        # Check if exists
        exists = await redis.exists(workspace_key)
        
        if not exists:
            # Try as repository name
            workspace_id = generate_workspace_id(id)
            workspace_key = f"{WORKSPACE_KEY_PREFIX}:{workspace_id}"
            exists = await redis.exists(workspace_key)
        
        if not exists:
            raise HTTPException(
                status_code=404,
                detail={"error": "Workspace not found", "id": id}
            )
        
        # Delete workspace
        await redis.delete(workspace_key)
        
        # Remove from index
        await redis.srem(WORKSPACE_INDEX_KEY, workspace_id)
        
        return {
            "success": True,
            "message": "Workspace deleted successfully",
            "id": workspace_id
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete workspace: {str(e)}")
