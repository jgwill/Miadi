from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
import json
from pathlib import Path
from ..utils import validate_token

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

@router.post("/resolve")
async def resolve_capabilities(request: Request, payload: dict):
    validate_token(request)
    
    persona_id = payload.get("persona")
    mode_id = payload.get("mode")
    context = payload.get("context", [])
    
    if not persona_id or not mode_id:
        raise HTTPException(status_code=400, detail="persona and mode required")
    
    # Load data
    personas = load_personas()
    modes = load_modes()
    capabilities = load_capabilities()
    
    # Find persona and mode
    persona_obj = next((p for p in personas if p.get("id") == persona_id), None)
    mode_obj = next((m for m in modes if m.get("id") == mode_id), None)
    
    if not persona_obj:
        raise HTTPException(status_code=404, detail="Persona not found")
    if not mode_obj:
        raise HTTPException(status_code=404, detail="Mode not found")
    
    # Get capability IDs from persona and mode
    persona_caps = persona_obj.get("capabilities", [])
    mode_caps = mode_obj.get("defaultCapabilities", [])
    
    # Combine and deduplicate
    all_cap_ids = list(set(persona_caps + mode_caps))
    
    # Resolve capabilities with priorities and sources
    resolved_capabilities = []
    
    for cap_id in all_cap_ids:
        cap_obj = next((c for c in capabilities if c.get("id") == cap_id), None)
        if cap_obj:
            resolved_cap = cap_obj.copy()
            
            # Determine source and priority
            if cap_id in persona_caps and cap_id in mode_caps:
                resolved_cap["source"] = "persona"  # Persona takes precedence
                resolved_cap["priority"] = 1.0
            elif cap_id in persona_caps:
                resolved_cap["source"] = "persona"
                resolved_cap["priority"] = 1.0
            else:
                resolved_cap["source"] = "mode"
                resolved_cap["priority"] = 0.8
            
            # Apply context modifiers
            for ctx in context:
                ctx_name = ctx.get("name", "")
                ctx_value = ctx.get("value", "")
                
                # Example context modifiers
                if ctx_name == "screen" and ctx_value == "large":
                    if "visualization" in cap_obj.get("category", ""):
                        resolved_cap["priority"] += 0.1
                elif ctx_name == "focus_mode" and ctx_value == "deep_work":
                    if "analysis" in cap_obj.get("category", ""):
                        resolved_cap["priority"] += 0.2
            
            resolved_capabilities.append(resolved_cap)
    
    # Sort by priority (highest first)
    resolved_capabilities.sort(key=lambda c: c.get("priority", 0), reverse=True)
    
    return {
        "capabilities": resolved_capabilities,
        "timestamp": datetime.utcnow().isoformat()
    }
