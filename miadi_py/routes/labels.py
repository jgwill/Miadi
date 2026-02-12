"""
Labels API Routes
Provides endpoints for GitHub label management with Redis storage.
"""
from fastapi import APIRouter, HTTPException
from typing import Optional
import json

from ..utils import redis

router = APIRouter()

@router.get("/registry/{owner}/{repo}")
async def get_label_registry(owner: str, repo: str):
    """Get label registry for a repository."""
    try:
        key = f"labels:registry:{owner}:{repo}"
        
        labels_data = await redis.hgetall(key)
        
        labels = []
        for name, json_string in labels_data.items():
            try:
                if isinstance(json_string, (str, bytes)):
                    label_str = json_string.decode() if isinstance(json_string, bytes) else json_string
                    if label_str:
                        labels.append(json.loads(label_str))
            except json.JSONDecodeError as e:
                print(f"Error parsing JSON for label '{name}': {e}")
                continue
        
        return {
            "repository": f"{owner}/{repo}",
            "labels": labels,
            "count": len(labels)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/usage/{owner}/{repo}")
async def get_label_usage(owner: str, repo: str):
    """Get label usage statistics for a repository."""
    try:
        pattern = f"labels:usage:{owner}:{repo}:*"
        
        all_keys = await redis.keys(pattern)
        
        usage = {}
        if all_keys:
            values = await redis.mget(*all_keys)
            for key, value in zip(all_keys, values):
                key_str = key.decode() if isinstance(key, bytes) else key
                label_name = key_str.split(':')[-1]
                if label_name and value:
                    usage[label_name] = int(value) if value else 0
        
        return {
            "repository": f"{owner}/{repo}",
            "usage": usage,
            "totalLabels": len(usage)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/applications/{owner}/{repo}")
async def get_label_applications(owner: str, repo: str, limit: int = 50, label: Optional[str] = None):
    """Get label application events for a repository."""
    try:
        key = f"labels:applied:{owner}:{repo}"
        
        # Redis LIST stores newest first (LPUSH), so we read from the head
        raw_events = await redis.lrange(key, 0, limit - 1)
        
        events = []
        for event_str in raw_events:
            try:
                event_data = event_str.decode() if isinstance(event_str, bytes) else event_str
                event = json.loads(event_data)
                if label is None or event.get("label") == label:
                    events.append(event)
            except json.JSONDecodeError:
                continue
        
        return {
            "repository": f"{owner}/{repo}",
            "events": events,
            "count": len(events)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/renames/{owner}/{repo}")
async def get_label_renames(owner: str, repo: str):
    """Get label rename history for a repository."""
    try:
        key = f"labels:renames:{owner}:{repo}"
        
        raw_renames = await redis.lrange(key, 0, -1)
        
        renames = []
        for rename_str in raw_renames:
            try:
                rename_data = rename_str.decode() if isinstance(rename_str, bytes) else rename_str
                renames.append(json.loads(rename_data))
            except json.JSONDecodeError:
                continue
        
        return {
            "repository": f"{owner}/{repo}",
            "renames": renames,
            "total": len(renames)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/cross-repo/{label}")
async def get_label_cross_repo(label: str):
    """Get cross-repository usage for a label."""
    try:
        key = f"labels:index:{label}"
        
        repositories = await redis.smembers(key)
        repos = [r.decode() if isinstance(r, bytes) else r for r in repositories]
        
        return {
            "label": label,
            "repositories": repos,
            "total_repos": len(repos),
            "total_applications": 0  # Placeholder - can be enhanced
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
