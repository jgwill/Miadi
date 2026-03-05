from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
import uuid
import time
import httpx
from ..utils import redis, validate_token

router = APIRouter()

@router.get("")
async def get_workflow_status(request: Request, workflowRunId: str):
    validate_token(request)
    
    if not workflowRunId:
        raise HTTPException(status_code=400, detail="workflowRunId required")
    
    # Get workflow run info from Redis
    workflow_key = f"workflow:run:{workflowRunId}"
    workflow_info = await redis.get(workflow_key)
    
    if not workflow_info:
        raise HTTPException(status_code=404, detail="Workflow run not found")
    
    # Get last event
    events_pattern = f"workflow:event:{workflowRunId}:*"
    event_keys = await redis.keys(events_pattern)
    
    last_event = None
    if event_keys:
        # Get the most recent event (sorted by timestamp)
        latest_key = sorted(event_keys)[-1]
        last_event_data = await redis.get(latest_key)
        if last_event_data:
            last_event = {
                "eventName": last_event_data.get("eventName"),
                "eventId": latest_key,
                "timestamp": datetime.fromtimestamp(last_event_data.get("timestamp", 0)).isoformat()
            }
    
    workflow_info["lastEvent"] = last_event
    
    return {
        "workflowRunId": workflowRunId,
        "info": workflow_info,
        "timestamp": datetime.utcnow().isoformat()
    }

@router.post("")
async def trigger_workflow(request: Request, payload: dict):
    validate_token(request, require_writer=True)
    
    url = payload.get("url")
    body = payload.get("body", {})
    headers = payload.get("headers", {})
    workflow_run_id = payload.get("workflowRunId") or f"wf_{uuid.uuid4().hex[:12]}"
    retries = payload.get("retries", 3)
    metadata = payload.get("metadata", {})
    
    if not url:
        raise HTTPException(status_code=400, detail="url required")
    
    # Store workflow run info
    workflow_info = {
        "status": "triggered",
        "url": url,
        "timestamp": datetime.utcnow().isoformat(),
        "metadata": metadata,
        "retries": retries
    }
    
    workflow_key = f"workflow:run:{workflow_run_id}"
    await redis.set(workflow_key, workflow_info, ex=3600 * 24 * 7)  # 7 days TTL
    
    # Trigger the workflow (simplified - in production this would use QStash)
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(url, json=body, headers=headers, timeout=30.0)
            
            # Update status based on response
            if response.status_code == 200:
                workflow_info["status"] = "completed"
            else:
                workflow_info["status"] = "failed"
                workflow_info["error"] = f"HTTP {response.status_code}"
            
            await redis.set(workflow_key, workflow_info, ex=3600 * 24 * 7)
            
    except Exception as e:
        workflow_info["status"] = "failed"
        workflow_info["error"] = str(e)
        await redis.set(workflow_key, workflow_info, ex=3600 * 24 * 7)
    
    return {
        "workflowRunId": workflow_run_id,
        "message": "Workflow triggered successfully",
        "timestamp": datetime.utcnow().isoformat()
    }
