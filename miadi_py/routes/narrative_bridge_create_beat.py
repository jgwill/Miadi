"""
Create Story Beat Endpoint
Creates a story beat from an analyzed webhook event
Provides Python parity with app/api/narrative-bridge/create-beat/route.ts
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime
from ..utils import redis
import json
import time

router = APIRouter()


class UniversePerspective(BaseModel):
    intent: str
    confidence: float
    suggested_flows: List[str] = []
    context: Dict[str, Any] = {}


class ThreeUniverseAnalysis(BaseModel):
    engineer: UniversePerspective
    ceremony: UniversePerspective
    story_engine: UniversePerspective
    lead_universe: str  # engineer | ceremony | story_engine
    coherence_score: float


class CreateBeatRequest(BaseModel):
    event_id: str
    analysis: ThreeUniverseAnalysis
    raw_payload: Optional[Dict[str, Any]] = {}


def summarize_event(payload: Dict[str, Any]) -> str:
    """Summarize event into content string."""
    # Issue events
    if "issue" in payload:
        issue = payload["issue"]
        return f"Issue #{issue.get('number', '?')}: {issue.get('title', 'Unknown')}"
    
    # PR events
    if "pull_request" in payload:
        pr = payload["pull_request"]
        return f"PR #{pr.get('number', '?')}: {pr.get('title', 'Unknown')}"
    
    # Push events
    if "commits" in payload:
        commits = payload["commits"]
        first_msg = commits[0].get("message", "unknown") if commits else "unknown"
        return f"Push with {len(commits)} commit(s): {first_msg}"
    
    # Session events
    if "session" in payload:
        session = payload["session"]
        session_id = session.get("id", "")[:8]
        namespace = session.get("namespace", "unknown")
        return f"New session {session_id}... in {namespace}"
    
    return "Event processed"


def determine_tones(analysis: ThreeUniverseAnalysis) -> List[str]:
    """Determine tones from analysis."""
    tones = []
    
    # Engineer perspective tones
    engineer_intent = analysis.engineer.intent
    if engineer_intent in ["feature_request", "code_change"]:
        tones.append("productive")
    if engineer_intent == "task_complete":
        tones.append("satisfying")
    if engineer_intent == "review_request":
        tones.append("collaborative")
    
    # Ceremony perspective tones
    ceremony_intent = analysis.ceremony.intent
    if "invitation" in ceremony_intent:
        tones.append("welcoming")
    if "celebration" in ceremony_intent:
        tones.append("joyful")
    if ceremony_intent == "journey_beginning":
        tones.append("anticipatory")
    
    # Story engine perspective tones
    story_intent = analysis.story_engine.intent
    if story_intent == "inciting_incident":
        tones.append("discovery")
    if story_intent == "turning_point":
        tones.append("pivotal")
    if story_intent == "climax":
        tones.append("intense")
    if story_intent == "resolution":
        tones.append("closure")
    
    # Default if no tones
    if not tones:
        tones.append("neutral")
    
    return tones


def identify_characters(analysis: ThreeUniverseAnalysis) -> List[str]:
    """Identify characters involved."""
    characters = []
    
    # Lead universe determines primary character
    lead_map = {
        "engineer": "Mia",
        "ceremony": "Ava8",
        "story_engine": "Miette"
    }
    
    primary = lead_map.get(analysis.lead_universe)
    if primary:
        characters.append(primary)
    
    # High confidence in other universes includes their characters
    if analysis.engineer.confidence > 0.8 and "Mia" not in characters:
        characters.append("Mia")
    if analysis.ceremony.confidence > 0.8 and "Ava8" not in characters:
        characters.append("Ava8")
    if analysis.story_engine.confidence > 0.9 and "Miette" not in characters:
        characters.append("Miette")
    
    return characters


async def get_current_beat_count(session_key: str) -> int:
    """Get current beat count for sequencing."""
    try:
        count = await redis.llen(session_key)
        return count or 0
    except:
        return 0


@router.post("")
async def create_beat(request: CreateBeatRequest):
    """
    POST /api/narrative-bridge/create-beat
    Creates a story beat from an analyzed webhook event
    """
    try:
        # Validate required fields
        if not request.event_id or not request.analysis:
            raise HTTPException(
                status_code=400,
                detail="Missing required fields: event_id, analysis"
            )
        
        analysis = request.analysis
        now = datetime.utcnow()
        
        # Get story engine context
        story_context = analysis.story_engine.context
        
        # Determine session key (use current day as default grouping)
        today = now.strftime("%Y-%m-%d")
        beats_list_key = f"ncp:beats:{today}"
        
        # Get sequence number
        sequence = await get_current_beat_count(beats_list_key) + 1
        
        # Generate beat ID
        beat_id = f"beat_{int(time.time() * 1000)}_{request.event_id[:8]}"
        
        # Create the story beat
        beat = {
            "id": beat_id,
            "event_id": request.event_id,
            "timestamp": now.isoformat(),
            "sequence": sequence,
            "narrative_function": analysis.story_engine.intent,
            "act": story_context.get("act", 2),
            "phase": story_context.get("phase", "confrontation"),
            "summary": f"Beat {sequence}: {analysis.story_engine.intent}",
            "perspectives": {
                "engineer": analysis.engineer.intent,
                "ceremony": analysis.ceremony.intent,
                "story_engine": analysis.story_engine.intent
            },
            "lead_universe": analysis.lead_universe,
            "coherence": analysis.coherence_score,
            "content": summarize_event(request.raw_payload or {}),
            "tones": determine_tones(analysis),
            "characters": identify_characters(analysis),
            "metadata": {
                "engineer_confidence": analysis.engineer.confidence,
                "ceremony_confidence": analysis.ceremony.confidence,
                "story_engine_confidence": analysis.story_engine.confidence,
                "suggested_flows": getattr(analysis, analysis.lead_universe).suggested_flows
            }
        }
        
        # Store beat in Redis
        try:
            # Add to today's beats list
            await redis.lpush(beats_list_key, json.dumps(beat))
            
            # Store individual beat hash
            beat_hash_data = {
                **beat,
                "perspectives": json.dumps(beat["perspectives"]),
                "tones": json.dumps(beat["tones"]),
                "characters": json.dumps(beat["characters"]),
                "metadata": json.dumps(beat["metadata"])
            }
            await redis.hset(f"ncp:beat:{beat_id}", mapping=beat_hash_data)
            
            # Update current beat pointer
            await redis.set("ncp:beats:current:latest", beat_id)
            
            # Set TTLs (7 days for beats)
            await redis.expire(beats_list_key, 604800)
            await redis.expire(f"ncp:beat:{beat_id}", 604800)
            
        except Exception as redis_error:
            print(f"Redis storage error (non-fatal): {redis_error}")
            # Continue even if storage fails
        
        return {
            "beat_id": beat_id,
            "beat": beat,
            "message": f"Story beat created: {beat['narrative_function']} (Act {beat['act']}, {beat['phase']})"
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={"error": "Failed to create story beat", "details": str(e)}
        )
