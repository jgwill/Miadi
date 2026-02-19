// lib/pr-review-session.ts - PR Review Session Manager
//
// Manages the lifecycle of PR review sessions in Redis.
// Provides helpers for creating sessions, managing work queues,
// recording feedback, and emitting internal events.

import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import type {
  PRReviewSession,
  PRReviewWorkItem,
  PRReviewFeedback,
  PRReviewEvent,
  PRReviewEventType,
} from "@/types/pr-review"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// ── Redis key helpers ──────────────────────────────────────────────

function sessionKey(owner: string, repo: string, number: number): string {
  return `pr:${owner}:${repo}:${number}:session`
}

function workqueueKey(prId: string): string {
  return `pr:${prId}:workqueue`
}

function workitemKey(prId: string, itemId: string): string {
  return `pr:${prId}:workitem:${itemId}`
}

function currentItemKey(prId: string, userId: string): string {
  return `pr:${prId}:reviewer:${userId}:current_item`
}

function humanFeedbackKey(prId: string, filePath: string): string {
  return `pr:${prId}:file:${encodeURIComponent(filePath)}:human_feedback`
}

function eventQueueKey(): string {
  return `pr:review:events`
}

export function prId(owner: string, repo: string, number: number): string {
  return `${owner}:${repo}:${number}`
}

// ── Session lifecycle ──────────────────────────────────────────────

/**
 * Get or create a review session for a PR.
 * Returns the session and a boolean indicating whether it was newly created.
 */
export async function getOrCreateSession(
  owner: string,
  repo: string,
  number: number
): Promise<{ session: PRReviewSession; created: boolean }> {
  const key = sessionKey(owner, repo, number)
  const existing = await redis.get<PRReviewSession>(key)

  if (existing) {
    return { session: existing, created: false }
  }

  const session: PRReviewSession = {
    session_id: `prs-${crypto.randomUUID()}`,
    owner,
    repo,
    number,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    status: "active",
    active_bots: [],
    human_reviewers: [],
  }

  await redis.set(key, JSON.stringify(session), { ex: 2592000 }) // 30-day TTL
  trace("pr-review.session.created", { owner, repo, number, session_id: session.session_id })

  await emitEvent({
    type: "PR_SESSION_START",
    pr_id: prId(owner, repo, number),
    owner,
    repo,
    number,
    timestamp: new Date().toISOString(),
  })

  return { session, created: true }
}

/**
 * Retrieve an existing session (or null).
 */
export async function getSession(
  owner: string,
  repo: string,
  number: number
): Promise<PRReviewSession | null> {
  return redis.get<PRReviewSession>(sessionKey(owner, repo, number))
}

/**
 * Add a bot reviewer to a session.
 */
export async function addBotReviewer(
  owner: string,
  repo: string,
  number: number,
  botUser: string,
  requestedBy: string
): Promise<void> {
  const key = sessionKey(owner, repo, number)
  const session = await redis.get<PRReviewSession>(key)
  if (!session) return

  if (!session.active_bots.includes(botUser)) {
    session.active_bots.push(botUser)
    session.updated_at = new Date().toISOString()
    await redis.set(key, JSON.stringify(session), { ex: 2592000 })
  }

  await emitEvent({
    type: "BOT_REVIEW_REQUESTED",
    pr_id: prId(owner, repo, number),
    bot_user: botUser,
    requested_by: requestedBy,
    timestamp: new Date().toISOString(),
  })

  trace("pr-review.bot.added", { owner, repo, number, botUser })
}

// ── Work queue management ──────────────────────────────────────────

/**
 * Add a work item (file to review) to the PR work queue.
 */
export async function addWorkItem(
  owner: string,
  repo: string,
  number: number,
  item: PRReviewWorkItem
): Promise<void> {
  const id = prId(owner, repo, number)
  await redis.set(workitemKey(id, item.item_id), JSON.stringify(item), { ex: 2592000 })
  await redis.rpush(workqueueKey(id), item.item_id)
  trace("pr-review.workitem.added", { pr: id, item_id: item.item_id, file: item.file })
}

/**
 * Get the next pending work item for a reviewer.
 * Marks the item as in_progress and records it as the reviewer's current item.
 */
export async function getNextItem(
  owner: string,
  repo: string,
  number: number,
  reviewerId: string
): Promise<PRReviewWorkItem | null> {
  const id = prId(owner, repo, number)
  const queueKey = workqueueKey(id)

  // Get all item IDs in the queue
  const itemIds = await redis.lrange<string>(queueKey, 0, -1)
  if (!itemIds || itemIds.length === 0) return null

  // Find first pending item
  for (const itemId of itemIds) {
    const item = await redis.get<PRReviewWorkItem>(workitemKey(id, itemId))
    if (item && item.status === "pending") {
      item.status = "in_progress"
      await redis.set(workitemKey(id, itemId), JSON.stringify(item), { ex: 2592000 })
      await redis.set(currentItemKey(id, reviewerId), itemId, { ex: 2592000 })
      return item
    }
  }

  return null
}

/**
 * Mark a work item as done and clear the reviewer's current item.
 */
export async function completeItem(
  owner: string,
  repo: string,
  number: number,
  itemId: string,
  reviewerId: string
): Promise<boolean> {
  const id = prId(owner, repo, number)
  const item = await redis.get<PRReviewWorkItem>(workitemKey(id, itemId))
  if (!item) return false

  item.status = "done"
  await redis.set(workitemKey(id, itemId), JSON.stringify(item), { ex: 2592000 })
  await redis.del(currentItemKey(id, reviewerId))
  trace("pr-review.item.completed", { pr: id, item_id: itemId, reviewer: reviewerId })
  return true
}

// ── Feedback ───────────────────────────────────────────────────────

/**
 * Record human feedback for a file in a PR review session.
 */
export async function addFeedback(
  owner: string,
  repo: string,
  number: number,
  filePath: string,
  feedback: PRReviewFeedback
): Promise<void> {
  const id = prId(owner, repo, number)
  const key = humanFeedbackKey(id, filePath)
  await redis.rpush(key, JSON.stringify(feedback))

  await emitEvent({
    type: "HUMAN_FEEDBACK_ADDED",
    pr_id: id,
    file: filePath,
    reviewer: feedback.reviewer,
    feedback_id: feedback.id,
    timestamp: new Date().toISOString(),
  })

  trace("pr-review.feedback.added", { pr: id, file: filePath, reviewer: feedback.reviewer })
}

/**
 * Get all feedback entries for a file.
 */
export async function getFeedback(
  owner: string,
  repo: string,
  number: number,
  filePath: string
): Promise<PRReviewFeedback[]> {
  const id = prId(owner, repo, number)
  const raw = await redis.lrange<string>(humanFeedbackKey(id, filePath), 0, -1)
  return (raw || []).map((entry) => {
    if (typeof entry === "string") {
      try {
        return JSON.parse(entry) as PRReviewFeedback
      } catch {
        return { id: "unknown", reviewer: "unknown", text: String(entry), timestamp: 0 } as PRReviewFeedback
      }
    }
    return entry as PRReviewFeedback
  })
}

// ── Review cycle ───────────────────────────────────────────────────

/**
 * Mark a review cycle as complete.
 */
export async function completeCycle(
  owner: string,
  repo: string,
  number: number,
  reviewerId: string,
  mode: "draft_review" | "final_review"
): Promise<void> {
  const id = prId(owner, repo, number)

  await emitEvent({
    type: "REVIEW_CYCLE_COMPLETE",
    pr_id: id,
    reviewer: reviewerId,
    mode,
    timestamp: new Date().toISOString(),
  })

  trace("pr-review.cycle.complete", { pr: id, reviewer: reviewerId, mode })
}

// ── Event bus ──────────────────────────────────────────────────────

/**
 * Emit a PR review event to the Redis event queue.
 */
export async function emitEvent(event: PRReviewEvent): Promise<void> {
  await redis.lpush(eventQueueKey(), JSON.stringify(event))
  trace("pr-review.event.emitted", { type: event.type, pr_id: event.pr_id })
}
