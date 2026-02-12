"""
Chatbot API
List and register Flowise chatbots
Provides Python parity with app/api/chatbot/list/route.ts and register/route.ts
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime
from ..utils import redis

router = APIRouter()

# Redis key prefix for chatbots
REDIS_KEY_PREFIX = "chatbot:registry"
REDIS_INDEX_KEY = f"{REDIS_KEY_PREFIX}:index"


class ChatbotConfig(BaseModel):
    chatflowId: str
    namespace: str
    displayName: Optional[str] = None
    description: Optional[str] = None
    baseUrl: Optional[str] = None
    enabled: bool = True
    createdAt: Optional[str] = None
    updatedAt: Optional[str] = None


class ChatbotRegisterRequest(BaseModel):
    chatflowId: str
    namespace: str
    displayName: Optional[str] = None
    description: Optional[str] = None
    baseUrl: Optional[str] = None


@router.get("/list")
async def list_chatbots():
    """
    GET /api/chatbot/list
    List all registered Flowise chatbots
    """
    try:
        # Get all chatflow IDs from index
        chatflow_ids = await redis.smembers(REDIS_INDEX_KEY)
        
        if not chatflow_ids:
            return {
                "success": True,
                "chatbots": []
            }
        
        # Fetch all chatbot configs
        chatbots = []
        for chatflow_id in chatflow_ids:
            key = f"{REDIS_KEY_PREFIX}:{chatflow_id}"
            chatbot_data = await redis.hgetall(key)
            if chatbot_data:
                # Convert Redis hash to dict
                chatbots.append(chatbot_data)
        
        # Sort by namespace
        chatbots.sort(key=lambda x: x.get("namespace", ""))
        
        return {
            "success": True,
            "chatbots": chatbots
        }
    
    except Exception as e:
        return {
            "success": False,
            "chatbots": [],
            "error": str(e)
        }


@router.post("/register")
async def register_chatbot(request: ChatbotRegisterRequest):
    """
    POST /api/chatbot/register
    Register a new Flowise chatbot
    """
    try:
        if not request.chatflowId or not request.namespace:
            raise HTTPException(
                status_code=400,
                detail="Missing required fields: chatflowId, namespace"
            )
        
        now = datetime.utcnow().isoformat()
        
        # Build chatbot config
        chatbot_data = {
            "chatflowId": request.chatflowId,
            "namespace": request.namespace,
            "displayName": request.displayName or request.namespace,
            "description": request.description or "",
            "baseUrl": request.baseUrl or "",
            "enabled": "true",
            "createdAt": now,
            "updatedAt": now
        }
        
        # Store chatbot config
        key = f"{REDIS_KEY_PREFIX}:{request.chatflowId}"
        await redis.hset(key, mapping=chatbot_data)
        
        # Add to index
        await redis.sadd(REDIS_INDEX_KEY, request.chatflowId)
        
        return {
            "success": True,
            "chatbot": chatbot_data,
            "message": "Chatbot registered successfully"
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to register chatbot: {str(e)}"
        )


@router.get("/{chatflow_id}")
async def get_chatbot(chatflow_id: str):
    """
    GET /api/chatbot/{chatflow_id}
    Get a specific chatbot by ID
    """
    try:
        key = f"{REDIS_KEY_PREFIX}:{chatflow_id}"
        chatbot_data = await redis.hgetall(key)
        
        if not chatbot_data:
            raise HTTPException(
                status_code=404,
                detail={"error": "Chatbot not found", "chatflowId": chatflow_id}
            )
        
        return {
            "success": True,
            "chatbot": chatbot_data
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get chatbot: {str(e)}"
        )


@router.delete("/{chatflow_id}")
async def delete_chatbot(chatflow_id: str):
    """
    DELETE /api/chatbot/{chatflow_id}
    Delete a chatbot registration
    """
    try:
        key = f"{REDIS_KEY_PREFIX}:{chatflow_id}"
        
        # Check if exists
        exists = await redis.exists(key)
        
        if not exists:
            raise HTTPException(
                status_code=404,
                detail={"error": "Chatbot not found", "chatflowId": chatflow_id}
            )
        
        # Delete chatbot
        await redis.delete(key)
        
        # Remove from index
        await redis.srem(REDIS_INDEX_KEY, chatflow_id)
        
        return {
            "success": True,
            "message": "Chatbot deleted successfully",
            "chatflowId": chatflow_id
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to delete chatbot: {str(e)}"
        )
