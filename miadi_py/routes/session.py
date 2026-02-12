from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
import uuid
import time
import json
from pathlib import Path
from ..utils import redis, validate_token

router = APIRouter()

# Load static data files
DATA_PATH = Path(__file__).resolve().parents[2] / "data"

def load_personas():
    personas_file = DATA_PATH / "personas.json"
    if personas_file.exists():
        return json.loads(personas_file.read_text())
    return []

def load_modes():
    modes_file = DATA_PATH / "modes.json"
    if modes_file.exists():
        return json.loads(modes_file.read_text())
    return []

def load_capabilities():
    caps_file = DATA_PATH / "capabilities.json"
    if caps_file.exists():
        return json.loads(caps_file.read_text())
    return []

@router.post("/start")
async def start_session(request: Request, payload: dict):
    validate_token(request)
    
    persona = payload.get("persona")
    mode = payload.get("mode")
    user_id = payload.get("userId")
    context_overrides = payload.get("contextOverrides", [])
    
    if not persona or not mode:
        raise HTTPException(status_code=400, detail="persona and mode required")
    
    # Load data to validate persona and mode exist
    personas = load_personas()
    modes = load_modes()
    capabilities = load_capabilities()
    
    # Find persona and mode
    persona_obj = next((p for p in personas if p.get("id") == persona), None)
    mode_obj = next((m for m in modes if m.get("id") == mode), None)
    
    if not persona_obj:
        raise HTTPException(status_code=404, detail="Persona not found")
    if not mode_obj:
        raise HTTPException(status_code=404, detail="Mode not found")
    
    # Create session
    session_id = str(uuid.uuid4())
    current_time = int(time.time())
    
    # Resolve capabilities (simplified version)
    persona_caps = persona_obj.get("capabilities", [])
    mode_caps = mode_obj.get("defaultCapabilities", [])
    all_cap_ids = list(set(persona_caps + mode_caps))
    
    resolved_capabilities = []
    for cap_id in all_cap_ids:
        cap_obj = next((c for c in capabilities if c.get("id") == cap_id), None)
        if cap_obj:
            resolved_cap = cap_obj.copy()
            resolved_cap["source"] = "persona" if cap_id in persona_caps else "mode"
            resolved_cap["priority"] = 1.0 if cap_id in persona_caps else 0.8
            resolved_capabilities.append(resolved_cap)
    
    session = {
        "id": session_id,
        "userId": user_id,
        "activePersona": persona,
        "currentMode": mode,
        "resolvedCapabilities": resolved_capabilities,
        "contextOverrides": context_overrides,
        "startTime": current_time,
        "lastActivity": current_time,
        "metadata": {}
    }
    
    # Store session in Redis with 24-hour TTL
    session_key = f"session:{session_id}"
    await redis.set(session_key, session, ex=86400)  # 24 hours
    
    return {
        "session": session,
        "availableCapabilities": resolved_capabilities,
        "currentContext": context_overrides,
        "timestamp": datetime.utcnow().isoformat()
    }

@router.get("/current")
async def get_current_session(request: Request, sessionId: str = None):
    validate_token(request)
    
    if not sessionId:
        raise HTTPException(status_code=400, detail="sessionId required")
    
    session_key = f"session:{sessionId}"
    session = await redis.get(session_key)
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    # Update last activity
    session["lastActivity"] = int(time.time())
    await redis.set(session_key, session, ex=86400)
    
    return {
        "session": session,
        "availableCapabilities": session.get("resolvedCapabilities", []),
        "currentContext": session.get("contextOverrides", []),
        "timestamp": datetime.utcnow().isoformat()
    }

@router.put("/switch-mode")
async def switch_mode(request: Request, payload: dict):
    validate_token(request)
    
    session_id = payload.get("sessionId")
    new_mode = payload.get("newMode")
    context_overrides = payload.get("contextOverrides", [])
    
    if not session_id or not new_mode:
        raise HTTPException(status_code=400, detail="sessionId and newMode required")
    
    session_key = f"session:{session_id}"
    session = await redis.get(session_key)
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    # Validate new mode exists
    modes = load_modes()
    mode_obj = next((m for m in modes if m.get("id") == new_mode), None)
    if not mode_obj:
        raise HTTPException(status_code=404, detail="Mode not found")
    
    # Update session
    session["currentMode"] = new_mode
    session["contextOverrides"] = context_overrides
    session["lastActivity"] = int(time.time())
    
    # Re-resolve capabilities with new mode
    personas = load_personas()
    capabilities = load_capabilities()
    persona_obj = next((p for p in personas if p.get("id") == session["activePersona"]), None)
    
    if persona_obj:
        persona_caps = persona_obj.get("capabilities", [])
        mode_caps = mode_obj.get("defaultCapabilities", [])
        all_cap_ids = list(set(persona_caps + mode_caps))
        
        resolved_capabilities = []
        for cap_id in all_cap_ids:
            cap_obj = next((c for c in capabilities if c.get("id") == cap_id), None)
            if cap_obj:
                resolved_cap = cap_obj.copy()
                resolved_cap["source"] = "persona" if cap_id in persona_caps else "mode"
                resolved_cap["priority"] = 1.0 if cap_id in persona_caps else 0.8
                resolved_capabilities.append(resolved_cap)
        
        session["resolvedCapabilities"] = resolved_capabilities
    
    await redis.set(session_key, session, ex=86400)
    
    return {
        "session": session,
        "availableCapabilities": session.get("resolvedCapabilities", []),
        "currentContext": session.get("contextOverrides", []),
        "timestamp": datetime.utcnow().isoformat()
    }

@router.put("/switch-persona")
async def switch_persona(request: Request, payload: dict):
    validate_token(request)
    
    session_id = payload.get("sessionId")
    new_persona = payload.get("newPersona")
    preserve_mode = payload.get("preserveMode", True)
    
    if not session_id or not new_persona:
        raise HTTPException(status_code=400, detail="sessionId and newPersona required")
    
    session_key = f"session:{session_id}"
    session = await redis.get(session_key)
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    # Validate new persona exists
    personas = load_personas()
    persona_obj = next((p for p in personas if p.get("id") == new_persona), None)
    if not persona_obj:
        raise HTTPException(status_code=404, detail="Persona not found")
    
    # Update session
    session["activePersona"] = new_persona
    if not preserve_mode:
        default_mode = persona_obj.get("defaultMode", "desktop")
        session["currentMode"] = default_mode
    session["lastActivity"] = int(time.time())
    
    # Re-resolve capabilities with new persona
    modes = load_modes()
    capabilities = load_capabilities()
    mode_obj = next((m for m in modes if m.get("id") == session["currentMode"]), None)
    
    if mode_obj:
        persona_caps = persona_obj.get("capabilities", [])
        mode_caps = mode_obj.get("defaultCapabilities", [])
        all_cap_ids = list(set(persona_caps + mode_caps))
        
        resolved_capabilities = []
        for cap_id in all_cap_ids:
            cap_obj = next((c for c in capabilities if c.get("id") == cap_id), None)
            if cap_obj:
                resolved_cap = cap_obj.copy()
                resolved_cap["source"] = "persona" if cap_id in persona_caps else "mode"
                resolved_cap["priority"] = 1.0 if cap_id in persona_caps else 0.8
                resolved_capabilities.append(resolved_cap)
        
        session["resolvedCapabilities"] = resolved_capabilities
    
    await redis.set(session_key, session, ex=86400)
    
    return {
        "session": session,
        "availableCapabilities": session.get("resolvedCapabilities", []),
        "currentContext": session.get("contextOverrides", []),
        "timestamp": datetime.utcnow().isoformat()
    }

@router.delete("/end")
async def end_session(request: Request, sessionId: str):
    validate_token(request)
    
    if not sessionId:
        raise HTTPException(status_code=400, detail="sessionId required")
    
    session_key = f"session:{sessionId}"
    session = await redis.get(session_key)
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    await redis.delete(session_key)
    
    return {
        "success": True,
        "message": "Session ended successfully",
        "timestamp": datetime.utcnow().isoformat()
    }

@router.get("/list")
async def list_sessions(request: Request, userId: str = None, limit: int = 10, offset: int = 0):
    validate_token(request)
    
    # Get all session keys
    session_keys = await redis.keys("session:*")
    sessions = []
    
    for key in session_keys:
        session = await redis.get(key)
        if session:
            if not userId or session.get("userId") == userId:
                sessions.append(session)
    
    # Sort by last activity (most recent first)
    sessions.sort(key=lambda s: s.get("lastActivity", 0), reverse=True)
    
    # Apply pagination
    total = len(sessions)
    paginated = sessions[offset:offset + limit]
    
    return {
        "sessions": paginated,
        "count": len(paginated),
        "limit": limit,
        "offset": offset,
        "timestamp": datetime.utcnow().isoformat()
    }
