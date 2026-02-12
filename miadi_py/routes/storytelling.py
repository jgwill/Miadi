"""
Storytelling API Route

Provides endpoints for AI-assisted story generation with ceremonial alignment.

Endpoints:
- POST /api/storytelling - Generate full story with ceremonial flow
- POST /api/storytelling?action=outline - Generate story outline only
- POST /api/storytelling?action=begin - Begin ceremonial session
- POST /api/storytelling?action=close - Close ceremonial session
- GET /api/storytelling?context={topic} - Retrieve story context
"""
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import json
import uuid

from ..utils import redis

router = APIRouter()

class StoryPrompt(BaseModel):
    topic: str
    intention: Optional[str] = None
    context: Optional[str] = None
    style: Optional[str] = "narrative"  # narrative, technical, reflective, ceremonial
    length: Optional[str] = "medium"  # short, medium, long
    participant: Optional[str] = "user"
    agent: Optional[str] = "ava"

class SessionRequest(BaseModel):
    intention: str
    participant: Optional[str] = "user"
    agent: Optional[str] = "ava"
    sessionId: Optional[str] = None
    reflection: Optional[str] = None

def generate_session_id() -> str:
    """Generate a unique session ID."""
    return str(uuid.uuid4())

def get_timestamp() -> str:
    """Get formatted timestamp."""
    now = datetime.now()
    return now.strftime("%y%m%d%H%M%S")

@router.post("")
async def storytelling_post(request: Request, body: Optional[StoryPrompt] = None):
    """Handle story generation requests."""
    try:
        action = request.query_params.get("action")
        
        if action == "outline":
            return await handle_outline_generation(body)
        elif action == "begin":
            session_body = await request.json()
            return await handle_begin_session(SessionRequest(**session_body))
        elif action == "close":
            session_body = await request.json()
            return await handle_close_session(SessionRequest(**session_body))
        else:
            return await handle_full_story_generation(body)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Story generation failed: {str(e)}")

async def handle_full_story_generation(body: StoryPrompt):
    """Handle full story generation with all ceremonial phases."""
    if not body or not body.topic:
        raise HTTPException(status_code=400, detail="Topic is required")
    
    session_id = generate_session_id()
    timestamp = get_timestamp()
    
    # Create story metadata
    metadata = {
        "sessionId": session_id,
        "topic": body.topic,
        "intention": body.intention,
        "style": body.style,
        "length": body.length,
        "participant": body.participant,
        "agent": body.agent,
        "createdAt": datetime.now().isoformat(),
        "wordCount": 0  # Placeholder
    }
    
    # Store story session in Redis
    key = f"story:{body.participant}:{session_id}"
    await redis.set(key, json.dumps({
        "metadata": metadata,
        "content": f"Story about: {body.topic}",
        "phase": "generated"
    }), ex=2592000)
    
    return {
        "success": True,
        "story": f"Story about: {body.topic}",
        "metadata": metadata,
        "sessionId": session_id,
        "relatedKeys": [key]
    }

async def handle_outline_generation(body: StoryPrompt):
    """Handle outline generation only (first phase)."""
    if not body or not body.topic:
        raise HTTPException(status_code=400, detail="Topic is required")
    
    session_id = generate_session_id()
    
    metadata = {
        "sessionId": session_id,
        "topic": body.topic,
        "style": body.style,
        "createdAt": datetime.now().isoformat(),
        "wordCount": 0
    }
    
    # Store outline session
    key = f"story:outline:{body.participant}:{session_id}"
    await redis.set(key, json.dumps({
        "metadata": metadata,
        "content": f"Outline for: {body.topic}",
        "phase": "outline"
    }), ex=2592000)
    
    return {
        "success": True,
        "outline": f"Outline for: {body.topic}",
        "metadata": metadata,
        "sessionId": session_id,
        "relatedKeys": [key]
    }

async def handle_begin_session(body: SessionRequest):
    """Handle beginning a ceremonial session."""
    if not body.intention:
        raise HTTPException(status_code=400, detail="Intention is required")
    
    session_id = generate_session_id()
    
    session = {
        "id": session_id,
        "intention": body.intention,
        "participant": body.participant,
        "agent": body.agent,
        "startedAt": datetime.now().isoformat(),
        "phase": "opened"
    }
    
    # Store session
    key = f"ceremony:session:{body.participant}:{session_id}"
    await redis.set(key, json.dumps(session), ex=86400)  # 24 hours
    
    return {
        "success": True,
        "sessionId": session_id,
        "session": session,
        "message": "Ceremonial session initiated"
    }

async def handle_close_session(body: SessionRequest):
    """Handle closing a ceremonial session."""
    if not body.sessionId:
        raise HTTPException(status_code=400, detail="Session ID is required")
    if not body.reflection:
        raise HTTPException(status_code=400, detail="Reflection is required")
    
    # Update session with closing reflection
    key = f"ceremony:session:{body.participant}:{body.sessionId}"
    existing = await redis.get(key)
    
    if existing:
        session = json.loads(existing.decode() if isinstance(existing, bytes) else existing)
        session["reflection"] = body.reflection
        session["closedAt"] = datetime.now().isoformat()
        session["phase"] = "closed"
        await redis.set(key, json.dumps(session), ex=86400)
    
    return {
        "success": True,
        "message": "Ceremonial session closed",
        "sessionId": body.sessionId
    }

@router.get("")
async def storytelling_get(request: Request):
    """Handle context retrieval."""
    try:
        context = request.query_params.get("context")
        participant = request.query_params.get("participant")
        
        if not context:
            raise HTTPException(status_code=400, detail="Context parameter is required")
        
        # Search for stories with context
        pattern = f"story:{participant or '*'}:*"
        stories = []
        
        keys = await redis.keys(pattern)
        for key in keys[:100]:  # Limit to 100 results
            key_str = key.decode() if isinstance(key, bytes) else key
            value = await redis.get(key)
            if value:
                try:
                    story_data = json.loads(value.decode() if isinstance(value, bytes) else value)
                    # Check if context matches topic
                    if context.lower() in story_data.get("metadata", {}).get("topic", "").lower():
                        stories.append({
                            "key": key_str,
                            "content": story_data.get("content"),
                            "metadata": story_data.get("metadata")
                        })
                except json.JSONDecodeError:
                    continue
        
        return {
            "success": True,
            "stories": stories,
            "count": len(stories)
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to retrieve story context: {str(e)}")
