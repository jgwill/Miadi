from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import redis, validate_token

router = APIRouter()

@router.put("")
async def update_performance_settings(request: Request, payload: dict):
    """Update performance settings with enhanced agent clarity controls"""
    validate_token(request, require_writer=True)
    
    try:
        session_id = payload.get("sessionId")
        if not session_id:
            raise HTTPException(status_code=400, detail="Missing required field: sessionId")
        
        # Retrieve session
        session = await redis.get(f"performance:session:{session_id}")
        if not session:
            raise HTTPException(status_code=404, detail=f"Session {session_id} not found")
        
        # Enhanced settings validation with agent-specific controls
        settings = payload.get("customSettings", {})
        validated_settings = _validate_enhanced_settings(settings)
        
        # Update session with enhanced settings
        current_settings = session.get("customSettings", {})
        current_settings.update(validated_settings)
        
        session.update({
            "customSettings": current_settings,
            "updatedAt": datetime.utcnow().isoformat(),
            "settingsHistory": session.get("settingsHistory", []) + [{
                "timestamp": datetime.utcnow().isoformat(),
                "changes": validated_settings,
                "source": "api_update"
            }]
        })
        
        # Store updated session
        await redis.set(f"performance:session:{session_id}", session, ex=3600 * 24)
        
        # Generate agent-friendly recommendations
        agent_recommendations = _generate_agent_recommendations(current_settings, session)
        
        return {
            "message": "Performance settings updated with enhanced agent clarity",
            "session": session,
            "agentRecommendations": agent_recommendations,
            "settingsImpact": _analyze_settings_impact(validated_settings)
        }
    
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error updating settings: {str(error)}")

def _validate_enhanced_settings(settings: dict) -> dict:
    """Validate and enhance settings with agent-specific controls"""
    validated = {}
    
    # Standard settings (0-100)
    standard_settings = [
        "voiceIntensity", "musicalPresence", "breathingCadence"
    ]
    
    for setting in standard_settings:
        if setting in settings:
            value = settings[setting]
            if isinstance(value, (int, float)) and 0 <= value <= 100:
                validated[setting] = int(value)
    
    # Enhanced agent-specific settings
    enhanced_settings = {
        "agentClarity": (0, 100, "Controls how clear instructions are for AI agents"),
        "personaAdaptation": (0, 100, "How much to adapt to agent persona context"),
        "cueEmphasis": (0, 100, "Emphasis level for agent cues and transitions"),
        "contextualGuidance": (0, 100, "Amount of contextual guidance provided"),
        "emotionalGuidance": (0, 100, "Level of emotional direction for agents"),
        "technicalPrecision": (0, 100, "Precision level for technical content delivery")
    }
    
    for setting, (min_val, max_val, description) in enhanced_settings.items():
        if setting in settings:
            value = settings[setting]
            if isinstance(value, (int, float)) and min_val <= value <= max_val:
                validated[setting] = int(value)
    
    # Boolean enhanced settings
    boolean_settings = [
        "enableAgentHints", "adaptToPersona", "emphasizeGlyphicMoments", 
        "provideSectionGuidance", "enableTransitionSmoothing"
    ]
    
    for setting in boolean_settings:
        if setting in settings:
            validated[setting] = bool(settings[setting])
    
    return validated

def _generate_agent_recommendations(settings: dict, session: dict) -> dict:
    """Generate agent-specific recommendations based on current settings"""
    recommendations = {
        "vocal": [],
        "pacing": [],
        "emphasis": [],
        "technical": []
    }
    
    # Voice intensity recommendations
    voice_intensity = settings.get("voiceIntensity", 50)
    if voice_intensity < 30:
        recommendations["vocal"].append("Use soft, gentle vocal delivery")
    elif voice_intensity > 70:
        recommendations["vocal"].append("Use strong, dynamic vocal expression")
    else:
        recommendations["vocal"].append("Maintain balanced vocal presence")
    
    # Musical presence recommendations
    musical_presence = settings.get("musicalPresence", 50)
    if musical_presence > 60:
        recommendations["pacing"].append("Allow for musical pauses and rhythm")
    elif musical_presence < 40:
        recommendations["pacing"].append("Focus on spoken word flow over musicality")
    
    # Breathing cadence recommendations
    breathing_cadence = settings.get("breathingCadence", 50)
    if breathing_cadence > 60:
        recommendations["pacing"].append("Emphasize breathing breaks and pauses")
    elif breathing_cadence < 40:
        recommendations["pacing"].append("Maintain continuous flow with minimal pauses")
    
    # Enhanced agent clarity recommendations
    agent_clarity = settings.get("agentClarity", 75)
    if agent_clarity > 80:
        recommendations["technical"].append("Provide detailed agent guidance for each section")
    elif agent_clarity < 50:
        recommendations["technical"].append("Use minimal agent direction, allow natural flow")
    
    # Persona adaptation recommendations
    persona_context = session.get("personaContext")
    if persona_context and settings.get("personaAdaptation", 50) > 60:
        recommendations["emphasis"].append(f"Adapt delivery style to {persona_context} context")
    
    return recommendations

def _analyze_settings_impact(changed_settings: dict) -> dict:
    """Analyze the impact of settings changes for agent understanding"""
    impact = {
        "performanceChanges": [],
        "agentBehaviorChanges": [],
        "recommendedActions": []
    }
    
    # Analyze each changed setting
    for setting, value in changed_settings.items():
        if setting == "voiceIntensity":
            if value > 70:
                impact["performanceChanges"].append("Increased vocal dynamic range")
                impact["agentBehaviorChanges"].append("More expressive voice modulation")
            elif value < 30:
                impact["performanceChanges"].append("Softer, more gentle delivery")
                impact["agentBehaviorChanges"].append("Reduced vocal emphasis")
        
        elif setting == "agentClarity":
            if value > 80:
                impact["agentBehaviorChanges"].append("Enhanced agent guidance and cues")
                impact["recommendedActions"].append("Review agent cue sections for optimal guidance")
            elif value < 50:
                impact["agentBehaviorChanges"].append("Reduced agent intervention")
        
        elif setting == "personaAdaptation":
            if value > 60:
                impact["agentBehaviorChanges"].append("Increased persona-specific adaptations")
                impact["recommendedActions"].append("Ensure persona context is properly configured")
        
        elif setting == "cueEmphasis":
            if value > 70:
                impact["performanceChanges"].append("Stronger emphasis on transition cues")
                impact["agentBehaviorChanges"].append("More pronounced section transitions")
    
    return impact
