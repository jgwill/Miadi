from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis, validate_token
from .narrative_performance import text_processor, AVENSection

router = APIRouter()

@router.post("")
async def initialize_performance(request: Request, payload: dict):
    """Initialize performance session with enhanced narrative analysis"""
    validate_token(request, require_writer=True)
    
    try:
        session_id = payload.get("sessionId")
        if not session_id:
            raise HTTPException(status_code=400, detail="Missing required field: sessionId")
        
        # Retrieve session
        session = await redis.get(f"performance:session:{session_id}")
        if not session:
            raise HTTPException(status_code=404, detail=f"Session {session_id} not found")
        
        # Retrieve narrative content
        narrative_content = await redis.get(session["narrativeKey"])
        if not narrative_content:
            # Update session with error
            session["status"] = "error"
            session["error"] = f"Narrative content not found: {session['narrativeKey']}"
            session["updatedAt"] = datetime.utcnow().isoformat()
            await redis.set(f"performance:session:{session_id}", session, ex=3600 * 24)
            
            raise HTTPException(status_code=404, detail=f"Narrative content not found: {session['narrativeKey']}")
        
        # Enhanced narrative analysis with persona context
        persona_context = session.get("personaContext")
        narrative_structure = text_processor.analyze_narrative_structure(
            narrative_content, 
            persona_context
        )
        
        # Find first segment
        first_segment_id = None
        for section_name, segments in narrative_structure["sections"].items():
            if segments:
                first_segment_id = segments[0]["id"]
                break
        
        # Update session with enhanced structure
        session.update({
            "narrativeStructure": narrative_structure,
            "status": "ready",
            "currentSegmentId": first_segment_id,
            "updatedAt": datetime.utcnow().isoformat(),
            "initializationMetadata": {
                "agentCuesDetected": len(narrative_structure.get("agent_cues", [])),
                "glyphicMomentsFound": len(narrative_structure.get("glyphic_moments", [])),
                "totalSegments": narrative_structure.get("total_segments", 0),
                "personaContextUsed": bool(persona_context),
                "analysisVersion": "2.0"
            }
        })
        
        # Store updated session
        await redis.set(f"performance:session:{session_id}", session, ex=3600 * 24)
        
        # Trigger enhanced audio generation
        await _trigger_enhanced_audio_generation(session)
        
        return {
            "message": "Performance session initialized with enhanced agent clarity",
            "session": session,
            "enhancedFeatures": {
                "agentCueDetection": True,
                "personaAdaptive": bool(persona_context),
                "improvedGlyphicRecognition": True
            }
        }
    
    except HTTPException:
        raise
    except Exception as error:
        # Update session with error
        try:
            session = await redis.get(f"performance:session:{session_id}")
            if session:
                session["status"] = "error"
                session["error"] = f"Initialization error: {str(error)}"
                session["updatedAt"] = datetime.utcnow().isoformat()
                await redis.set(f"performance:session:{session_id}", session, ex=3600 * 24)
        except:
            pass
        
        raise HTTPException(status_code=500, detail=f"Error initializing session: {str(error)}")

async def _trigger_enhanced_audio_generation(session: dict):
    """Trigger enhanced audio generation workflow with agent context"""
    try:
        # Enhanced workflow trigger with agent metadata
        workflow_payload = {
            "action": "generateNarrativeAudio",
            "sessionId": session["sessionId"],
            "narrativeKey": session["narrativeKey"],
            "mode": session["mode"],
            "customSettings": session["customSettings"],
            "personaContext": session.get("personaContext"),
            "agentEnhancements": {
                "clarityMode": True,
                "agentCues": len(session.get("narrativeStructure", {}).get("agent_cues", [])),
                "glyphicMoments": len(session.get("narrativeStructure", {}).get("glyphic_moments", []))
            }
        }
        
        # Store workflow trigger event
        event_key = f"workflow:event:{session['sessionId']}:audio_generation:{int(time.time() * 1000)}"
        await redis.set(event_key, {
            "workflowRunId": session["sessionId"],
            "eventName": "audio_generation_triggered",
            "eventData": workflow_payload,
            "timestamp": int(time.time()),
            "enhanced": True
        }, ex=3600 * 24 * 7)  # 7 days TTL
        
        print(f"Enhanced audio generation triggered for session {session['sessionId']}")
        
    except Exception as error:
        print(f"Error triggering enhanced audio generation: {str(error)}")

import time
