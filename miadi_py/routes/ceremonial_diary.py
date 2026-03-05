"""
Ceremonial Diary API Route

Provides endpoints for diary entries with ceremonial alignment.

Endpoints:
- POST /api/ceremonial-diary - Create diary entry
- POST /api/ceremonial-diary?action=intention - Create intention entry
- POST /api/ceremonial-diary?action=reflection - Create reflection entry
- POST /api/ceremonial-diary?action=walking - Create walking mode entry
- GET /api/ceremonial-diary - Query/export diary entries
"""
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel
from typing import Optional, List, Literal
from datetime import datetime
import json
import uuid

from ..utils import redis

router = APIRouter()

CeremonialPhase = Literal["opening", "deepening", "integrating", "closing"]
EntryType = Literal["intention", "reflection", "insight", "walking", "ceremony", "general"]
Participant = str

class DiaryCreateRequest(BaseModel):
    content: str
    participant: str
    phase: CeremonialPhase
    entryType: EntryType
    metadata: Optional[dict] = {}
    agent: Optional[str] = None

class IntentionCreateRequest(BaseModel):
    intention: str
    participant: str
    agent: Optional[str] = None
    metadata: Optional[dict] = {}

class ReflectionCreateRequest(BaseModel):
    reflection: str
    participant: str
    agent: Optional[str] = None
    metadata: Optional[dict] = {}

class WalkingEntryRequest(BaseModel):
    content: str
    participant: str
    location: str
    agent: Optional[str] = None
    metadata: Optional[dict] = {}

def generate_entry_id() -> str:
    """Generate a unique entry ID."""
    return str(uuid.uuid4())

def get_timestamp() -> str:
    """Get formatted timestamp."""
    return datetime.now().strftime("%y%m%d%H%M%S")

@router.post("")
async def diary_post(request: Request):
    """Handle diary entry creation requests."""
    try:
        action = request.query_params.get("action")
        body = await request.json()
        
        if action == "intention":
            return await handle_create_intention(IntentionCreateRequest(**body))
        elif action == "reflection":
            return await handle_create_reflection(ReflectionCreateRequest(**body))
        elif action == "walking":
            return await handle_create_walking_entry(WalkingEntryRequest(**body))
        else:
            return await handle_create_diary_entry(DiaryCreateRequest(**body))
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create diary entry: {str(e)}")

async def handle_create_diary_entry(body: DiaryCreateRequest):
    """Handle generic diary entry creation."""
    entry_id = generate_entry_id()
    timestamp = get_timestamp()
    
    entry = {
        "id": entry_id,
        "content": body.content,
        "participant": body.participant,
        "phase": body.phase,
        "entryType": body.entryType,
        "metadata": body.metadata or {},
        "agent": body.agent,
        "createdAt": datetime.now().isoformat(),
        "timestamp": timestamp
    }
    
    # Store entry
    key = f"diary:{body.participant}:{timestamp}:{entry_id[:8]}"
    await redis.set(key, json.dumps(entry), ex=2592000)  # 30 days
    
    # Add to participant's diary list
    list_key = f"diary:list:{body.participant}"
    await redis.lpush(list_key, key)
    
    return {
        "success": True,
        "entry": entry
    }

async def handle_create_intention(body: IntentionCreateRequest):
    """Handle intention entry creation (ceremony opening)."""
    entry_id = generate_entry_id()
    timestamp = get_timestamp()
    
    entry = {
        "id": entry_id,
        "content": body.intention,
        "participant": body.participant,
        "phase": "opening",
        "entryType": "intention",
        "metadata": body.metadata or {},
        "agent": body.agent,
        "createdAt": datetime.now().isoformat(),
        "timestamp": timestamp
    }
    
    key = f"diary:{body.participant}:{timestamp}:{entry_id[:8]}"
    await redis.set(key, json.dumps(entry), ex=2592000)
    
    list_key = f"diary:list:{body.participant}"
    await redis.lpush(list_key, key)
    
    return {
        "success": True,
        "entry": entry,
        "message": "Intention set - ceremonial space opened"
    }

async def handle_create_reflection(body: ReflectionCreateRequest):
    """Handle reflection entry creation (ceremony closing)."""
    entry_id = generate_entry_id()
    timestamp = get_timestamp()
    
    entry = {
        "id": entry_id,
        "content": body.reflection,
        "participant": body.participant,
        "phase": "closing",
        "entryType": "reflection",
        "metadata": body.metadata or {},
        "agent": body.agent,
        "createdAt": datetime.now().isoformat(),
        "timestamp": timestamp
    }
    
    key = f"diary:{body.participant}:{timestamp}:{entry_id[:8]}"
    await redis.set(key, json.dumps(entry), ex=2592000)
    
    list_key = f"diary:list:{body.participant}"
    await redis.lpush(list_key, key)
    
    return {
        "success": True,
        "entry": entry,
        "message": "Reflection captured - ceremony honored"
    }

async def handle_create_walking_entry(body: WalkingEntryRequest):
    """Handle walking mode entry creation."""
    entry_id = generate_entry_id()
    timestamp = get_timestamp()
    
    entry = {
        "id": entry_id,
        "content": body.content,
        "participant": body.participant,
        "phase": "deepening",
        "entryType": "walking",
        "location": body.location,
        "metadata": body.metadata or {},
        "agent": body.agent,
        "createdAt": datetime.now().isoformat(),
        "timestamp": timestamp
    }
    
    key = f"diary:{body.participant}:{timestamp}:{entry_id[:8]}"
    await redis.set(key, json.dumps(entry), ex=2592000)
    
    list_key = f"diary:list:{body.participant}"
    await redis.lpush(list_key, key)
    
    return {
        "success": True,
        "entry": entry,
        "message": "Walking reflection captured"
    }

@router.get("")
async def diary_get(request: Request):
    """Handle query/export diary entries."""
    try:
        participant = request.query_params.get("participant")
        phase = request.query_params.get("phase")
        entry_type = request.query_params.get("entryType")
        limit = int(request.query_params.get("limit", "50"))
        stats = request.query_params.get("stats") == "true"
        last = request.query_params.get("last") == "true"
        export_format = request.query_params.get("export")
        
        # Handle statistics request
        if stats and participant:
            return await handle_get_statistics(participant)
        
        # Handle last entry request
        if last and participant:
            return await handle_get_last_entry(participant)
        
        # Query entries
        entries = []
        
        if participant:
            list_key = f"diary:list:{participant}"
            keys = await redis.lrange(list_key, 0, limit - 1)
            
            for key in keys:
                key_str = key.decode() if isinstance(key, bytes) else key
                value = await redis.get(key_str)
                if value:
                    try:
                        entry = json.loads(value.decode() if isinstance(value, bytes) else value)
                        # Apply filters
                        if phase and entry.get("phase") != phase:
                            continue
                        if entry_type and entry.get("entryType") != entry_type:
                            continue
                        entries.append(entry)
                    except json.JSONDecodeError:
                        continue
        else:
            # Scan all diary entries
            pattern = "diary:*"
            all_keys = await redis.keys(pattern)
            count = 0
            for key in all_keys:
                if count >= limit:
                    break
                key_str = key.decode() if isinstance(key, bytes) else key
                if ":list:" in key_str:
                    continue
                value = await redis.get(key_str)
                if value:
                    try:
                        entry = json.loads(value.decode() if isinstance(value, bytes) else value)
                        if phase and entry.get("phase") != phase:
                            continue
                        if entry_type and entry.get("entryType") != entry_type:
                            continue
                        entries.append(entry)
                        count += 1
                    except json.JSONDecodeError:
                        continue
        
        # Handle export
        if export_format:
            content = export_to_markdown(entries)
            return Response(
                content=content,
                media_type="text/markdown",
                headers={"Content-Disposition": f"attachment; filename=diary-export-{get_timestamp()}.md"}
            )
        
        return {
            "success": True,
            "entries": entries,
            "count": len(entries)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to query diary entries: {str(e)}")

async def handle_get_statistics(participant: str):
    """Get diary statistics for a participant."""
    list_key = f"diary:list:{participant}"
    
    total = await redis.llen(list_key)
    
    # Count by phase and entry type
    phase_counts = {}
    type_counts = {}
    
    keys = await redis.lrange(list_key, 0, -1)
    for key in keys:
        key_str = key.decode() if isinstance(key, bytes) else key
        value = await redis.get(key_str)
        if value:
            try:
                entry = json.loads(value.decode() if isinstance(value, bytes) else value)
                phase = entry.get("phase", "unknown")
                entry_type = entry.get("entryType", "unknown")
                phase_counts[phase] = phase_counts.get(phase, 0) + 1
                type_counts[entry_type] = type_counts.get(entry_type, 0) + 1
            except json.JSONDecodeError:
                continue
    
    return {
        "success": True,
        "stats": {
            "totalEntries": total,
            "byPhase": phase_counts,
            "byType": type_counts
        }
    }

async def handle_get_last_entry(participant: str):
    """Get the last diary entry for a participant."""
    list_key = f"diary:list:{participant}"
    
    keys = await redis.lrange(list_key, 0, 0)
    if not keys:
        raise HTTPException(status_code=404, detail="No diary entries found")
    
    key_str = keys[0].decode() if isinstance(keys[0], bytes) else keys[0]
    value = await redis.get(key_str)
    
    if not value:
        raise HTTPException(status_code=404, detail="No diary entries found")
    
    entry = json.loads(value.decode() if isinstance(value, bytes) else value)
    
    return {
        "success": True,
        "entry": entry
    }

def export_to_markdown(entries: List[dict]) -> str:
    """Export entries to markdown format."""
    lines = ["# Ceremonial Diary Export", "", f"Generated: {datetime.now().isoformat()}", ""]
    
    for entry in entries:
        lines.append(f"## {entry.get('entryType', 'Entry').title()} - {entry.get('createdAt', 'Unknown')}")
        lines.append(f"**Phase:** {entry.get('phase', 'Unknown')}")
        lines.append(f"**Participant:** {entry.get('participant', 'Unknown')}")
        if entry.get('location'):
            lines.append(f"**Location:** {entry.get('location')}")
        lines.append("")
        lines.append(entry.get('content', ''))
        lines.append("")
        lines.append("---")
        lines.append("")
    
    return "\n".join(lines)
