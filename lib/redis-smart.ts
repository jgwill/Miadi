import { Redis } from "@upstash/redis"

export type RedisDataType = "string" | "hash" | "list" | "set" | "zset" | "none"

export async function smartGet(
  redis: Redis,
  key: string,
  preferType: RedisDataType | "auto" = "auto",
): Promise<{ type: RedisDataType; value: any }> {
  let actualType: RedisDataType = await redis.type(key)
  let targetType: RedisDataType = preferType === "auto" ? actualType : (preferType as RedisDataType)
  if (preferType !== "auto" && preferType !== actualType && actualType !== "none") {
    // preferType was wrong, fall back to actual
    targetType = actualType
  }

  const fetchByType = async (t: RedisDataType) => {
    switch (t) {
      case "string":
        return await redis.get(key)
      case "hash":
        return await redis.hgetall(key)
      case "list":
        return await redis.lrange(key, 0, -1)
      case "set":
        return await redis.smembers(key)
      case "zset":
        return await redis.zrange(key, 0, -1, { withScores: true })
      default:
        return null
    }
  }

  let value: any = null
  try {
    value = await fetchByType(targetType)
  } catch (err) {
    if (preferType !== "auto" && preferType !== actualType && actualType !== "none") {
      targetType = actualType
      value = await fetchByType(targetType)
    } else {
      throw err
    }
  }

  return { type: targetType, value }
}
