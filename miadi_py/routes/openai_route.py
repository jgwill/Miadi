from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import StreamingResponse
from datetime import datetime
from ..utils import validate_token
from ..openai_config_helper import get_model_config, get_default_model_config
import httpx

router = APIRouter()

@router.post("")
async def openai_call(request: Request, payload: dict):
    validate_token(request)
    if not payload.get("prompt"):
        raise HTTPException(status_code=400, detail="Prompt required")
    model_config = None
    if payload.get("modelId"):
        model_config = await get_model_config(payload["modelId"])
    else:
        model_config = await get_default_model_config()
    if not model_config:
        raise HTTPException(status_code=404, detail="Model not found")
    openai_request = {
        "model": model_config["id"],
        "prompt": payload["prompt"],
        "max_tokens": payload.get("maxTokens", model_config.get("maxTokens", 1024)),
        "temperature": payload.get("temperature", model_config.get("temperature", 0.7)),
        "stream": payload.get("stream", False),
    }
    headers = {"Content-Type": "application/json", "Authorization": f"Bearer {model_config['apiKey']}"}
    if model_config.get("organization"):
        headers["OpenAI-Organization"] = model_config["organization"]
    base_url = model_config.get("baseUrl", "https://api.openai.com")
    async with httpx.AsyncClient() as client:
        if openai_request["stream"]:
            res = await client.stream(
                "POST",
                f"{base_url}/v1/completions",
                json=openai_request,
                headers=headers,
            )
            if res.status_code != 200:
                data = await res.json()
                raise HTTPException(status_code=res.status_code, detail=data)
            return StreamingResponse(res.aiter_raw(), media_type="text/event-stream")
        else:
            res = await client.post(
                f"{base_url}/v1/completions",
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
                        "text": c.get("text"),
                        "index": c.get("index"),
                        "finish_reason": c.get("finish_reason"),
                    }
                    for c in data.get("choices", [])
                ],
                "usage": data.get("usage"),
                "timestamp": datetime.utcnow().isoformat(),
            }
