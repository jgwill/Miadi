from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
import time
from ..utils import redis, validate_token

router = APIRouter()

@router.get("")
async def get_workflow_events(request: Request, workflowRunId: str, eventName: str = None):
    validate_token(request)
    
    if not workflowRunId:
        raise HTTPException(status_code=400, detail="workflowRunId required")
    
    # Get events for this workflow run
    if eventName:
        pattern = f"workflow:event:{workflowRunId}:{eventName}:*"
    else:
        pattern = f"workflow:event:{workflowRunId}:*"
    
    event_keys = await redis.keys(pattern)
    events = []
    
    for key in sorted(event_keys):
        event_data = await redis.get(key)
        if event_data:
            events.append({
                "workflowRunId": workflowRunId,
                "eventName": event_data.get("eventName"),
                "eventData": event_data.get("eventData", {}),
                "timestamp": datetime.fromtimestamp(event_data.get("timestamp", 0)).isoformat(),
                "eventId": key
            })
    
    return {
        "workflowRunId": workflowRunId,
        "eventName": eventName,
        "events": events,
        "count": len(events),
        "timestamp": datetime.utcnow().isoformat()
    }

@router.post("")
async def notify_workflow(request: Request, payload: dict):
    validate_token(request, require_writer=True)
    
    workflow_run_id = payload.get("workflowRunId")
    event_name = payload.get("eventName")
    event_data = payload.get("eventData", {})
    
    if not workflow_run_id or not event_name:
        raise HTTPException(status_code=400, detail="workflowRunId and eventName required")
    
    # Check if workflow run exists
    workflow_key = f"workflow:run:{workflow_run_id}"
    workflow_info = await redis.get(workflow_key)
    
    if not workflow_info:
        raise HTTPException(status_code=404, detail="Workflow run not found")
    
    # Create event
    timestamp = int(time.time() * 1000)  # milliseconds
    event_id = f"workflow:event:{workflow_run_id}:{event_name}:{timestamp}"
    
    event = {
        "workflowRunId": workflow_run_id,
        "eventName": event_name,
        "eventData": event_data,
        "timestamp": timestamp // 1000  # back to seconds for storage
    }
    
    # Store event
    await redis.set(event_id, event, ex=3600 * 24 * 7)  # 7 days TTL
    
    return {
        "message": "Event notification sent to workflow",
        "workflowRunId": workflow_run_id,
        "eventName": event_name,
        "eventId": event_id,
        "timestamp": datetime.utcnow().isoformat()
    }
