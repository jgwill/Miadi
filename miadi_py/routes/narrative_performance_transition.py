from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis, validate_token
from .narrative_performance import AVENSection

router = APIRouter()

@router.post("")
async def transition_section(request: Request, payload: dict):
    """Transition to a specific section with enhanced agent guidance"""
    validate_token(request, require_writer=True)
    
    try:
        session_id = payload.get("sessionId")
        section = payload.get("section")
        
        if not session_id or not section:
            raise HTTPException(status_code=400, detail="Missing required fields: sessionId, section")
        
        # Validate section
        try:
            target_section = AVENSection(section)
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Invalid section: {section}")
        
        # Retrieve session
        session = await redis.get(f"performance:session:{session_id}")
        if not session:
            raise HTTPException(status_code=404, detail=f"Session {session_id} not found")
        
        if not session.get("narrativeStructure"):
            raise HTTPException(status_code=400, detail="Session not initialized")
        
        # Find first segment in target section with enhanced selection
        narrative_structure = session["narrativeStructure"]
        section_segments = narrative_structure["sections"].get(section, [])
        
        if not section_segments:
            # Update session with error but don't fail completely
            session["status"] = "warning"
            session["warning"] = f"No segments found in section {section}"
            session["updatedAt"] = datetime.utcnow().isoformat()
            await redis.set(f"performance:session:{session_id}", session, ex=3600 * 24)
            
            return {
                "message": f"Warning: No segments in section {section}",
                "session": session,
                "agentGuidance": {
                    "recommendation": "Consider using a different section or adding content",
                    "availableSections": [k for k, v in narrative_structure["sections"].items() if v],
                    "isEmpty": True
                }
            }
        
        # Enhanced segment selection with agent priorities
        first_segment = section_segments[0]
        
        # Look for agent cues in this section first
        agent_cue_segments = [seg for seg in section_segments if seg.get("type") == "agent_cue"]
        if agent_cue_segments:
            first_segment = agent_cue_segments[0]
        
        # Calculate enhanced progress
        progress = _calculate_enhanced_progress(narrative_structure, target_section)
        
        # Update session with enhanced metadata
        session.update({
            "currentSection": section,
            "currentSegmentId": first_segment["id"],
            "progress": progress,
            "updatedAt": datetime.utcnow().isoformat(),
            "transitionMetadata": {
                "targetSection": section,
                "segmentCount": len(section_segments),
                "agentCuesInSection": len([s for s in section_segments if s.get("type") == "agent_cue"]),
                "glyphicMomentsInSection": len([s for s in section_segments if s.get("type") == "glyphic"]),
                "sectionEmphasis": first_segment.get("agent_hints", {}).get("section_emphasis"),
                "estimatedReadTime": sum(s.get("agent_hints", {}).get("estimated_read_time", 0) for s in section_segments)
            }
        })
        
        # Store updated session
        await redis.set(f"performance:session:{session_id}", session, ex=3600 * 24)
        
        return {
            "message": f"Transitioned to section {section} with enhanced agent guidance",
            "session": session,
            "agentGuidance": {
                "sectionFocus": _get_section_guidance(target_section),
                "segmentCount": len(section_segments),
                "estimatedDuration": session["transitionMetadata"]["estimatedReadTime"],
                "specialElements": {
                    "agentCues": session["transitionMetadata"]["agentCuesInSection"],
                    "glyphicMoments": session["transitionMetadata"]["glyphicMomentsInSection"]
                },
                "nextRecommendation": _get_next_section_recommendation(narrative_structure, target_section)
            }
        }
    
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error transitioning section: {str(error)}")

def _calculate_enhanced_progress(narrative_structure: dict, target_section: AVENSection) -> int:
    """Calculate progress with enhanced section weighting for agents"""
    sections_order = [AVENSection.BREATH, AVENSection.VOICE, AVENSection.VISUAL_PRESENCE]
    
    segments_before = 0
    for section in sections_order:
        if section == target_section:
            break
        segments_before += len(narrative_structure["sections"].get(section.value, []))
    
    total_segments = narrative_structure.get("total_segments", 1)
    if total_segments == 0:
        return 0
    
    progress = int((segments_before / total_segments) * 100)
    return min(max(progress, 0), 100)

def _get_section_guidance(section: AVENSection) -> dict:
    """Provide enhanced guidance for each section to help agents understand focus"""
    guidance = {
        AVENSection.BREATH: {
            "focus": "Rhythmic pacing and pauses",
            "agentInstructions": "Pay attention to breathing patterns, pauses, and rhythmic flow",
            "vocalEmphasis": "Controlled breathing and measured delivery",
            "mood": "Centering and grounding"
        },
        AVENSection.VOICE: {
            "focus": "Vocal expression and storytelling",
            "agentInstructions": "Emphasize vocal variety, emotion, and narrative engagement",
            "vocalEmphasis": "Dynamic range and expressive delivery",
            "mood": "Engaging and expressive"
        },
        AVENSection.VISUAL_PRESENCE: {
            "focus": "Physical presence and visual elements",
            "agentInstructions": "Consider visual imagery, presence, and spatial awareness",
            "vocalEmphasis": "Clear articulation with visual awareness",
            "mood": "Present and visually engaging"
        }
    }
    
    return guidance.get(section, {
        "focus": "General narrative flow",
        "agentInstructions": "Maintain natural pacing and clear delivery",
        "vocalEmphasis": "Balanced and clear",
        "mood": "Neutral and focused"
    })

def _get_next_section_recommendation(narrative_structure: dict, current_section: AVENSection) -> dict:
    """Recommend next section based on content and agent flow optimization"""
    sections = narrative_structure["sections"]
    sections_order = [AVENSection.BREATH, AVENSection.VOICE, AVENSection.VISUAL_PRESENCE]
    
    current_index = sections_order.index(current_section)
    
    # Find next section with content
    for i in range(current_index + 1, len(sections_order)):
        next_section = sections_order[i]
        if sections.get(next_section.value, []):
            return {
                "recommended": next_section.value,
                "reason": f"Natural progression from {current_section.value}",
                "hasContent": True,
                "segmentCount": len(sections[next_section.value])
            }
    
    # If no next section, recommend cycling back or staying
    if sections.get(AVENSection.BREATH.value, []) and current_section != AVENSection.BREATH:
        return {
            "recommended": AVENSection.BREATH.value,
            "reason": "Cycle back to breath for grounding",
            "hasContent": True,
            "segmentCount": len(sections[AVENSection.BREATH.value])
        }
    
    return {
        "recommended": None,
        "reason": "Performance complete or no additional sections available",
        "hasContent": False,
        "segmentCount": 0
    }
