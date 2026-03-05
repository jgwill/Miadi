from fastapi import APIRouter, Request, HTTPException, Query
from datetime import datetime
from typing import Optional, List
from ..utils import redis, validate_token

router = APIRouter()

@router.get("")
async def get_agent_events(
    request: Request,
    agentId: str = Query(...),
    eventTypes: Optional[str] = Query(None),
    limit: int = Query(50, le=100),
    since: Optional[str] = Query(None)
):
    """Get GitHub events for a specific agent with enhanced filtering"""
    validate_token(request)
    
    try:
        # Parse event types filter
        event_type_filter = []
        if eventTypes:
            event_type_filter = [t.strip() for t in eventTypes.split(',')]
        
        # Get agent's last processed timestamp
        last_processed_key = f"agent:lastProcessed:{agentId}"
        last_processed = await redis.get(last_processed_key)
        
        # Use since parameter or last processed timestamp
        since_timestamp = None
        if since:
            try:
                since_timestamp = datetime.fromisoformat(since.replace('Z', '+00:00'))
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid since timestamp format")
        elif last_processed:
            since_timestamp = datetime.fromisoformat(last_processed.replace('Z', '+00:00'))
        
        # Get events from queue
        queue_events = await redis.lrange('github:events:queue', 0, limit * 2)  # Get more to filter
        
        filtered_events = []
        for event_data in queue_events:
            if not isinstance(event_data, dict):
                continue
            
            # Filter by event type
            if event_type_filter and event_data.get('eventType') not in event_type_filter:
                continue
            
            # Filter by timestamp
            if since_timestamp:
                event_time = datetime.fromisoformat(event_data.get('timestamp', '').replace('Z', '+00:00'))
                if event_time <= since_timestamp:
                    continue
            
            # Get agent-friendly data
            agent_key = event_data.get('agentKey')
            if agent_key:
                agent_data = await redis.get(agent_key)
                if agent_data:
                    event_data['agentData'] = agent_data
                    filtered_events.append(event_data)
            
            if len(filtered_events) >= limit:
                break
        
        # Update last processed timestamp
        if filtered_events:
            latest_timestamp = max(event.get('timestamp', '') for event in filtered_events)
            await redis.set(last_processed_key, latest_timestamp, ex=3600 * 24 * 30)  # 30 days TTL
        
        return {
            'agentId': agentId,
            'events': filtered_events,
            'count': len(filtered_events),
            'lastProcessed': last_processed,
            'newEventsAvailable': len(filtered_events) > 0,
            'filters': {
                'eventTypes': event_type_filter,
                'since': since,
                'limit': limit
            },
            'agentGuidance': {
                'processingRecommendations': _generate_processing_recommendations(filtered_events),
                'eventPriorities': _calculate_event_priorities(filtered_events)
            }
        }
        
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error fetching agent events: {str(error)}")

@router.post("")
async def register_agent_subscription(request: Request, payload: dict):
    """Register agent for GitHub event notifications with enhanced preferences"""
    validate_token(request, require_writer=True)
    
    try:
        agent_id = payload.get('agentId')
        event_types = payload.get('eventTypes', [])
        
        if not agent_id:
            raise HTTPException(status_code=400, detail="Missing required field: agentId")
        
        # Enhanced subscription with agent preferences
        subscription = {
            'agentId': agent_id,
            'eventTypes': event_types,
            'preferences': {
                'maxEventsPerFetch': payload.get('maxEventsPerFetch', 50),
                'priorityEvents': payload.get('priorityEvents', []),
                'ignorePatterns': payload.get('ignorePatterns', []),
                'repositoryFilters': payload.get('repositoryFilters', []),
                'agentCapabilities': payload.get('agentCapabilities', [])
            },
            'registeredAt': datetime.utcnow().isoformat(),
            'lastActive': datetime.utcnow().isoformat(),
            'status': 'active'
        }
        
        # Store subscription
        subscription_key = f"agent:subscription:{agent_id}"
        await redis.set(subscription_key, subscription, ex=3600 * 24 * 30)  # 30 days TTL
        
        # Add to active agents list
        await redis.sadd('github:active_agents', agent_id)
        
        return {
            'message': f'Agent {agent_id} registered for GitHub events with enhanced preferences',
            'subscription': subscription,
            'agentGuidance': {
                'recommendedEventTypes': _recommend_event_types_for_agent(subscription),
                'optimizationTips': _generate_optimization_tips(subscription)
            }
        }
        
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error registering agent: {str(error)}")

@router.delete("")
async def unregister_agent_subscription(request: Request, agentId: str = Query(...)):
    """Unregister agent from GitHub event notifications"""
    validate_token(request, require_writer=True)
    
    try:
        # Remove subscription
        subscription_key = f"agent:subscription:{agentId}"
        await redis.delete(subscription_key)
        
        # Remove from active agents
        await redis.srem('github:active_agents', agentId)
        
        # Clean up last processed timestamp
        last_processed_key = f"agent:lastProcessed:{agentId}"
        await redis.delete(last_processed_key)
        
        return {
            'message': f'Agent {agentId} unregistered from GitHub events',
            'agentId': agentId,
            'cleanupCompleted': True
        }
        
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error unregistering agent: {str(error)}")

def _generate_processing_recommendations(events: List[dict]) -> List[str]:
    """Generate processing recommendations for agents based on event types"""
    recommendations = []
    
    if not events:
        return ["No new events to process"]
    
    event_types = [event.get('eventType') for event in events]
    event_counts = {}
    for event_type in event_types:
        event_counts[event_type] = event_counts.get(event_type, 0) + 1
    
    # Priority-based recommendations
    if 'issues' in event_counts:
        recommendations.append(f"Process {event_counts['issues']} issue events first - may require immediate attention")
    
    if 'pull_request' in event_counts:
        recommendations.append(f"Review {event_counts['pull_request']} pull request events for code changes")
    
    if 'push' in event_counts:
        recommendations.append(f"Analyze {event_counts['push']} push events for development activity")
    
    if 'release' in event_counts:
        recommendations.append(f"Highlight {event_counts['release']} release events for stakeholders")
    
    # General recommendations
    if len(events) > 20:
        recommendations.append("High event volume - consider batch processing")
    
    return recommendations

def _calculate_event_priorities(events: List[dict]) -> dict:
    """Calculate priority scores for different event types"""
    priorities = {
        'critical': [],
        'high': [],
        'medium': [],
        'low': []
    }
    
    for event in events:
        event_type = event.get('eventType')
        agent_data = event.get('agentData', {})
        
        # Determine priority based on event type and content
        if event_type == 'issues':
            action = agent_data.get('action')
            labels = agent_data.get('issue', {}).get('labels', [])
            
            if action == 'opened' and any('critical' in label.lower() for label in labels):
                priorities['critical'].append(event)
            elif action in ['opened', 'reopened']:
                priorities['high'].append(event)
            else:
                priorities['medium'].append(event)
        
        elif event_type == 'pull_request':
            action = agent_data.get('action')
            if action in ['opened', 'ready_for_review']:
                priorities['high'].append(event)
            else:
                priorities['medium'].append(event)
        
        elif event_type == 'push':
            priorities['medium'].append(event)
        
        elif event_type == 'release':
            priorities['high'].append(event)
        
        else:
            priorities['low'].append(event)
    
    return {
        'critical': len(priorities['critical']),
        'high': len(priorities['high']),
        'medium': len(priorities['medium']),
        'low': len(priorities['low']),
        'priorityOrder': ['critical', 'high', 'medium', 'low']
    }

def _recommend_event_types_for_agent(subscription: dict) -> List[str]:
    """Recommend event types based on agent capabilities"""
    agent_capabilities = subscription.get('preferences', {}).get('agentCapabilities', [])
    
    recommendations = []
    
    # Base recommendations
    base_events = ['issues', 'pull_request', 'push']
    recommendations.extend(base_events)
    
    # Capability-based recommendations
    if 'code_review' in agent_capabilities:
        recommendations.extend(['pull_request_review', 'pull_request_review_comment'])
    
    if 'release_management' in agent_capabilities:
        recommendations.extend(['release', 'create', 'delete'])
    
    if 'issue_triage' in agent_capabilities:
        recommendations.extend(['issues', 'issue_comment'])
    
    if 'project_management' in agent_capabilities:
        recommendations.extend(['milestone', 'project', 'project_card'])
    
    return list(set(recommendations))  # Remove duplicates

def _generate_optimization_tips(subscription: dict) -> List[str]:
    """Generate optimization tips for agent subscriptions"""
    tips = []
    
    event_types = subscription.get('eventTypes', [])
    preferences = subscription.get('preferences', {})
    
    if len(event_types) > 10:
        tips.append("Consider filtering event types to reduce noise")
    
    if not preferences.get('repositoryFilters'):
        tips.append("Add repository filters to focus on relevant projects")
    
    if preferences.get('maxEventsPerFetch', 50) > 100:
        tips.append("Lower maxEventsPerFetch for better performance")
    
    if not preferences.get('priorityEvents'):
        tips.append("Set priority events to handle urgent items first")
    
    return tips
