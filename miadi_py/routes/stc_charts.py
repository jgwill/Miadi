"""
STC Charts API
Manage coaia-narrative charts in workspaces
Provides Python parity with app/api/stc/charts/route.ts
"""

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime
from ..utils import redis
import json

router = APIRouter()

# Redis key prefix for charts
CHART_KEY_PREFIX = "stc:chart"
CHART_INDEX_KEY = "stc:charts:index"


class ChartObservation(BaseModel):
    observation: str
    autoCommit: Optional[bool] = None


class ChartAction(BaseModel):
    title: str
    dueDate: Optional[str] = None
    currentReality: Optional[str] = None
    autoCommit: Optional[bool] = None


class ChartBeat(BaseModel):
    title: str
    act: int
    type_dramatic: str
    description: str
    universes: Optional[List[str]] = None
    lessons: Optional[List[str]] = None
    autoCommit: Optional[bool] = None


class ChartInitRequest(BaseModel):
    action: str = "initialize"
    repository: str
    name: Optional[str] = "coaia-narrative"
    desiredOutcome: Optional[str] = None
    currentReality: Optional[str] = None


class ChartActionRequest(BaseModel):
    action: str
    repository: str
    name: Optional[str] = None
    observation: Optional[str] = None
    title: Optional[str] = None
    dueDate: Optional[str] = None
    currentReality: Optional[str] = None
    act: Optional[int] = None
    type_dramatic: Optional[str] = None
    description: Optional[str] = None
    universes: Optional[List[str]] = None
    lessons: Optional[List[str]] = None
    autoCommit: Optional[bool] = None
    message: Optional[str] = None


def generate_chart_id(repository: str, name: str = "coaia-narrative") -> str:
    """Generate chart ID from repository and name."""
    repo_id = repository.replace("/", "-").lower()
    return f"{repo_id}:{name}"


@router.get("")
async def get_charts(
    repository: str = Query(..., description="Repository name"),
    name: Optional[str] = Query(None, description="Chart name"),
    full: bool = Query(True, description="Return full chart data")
):
    """
    GET /api/stc/charts - List charts or get specific chart
    """
    try:
        if name:
            # Get specific chart
            chart_id = generate_chart_id(repository, name)
            chart_key = f"{CHART_KEY_PREFIX}:{chart_id}"
            
            chart_data = await redis.hgetall(chart_key)
            
            if not chart_data:
                raise HTTPException(
                    status_code=404,
                    detail={"error": "Chart not found", "repository": repository, "name": name}
                )
            
            # Parse nested JSON fields
            for field in ["observations", "actions", "beats", "metadata"]:
                if isinstance(chart_data.get(field), str):
                    chart_data[field] = json.loads(chart_data[field])
            
            return {"success": True, "chart": chart_data}
        
        # List all charts for repository
        repo_id = repository.replace("/", "-").lower()
        pattern = f"{CHART_KEY_PREFIX}:{repo_id}:*"
        
        chart_keys = await redis.keys(pattern)
        charts = []
        
        for chart_key in chart_keys or []:
            chart_data = await redis.hgetall(chart_key)
            if chart_data:
                # Parse nested JSON fields if full
                if full:
                    for field in ["observations", "actions", "beats", "metadata"]:
                        if isinstance(chart_data.get(field), str):
                            chart_data[field] = json.loads(chart_data[field])
                charts.append(chart_data)
        
        return {
            "success": True,
            "repository": repository,
            "count": len(charts),
            "charts": charts
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list charts: {str(e)}")


@router.post("")
async def chart_action(request: ChartActionRequest):
    """
    POST /api/stc/charts - Initialize chart or add content
    Actions: initialize, add-observation, add-action, add-beat, commit, sync
    """
    try:
        if not request.repository:
            raise HTTPException(status_code=400, detail="Missing required field: repository")
        
        action = request.action
        repository = request.repository
        name = request.name or "coaia-narrative"
        
        chart_id = generate_chart_id(repository, name)
        chart_key = f"{CHART_KEY_PREFIX}:{chart_id}"
        now = datetime.utcnow().isoformat()
        
        if action == "initialize":
            # Initialize new chart
            chart_data = {
                "id": chart_id,
                "repository": repository,
                "name": name,
                "desiredOutcome": request.desiredOutcome or "",
                "currentReality": request.currentReality or "",
                "observations": json.dumps([]),
                "actions": json.dumps([]),
                "beats": json.dumps([]),
                "metadata": json.dumps({"createdAt": now, "updatedAt": now}),
                "createdAt": now,
                "updatedAt": now
            }
            
            await redis.hset(chart_key, mapping=chart_data)
            await redis.sadd(CHART_INDEX_KEY, chart_id)
            
            return {
                "success": True,
                "chartPath": chart_key,
                "message": "Chart initialized successfully"
            }
        
        elif action == "add-observation":
            if not request.observation:
                raise HTTPException(status_code=400, detail="Missing required field: observation")
            
            # Get current observations
            observations_json = await redis.hget(chart_key, "observations")
            observations = json.loads(observations_json) if observations_json else []
            
            # Add new observation
            observations.append({
                "id": f"obs_{len(observations) + 1}_{int(datetime.utcnow().timestamp())}",
                "content": request.observation,
                "timestamp": now
            })
            
            await redis.hset(chart_key, "observations", json.dumps(observations))
            await redis.hset(chart_key, "updatedAt", now)
            
            return {
                "success": True,
                "message": "Observation added successfully",
                "autoCommitted": request.autoCommit or False
            }
        
        elif action == "add-action":
            if not request.title:
                raise HTTPException(status_code=400, detail="Missing required field: title")
            
            # Get current actions
            actions_json = await redis.hget(chart_key, "actions")
            actions = json.loads(actions_json) if actions_json else []
            
            action_id = f"act_{len(actions) + 1}_{int(datetime.utcnow().timestamp())}"
            
            # Add new action
            actions.append({
                "id": action_id,
                "title": request.title,
                "dueDate": request.dueDate,
                "currentReality": request.currentReality,
                "timestamp": now,
                "completed": False
            })
            
            await redis.hset(chart_key, "actions", json.dumps(actions))
            await redis.hset(chart_key, "updatedAt", now)
            
            return {
                "success": True,
                "actionId": action_id,
                "message": "Action step added successfully",
                "autoCommitted": request.autoCommit or False
            }
        
        elif action == "add-beat":
            if not all([request.title, request.act, request.type_dramatic, request.description]):
                raise HTTPException(
                    status_code=400,
                    detail="Missing required fields: title, act, type_dramatic, description"
                )
            
            # Get current beats
            beats_json = await redis.hget(chart_key, "beats")
            beats = json.loads(beats_json) if beats_json else []
            
            beat_id = f"beat_{len(beats) + 1}_{int(datetime.utcnow().timestamp())}"
            
            # Add new beat
            beats.append({
                "id": beat_id,
                "title": request.title,
                "act": request.act,
                "type_dramatic": request.type_dramatic,
                "description": request.description,
                "universes": request.universes or [],
                "lessons": request.lessons or [],
                "timestamp": now
            })
            
            await redis.hset(chart_key, "beats", json.dumps(beats))
            await redis.hset(chart_key, "updatedAt", now)
            
            return {
                "success": True,
                "beatId": beat_id,
                "message": "Narrative beat added successfully",
                "autoCommitted": request.autoCommit or False
            }
        
        elif action == "commit":
            # Commit changes (in Python version, this is a no-op for Redis storage)
            return {
                "success": True,
                "message": "Changes recorded (Redis storage is automatic)"
            }
        
        elif action == "sync":
            # Sync STC files to chart (in Python version, this is a no-op)
            return {
                "success": True,
                "synced": [],
                "message": "Sync completed (Redis-based storage)"
            }
        
        else:
            raise HTTPException(
                status_code=400,
                detail=f"Unknown action: {action}. Valid actions: initialize, add-observation, add-action, add-beat, commit, sync"
            )
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process chart action: {str(e)}")
