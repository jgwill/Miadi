from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from pathlib import Path
import os
import json
import httpx

from ..utils import validate_token

router = APIRouter()

CONFIG_PATH = Path(__file__).resolve().parents[2] / "lib" / "config" / "models.json"


def _load_models():
    if CONFIG_PATH.exists():
        data = json.loads(CONFIG_PATH.read_text())
        return [m for m in data.get("models", []) if m.get("enabled")]
    return []


def _get_model(model_id: str | None):
    models = _load_models()
    if model_id:
        for m in models:
            if m.get("id") == model_id:
                return m
        return None
    return models[0] if models else None


@router.get("/models")
async def list_models(request: Request, id: str | None = None):
    validate_token(request, require_writer=True)
    if id:
        model = _get_model(id)
        if not model:
            raise HTTPException(status_code=404, detail="Model not found")
        return model
    models = _load_models()
    return {
        "models": models,
        "count": len(models),
        "timestamp": datetime.utcnow().isoformat(),
    }


@router.post("")
async def ai_call(request: Request, payload: dict):
    validate_token(request, require_writer=True)
    if not payload.get("prompt"):
        raise HTTPException(status_code=400, detail="Prompt required")
    model = _get_model(payload.get("modelId"))
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    openai_request = {
        "model": model["id"],
        "messages": [{"role": "user", "content": payload["prompt"]}],
        "max_tokens": payload.get("maxTokens", 1024),
        "temperature": payload.get("temperature", 0.7),
    }
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {os.getenv('OPENAI_API_KEY', '')}",
    }
    async with httpx.AsyncClient() as client:
        res = await client.post(
            "https://api.openai.com/v1/chat/completions",
            json=openai_request,
            headers=headers,
        )
        data = res.json()
        if res.status_code != 200:
            raise HTTPException(status_code=res.status_code, detail=data)
        return {
            "id": data.get("id"),
            "model": data.get("model"),
            "choices": [
                {
                    "text": c.get("message", {}).get("content") or c.get("text"),
                    "index": c.get("index"),
                    "finish_reason": c.get("finish_reason"),
                }
                for c in data.get("choices", [])
            ],
            "usage": data.get("usage"),
            "timestamp": datetime.utcnow().isoformat(),
        }

