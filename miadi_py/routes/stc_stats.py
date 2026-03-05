"""
STC Statistics API
Get STC usage statistics
Provides Python parity with app/api/stc/stats/route.ts
"""

from fastapi import APIRouter, HTTPException, Query
from typing import Optional, Dict, Any
from datetime import datetime, timedelta
from ..utils import redis

router = APIRouter()


@router.get("")
async def get_stc_stats(
    repository: Optional[str] = Query(None, description="Filter by repository"),
    days: int = Query(30, ge=1, le=365, description="Number of days to analyze")
):
    """
    GET /api/stc/stats - Get STC usage statistics
    """
    try:
        stats = {
            "workspaces": 0,
            "charts": 0,
            "mentions": {
                "total": 0,
                "stcgoal": 0,
                "stcissue": 0,
                "stcmastery": 0
            },
            "observations": 0,
            "actions": 0,
            "beats": 0,
            "period": {
                "days": days,
                "start": (datetime.utcnow() - timedelta(days=days)).isoformat(),
                "end": datetime.utcnow().isoformat()
            }
        }
        
        # Count workspaces
        workspace_ids = await redis.smembers("stc:workspace:index")
        stats["workspaces"] = len(workspace_ids) if workspace_ids else 0
        
        # Count charts
        if repository:
            repo_id = repository.replace("/", "-").lower()
            chart_keys = await redis.keys(f"stc:chart:{repo_id}:*")
        else:
            chart_keys = await redis.keys("stc:chart:*")
        stats["charts"] = len(chart_keys) if chart_keys else 0
        
        # Count mentions by type
        mention_ids = await redis.smembers("stc:mentions:index")
        if mention_ids:
            stats["mentions"]["total"] = len(mention_ids)
            
            for mention_id in mention_ids:
                mention_data = await redis.hgetall(f"stc:mention:{mention_id}")
                if mention_data:
                    # Filter by repository if specified
                    if repository and mention_data.get("repository") != repository:
                        continue
                    
                    bot = mention_data.get("bot", "")
                    if bot in stats["mentions"]:
                        stats["mentions"][bot] += 1
        
        # Count observations, actions, beats from charts
        for chart_key in chart_keys or []:
            chart_data = await redis.hgetall(chart_key)
            if chart_data:
                import json
                
                observations = chart_data.get("observations", "[]")
                if isinstance(observations, str):
                    observations = json.loads(observations)
                stats["observations"] += len(observations)
                
                actions = chart_data.get("actions", "[]")
                if isinstance(actions, str):
                    actions = json.loads(actions)
                stats["actions"] += len(actions)
                
                beats = chart_data.get("beats", "[]")
                if isinstance(beats, str):
                    beats = json.loads(beats)
                stats["beats"] += len(beats)
        
        return {
            "success": True,
            "stats": stats,
            "repository": repository
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get stats: {str(e)}")
