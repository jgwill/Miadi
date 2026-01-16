/**
 * A2A Message Broker
 *
 * Simple Redis-based agent-to-agent message passing
 * Supports direct message send + polling for received messages
 */

import { Redis } from "@upstash/redis"
import { randomUUID } from "crypto"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

export interface A2AMessage {
  id: string
  from: string
  to: string
  type: string
  payload: any
  timestamp: string
  read: boolean
}

/**
 * Send message from one agent to another
 */
export async function sendMessage(
  fromAgentId: string,
  toAgentId: string,
  messageType: string,
  payload: any
): Promise<A2AMessage> {
  const message: A2AMessage = {
    id: `msg-${randomUUID()}`,
    from: fromAgentId,
    to: toAgentId,
    type: messageType,
    payload,
    timestamp: new Date().toISOString(),
    read: false,
  }

  // Store message metadata
  const messageKey = `agent:message:${message.id}`
  await redis.set(messageKey, message, { ex: 86400 }) // 24h TTL

  // Add to recipient's queue
  const queueKey = `agent:messages:${toAgentId}:queue`
  await redis.lpush(queueKey, message.id)

  console.log(`[A2A] Message sent from ${fromAgentId} to ${toAgentId}:`, message.id)
  return message
}

/**
 * Get unread messages for an agent
 */
export async function getMessages(agentId: string): Promise<A2AMessage[]> {
  const queueKey = `agent:messages:${agentId}:queue`
  const messageIds = await redis.lrange(queueKey, 0, -1)

  const messages: A2AMessage[] = []
  for (const messageId of messageIds) {
    const messageKey = `agent:message:${messageId}`
    const message = await redis.get(messageKey) as A2AMessage | null
    if (message && !message.read) {
      messages.push(message)
    }
  }

  return messages
}

/**
 * Mark message as read
 */
export async function markMessageAsRead(messageId: string): Promise<void> {
  const messageKey = `agent:message:${messageId}`
  const message = await redis.get(messageKey) as A2AMessage | null
  if (message) {
    message.read = true
    await redis.set(messageKey, message)
    console.log(`[A2A] Message marked as read:`, messageId)
  }
}

/**
 * Clear all messages for an agent
 */
export async function clearMessages(agentId: string): Promise<void> {
  const queueKey = `agent:messages:${agentId}:queue`
  await redis.del(queueKey)
  console.log(`[A2A] Messages cleared for agent:`, agentId)
}
