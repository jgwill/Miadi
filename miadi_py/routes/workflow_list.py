from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis, validate_token

router = APIRouter()

@router.get("")
async def list_workflows(request: Request, status: str = None, limit: int = 50, offset: int = 0):
    validate_token(request)
    
    # Get all workflow run keys
    workflow_keys = await redis.keys("workflow:run:*")
    runs = []
    
    for key in workflow_keys:
        workflow_info = await redis.get(key)
        if workflow_info:
            workflow_run_id = key.replace("workflow:run:", "")
            
            # Filter by status if provided
            if status and workflow_info.get("status") != status:
                continue
            
            # Get last event for this workflow
            events_pattern = f"workflow:event:{workflow_run_id}:*"
            event_keys = await redis.keys(events_pattern)
            
            last_event = None
            if event_keys:
                # Get the most recent event
                latest_key = sorted(event_keys)[-1]
                last_event_data = await redis.get(latest_key)
                if last_event_data:
                    last_event = {
                        "eventName": last_event_data.get("eventName"),
                        "eventId": latest_key,
                        "timestamp": datetime.fromtimestamp(last_event_data.get("timestamp", 0)).isoformat()
                    }
            
            run_info = workflow_info.copy()
            run_info["workflowRunId"] = workflow_run_id
            run_info["lastEvent"] = last_event
            runs.append(run_info)
    
    # Sort by timestamp (most recent first)
    runs.sort(key=lambda r: r.get("timestamp", ""), reverse=True)
    
    # Apply pagination
    total = len(runs)
    paginated = runs[offset:offset + limit]
    
    return {
        "runs": paginated,
        "count": len(paginated),
        "total": total,
        "limit": limit,
        "offset": offset,
        "timestamp": datetime.utcnow().isoformat()
    }
