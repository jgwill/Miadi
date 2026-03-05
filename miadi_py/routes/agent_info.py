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

@router.get("")
async def get_agent_info(request: Request):
    # No authentication required for agent info - matches Node.js behavior
    
    personas = load_personas()
    modes = load_modes()
    capabilities = load_capabilities()
    
    # Create usage examples
    examples = {
        "startSession": {
            "method": "POST",
            "url": "/api/session/start",
            "body": {
                "persona": "mia-recursive-architect",
                "mode": "desktop",
                "userId": "user123"
            }
        },
        "getCurrentSession": {
            "method": "GET",
            "url": "/api/session/current?sessionId=550e8400-e29b-41d4-a716-446655440000",
            "body": {}
        },
        "switchMode": {
            "method": "PUT",
            "url": "/api/session/switch-mode",
            "body": {
                "sessionId": "550e8400-e29b-41d4-a716-446655440000",
                "newMode": "walking"
            }
        },
        "resolveCapabilities": {
            "method": "POST",
            "url": "/api/capabilities/resolve",
            "body": {
                "persona": "mia-recursive-architect",
                "mode": "desktop",
                "context": [
                    {
                        "name": "screen",
                        "type": "device",
                        "value": "large"
                    }
                ]
            }
        }
    }
    
    return {
        "personas": personas,
        "modes": modes,
        "capabilities": capabilities,
        "examples": examples,
        "timestamp": datetime.utcnow().isoformat()
    }
