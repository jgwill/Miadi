from typing import Any, Dict, List
from .utils import redis

PREFIX = "openai:config:"

async def get_all_configs() -> List[Dict[str, Any]]:
    keys = await redis.keys(f"{PREFIX}*")
    configs = []
    for k in keys:
        c = await redis.get(k)
        if c:
            configs.append(c)
    return configs

async def get_model_config(model_id: str) -> Dict[str, Any] | None:
    return await redis.get(f"{PREFIX}{model_id}")

async def get_default_model_config() -> Dict[str, Any] | None:
    configs = await get_all_configs()
    for c in configs:
        if c.get("isDefault"):
            return c
    return configs[0] if configs else None

async def save_model_config(config: Dict[str, Any]):
    if config.get("isDefault"):
        configs = await get_all_configs()
        for ex in configs:
            if ex["id"] != config["id"] and ex.get("isDefault"):
                ex["isDefault"] = False
                await redis.set(f"{PREFIX}{ex['id']}", ex)
    await redis.set(f"{PREFIX}{config['id']}", config)

async def delete_model_config(model_id: str):
    await redis.delete(f"{PREFIX}{model_id}")
