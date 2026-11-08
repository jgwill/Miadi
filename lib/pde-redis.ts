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
  MilestoneChain,
  MilestoneChainStatus,
  PdeTreeMeta,
  ChildRetryFailure,
} from "./pde-types"
import { normalizeStructuralValidation } from "./pde-types"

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

  // Validations stored before jgwill/Miadi#676 carry threeUniverseAnalysis; read both.
  const validation = normalizeStructuralValidation(safeParse<StructuralValidation>(rawValidation))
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
  incoming: StructuralValidation,
): Promise<void> {
  // Store threePerspectiveAnalysis only, whichever key the producer sent.
  const validation = normalizeStructuralValidation(incoming)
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

// ---------------------------------------------------------------------------
// MILESTONE CHAIN — get-or-create with SETNX idempotency
// ---------------------------------------------------------------------------

function milestoneKey(repo: string, milestoneNumber: number): string {
  return `pde:milestone:${repo}:${milestoneNumber}`
}

function childrenKey(parentId: string): string {
  return `pde:children:${parentId}`
}

/**
 * Get-or-create a milestone chain. Uses atomic SETNX to prevent race conditions.
 * Returns { chain, created } where created=true if this call created it.
 */
export async function getOrCreateMilestoneChain(
  redis: Redis,
  repo: string,
  milestoneNumber: number,
  rootPdeId: string,
): Promise<{ chain: MilestoneChain; created: boolean }> {
  const key = milestoneKey(repo, milestoneNumber)
  const now = new Date().toISOString()
  const chartName = `milestone-${milestoneNumber}-${repo.replace('/', '-')}`

  const newChain: MilestoneChain = {
    milestoneNumber,
    repository: repo,
    status: 'initialized',
    rootPdeId,
    chartName,
    childCount: 0,
    createdAt: now,
    updatedAt: now,
  }

  // Atomic set-if-not-exists
  const wasSet = await redis.setnx(key, JSON.stringify(newChain))

  if (wasSet) {
    trace("pde.milestone.chain.created", { repo, milestoneNumber, rootPdeId, chartName })
    return { chain: newChain, created: true }
  }

  // Already existed — read current state
  const existing = safeParse<MilestoneChain>(await redis.get(key))
  if (!existing) {
    trace("pde.milestone.chain.readError", { repo, milestoneNumber })
    return { chain: newChain, created: false }
  }

  trace("pde.milestone.chain.exists", { repo, milestoneNumber, rootPdeId: existing.rootPdeId })
  return { chain: existing, created: false }
}

/**
 * Get a milestone chain by repo and number.
 */
export async function getMilestoneChain(
  redis: Redis,
  repo: string,
  milestoneNumber: number,
): Promise<MilestoneChain | null> {
  const raw = await redis.get(milestoneKey(repo, milestoneNumber))
  return safeParse<MilestoneChain>(raw)
}

/**
 * Write a whole milestone chain back. Callers read it with getMilestoneChain
 * right before, as the other chain writers here do.
 */
export async function saveMilestoneChain(redis: Redis, chain: MilestoneChain): Promise<void> {
  await redis.set(milestoneKey(chain.repository, chain.milestoneNumber), JSON.stringify(chain))
}

/**
 * Update milestone chain status.
 */
export async function updateMilestoneChainStatus(
  redis: Redis,
  repo: string,
  milestoneNumber: number,
  status: MilestoneChainStatus,
): Promise<MilestoneChain | null> {
  const chain = await getMilestoneChain(redis, repo, milestoneNumber)
  if (!chain) return null

  chain.status = status
  chain.updatedAt = new Date().toISOString()
  if (status === "closed" || status === "archived") {
    chain.closedAt = chain.closedAt || new Date().toISOString()
  }

  await redis.set(milestoneKey(repo, milestoneNumber), JSON.stringify(chain))
  trace("pde.milestone.chain.statusUpdate", { repo, milestoneNumber, status })
  return chain
}

// ---------------------------------------------------------------------------
// PDE TREE — parent-child linking
// ---------------------------------------------------------------------------

/**
 * Register a child PDE under a parent. Updates child count in milestone chain.
 */
export async function attachChildPde(
  redis: Redis,
  parentPdeId: string,
  childPdeId: string,
  issueNumber?: number,
  milestoneInfo?: { repo: string; milestoneNumber: number },
): Promise<{ newChild: boolean }> {
  const now = Date.now()

  // ZADD returns 1 if newly added, 0 if member already existed (score updated)
  const added = await redis.zadd(childrenKey(parentPdeId), { score: now, member: childPdeId })

  // Always update tree metadata on the child (idempotent overwrite is fine)
  const childEvent = await getPdeDecomposition(redis, childPdeId)
  if (childEvent) {
    childEvent.treeMeta = {
      ...childEvent.treeMeta,
      parentPdeId,
      ...(milestoneInfo && {
        milestoneId: milestoneInfo.milestoneNumber,
        milestoneRepo: milestoneInfo.repo,
      }),
    }
    await redis.set(redisKey(childPdeId), JSON.stringify(childEvent))
  }

  // Re-attach: member already existed in the sorted set — no counter bump needed
  if (added != null && added < 1) {
    trace("pde.chain.attach.reattach-noop", { parentPdeId, childPdeId })
  }

  // Only increment counters when the child is NEW (prevents double-count from
  // duplicate webhook events like issues.opened + issues.milestoned)
  if (added != null && added >= 1 && milestoneInfo) {
    // Re-read chain right before write to minimize race window with concurrent
    // status updates (e.g., updateMilestoneChainStatus setting closed/closedAt)
    const chain = await getMilestoneChain(redis, milestoneInfo.repo, milestoneInfo.milestoneNumber)
    if (chain) {
      chain.childCount = (chain.childCount || 0) + 1
      chain.lastChildAttachedAt = new Date(now).toISOString()
      if (issueNumber) chain.lastIssueNumber = issueNumber
      chain.updatedAt = new Date(now).toISOString()
      // Preserve status fields — never regress status or closedAt
      await redis.set(milestoneKey(milestoneInfo.repo, milestoneInfo.milestoneNumber), JSON.stringify(chain))
    }
  }

  const isNew = added != null && added >= 1
  trace("pde.tree.childAttached", { parentPdeId, childPdeId, issueNumber, newChild: isNew })
  return { newChild: isNew }
}

/**
 * List children of a PDE node.
 */
export async function listChildPdes(
  redis: Redis,
  parentPdeId: string,
  limit = 50,
): Promise<string[]> {
  return redis.zrange(childrenKey(parentPdeId), 0, limit - 1, { rev: true })
}

/**
 * Detach a child PDE from its parent. Decrements milestone chain childCount.
 */
export async function detachChildPde(
  redis: Redis,
  parentPdeId: string,
  childPdeId: string,
  milestoneInfo?: { repo: string; milestoneNumber: number },
): Promise<boolean> {
  const removed = await redis.zrem(childrenKey(parentPdeId), childPdeId)

  if (removed > 0 && milestoneInfo) {
    const chain = await getMilestoneChain(redis, milestoneInfo.repo, milestoneInfo.milestoneNumber)
    if (chain && chain.childCount > 0) {
      chain.childCount -= 1
      chain.updatedAt = new Date().toISOString()
      await redis.set(milestoneKey(milestoneInfo.repo, milestoneInfo.milestoneNumber), JSON.stringify(chain))
    }
  }

  trace("pde.tree.childDetached", { parentPdeId, childPdeId, removed: removed > 0 })
  return removed > 0
}

/**
 * Resolve a child PDE — swap a synthetic child ID with the real miaco UUID.
 * Preserves the child's score (timestamp) in the sorted set.
 * Idempotent: if oldChildPdeId doesn't exist or newChildPdeId already exists, returns early.
 */
export async function resolveChildPde(
  redis: Redis,
  parentPdeId: string,
  oldChildPdeId: string,
  newChildPdeId: string,
  milestoneInfo?: { repo: string; milestoneNumber: number },
): Promise<{ resolved: boolean; alreadyResolved: boolean }> {
  // Check if already resolved (new ID already in the set)
  const existingScore = await redis.zscore(childrenKey(parentPdeId), newChildPdeId)
  if (existingScore !== null) {
    trace("pde.chain.resolve.already-resolved", { parentPdeId, oldChildPdeId, newChildPdeId })
    return { resolved: false, alreadyResolved: true }
  }

  // Get the old child's score (timestamp) to preserve ordering
  const oldScore = await redis.zscore(childrenKey(parentPdeId), oldChildPdeId)
  if (oldScore === null) {
    trace("pde.chain.resolve.old-not-found", { parentPdeId, oldChildPdeId })
    return { resolved: false, alreadyResolved: false }
  }

  // ZADD first, then ZREM — crash between leaves duplicate (reconcilable) not data loss
  await redis.zadd(childrenKey(parentPdeId), { score: Number(oldScore), member: newChildPdeId })
  await redis.zrem(childrenKey(parentPdeId), oldChildPdeId)

  // Transfer tree metadata from old child to new child if it exists
  const oldChildEvent = await getPdeDecomposition(redis, oldChildPdeId)
  if (oldChildEvent?.treeMeta) {
    const newChildEvent = await getPdeDecomposition(redis, newChildPdeId)
    if (newChildEvent) {
      newChildEvent.treeMeta = {
        ...oldChildEvent.treeMeta,
        ...newChildEvent.treeMeta,
        parentPdeId,
      }
      await redis.set(redisKey(newChildPdeId), JSON.stringify(newChildEvent))
    }
  }

  trace("pde.chain.resolve.swapped", { parentPdeId, oldChildPdeId, newChildPdeId })
  return { resolved: true, alreadyResolved: false }
}

/**
 * Overwrite the rootPdeId on an existing milestone chain.
 */
export async function updateMilestoneChainRootPde(
  redis: Redis,
  repo: string,
  milestoneNumber: number,
  newRootPdeId: string,
): Promise<MilestoneChain | null> {
  const chain = await getMilestoneChain(redis, repo, milestoneNumber)
  if (!chain) return null

  const oldRootPdeId = chain.rootPdeId
  chain.rootPdeId = newRootPdeId
  chain.updatedAt = new Date().toISOString()
  await redis.set(milestoneKey(repo, milestoneNumber), JSON.stringify(chain))

  // Migrate children sorted set from old root key to new root key
  if (oldRootPdeId && oldRootPdeId !== newRootPdeId) {
    const oldCKey = childrenKey(oldRootPdeId)
    const newCKey = childrenKey(newRootPdeId)
    const existingChildren = await redis.zrange(oldCKey, 0, -1, { withScores: true })
    if (existingChildren && existingChildren.length > 0) {
      // Upstash zrange withScores returns [member, score, member, score, ...]
      const zaddArgs: { score: number; member: string }[] = []
      for (let i = 0; i < existingChildren.length; i += 2) {
        zaddArgs.push({ score: Number(existingChildren[i + 1]), member: String(existingChildren[i]) })
      }
      if (zaddArgs.length > 0) {
        for (const arg of zaddArgs) {
          await redis.zadd(newCKey, arg)
        }
        await redis.del(oldCKey)
      }
    }
  }

  trace("pde.milestone.chain.rootUpdated", { repo, milestoneNumber, newRootPdeId, oldRootPdeId })
  return chain
}

/**
 * Reconcile childCount with the actual size of the children sorted set.
 * Returns the corrected chain, or null if no chain exists.
 */
export async function reconcileMilestoneChainCount(
  redis: Redis,
  repo: string,
  milestoneNumber: number,
): Promise<{ chain: MilestoneChain; corrected: boolean; previousCount: number } | null> {
  const chain = await getMilestoneChain(redis, repo, milestoneNumber)
  if (!chain) return null

  const children = await listChildPdes(redis, chain.rootPdeId, 1000)
  const actualCount = children.length
  const previousCount = chain.childCount

  if (actualCount !== previousCount) {
    chain.childCount = actualCount
    chain.updatedAt = new Date().toISOString()
    await redis.set(milestoneKey(repo, milestoneNumber), JSON.stringify(chain))
    trace("pde.milestone.chain.countReconciled", {
      repo, milestoneNumber, previousCount, actualCount,
    })
    return { chain, corrected: true, previousCount }
  }

  return { chain, corrected: false, previousCount }
}

/**
 * Stamp ghMilestoneCreatedAt on a chain (used by backfill action).
 */
export async function stampGhMilestoneCreatedAt(
  redis: Redis,
  repo: string,
  milestoneNumber: number,
  ghCreatedAt: string
): Promise<MilestoneChain | null> {
  const chain = await getMilestoneChain(redis, repo, milestoneNumber)
  if (!chain) return null
  chain.ghMilestoneCreatedAt = ghCreatedAt
  chain.updatedAt = new Date().toISOString()
  await redis.set(milestoneKey(repo, milestoneNumber), JSON.stringify(chain))
  trace("pde.milestone.chain.ghCreatedAtStamped", { repo, milestoneNumber, ghCreatedAt })
  return chain
}

// ---------------------------------------------------------------------------
// CHILD RETRY FAILURE — chain-visible record of retry-child-decomposition failures
// ---------------------------------------------------------------------------

function retryFailedKey(childPdeId: string): string {
  return `pde:retry-failed:${childPdeId}`
}

/**
 * Record that a retry-child-decomposition attempt failed for the given child.
 * The failure record is keyed by childPdeId so operators can query it directly.
 * TTL mirrors the standard PDE TTL so the record survives as long as the chain.
 */
export async function markChildRetryFailed(
  redis: Redis,
  failure: ChildRetryFailure,
): Promise<void> {
  await redis.set(retryFailedKey(failure.childPdeId), JSON.stringify(failure), { ex: PDE_TTL })
  trace("pde.redis.retryFailed.marked", {
    childPdeId: failure.childPdeId,
    reason: failure.reason,
    repository: failure.repository,
    milestoneNumber: failure.milestoneNumber,
  })
}

/**
 * Retrieve the retry failure record for a child PDE, or null if none exists.
 */
export async function getChildRetryFailure(
  redis: Redis,
  childPdeId: string,
): Promise<ChildRetryFailure | null> {
  const raw = await redis.get(retryFailedKey(childPdeId))
  return safeParse<ChildRetryFailure>(raw)
}
