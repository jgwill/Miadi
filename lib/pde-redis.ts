/**
 * PDE Redis helpers — read/write decompositions, validations, and review packages.
 *
 * Key schema:
 *   pde:decompositions:{uuid}   — PdeStoredEvent JSON
 *   pde:validations:{uuid}      — StructuralValidation JSON
 *   pde:sessions:{session_id}   — List of decomposition UUIDs
 *   pde:index:timestamp          — Sorted set (score=unix_ms, member=uuid)
 *   pde:events:queue             — Event queue for partner notification (LPUSH)
 *   pde:reviews:{uuid}           — PdeReviewPackage JSON
 */

import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import type {
  PdeStoredEvent,
  StoredDecomposition,
  StructuralValidation,
  PdeSummary,
  PdeReviewPackage,
} from "./pde-types"

const PDE_ROOT_KEY = process.env.PDE_ROOT_KEY || "pde:decompositions"
const PDE_TTL = parseInt(process.env.EH_PDE_TTL || "2592000") // 30 days

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function redisKey(id: string): string {
  return `${PDE_ROOT_KEY}:${id}`
}

function validationKey(id: string): string {
  return `pde:validations:${id}`
}

function reviewKey(id: string): string {
  return `pde:reviews:${id}`
}

function sessionKey(sessionId: string): string {
  return `pde:sessions:${sessionId}`
}

/** Parse a value that may already be an object (Upstash auto-deserialises) or a string. */
function safeParse<T>(raw: unknown): T | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw === "object") return raw as T
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T
    } catch {
      return null
    }
  }
  return null
}

// ---------------------------------------------------------------------------
// GET single decomposition
// ---------------------------------------------------------------------------

export async function getPdeDecomposition(
  redis: Redis,
  id: string,
): Promise<PdeStoredEvent | null> {
  const raw = await redis.get(redisKey(id))
  const event = safeParse<PdeStoredEvent>(raw)
  if (!event) {
    trace("pde.redis.get.miss", { id })
    return null
  }
  trace("pde.redis.get.hit", { id })
  return event
}

// ---------------------------------------------------------------------------
// GET decomposition + validation combined
// ---------------------------------------------------------------------------

export async function getPdeWithValidation(
  redis: Redis,
  id: string,
): Promise<{ event: PdeStoredEvent; validation: StructuralValidation | null } | null> {
  const [rawEvent, rawValidation] = await Promise.all([
    redis.get(redisKey(id)),
    redis.get(validationKey(id)),
  ])

  const event = safeParse<PdeStoredEvent>(rawEvent)
  if (!event) {
    trace("pde.redis.getWithValidation.miss", { id })
    return null
  }

  const validation = safeParse<StructuralValidation>(rawValidation)
  trace("pde.redis.getWithValidation.hit", { id, hasValidation: !!validation })
  return { event, validation }
}

// ---------------------------------------------------------------------------
// LIST decompositions (uses sorted set index)
// ---------------------------------------------------------------------------

export async function listPdeDecompositions(
  redis: Redis,
  options?: { sessionId?: string; limit?: number },
): Promise<PdeSummary[]> {
  const limit = Math.min(options?.limit ?? 20, 100)

  let ids: string[]

  if (options?.sessionId) {
    // Session-scoped list
    ids = await redis.lrange(sessionKey(options.sessionId), 0, limit - 1)
    trace("pde.redis.list.session", { sessionId: options.sessionId, count: ids.length })
  } else {
    // Global index ordered by timestamp descending
    ids = await redis.zrange("pde:index:timestamp", "+inf", "-inf", {
      byScore: true,
      rev: true,
      offset: 0,
      count: limit,
    })
    trace("pde.redis.list.global", { count: ids.length })
  }

  if (ids.length === 0) return []

  // Batch-fetch all events
  const keys = ids.map((id) => redisKey(id))
  const rawValues = await redis.mget<(string | null)[]>(...keys)

  const summaries: PdeSummary[] = []
  for (let i = 0; i < rawValues.length; i++) {
    const event = safeParse<PdeStoredEvent>(rawValues[i])
    if (!event?.decomposition) continue

    const d = event.decomposition
    summaries.push({
      id: d.id,
      timestamp: d.timestamp,
      primaryAction: d.result.primary.action,
      primaryTarget: d.result.primary.target,
      secondaryCount: d.result.secondary.length,
      ambiguityCount: d.result.ambiguities.length,
      hasValidation: !!event.validation,
    })
  }

  return summaries
}

// ---------------------------------------------------------------------------
// STORE decomposition
// ---------------------------------------------------------------------------

export async function storePdeDecomposition(
  redis: Redis,
  event: PdeStoredEvent,
  sessionId?: string,
): Promise<string> {
  const id = event.decomposition.id
  const key = redisKey(id)

  // Store the full event
  await redis.set(key, JSON.stringify(event), { ex: PDE_TTL })

  // Add to timestamp index
  await redis.zadd("pde:index:timestamp", { score: Date.now(), member: id })

  // Push to events queue for partner notification
  await redis.lpush("pde:events:queue", key)

  // Track in session if provided
  if (sessionId) {
    await redis.lpush(sessionKey(sessionId), id)
    trace("pde.redis.store.session", { id, sessionId })
  }

  trace("pde.redis.store.ok", { id, key, ttl: PDE_TTL })
  return key
}

// ---------------------------------------------------------------------------
// STORE validation
// ---------------------------------------------------------------------------

export async function storePdeValidation(
  redis: Redis,
  id: string,
  validation: StructuralValidation,
): Promise<void> {
  await redis.set(validationKey(id), JSON.stringify(validation), { ex: PDE_TTL })

  // Also patch the stored event to embed validation inline
  const event = await getPdeDecomposition(redis, id)
  if (event) {
    event.validation = validation
    await redis.set(redisKey(id), JSON.stringify(event), { ex: PDE_TTL })
  }

  trace("pde.redis.validation.stored", { id })
}

// ---------------------------------------------------------------------------
// GET review package
// ---------------------------------------------------------------------------

export async function getPdeReviewPackage(
  redis: Redis,
  id: string,
): Promise<PdeReviewPackage | null> {
  // Check for an existing review record first
  const rawReview = await redis.get(reviewKey(id))
  const existingReview = safeParse<PdeReviewPackage>(rawReview)
  if (existingReview) {
    trace("pde.redis.review.existing", { id })
    return existingReview
  }

  // Build a review package on-the-fly from decomposition + validation
  const result = await getPdeWithValidation(redis, id)
  if (!result) {
    trace("pde.redis.review.miss", { id })
    return null
  }

  const pkg: PdeReviewPackage = {
    decomposition: result.event.decomposition,
    validation: result.validation,
    reviewStatus: "pending",
    partnerQuestions: [],
  }

  // Seed partner questions from structural observation if validation exists
  if (result.validation?.structuralObservation?.questions) {
    const qs = result.validation.structuralObservation.questions
    const now = new Date().toISOString()
    for (const [qType, items] of Object.entries(qs)) {
      for (const text of items as string[]) {
        pkg.partnerQuestions.push({
          type: qType as PdeReviewPackage["partnerQuestions"][number]["type"],
          text,
          addedAt: now,
        })
      }
    }
  }

  // Persist the generated package
  await redis.set(reviewKey(id), JSON.stringify(pkg), { ex: PDE_TTL })
  trace("pde.redis.review.generated", { id, questionCount: pkg.partnerQuestions.length })
  return pkg
}
