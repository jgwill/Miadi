import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.KV_REST_API_URL || "",
  token: process.env.KV_REST_API_TOKEN || "",
})

export type BridgeChannel =
  | "capabilities:new"
  | "patterns:discovered"
  | "missions:update"
  | "agent:handoff"
  | "agent:result"

export async function publish(channel: BridgeChannel, payload: any) {
  await redis.publish(channel, JSON.stringify(payload))
}

export async function getLatest(channel: BridgeChannel, count = 10) {
  const key = `channel:${channel}:history`
  const messages = await redis.lrange<string>(key, -count, -1)
  return messages.map((msg) => {
    try {
      return JSON.parse(msg)
    } catch {
      return msg
    }
  })
}

export async function recordMessage(channel: BridgeChannel, payload: any) {
  const key = `channel:${channel}:history`
  await redis.rpush(key, JSON.stringify(payload))
  await redis.ltrim(key, -100, -1)
}
