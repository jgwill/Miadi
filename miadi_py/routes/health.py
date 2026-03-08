from fastapi import APIRouter, Request
from datetime import datetime

router = APIRouter()

@router.get("")
async def health_check(request: Request):
    """Health check endpoint"""
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "service": "miadi-python-api",
        "version": "1.0.0"
    }
