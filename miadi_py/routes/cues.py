from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
import json
import re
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

@router.post("/detect")
async def detect_cues(request: Request, payload: dict):
    validate_token(request)
    
    text = payload.get("text", "")
    current_session = payload.get("currentSession")
    available_modes = payload.get("availableModes", [])
    available_personas = payload.get("availablePersonas", [])
    
    if not text:
        raise HTTPException(status_code=400, detail="text required")
    
    # Load data
    personas = load_personas()
    modes = load_modes()
    
    # If not provided, use all available modes and personas
    if not available_modes:
        available_modes = [m.get("id") for m in modes if m.get("id")]
    if not available_personas:
        available_personas = [p.get("id") for p in personas if p.get("id")]
    
    detections = []
    text_lower = text.lower()
    
    # Check for mode switches
    for mode in modes:
        mode_id = mode.get("id", "")
        if mode_id not in available_modes:
            continue
            
        triggers = mode.get("triggers", [])
        for trigger in triggers:
            phrase = trigger.get("phrase", "").lower()
            confidence_threshold = trigger.get("confidence", 0.8)
            auto_switch = trigger.get("autoSwitch", False)
            
            # Simple phrase matching (can be enhanced with fuzzy matching)
            if phrase in text_lower:
                detection = {
                    "targetId": mode_id,
                    "type": "mode",
                    "confidence": confidence_threshold,
                    "autoSwitch": auto_switch,
                    "trigger": {
                        "phrase": phrase,
                        "confidence": confidence_threshold,
                        "autoSwitch": auto_switch
                    }
                }
                detections.append(detection)
    
    # Check for persona switches
    for persona in personas:
        persona_id = persona.get("id", "")
        if persona_id not in available_personas:
            continue
            
        # Look for persona name mentions
        persona_name = persona.get("name", "").lower()
        agent_id = persona.get("agentId", "").lower()
        
        # Check for direct mentions
        patterns = [
            f"\\b{re.escape(persona_name)}\\b",
            f"\\b{re.escape(agent_id)}\\b",
            f"switch to {re.escape(persona_name)}",
            f"i need {re.escape(persona_name)}",
            f"use {re.escape(persona_name)}",
        ]
        
        for pattern in patterns:
            if re.search(pattern, text_lower):
                confidence = 0.9 if "switch to" in text_lower or "i need" in text_lower else 0.7
                detection = {
                    "targetId": persona_id,
                    "type": "persona",
                    "confidence": confidence,
                    "autoSwitch": confidence > 0.8,
                    "trigger": {
                        "phrase": pattern,
                        "confidence": confidence,
                        "autoSwitch": confidence > 0.8
                    }
                }
                detections.append(detection)
    
    # Sort by confidence (highest first)
    detections.sort(key=lambda d: d.get("confidence", 0), reverse=True)
    
    # Determine suggested action
    suggested_action = None
    if detections:
        best_detection = detections[0]
        if best_detection.get("confidence", 0) > 0.7:
            suggested_action = {
                "type": best_detection.get("type"),
                "targetId": best_detection.get("targetId"),
                "confidence": best_detection.get("confidence"),
                "autoSwitch": best_detection.get("autoSwitch", False)
            }
    
    return {
        "detections": detections,
        "suggestedAction": suggested_action,
        "timestamp": datetime.utcnow().isoformat()
    }
