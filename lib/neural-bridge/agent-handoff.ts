import { Redis } from "@upstash/redis"
import { publish, recordMessage } from "./event-bus"

const redis = new Redis({
  url: process.env.KV_REST_API_URL || "",
  token: process.env.KV_REST_API_TOKEN || "",
})

export interface AgentHandoff {
  id: string
  sourceAgent: string
  targetAgent: string
  task: {
    description: string
    context: any
    priority: number
  }
  state: {
    status: "pending" | "accepted" | "completed" | "rejected"
    progress: number
    result?: any
  }
  timestamp: string
}

export async function createHandoff(handoff: AgentHandoff) {
  const key = `handoff:${handoff.id}`
  await redis.set(key, JSON.stringify(handoff))
  await publish("agent:handoff", handoff)
  await recordMessage("agent:handoff", handoff)
}

export async function updateHandoff(id: string, update: Partial<AgentHandoff>) {
  const existing = await redis.get<string>(`handoff:${id}`)
  if (!existing) return
  const handoff = { ...(JSON.parse(existing) as AgentHandoff), ...update }
  await redis.set(`handoff:${id}`, JSON.stringify(handoff))
  await publish("agent:result", handoff)
  await recordMessage("agent:result", handoff)
}

export async function getHandoff(id: string): Promise<AgentHandoff | null> {
  const data = await redis.get<string>(`handoff:${id}`)
  return data ? (JSON.parse(data) as AgentHandoff) : null
}
