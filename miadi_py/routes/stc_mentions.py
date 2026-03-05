"""
STC Mentions API
Store and retrieve STC mentions
Provides Python parity with app/api/stc/mentions/route.ts and store-mention/route.ts
"""

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime
from ..utils import redis
import json

router = APIRouter()

# Redis key prefix for mentions
MENTION_KEY_PREFIX = "stc:mention"
MENTION_INDEX_KEY = "stc:mentions:index"


class STCMention(BaseModel):
    repository: str
    bot: str  # stcgoal | stcissue | stcmastery
    content: str
    source: Optional[str] = None  # issue, pr, comment, etc.
    sourceId: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


@router.get("")
async def list_mentions(
    repository: Optional[str] = Query(None, description="Filter by repository"),
    bot: Optional[str] = Query(None, description="Filter by bot type: stcgoal, stcissue, stcmastery"),
    limit: int = Query(50, ge=1, le=100, description="Max results"),
    offset: int = Query(0, ge=0, description="Offset for pagination")
):
    """
    GET /api/stc/mentions - List STC mentions
    """
    try:
        # Get all mention IDs from index
        mention_ids = await redis.smembers(MENTION_INDEX_KEY)
        
        if not mention_ids:
            return {
                "success": True,
                "mentions": [],
                "total": 0,
                "limit": limit,
                "offset": offset
            }
        
        # Fetch all mentions
        mentions = []
        for mention_id in mention_ids:
            key = f"{MENTION_KEY_PREFIX}:{mention_id}"
            mention_data = await redis.hgetall(key)
            if mention_data:
                # Parse metadata if JSON string
                if isinstance(mention_data.get("metadata"), str):
                    mention_data["metadata"] = json.loads(mention_data["metadata"])
                mentions.append(mention_data)
        
        # Apply filters
        if repository:
            mentions = [m for m in mentions if m.get("repository") == repository]
        
        if bot:
            mentions = [m for m in mentions if m.get("bot") == bot]
        
        # Sort by timestamp (most recent first)
        mentions.sort(key=lambda m: m.get("timestamp", ""), reverse=True)
        
        # Get total before pagination
        total = len(mentions)
        
        # Apply pagination
        paginated = mentions[offset:offset + limit]
        
        return {
            "success": True,
            "mentions": paginated,
            "total": total,
            "limit": limit,
            "offset": offset
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list mentions: {str(e)}")


@router.post("/store")
async def store_mention(request: STCMention):
    """
    POST /api/stc/mentions/store - Store an STC mention
    """
    try:
        if not request.repository or not request.bot or not request.content:
            raise HTTPException(
                status_code=400,
                detail="Missing required fields: repository, bot, content"
            )
        
        # Validate bot type
        valid_bots = ["stcgoal", "stcissue", "stcmastery"]
        if request.bot not in valid_bots:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid bot type. Must be one of: {', '.join(valid_bots)}"
            )
        
        now = datetime.utcnow()
        mention_id = f"{request.repository.replace('/', '-')}_{request.bot}_{int(now.timestamp() * 1000)}"
        
        # Build mention data
        mention_data = {
            "id": mention_id,
            "repository": request.repository,
            "bot": request.bot,
            "content": request.content,
            "source": request.source or "",
            "sourceId": request.sourceId or "",
            "metadata": json.dumps(request.metadata or {}),
            "timestamp": now.isoformat()
        }
        
        # Store mention
        key = f"{MENTION_KEY_PREFIX}:{mention_id}"
        await redis.hset(key, mapping=mention_data)
        
        # Add to index
        await redis.sadd(MENTION_INDEX_KEY, mention_id)
        
        # Set TTL (30 days)
        await redis.expire(key, 2592000)
        
        # Parse metadata back for response
        mention_data["metadata"] = request.metadata or {}
        
        return {
            "success": True,
            "mention": mention_data,
            "message": f"Mention stored for {request.bot}"
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to store mention: {str(e)}")
