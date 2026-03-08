from typing import Any, Tuple
from upstash_redis import Redis

RedisDataType = str

async def smart_get(redis: Redis, key: str, prefer_type: RedisDataType | str = "auto") -> Tuple[RedisDataType, Any]:
    actual_type: RedisDataType = await redis.type(key)
    target_type: RedisDataType = actual_type if prefer_type == "auto" else prefer_type
    if prefer_type != "auto" and prefer_type != actual_type and actual_type != "none":
        target_type = actual_type

    async def fetch(t: RedisDataType):
        if t == "string":
            return await redis.get(key)
        if t == "hash":
            return await redis.hgetall(key)
        if t == "list":
            return await redis.lrange(key, 0, -1)
        if t == "set":
            return await redis.smembers(key)
        if t == "zset":
            return await redis.zrange(key, 0, -1, with_scores=True)
        return None

    try:
        value = await fetch(target_type)
    except Exception:
        if prefer_type != "auto" and prefer_type != actual_type and actual_type != "none":
            target_type = actual_type
            value = await fetch(target_type)
        else:
            raise
    return target_type, value
