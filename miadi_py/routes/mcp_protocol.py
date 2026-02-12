from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import JSONResponse
from datetime import datetime
from typing import Dict, List, Optional, Any
from ..utils import redis, validate_token

router = APIRouter()

class MCPProtocolHandler:
    """Model Context Protocol (MCP) implementation for enhanced agent communication"""
    
    def __init__(self):
        self.protocol_version = "1.0"
        self.supported_capabilities = [
            "context_management",
            "session_persistence", 
            "narrative_performance",
            "github_integration",
            "memory_management",
            "agent_coordination"
        ]
    
    async def create_context(self, context_data: Dict[str, Any]) -> Dict[str, Any]:
        """Create a new MCP context for agent interaction"""
        context_id = f"mcp_context_{int(datetime.now().timestamp() * 1000)}"
        
        context = {
            "contextId": context_id,
            "protocolVersion": self.protocol_version,
            "createdAt": datetime.utcnow().isoformat(),
            "capabilities": self.supported_capabilities,
            "metadata": context_data.get("metadata", {}),
            "agentInfo": context_data.get("agentInfo", {}),
            "sessionData": context_data.get("sessionData", {}),
            "status": "active"
        }
        
        # Store context with TTL
        await redis.set(f"mcp:context:{context_id}", context, ex=3600 * 24)  # 24 hours
        
        return context
    
    async def get_context(self, context_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve MCP context"""
        context = await redis.get(f"mcp:context:{context_id}")
        return context
    
    async def update_context(self, context_id: str, updates: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Update MCP context"""
        context = await self.get_context(context_id)
        if not context:
            return None
        
        # Update fields
        context.update(updates)
        context["updatedAt"] = datetime.utcnow().isoformat()
        
        # Store updated context
        await redis.set(f"mcp:context:{context_id}", context, ex=3600 * 24)
        
        return context
    
    async def exchange_messages(self, context_id: str, message: Dict[str, Any]) -> Dict[str, Any]:
        """Handle MCP message exchange"""
        context = await self.get_context(context_id)
        if not context:
            raise ValueError(f"Context {context_id} not found")
        
        # Process message based on type
        message_type = message.get("type", "unknown")
        
        if message_type == "capability_request":
            return await self._handle_capability_request(context, message)
        elif message_type == "context_update":
            return await self._handle_context_update(context, message)
        elif message_type == "session_sync":
            return await self._handle_session_sync(context, message)
        elif message_type == "narrative_coordination":
            return await self._handle_narrative_coordination(context, message)
        else:
            return {
                "type": "error",
                "error": f"Unknown message type: {message_type}",
                "timestamp": datetime.utcnow().isoformat()
            }
    
    async def _handle_capability_request(self, context: Dict, message: Dict) -> Dict:
        """Handle capability discovery request"""
        requested_capabilities = message.get("requestedCapabilities", [])
        
        # Check which capabilities we support
        supported = []
        unsupported = []
        
        for capability in requested_capabilities:
            if capability in self.supported_capabilities:
                supported.append(capability)
            else:
                unsupported.append(capability)
        
        return {
            "type": "capability_response",
            "contextId": context["contextId"],
            "supportedCapabilities": supported,
            "unsupportedCapabilities": unsupported,
            "allCapabilities": self.supported_capabilities,
            "timestamp": datetime.utcnow().isoformat()
        }
    
    async def _handle_context_update(self, context: Dict, message: Dict) -> Dict:
        """Handle context update message"""
        updates = message.get("updates", {})
        
        # Update context
        updated_context = await self.update_context(context["contextId"], updates)
        
        return {
            "type": "context_updated",
            "contextId": context["contextId"],
            "updates": updates,
            "timestamp": datetime.utcnow().isoformat()
        }
    
    async def _handle_session_sync(self, context: Dict, message: Dict) -> Dict:
        """Handle session synchronization"""
        session_id = message.get("sessionId")
        sync_type = message.get("syncType", "full")
        
        if not session_id:
            return {
                "type": "error",
                "error": "Missing sessionId for sync",
                "timestamp": datetime.utcnow().isoformat()
            }
        
        # Get session data from various sources
        session_data = {}
        
        # Try narrative performance session
        perf_session = await redis.get(f"performance:session:{session_id}")
        if perf_session:
            session_data["narrativePerformance"] = perf_session
        
        # Try agent session
        agent_session = await redis.get(f"session:{session_id}")
        if agent_session:
            session_data["agentSession"] = agent_session
        
        return {
            "type": "session_sync_response",
            "contextId": context["contextId"],
            "sessionId": session_id,
            "syncType": sync_type,
            "sessionData": session_data,
            "timestamp": datetime.utcnow().isoformat()
        }
    
    async def _handle_narrative_coordination(self, context: Dict, message: Dict) -> Dict:
        """Handle narrative performance coordination"""
        action = message.get("action")
        session_id = message.get("sessionId")
        
        if action == "get_narrative_state":
            # Get current narrative performance state
            perf_session = await redis.get(f"performance:session:{session_id}")
            
            return {
                "type": "narrative_state_response",
                "contextId": context["contextId"],
                "sessionId": session_id,
                "narrativeState": perf_session,
                "timestamp": datetime.utcnow().isoformat()
            }
        
        elif action == "coordinate_transition":
            # Coordinate section transition with other agents
            target_section = message.get("targetSection")
            
            # Store coordination request
            coord_key = f"mcp:coordination:{session_id}:{int(datetime.now().timestamp())}"
            coordination_data = {
                "action": "transition_request",
                "targetSection": target_section,
                "requestedBy": context.get("agentInfo", {}).get("agentId"),
                "timestamp": datetime.utcnow().isoformat()
            }
            
            await redis.set(coord_key, coordination_data, ex=300)  # 5 minute TTL
            
            return {
                "type": "coordination_registered",
                "contextId": context["contextId"],
                "coordinationId": coord_key,
                "action": "transition_request",
                "timestamp": datetime.utcnow().isoformat()
            }
        
        else:
            return {
                "type": "error",
                "error": f"Unknown narrative coordination action: {action}",
                "timestamp": datetime.utcnow().isoformat()
            }

# Initialize MCP handler
mcp_handler = MCPProtocolHandler()

@router.post("/context")
async def create_mcp_context(request: Request, payload: dict):
    """Create new MCP context for agent communication"""
    validate_token(request, require_writer=True)
    
    try:
        context = await mcp_handler.create_context(payload)
        
        return {
            "message": "MCP context created successfully",
            "context": context,
            "protocolVersion": mcp_handler.protocol_version,
            "capabilities": mcp_handler.supported_capabilities
        }
    
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error creating MCP context: {str(error)}")

@router.get("/context/{context_id}")
async def get_mcp_context(request: Request, context_id: str):
    """Get MCP context details"""
    validate_token(request)
    
    try:
        context = await mcp_handler.get_context(context_id)
        if not context:
            raise HTTPException(status_code=404, detail=f"MCP context {context_id} not found")
        
        return {
            "context": context,
            "protocolVersion": mcp_handler.protocol_version
        }
    
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error retrieving MCP context: {str(error)}")

@router.put("/context/{context_id}")
async def update_mcp_context(request: Request, context_id: str, payload: dict):
    """Update MCP context"""
    validate_token(request, require_writer=True)
    
    try:
        updated_context = await mcp_handler.update_context(context_id, payload)
        if not updated_context:
            raise HTTPException(status_code=404, detail=f"MCP context {context_id} not found")
        
        return {
            "message": "MCP context updated successfully",
            "context": updated_context
        }
    
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error updating MCP context: {str(error)}")

@router.post("/context/{context_id}/message")
async def exchange_mcp_message(request: Request, context_id: str, payload: dict):
    """Exchange messages via MCP protocol"""
    validate_token(request, require_writer=True)
    
    try:
        response = await mcp_handler.exchange_messages(context_id, payload)
        
        return {
            "message": "MCP message processed successfully",
            "response": response,
            "protocolVersion": mcp_handler.protocol_version
        }
    
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error processing MCP message: {str(error)}")

@router.get("/capabilities")
async def get_mcp_capabilities(request: Request):
    """Get supported MCP capabilities"""
    # No authentication required for capabilities discovery
    
    return {
        "protocolVersion": mcp_handler.protocol_version,
        "capabilities": mcp_handler.supported_capabilities,
        "description": "Model Context Protocol implementation for Narrative Group Database",
        "supportedMessageTypes": [
            "capability_request",
            "context_update", 
            "session_sync",
            "narrative_coordination"
        ],
        "features": {
            "context_management": "Create and manage agent contexts",
            "session_persistence": "Maintain session state across interactions",
            "narrative_performance": "Coordinate narrative performance sessions",
            "github_integration": "GitHub webhook and event processing",
            "memory_management": "Shared memory and data structures",
            "agent_coordination": "Multi-agent coordination and communication"
        }
    }

@router.get("/protocol/info")
async def get_protocol_info(request: Request):
    """Get MCP protocol information"""
    validate_token(request)
    
    return {
        "name": "Narrative Group Database MCP Implementation",
        "version": mcp_handler.protocol_version,
        "description": "Model Context Protocol implementation for enhanced agent communication and coordination",
        "endpoints": {
            "POST /api/mcp/context": "Create new MCP context",
            "GET /api/mcp/context/{id}": "Get MCP context details",
            "PUT /api/mcp/context/{id}": "Update MCP context",
            "POST /api/mcp/context/{id}/message": "Exchange MCP messages",
            "GET /api/mcp/capabilities": "Get supported capabilities",
            "GET /api/mcp/protocol/info": "Get protocol information"
        },
        "compatibility": {
            "nodejs_implementation": True,
            "python_implementation": True,
            "semantic_agents": True,
            "narrative_performance": True,
            "github_integration": True
        }
    }
