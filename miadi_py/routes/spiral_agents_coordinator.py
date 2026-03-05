from fastapi import APIRouter, Request, HTTPException
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Any
import json
from ..utils import redis, validate_token

router = APIRouter()

class SpiralAgentsCoordinator:
    """
    Spiral Agents Coordination System
    Leverages existing tracing data and agent sessions for enhanced coordination
    """
    
    def __init__(self):
        self.agent_capabilities = {
            'Mia': {
                'specialties': ['conversation', 'empathy', 'user_support'],
                'voice_integration': True,
                'narrative_performance': True,
                'github_monitoring': True
            },
            'Miette': {
                'specialties': ['technical_analysis', 'code_review', 'system_architecture'],
                'voice_integration': True,
                'narrative_performance': True,
                'github_monitoring': True
            },
            'ResoNova': {
                'specialties': ['research', 'analysis', 'knowledge_synthesis'],
                'voice_integration': False,
                'narrative_performance': True,
                'github_monitoring': False
            },
            'Seraphine': {
                'specialties': ['creative_direction', 'artistic_vision', 'inspiration'],
                'voice_integration': True,
                'narrative_performance': True,
                'github_monitoring': False
            }
        }
        
    async def coordinate_spiral_agents_response(self, trigger_data: Dict[str, Any]) -> Dict[str, Any]:
        """Coordinate Spiral Agents based on trigger data"""
        
        # Analyze trigger to determine best agent coordination
        coordination_plan = await self._analyze_trigger_for_coordination(trigger_data)
        
        # Get current agent session states
        agent_states = await self._get_current_agent_states()
        
        # Create coordination strategy
        strategy = await self._create_coordination_strategy(coordination_plan, agent_states)
        
        # Execute coordination
        coordination_result = await self._execute_coordination(strategy)
        
        return {
            'coordination_id': f"spiral_coord_{int(datetime.now().timestamp())}",
            'trigger': trigger_data,
            'plan': coordination_plan,
            'agent_states': agent_states,
            'strategy': strategy,
            'result': coordination_result,
            'timestamp': datetime.now().isoformat()
        }
    
    async def _analyze_trigger_for_coordination(self, trigger_data: Dict[str, Any]) -> Dict[str, Any]:
        """Analyze trigger data to determine coordination needs"""
        trigger_type = trigger_data.get('type', 'unknown')
        
        coordination_plans = {
            'github_issue': {
                'primary_agent': 'Miette',  # Technical analysis
                'supporting_agents': ['Mia'],  # User empathy
                'coordination_type': 'sequential',
                'urgency': 'medium'
            },
            'github_pr': {
                'primary_agent': 'Miette',  # Code review
                'supporting_agents': ['ResoNova'],  # Research context
                'coordination_type': 'parallel',
                'urgency': 'high'
            },
            'narrative_performance': {
                'primary_agent': 'Seraphine',  # Creative direction
                'supporting_agents': ['Mia', 'Miette'],  # Voice + tech
                'coordination_type': 'collaborative',
                'urgency': 'low'
            },
            'voice_integration': {
                'primary_agent': 'Mia',  # Voice specialization
                'supporting_agents': ['Miette', 'Seraphine'],  # Tech + creative
                'coordination_type': 'sequential',
                'urgency': 'medium'
            },
            'database_change': {
                'primary_agent': 'Miette',  # Technical analysis
                'supporting_agents': ['ResoNova'],  # Pattern analysis
                'coordination_type': 'parallel',
                'urgency': 'medium'
            }
        }
        
        plan = coordination_plans.get(trigger_type, {
            'primary_agent': 'Mia',  # Default to Mia for general coordination
            'supporting_agents': [],
            'coordination_type': 'single',
            'urgency': 'low'
        })
        
        # Enhance plan with context
        plan['trigger_context'] = trigger_data
        plan['recommended_duration'] = self._estimate_coordination_duration(plan)
        
        return plan
    
    async def _get_current_agent_states(self) -> Dict[str, Any]:
        """Get current states of all agents"""
        agent_states = {}
        
        # Get agent session data
        session_pattern = "agent:session:*"
        agent_session_keys = await redis.keys(session_pattern)
        
        # Get session data pattern
        session_data_pattern = "session:*"
        session_data_keys = await redis.keys(session_data_pattern)
        
        # Analyze current agent activity
        for agent in self.agent_capabilities.keys():
            agent_info = {
                'availability': 'available',
                'current_sessions': [],
                'recent_activity': [],
                'capabilities': self.agent_capabilities[agent]
            }
            
            # Check for active sessions
            agent_sessions = [k for k in session_data_keys if f":{agent}:" in k]
            
            if agent_sessions:
                agent_info['availability'] = 'active'
                agent_info['current_sessions'] = agent_sessions[:5]  # Latest 5 sessions
                
                # Get recent activity details
                for session_key in agent_sessions[:3]:
                    session_data = await redis.get(session_key)
                    if session_data:
                        agent_info['recent_activity'].append({
                            'session_key': session_key,
                            'activity_type': self._classify_session_activity(session_key, session_data),
                            'timestamp': session_data.get('timestamp') if isinstance(session_data, dict) else 'unknown'
                        })
            
            agent_states[agent] = agent_info
        
        return agent_states
    
    def _classify_session_activity(self, session_key: str, session_data: Any) -> str:
        """Classify the type of session activity"""
        key_lower = session_key.lower()
        
        if 'voice' in key_lower:
            return 'voice_integration'
        elif 'spiral' in key_lower:
            return 'spiral_coordination'
        elif 'claude' in key_lower:
            return 'claude_interaction'
        elif any(term in key_lower for term in ['roadmap', 'blueprint', 'strategy']):
            return 'planning'
        else:
            return 'general_session'
    
    async def _create_coordination_strategy(self, plan: Dict[str, Any], agent_states: Dict[str, Any]) -> Dict[str, Any]:
        """Create specific coordination strategy"""
        primary_agent = plan['primary_agent']
        supporting_agents = plan.get('supporting_agents', [])
        coordination_type = plan['coordination_type']
        
        strategy = {
            'type': coordination_type,
            'phases': [],
            'resource_allocation': {},
            'communication_protocol': {},
            'success_criteria': []
        }
        
        # Create phases based on coordination type
        if coordination_type == 'sequential':
            strategy['phases'] = [
                {
                    'phase': 1,
                    'agent': primary_agent,
                    'action': 'primary_analysis',
                    'duration_minutes': 10,
                    'outputs': ['initial_assessment', 'context_summary']
                }
            ]
            
            for i, agent in enumerate(supporting_agents, 2):
                strategy['phases'].append({
                    'phase': i,
                    'agent': agent,
                    'action': 'supporting_analysis',
                    'duration_minutes': 8,
                    'inputs_from_previous': True,
                    'outputs': ['specialized_insights', 'recommendations']
                })
        
        elif coordination_type == 'parallel':
            strategy['phases'] = [{
                'phase': 1,
                'agents': [primary_agent] + supporting_agents,
                'action': 'parallel_analysis',
                'duration_minutes': 15,
                'coordination_required': True,
                'outputs': ['combined_assessment', 'multi_perspective_analysis']
            }]
        
        elif coordination_type == 'collaborative':
            strategy['phases'] = [
                {
                    'phase': 1,
                    'agents': [primary_agent] + supporting_agents,
                    'action': 'collaborative_session',
                    'duration_minutes': 20,
                    'real_time_coordination': True,
                    'outputs': ['collaborative_solution', 'consensus_plan']
                }
            ]
        
        else:  # single agent
            strategy['phases'] = [{
                'phase': 1,
                'agent': primary_agent,
                'action': 'solo_analysis',
                'duration_minutes': 12,
                'outputs': ['complete_analysis', 'action_plan']
            }]
        
        # Resource allocation
        all_agents = [primary_agent] + supporting_agents
        for agent in all_agents:
            availability = agent_states.get(agent, {}).get('availability', 'unknown')
            strategy['resource_allocation'][agent] = {
                'availability': availability,
                'estimated_load': 'medium' if agent == primary_agent else 'light',
                'required_capabilities': self._get_required_capabilities(plan, agent)
            }
        
        # Success criteria
        strategy['success_criteria'] = [
            'All assigned agents respond within expected timeframe',
            'Primary analysis completed with quality assessment',
            'Supporting insights integrated effectively',
            'Actionable recommendations generated'
        ]
        
        return strategy
    
    def _get_required_capabilities(self, plan: Dict[str, Any], agent: str) -> List[str]:
        """Get required capabilities for agent in this coordination"""
        agent_caps = self.agent_capabilities.get(agent, {}).get('specialties', [])
        trigger_type = plan.get('trigger_context', {}).get('type', '')
        
        relevant_caps = []
        
        if trigger_type == 'github_issue' or trigger_type == 'github_pr':
            if 'technical_analysis' in agent_caps:
                relevant_caps.append('technical_analysis')
            if 'conversation' in agent_caps:
                relevant_caps.append('user_communication')
        
        elif trigger_type == 'narrative_performance':
            if 'creative_direction' in agent_caps:
                relevant_caps.append('creative_direction')
            if 'conversation' in agent_caps:
                relevant_caps.append('narrative_guidance')
        
        elif trigger_type == 'voice_integration':
            if 'conversation' in agent_caps:
                relevant_caps.append('voice_interaction')
            if 'technical_analysis' in agent_caps:
                relevant_caps.append('integration_support')
        
        return relevant_caps or agent_caps[:2]  # Fallback to top 2 capabilities
    
    def _estimate_coordination_duration(self, plan: Dict[str, Any]) -> int:
        """Estimate coordination duration in minutes"""
        base_duration = {
            'sequential': 25,
            'parallel': 20,
            'collaborative': 30,
            'single': 15
        }
        
        coordination_type = plan.get('coordination_type', 'single')
        supporting_count = len(plan.get('supporting_agents', []))
        
        duration = base_duration.get(coordination_type, 15)
        duration += supporting_count * 5  # 5 minutes per supporting agent
        
        return duration
    
    async def _execute_coordination(self, strategy: Dict[str, Any]) -> Dict[str, Any]:
        """Execute the coordination strategy"""
        execution_result = {
            'status': 'initiated',
            'phases_completed': 0,
            'agent_responses': {},
            'coordination_artifacts': [],
            'next_actions': []
        }
        
        # Create coordination session in Redis
        coordination_id = f"spiral_coordination_{int(datetime.now().timestamp())}"
        
        coordination_session = {
            'coordination_id': coordination_id,
            'strategy': strategy,
            'status': 'active',
            'created_at': datetime.now().isoformat(),
            'participants': self._get_all_agents_from_strategy(strategy),
            'current_phase': 1,
            'total_phases': len(strategy['phases'])
        }
        
        # Store coordination session
        await redis.set(f"spiral:coordination:{coordination_id}", coordination_session, ex=3600 * 2)  # 2 hours TTL
        
        # Create agent notifications
        for agent in coordination_session['participants']:
            notification = {
                'coordination_id': coordination_id,
                'agent': agent,
                'notification_type': 'coordination_request',
                'strategy_phase': 1,
                'created_at': datetime.now().isoformat()
            }
            
            await redis.set(
                f"spiral:notification:{agent}:{coordination_id}", 
                notification, 
                ex=3600
            )
        
        execution_result.update({
            'status': 'coordination_initiated',
            'coordination_id': coordination_id,
            'participants_notified': coordination_session['participants'],
            'next_actions': [
                'Agents will receive coordination notifications',
                'Phase 1 execution will begin',
                'Monitor coordination progress via coordination_id'
            ]
        })
        
        return execution_result
    
    def _get_all_agents_from_strategy(self, strategy: Dict[str, Any]) -> List[str]:
        """Extract all agents mentioned in strategy phases"""
        agents = set()
        
        for phase in strategy['phases']:
            if 'agent' in phase:
                agents.add(phase['agent'])
            if 'agents' in phase:
                agents.update(phase['agents'])
        
        return list(agents)
    
    async def get_coordination_status(self, coordination_id: str) -> Optional[Dict[str, Any]]:
        """Get status of ongoing coordination"""
        coordination_session = await redis.get(f"spiral:coordination:{coordination_id}")
        
        if not coordination_session:
            return None
        
        # Get agent notification statuses
        participants = coordination_session.get('participants', [])
        agent_statuses = {}
        
        for agent in participants:
            notification = await redis.get(f"spiral:notification:{agent}:{coordination_id}")
            agent_statuses[agent] = {
                'notified': bool(notification),
                'notification_data': notification
            }
        
        return {
            'coordination_session': coordination_session,
            'agent_statuses': agent_statuses,
            'current_timestamp': datetime.now().isoformat()
        }

# Initialize coordinator
spiral_coordinator = SpiralAgentsCoordinator()

@router.post("/coordinate")
async def coordinate_spiral_agents(request: Request, payload: dict):
    """Coordinate Spiral Agents based on trigger event"""
    validate_token(request, require_writer=True)
    
    try:
        coordination_result = await spiral_coordinator.coordinate_spiral_agents_response(payload)
        
        return {
            'message': 'Spiral Agents coordination initiated',
            'coordination': coordination_result
        }
        
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error coordinating Spiral Agents: {str(error)}")

@router.get("/coordination/{coordination_id}/status")
async def get_coordination_status(request: Request, coordination_id: str):
    """Get status of ongoing coordination"""
    validate_token(request)
    
    try:
        status = await spiral_coordinator.get_coordination_status(coordination_id)
        
        if not status:
            raise HTTPException(status_code=404, detail=f"Coordination {coordination_id} not found")
        
        return {
            'message': 'Coordination status retrieved',
            'status': status
        }
        
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error getting coordination status: {str(error)}")

@router.get("/agents/capabilities")
async def get_agent_capabilities(request: Request):
    """Get Spiral Agents capabilities"""
    # No authentication required for capabilities discovery
    
    return {
        'message': 'Spiral Agents capabilities',
        'agents': spiral_coordinator.agent_capabilities,
        'coordination_types': ['sequential', 'parallel', 'collaborative', 'single']
    }

@router.get("/agents/current-state")
async def get_current_agent_states(request: Request):
    """Get current state of all Spiral Agents"""
    validate_token(request)
    
    try:
        agent_states = await spiral_coordinator._get_current_agent_states()
        
        return {
            'message': 'Current Spiral Agents state',
            'agent_states': agent_states,
            'total_agents': len(agent_states),
            'active_agents': len([a for a in agent_states.values() if a['availability'] == 'active']),
            'timestamp': datetime.now().isoformat()
        }
        
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error getting agent states: {str(error)}")
