import { Redis } from "@upstash/redis"
import { publish, recordMessage } from "./event-bus"

const redis = new Redis({
  url: process.env.KV_REST_API_URL || "",
  token: process.env.KV_REST_API_TOKEN || "",
})

export interface UniversalCapability {
  id: string
  intent: string
  sourceInstance: string
  implementation: {
    bash?: string
    api?: string
    tushell?: string
    memory?: string
    chat?: string
  }
  parameters: string[]
  resonance: {
    pattern: string
    frequency: number
  }
  lastUpdate: string
}

const CAPABILITIES_SET = "bridge:capabilities"

export async function registerCapability(cap: UniversalCapability) {
  const key = `capability:${cap.id}`
  await redis.set(key, JSON.stringify(cap))
  await redis.sadd(CAPABILITIES_SET, cap.id)
  await publish("capabilities:new", cap)
  await recordMessage("capabilities:new", cap)
}

export async function getCapability(id: string): Promise<UniversalCapability | null> {
  const data = await redis.get<string>(`capability:${id}`)
  return data ? (JSON.parse(data) as UniversalCapability) : null
}

export async function listCapabilities(): Promise<UniversalCapability[]> {
  const ids = await redis.smembers<string>(CAPABILITIES_SET)
  const caps: UniversalCapability[] = []
  for (const id of ids) {
    const cap = await getCapability(id)
    if (cap) caps.push(cap)
  }
  return caps
}
