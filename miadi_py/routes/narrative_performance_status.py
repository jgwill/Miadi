from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from enum import Enum
from ..utils import redis, validate_token

router = APIRouter()

class PerformanceStatus(str, Enum):
    INITIALIZING = "initializing"
    READY = "ready"
    PLAYING = "playing"
    PAUSED = "paused"
    COMPLETED = "completed"
    ERROR = "error"
    WARNING = "warning"

@router.put("")
async def update_performance_status(request: Request, payload: dict):
    """Update performance status with enhanced agent state tracking"""
    validate_token(request, require_writer=True)
    
    try:
        session_id = payload.get("sessionId")
        new_status = payload.get("status")
        
        if not session_id or not new_status:
            raise HTTPException(status_code=400, detail="Missing required fields: sessionId, status")
        
        # Validate status
        try:
            status = PerformanceStatus(new_status)
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Invalid status: {new_status}")
        
        # Retrieve session
        session = await redis.get(f"performance:session:{session_id}")
        if not session:
            raise HTTPException(status_code=404, detail=f"Session {session_id} not found")
        
        # Validate status transition
        current_status = session.get("status")
        if not _is_valid_status_transition(current_status, new_status):
            return {
                "message": f"Status transition from {current_status} to {new_status} is not recommended",
                "session": session,
                "agentGuidance": {
                    "recommendedAction": _get_recommended_action(current_status),
                    "validTransitions": _get_valid_transitions(current_status)
                }
            }
        
        # Enhanced status update with agent metadata
        previous_status = session.get("status")
        session.update({
            "status": new_status,
            "updatedAt": datetime.utcnow().isoformat(),
            "statusHistory": session.get("statusHistory", []) + [{
                "previousStatus": previous_status,
                "newStatus": new_status,
                "timestamp": datetime.utcnow().isoformat(),
                "transitionReason": payload.get("reason", "manual_update")
            }]
        })
        
        # Handle status-specific actions
        await _handle_status_specific_actions(session, status, payload)
        
        # Store updated session
        await redis.set(f"performance:session:{session_id}", session, ex=3600 * 24)
        
        # Generate agent guidance for new status
        agent_guidance = _generate_status_guidance(status, session)
        
        return {
            "message": f"Performance status updated to {new_status} with enhanced agent guidance",
            "session": session,
            "agentGuidance": agent_guidance,
            "statusTransition": {
                "from": previous_status,
                "to": new_status,
                "valid": True,
                "timestamp": session["updatedAt"]
            }
        }
    
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error updating status: {str(error)}")

def _is_valid_status_transition(current_status: str, new_status: str) -> bool:
    """Validate status transitions for agent clarity"""
    valid_transitions = {
        "initializing": ["ready", "error"],
        "ready": ["playing", "error"],
        "playing": ["paused", "completed", "error"],
        "paused": ["playing", "completed", "error"],
        "completed": ["ready", "error"],  # Allow restart
        "error": ["initializing", "ready"],  # Allow recovery
        "warning": ["ready", "playing", "paused", "error"]
    }
    
    if not current_status:
        return True  # Allow initial status
    
    return new_status in valid_transitions.get(current_status, [])

def _get_valid_transitions(current_status: str) -> list:
    """Get valid status transitions for agent guidance"""
    transitions = {
        "initializing": ["ready", "error"],
        "ready": ["playing", "error"],
        "playing": ["paused", "completed", "error"],
        "paused": ["playing", "completed", "error"],
        "completed": ["ready", "error"],
        "error": ["initializing", "ready"],
        "warning": ["ready", "playing", "paused", "error"]
    }
    
    return transitions.get(current_status, [])

def _get_recommended_action(current_status: str) -> str:
    """Get recommended action for current status"""
    recommendations = {
        "initializing": "Wait for initialization to complete or check for errors",
        "ready": "Start performance by setting status to 'playing'",
        "playing": "Continue performance or pause if needed",
        "paused": "Resume performance or mark as completed",
        "completed": "Review performance or start new session",
        "error": "Check error details and reinitialize if needed",
        "warning": "Address warning condition and continue"
    }
    
    return recommendations.get(current_status, "Monitor status and take appropriate action")

async def _handle_status_specific_actions(session: dict, status: PerformanceStatus, payload: dict):
    """Handle specific actions based on status change"""
    session_id = session["sessionId"]
    
    if status == PerformanceStatus.PLAYING:
        # Record play start time
        session["playStartTime"] = datetime.utcnow().isoformat()
        session["playCount"] = session.get("playCount", 0) + 1
        
        # Log play event
        await redis.set(
            f"performance:event:{session_id}:play:{int(datetime.utcnow().timestamp())}",
            {
                "sessionId": session_id,
                "event": "play_started",
                "currentSection": session.get("currentSection"),
                "currentSegment": session.get("currentSegmentId"),
                "playCount": session["playCount"],
                "timestamp": datetime.utcnow().isoformat()
            },
            ex=3600 * 24 * 7  # 7 days TTL
        )
    
    elif status == PerformanceStatus.PAUSED:
        # Record pause time and duration
        if "playStartTime" in session:
            play_start = datetime.fromisoformat(session["playStartTime"])
            duration = (datetime.utcnow() - play_start).total_seconds()
            session["lastPlayDuration"] = duration
            session["totalPlayTime"] = session.get("totalPlayTime", 0) + duration
    
    elif status == PerformanceStatus.COMPLETED:
        # Record completion metrics
        session["completedAt"] = datetime.utcnow().isoformat()
        
        # Calculate performance metrics
        total_time = session.get("totalPlayTime", 0)
        play_count = session.get("playCount", 0)
        
        session["performanceMetrics"] = {
            "totalPlayTime": total_time,
            "playCount": play_count,
            "averageSessionTime": total_time / max(play_count, 1),
            "sectionsVisited": len(set(h.get("newSection", "") for h in session.get("statusHistory", []))),
            "completionTimestamp": session["completedAt"]
        }
        
        # Log completion event
        await redis.set(
            f"performance:event:{session_id}:completed:{int(datetime.utcnow().timestamp())}",
            {
                "sessionId": session_id,
                "event": "performance_completed",
                "metrics": session["performanceMetrics"],
                "timestamp": datetime.utcnow().isoformat()
            },
            ex=3600 * 24 * 30  # 30 days TTL for completed performances
        )
    
    elif status == PerformanceStatus.ERROR:
        # Record error details
        error_details = payload.get("errorDetails", "Unknown error")
        session["errorDetails"] = error_details
        session["errorTimestamp"] = datetime.utcnow().isoformat()
        
        # Log error event
        await redis.set(
            f"performance:event:{session_id}:error:{int(datetime.utcnow().timestamp())}",
            {
                "sessionId": session_id,
                "event": "error_occurred",
                "errorDetails": error_details,
                "currentSection": session.get("currentSection"),
                "currentSegment": session.get("currentSegmentId"),
                "timestamp": datetime.utcnow().isoformat()
            },
            ex=3600 * 24 * 7  # 7 days TTL
        )

def _generate_status_guidance(status: PerformanceStatus, session: dict) -> dict:
    """Generate agent-specific guidance based on status"""
    guidance = {
        "currentFocus": "",
        "nextActions": [],
        "agentInstructions": "",
        "estimatedDuration": None,
        "contextualHints": []
    }
    
    if status == PerformanceStatus.INITIALIZING:
        guidance.update({
            "currentFocus": "System initialization and content analysis",
            "nextActions": ["Wait for narrative structure analysis", "Prepare for performance mode"],
            "agentInstructions": "Stand by for initialization completion. Review session settings if needed.",
            "contextualHints": ["Initialization typically takes 5-15 seconds", "Check narrative content is accessible"]
        })
    
    elif status == PerformanceStatus.READY:
        guidance.update({
            "currentFocus": "Ready to begin performance",
            "nextActions": ["Start performance", "Review section content", "Adjust settings if needed"],
            "agentInstructions": "Performance is ready to begin. Review current section and agent cues before starting.",
            "contextualHints": [
                f"Current section: {session.get('currentSection', 'unknown')}",
                f"Total segments: {session.get('narrativeStructure', {}).get('total_segments', 0)}",
                f"Agent cues available: {len(session.get('narrativeStructure', {}).get('agent_cues', []))}"
            ]
        })
    
    elif status == PerformanceStatus.PLAYING:
        current_section = session.get("currentSection", "unknown")
        play_count = session.get("playCount", 0)
        
        guidance.update({
            "currentFocus": f"Active performance in {current_section} section",
            "nextActions": ["Continue performance", "Navigate to next section", "Pause if needed"],
            "agentInstructions": f"Performance active. Follow {current_section} section guidance and respond to agent cues.",
            "contextualHints": [
                f"Play session #{play_count}",
                f"Current section emphasis: {current_section}",
                "Monitor for glyphic moments and transitions"
            ]
        })
    
    elif status == PerformanceStatus.PAUSED:
        pause_duration = session.get("lastPlayDuration")
        guidance.update({
            "currentFocus": "Performance paused",
            "nextActions": ["Resume performance", "Change section", "Complete session"],
            "agentInstructions": "Performance paused. Ready to resume or transition to different section.",
            "contextualHints": [
                f"Paused at: {session.get('currentSection', 'unknown')} section",
                f"Last play duration: {pause_duration:.1f}s" if pause_duration else "Duration not recorded"
            ]
        })
    
    elif status == PerformanceStatus.COMPLETED:
        metrics = session.get("performanceMetrics", {})
        guidance.update({
            "currentFocus": "Performance completed successfully",
            "nextActions": ["Review performance", "Start new session", "Export results"],
            "agentInstructions": "Performance completed. Review metrics and consider starting new session if needed.",
            "contextualHints": [
                f"Total play time: {metrics.get('totalPlayTime', 0):.1f}s",
                f"Play sessions: {metrics.get('playCount', 0)}",
                f"Sections visited: {metrics.get('sectionsVisited', 0)}"
            ]
        })
    
    elif status == PerformanceStatus.ERROR:
        error_details = session.get("errorDetails", "Unknown error")
        guidance.update({
            "currentFocus": "Error state - requires attention",
            "nextActions": ["Check error details", "Reinitialize session", "Contact support"],
            "agentInstructions": "Error occurred. Review error details and take corrective action.",
            "contextualHints": [
                f"Error: {error_details}",
                "Consider reinitializing or checking narrative content"
            ]
        })
    
    return guidance
