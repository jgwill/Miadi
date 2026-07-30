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
  // ONE MESSAGE, ONE ID.
  //
  // This function used to mint a fresh uuid unconditionally while the v2
  // coordinator had ALREADY minted `envelope.messageId` — so Redis was keyed by an
  // id the sender never saw, `ack(envelope)` looked up a key that had never
  // existed, `markMessageAsRead` returned silently on its `if (message)` guard, and
  // the ack endpoint reported ok: true forever. Two independent reviews found this
  // by different routes on 2026-07-30, and it is why no A2A module has ever run:
  // A2AModule.tick() at 250 ms would re-handle every envelope for the whole 24h TTL.
  //
  // A payload that already carries its own messageId IS the message's identity —
  // BUT ONLY IF IT LOOKS LIKE ONE THIS SYSTEM MINTED.
  //
  // The unguarded version of this line was an injection vector, found and proven
  // live by an adversarial review hours after it shipped. A messageId reaches a
  // worker's INPUT: the plugin's Stop hook interpolates it into the `reason` that
  // the client feeds back to the agent. So an id was a channel. A planted message
  // carrying a newline, a counterfeit "SYSTEM:" line, backticks and ANSI escapes
  // was delivered to a worker verbatim.
  //
  // The shape below is exactly what A2ACoordinator.send mints — `msg-` plus a v4
  // uuid — so a genuine one-id round trip is unaffected, and anything else gets a
  // fresh server-minted id instead of being trusted. The id stops being a channel.
  const CANONICAL_ID = /^msg-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
  const offered =
    payload && typeof payload === "object" && typeof (payload as { messageId?: unknown }).messageId === "string"
      ? (payload as { messageId: string }).messageId
      : undefined
  const carriedId = offered && CANONICAL_ID.test(offered) ? offered : undefined
  if (offered && !carriedId) {
    console.warn(`[A2A] ignoring a non-canonical messageId offered by a caller; minting a fresh one`)
  }
  const message: A2AMessage = {
    id: carriedId ?? `msg-${randomUUID()}`,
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
export async function markMessageAsRead(messageId: string): Promise<boolean> {
  const messageKey = `agent:message:${messageId}`
  const message = await redis.get(messageKey) as A2AMessage | null
  if (!message) {
    // Returning silently here is what let a failed ack be reported as a success.
    // The caller decides what to do; it is no longer allowed to assume.
    console.warn(`[A2A] ack requested for a message that is not in the store:`, messageId)
    return false
  }
  message.read = true
  await redis.set(messageKey, message)
  // getMessages already filters `!read`, so the inbox drains on this alone — but the
  // queue LIST had no removal path at all, so poll cost grew permanently. Remove the
  // id now that it is handled.
  await redis.lrem(`agent:messages:${message.to}:queue`, 0, messageId)
  console.log(`[A2A] Message marked as read and dequeued:`, messageId)
  return true
}

/**
 * Clear all messages for an agent
 */
export async function clearMessages(agentId: string): Promise<void> {
  const queueKey = `agent:messages:${agentId}:queue`
  await redis.del(queueKey)
  console.log(`[A2A] Messages cleared for agent:`, agentId)
}
