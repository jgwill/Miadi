"""
A2A Test Endpoint
Simple isolated test for agent-to-agent communication
Provides Python parity with app/api/a2a-test/route.ts
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime
import uuid
import asyncio

router = APIRouter()

# Simple in-memory message store for testing
# In production, use Redis for persistence
message_store: Dict[str, List[Dict[str, Any]]] = {}
trace_log: List[Dict[str, Any]] = []


def generate_trace_id() -> str:
    """Generate unique trace ID for A2A flow."""
    return f"a2a-{uuid.uuid4()}"


async def simulate_agent_execution(agent_id: str, task: str, context: Optional[Dict] = None) -> Dict[str, Any]:
    """Simulate agent execution (placeholder for real agent integration)."""
    # Simulate thinking time
    await asyncio.sleep(0.3)
    
    return {
        "agentId": agent_id,
        "executionTime": 300,
        "output": f"Agent {agent_id} processed: \"{task}\"",
        "context": context,
        "timestamp": datetime.utcnow().isoformat()
    }


async def send_message(from_agent: str, to_agent: str, msg_type: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    """Send message between agents."""
    message = {
        "id": str(uuid.uuid4()),
        "from": from_agent,
        "to": to_agent,
        "type": msg_type,
        "payload": payload,
        "timestamp": datetime.utcnow().isoformat(),
        "read": False
    }
    
    if to_agent not in message_store:
        message_store[to_agent] = []
    
    message_store[to_agent].append(message)
    return message


async def get_messages(agent_id: str) -> List[Dict[str, Any]]:
    """Get messages for an agent."""
    return message_store.get(agent_id, [])


async def mark_message_as_read(message_id: str) -> bool:
    """Mark a message as read."""
    for agent_messages in message_store.values():
        for msg in agent_messages:
            if msg["id"] == message_id:
                msg["read"] = True
                return True
    return False


def log_trace(trace_id: str, event_type: str, data: Dict[str, Any]):
    """Log trace event."""
    trace_log.append({
        "traceId": trace_id,
        "eventType": event_type,
        "data": data,
        "timestamp": datetime.utcnow().isoformat()
    })


@router.get("")
async def a2a_info():
    """
    GET /api/a2a-test
    Returns status and examples
    """
    return {
        "status": "ready",
        "message": "A2A Test Endpoint",
        "endpoints": {
            "POST": {
                "description": "Run full A2A flow: Agent A → Message → Agent B",
                "example": "curl -X POST http://localhost:8000/api/a2a-test"
            }
        },
        "trace": {
            "note": "All A2A interactions logged with traceId prefix"
        }
    }


@router.post("")
async def run_a2a_test():
    """
    POST /api/a2a-test
    Runs the full A2A flow:
    1. Agent A executes a task
    2. Agent A sends message to Agent B
    3. Agent B receives and processes message
    4. Both log to shared trace
    """
    try:
        # Generate unique trace ID for this A2A flow
        trace_id = generate_trace_id()
        
        # Initialize trace
        log_trace(trace_id, "initialize", {"initiator": "system"})
        
        # Step 1: Agent A executes a task
        agent_a_id = "agent-alpha"
        task_for_a = "Analyze this narrative beat and extract key tensions"
        
        log_trace(trace_id, "agent_start", {"agentId": agent_a_id, "task": task_for_a})
        
        result_a = await simulate_agent_execution(agent_a_id, task_for_a, {
            "phase": "yellow",
            "narrative": "Initial inquiry phase"
        })
        
        log_trace(trace_id, "agent_complete", {"agentId": agent_a_id, "result": result_a["output"]})
        
        # Step 2: Agent A sends message to Agent B
        agent_b_id = "agent-beta"
        message_payload = {
            "analysisResult": result_a["output"],
            "tensionsFound": [
                "Desire for clarity vs current confusion",
                "Vision for system vs current limitations"
            ],
            "recommendation": "Proceed to reflection phase"
        }
        
        message = await send_message(agent_a_id, agent_b_id, "analysis_complete", message_payload)
        
        log_trace(trace_id, "message_send", {
            "from": agent_a_id,
            "to": agent_b_id,
            "type": "analysis_complete"
        })
        
        # Step 3: Agent B retrieves messages
        messages = await get_messages(agent_b_id)
        
        if not messages:
            raise HTTPException(status_code=500, detail="Agent B has no messages!")
        
        received_message = messages[0]
        log_trace(trace_id, "message_receive", {
            "agentId": agent_b_id,
            "messageId": received_message["id"],
            "type": received_message["type"]
        })
        
        # Step 4: Agent B executes based on received message
        task_for_b = f"Validate and reflect on tensions: {', '.join(message_payload['tensionsFound'])}"
        
        log_trace(trace_id, "agent_start", {"agentId": agent_b_id, "task": task_for_b})
        
        result_b = await simulate_agent_execution(agent_b_id, task_for_b, {
            "phase": "violet",
            "priorAnalysis": message_payload
        })
        
        log_trace(trace_id, "agent_complete", {"agentId": agent_b_id, "result": result_b["output"]})
        
        # Mark message as read
        await mark_message_as_read(received_message["id"])
        
        # Trace complete
        log_trace(trace_id, "complete", {
            "status": "success",
            "agentAResult": result_a["output"],
            "agentBResult": result_b["output"]
        })
        
        # Return flow summary
        return {
            "success": True,
            "traceId": trace_id,
            "flow": [
                {
                    "step": 1,
                    "actor": agent_a_id,
                    "action": "execute",
                    "task": task_for_a,
                    "result": result_a["output"]
                },
                {
                    "step": 2,
                    "actor": agent_a_id,
                    "action": "send_message",
                    "recipient": agent_b_id,
                    "messageType": "analysis_complete",
                    "payloadSize": len(str(message_payload))
                },
                {
                    "step": 3,
                    "actor": agent_b_id,
                    "action": "receive_message",
                    "messageId": received_message["id"],
                    "messageType": received_message["type"]
                },
                {
                    "step": 4,
                    "actor": agent_b_id,
                    "action": "execute",
                    "task": task_for_b,
                    "result": result_b["output"]
                }
            ],
            "tracePrefix": f"a2a.{trace_id}.*",
            "nextStep": "Integrate with AgentExecutor for real agent execution"
        }
    
    except HTTPException:
        raise
    except Exception as e:
        log_trace("a2a-error", "error", {"error": str(e)})
        
        raise HTTPException(
            status_code=500,
            detail={
                "success": False,
                "error": str(e)
            }
        )
