from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from ..utils import validate_token
from ..openai_config_helper import get_all_configs, get_model_config, save_model_config, delete_model_config

router = APIRouter()

@router.get("")
async def get_configs(request: Request, id: str | None = None):
    validate_token(request)
    if id:
        config = await get_model_config(id)
        if not config:
            raise HTTPException(status_code=404, detail="Model not found")
        masked = config.copy()
        ak = masked["apiKey"]
        masked["apiKey"] = f"{ak[:3]}...{ak[-4:]}"
        return masked
    configs = await get_all_configs()
    masked_list = []
    for c in configs:
        mc = c.copy()
        ak = mc["apiKey"]
        mc["apiKey"] = f"{ak[:3]}...{ak[-4:]}"
        masked_list.append(mc)
    return {"models": masked_list, "count": len(masked_list), "timestamp": datetime.utcnow().isoformat()}

@router.post("")
async def save_config(request: Request, payload: dict):
    validate_token(request, require_writer=True)
    if not payload.get("id") or not payload.get("name") or not payload.get("apiKey"):
        raise HTTPException(status_code=400, detail="id, name, apiKey required")
    await save_model_config(payload)
    masked = payload.copy()
    ak = masked["apiKey"]
    masked["apiKey"] = f"{ak[:3]}...{ak[-4:]}"
    return {
        "model": masked,
        "timestamp": datetime.utcnow().isoformat(),
        "message": "Model configuration saved successfully",
    }

@router.delete("")
async def delete_config(request: Request, id: str):
    validate_token(request, require_writer=True)
    config = await get_model_config(id)
    if not config:
        raise HTTPException(status_code=404, detail="Model not found")
    await delete_model_config(id)
    return {
        "id": id,
        "timestamp": datetime.utcnow().isoformat(),
        "message": "Model configuration deleted successfully",
    }
