/**
 * POST /api/pde/milestone-chain
 * GET  /api/pde/milestone-chain?repo=owner/repo&milestone=42
 *
 * Manages milestone chains — lifecycle tracking for milestone-scoped PDE orchestration.
 * Uses idempotent get-or-create (SETNX) to prevent race conditions from duplicate webhooks.
 *
 * Storage:
 *   - Redis (Upstash): hot path, TTL'd, drives live orchestration.
 *   - Neon (Postgres): durable shadow — every mutation is mirrored so lineage
 *     survives the Redis TTL. Reads fall back to Neon if Redis is empty.
 *
 * POST body:
 *   { action: "get-or-create", repository: string, milestoneNumber: number, rootPdeId: string }
 *   { action: "update-status", repository: string, milestoneNumber: number, status: MilestoneChainStatus }
 *   { action: "attach-child", repository: string, milestoneNumber: number, parentPdeId: string, childPdeId: string, issueNumber?: number }
 *   { action: "list-children", repository: string, milestoneNumber: number }
 *   { action: "detach-child", repository: string, milestoneNumber: number, childPdeId: string }
 *   { action: "reset-root", repository: string, milestoneNumber: number, rootPdeId: string }
 *   { action: "reconcile-count", repository: string, milestoneNumber: number }
 *   { action: "resolve-child", repository: string, milestoneNumber: number, oldChildPdeId: string, newChildPdeId: string }
 *   { action: "backfill-gh-created-at", repository: string, milestoneNumber: number }
 *   { action: "retry-child-decomposition", repository: string, milestoneNumber: number, childPdeId: string, workdir?: string, prompt?: string }
 *
 * A milestone holds a compaction checkpoint (jgwill/mia-code
 * rispecs/miaco/epistemological-compaction/04, S5; rules in lib/milestone-compaction.ts):
 *   { action: "attach-checkpoint", repository, milestoneNumber, handoff: <miaco compact handoff --json> }
 *   { action: "record-turns", repository, milestoneNumber, turns: CircleTurn[] }
 *   { action: "name-circle", repository, milestoneNumber, ceremonyId: string, circleId?: string }
 *   attach-child also takes leafRef and checkpointId, joining an issue made from a leaf to it.
 * Turns are recorded and counted; they are posted only to a circle name-circle set.
 */

import { createGithubActions } from "@miadi/github-actions"
import { NextRequest, NextResponse } from "next/server"
import { circleFromNode, membersOf } from "@medicine-wheel/community-identity"
import { requireApiAccess } from "@/lib/api-access"
import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import { wheel } from "@/lib/wheel"
import type { MilestoneChain, MilestoneChainStatus } from "@/lib/pde-types"
import {
  applyCheckpoint,
  beatForTurn,
  checkHandoff,
  checkTurns,
  continuationFor,
  countTurns,
  isPdeOpeningCeremony,
  postUnpostedTurns,
  proposeFromLeaves,
  readTurns,
  recordTurns,
  turnsKey,
  type TurnPoster,
  type TurnStore,
} from "@/lib/milestone-compaction"
import {
  getOrCreateMilestoneChain,
  getMilestoneChain,
  saveMilestoneChain,
  updateMilestoneChainStatus,
  attachChildPde,
  listChildPdes,
  detachChildPde,
  resolveChildPde,
  updateMilestoneChainRootPde,
  reconcileMilestoneChainCount,
  stampGhMilestoneCreatedAt,
  markChildRetryFailed,
} from "@/lib/pde-redis"
import * as neon from "@/lib/pde-neon"
import { recordRetryFailureWithShadow } from "../../../../lib/retry-failure-recording"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

/**
 * Fire-and-log helper: awaits a Neon shadow write but never throws.
 * Any failure is traced so the hot Redis path stays unaffected.
 */
async function shadow<T>(label: string, op: Promise<T>): Promise<T | null> {
  try {
    return await op
  } catch (err) {
    trace(`pde.neon.shadow.${label}.error`, { error: String(err) })
    return null
  }
}

const turnStore: TurnStore = {
  hgetall: (key) => redis.hgetall<Record<string, unknown>>(key),
  hsetnx: (key, field, value) => redis.hsetnx(key, field, value),
  hset: (key, values) => redis.hset(key, values),
}

/**
 * Posts turns into one ceremony as beats. Only a speaker seated in the circle
 * speaks, the rule of /api/ceremony/[id]/turns; any other turn stays unposted
 * with that reason.
 */
async function circlePoster(ceremonyId: string): Promise<TurnPoster> {
  const ceremony = await wheel().ceremonies.get(ceremonyId)
  if (!ceremony) throw new Error(`No ceremony ${ceremonyId}`)
  const circleId = ceremony.circle_id
  const members = circleId ? membersOf(circleId, (await wheel().edges.list({ to: circleId, limit: "all" })).items) : []
  const circle = circleId ? circleFromNode(await wheel().nodes.get(circleId)) : null
  const seated = new Set<string>([
    ...ceremony.participants,
    ...members.map((m) => m.person_id),
    ...(circle?.facilitator_id ? [circle.facilitator_id] : []),
  ])
  return async (turn) => {
    if (!seated.has(turn.speaker.id)) {
      return { refused: `${turn.speaker.id} is not seated in the circle of ceremony ${ceremonyId}` }
    }
    const beat = await wheel().beats.create(beatForTurn(turn, ceremonyId, ceremony.direction))
    return { beatId: beat.id }
  }
}

/** Posts the chain's unposted turns when a circle is named, then stores the counts on the chain. */
async function settleTurns(repository: string, milestoneNumber: number) {
  const key = turnsKey(repository, milestoneNumber)
  const chain = await getMilestoneChain(redis, repository, milestoneNumber)
  if (!chain) return null
  let run: Awaited<ReturnType<typeof postUnpostedTurns>> | null = null
  // One poster at a time per milestone: two runs would each see a turn unposted and post it twice.
  const lock = `${key}:posting`
  if (chain.ceremonyId && (await redis.set(lock, "1", { nx: true, ex: 120 }))) {
    try {
      run = await postUnpostedTurns(turnStore, key, await circlePoster(chain.ceremonyId), () => new Date().toISOString())
    } catch (err) {
      trace("api.milestone-chain.turns.posterError", { repository, milestoneNumber, error: String(err) })
      run = { posted: [], refused: [], stoppedBy: String(err), counts: countTurns(await readTurns(turnStore, key)) }
    } finally {
      await redis.del(lock)
    }
  }
  const counts = run?.counts ?? countTurns(await readTurns(turnStore, key))
  const latest = (await getMilestoneChain(redis, repository, milestoneNumber)) ?? chain
  latest.turns = counts
  latest.updatedAt = new Date().toISOString()
  await saveMilestoneChain(redis, latest)
  return { chain: latest, turns: counts, posting: run && { posted: run.posted, refused: run.refused, stoppedBy: run.stoppedBy } }
}

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  const { searchParams } = new URL(request.url)
  const repo = searchParams.get("repo")
  const milestone = searchParams.get("milestone")

  if (!repo || !milestone) {
    return NextResponse.json(
      { error: "Bad Request", message: "repo and milestone query params required" },
      { status: 400 }
    )
  }

  const milestoneNumber = parseInt(milestone, 10)
  if (isNaN(milestoneNumber)) {
    return NextResponse.json(
      { error: "Bad Request", message: "milestone must be a number" },
      { status: 400 }
    )
  }

  // Hot path: Redis first
  let chain = await getMilestoneChain(redis, repo, milestoneNumber)
  let source: "redis" | "neon" | null = chain ? "redis" : null

  // Cold path: durable Neon fallback for expired/evicted chains
  if (!chain) {
    const fromNeon = await shadow("get", neon.getMilestoneChain(repo, milestoneNumber))
    if (fromNeon) {
      chain = fromNeon
      source = "neon"
    }
  }

  if (!chain) {
    return NextResponse.json({ exists: false, chain: null, source: null })
  }

  // Surface continuation pointer for operators: a checkpoint that passed, else the engine session
  const continuation = continuationFor(chain, repo, milestoneNumber)
  const proposals = proposeFromLeaves(chain)

  return NextResponse.json({ exists: true, chain, source, continuation, proposals })
}

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const body = await request.json()
    const { action, repository, milestoneNumber } = body

    if (!action || !repository || milestoneNumber === undefined) {
      return NextResponse.json(
        { error: "Bad Request", message: "action, repository, and milestoneNumber required" },
        { status: 400 }
      )
    }

    switch (action) {
      case "get-or-create": {
        const { rootPdeId, ghMilestoneCreatedAt } = body
        if (!rootPdeId) {
          return NextResponse.json(
            { error: "Bad Request", message: "rootPdeId required for get-or-create" },
            { status: 400 }
          )
        }

        // Hot path: Redis drives the authoritative created/exists signal.
        const result = await getOrCreateMilestoneChain(redis, repository, milestoneNumber, rootPdeId)

        // Stamp GitHub's milestone.created_at if provided and not yet set
        if (ghMilestoneCreatedAt && !result.chain.ghMilestoneCreatedAt) {
          result.chain.ghMilestoneCreatedAt = ghMilestoneCreatedAt
          result.chain.updatedAt = new Date().toISOString()
          await redis.set(
            `pde:milestone:${repository}:${milestoneNumber}`,
            JSON.stringify(result.chain)
          )
        }

        trace("api.milestone-chain.getOrCreate", {
          repository,
          milestoneNumber,
          created: result.created,
          rootPdeId: result.chain.rootPdeId,
        })

        // Durable shadow write to Neon (idempotent via ON CONFLICT DO NOTHING).
        await shadow(
          "getOrCreate",
          neon.getOrCreateMilestoneChain(repository, milestoneNumber, rootPdeId)
        )

        return NextResponse.json({
          success: true,
          created: result.created,
          chain: result.chain,
        })
      }

      case "update-status": {
        const { status } = body as { status: MilestoneChainStatus }
        if (!status) {
          return NextResponse.json(
            { error: "Bad Request", message: "status required for update-status" },
            { status: 400 }
          )
        }

        const updated = await updateMilestoneChainStatus(redis, repository, milestoneNumber, status)
        if (!updated) {
          return NextResponse.json(
            { error: "Not Found", message: "Milestone chain not found" },
            { status: 404 }
          )
        }

        // Mirror status change to Neon.
        await shadow(
          "updateStatus",
          neon.updateMilestoneChainStatus(repository, milestoneNumber, status)
        )

        return NextResponse.json({ success: true, chain: updated })
      }

      case "attach-child": {
        const { parentPdeId, childPdeId, issueNumber, leafRef, checkpointId } = body
        if (!parentPdeId || !childPdeId) {
          return NextResponse.json(
            { error: "Bad Request", message: "parentPdeId and childPdeId required" },
            { status: 400 }
          )
        }

        // Validate issueNumber is a positive integer
        if (issueNumber !== undefined && (typeof issueNumber !== "number" || issueNumber < 1 || !Number.isInteger(issueNumber))) {
          return NextResponse.json(
            { error: "Bad Request", message: "issueNumber must be a positive integer" },
            { status: 400 }
          )
        }

        // An issue made from a leaf names the leaf and its checkpoint; both must be on the chain.
        if (leafRef !== undefined || checkpointId !== undefined) {
          if (typeof leafRef !== "string" || typeof checkpointId !== "string") {
            return NextResponse.json(
              { error: "Bad Request", message: "leafRef and checkpointId go together, as strings" },
              { status: 400 }
            )
          }
          const chain = await getMilestoneChain(redis, repository, milestoneNumber)
          if (!chain) {
            return NextResponse.json({ error: "Not Found", message: "Milestone chain not found" }, { status: 404 })
          }
          if (!(chain.checkpoints ?? []).some((c) => c.id === checkpointId)) {
            return NextResponse.json({ error: "Not Found", message: `No checkpoint ${checkpointId} on this chain` }, { status: 404 })
          }
          if (!chain.leaves?.[leafRef]) {
            return NextResponse.json({ error: "Not Found", message: `No leaf ${leafRef} on this chain` }, { status: 404 })
          }
        }

        const { newChild } = await attachChildPde(redis, parentPdeId, childPdeId, issueNumber, {
          repo: repository,
          milestoneNumber,
        })

        // Mirror the edge + counter bump to Neon.
        await shadow(
          "attachChild",
          neon.attachChildPde(parentPdeId, childPdeId, issueNumber, {
            repo: repository,
            milestoneNumber,
          })
        )

        if (typeof leafRef === "string") {
          // attachChildPde rewrote the chain (childCount): read it again before joining the leaf.
          const chain = await getMilestoneChain(redis, repository, milestoneNumber)
          const entry = chain?.leaves?.[leafRef]
          if (chain && entry) {
            entry.childPdeId = childPdeId
            if (issueNumber !== undefined) entry.issueNumber = issueNumber
            chain.updatedAt = new Date().toISOString()
            await saveMilestoneChain(redis, chain)
            trace("api.milestone-chain.leafJoined", { repository, milestoneNumber, leafRef, checkpointId, issueNumber, childPdeId })
          }
        }

        return NextResponse.json({ success: true, newChild })
      }

      case "attach-checkpoint": {
        const checked = checkHandoff(body.handoff)
        if (!checked.ok) {
          return NextResponse.json({ error: "Bad Request", message: checked.message }, { status: 400 })
        }
        const handoff = checked.value
        const chain = await getMilestoneChain(redis, repository, milestoneNumber)
        if (!chain) {
          return NextResponse.json({ error: "Not Found", message: "Milestone chain not found" }, { status: 404 })
        }

        const result = applyCheckpoint(chain, handoff, new Date().toISOString())
        if (result.kind === "conflict") {
          return NextResponse.json(
            { error: "Conflict", message: result.message, latest: result.latest },
            { status: 409 }
          )
        }
        if (result.kind === "attached") await saveMilestoneChain(redis, result.chain)

        // Turns are idempotent on their id, so a repeated handoff records nothing twice.
        const recorded = await recordTurns(turnStore, turnsKey(repository, milestoneNumber), handoff.turns)
        const settled = await settleTurns(repository, milestoneNumber)
        const stored = settled?.chain ?? result.chain

        trace("api.milestone-chain.attachCheckpoint", {
          repository,
          milestoneNumber,
          checkpointId: handoff.checkpoint.id,
          attached: result.kind === "attached",
          leaves: handoff.leaves.length,
          turnsRecorded: recorded.recorded,
          note: "pde-neon.ts holds no checkpoints yet; Redis keeps them without a TTL",
        })

        return NextResponse.json({
          success: true,
          attached: result.kind === "attached",
          alreadyAttached: result.kind === "already-attached",
          chain: stored,
          turns: { ...recorded, ...(settled?.turns ?? {}) },
          posting: settled?.posting ?? null,
          proposals: proposeFromLeaves(stored),
        })
      }

      case "record-turns": {
        const checked = checkTurns(body.turns)
        if (!checked.ok) {
          return NextResponse.json({ error: "Bad Request", message: checked.message }, { status: 400 })
        }
        const chain = await getMilestoneChain(redis, repository, milestoneNumber)
        if (!chain) {
          return NextResponse.json({ error: "Not Found", message: "Milestone chain not found" }, { status: 404 })
        }
        const recorded = await recordTurns(turnStore, turnsKey(repository, milestoneNumber), checked.value)
        const settled = await settleTurns(repository, milestoneNumber)
        trace("api.milestone-chain.recordTurns", { repository, milestoneNumber, ...recorded, ...(settled?.turns ?? {}) })
        return NextResponse.json({
          success: true,
          turns: { ...recorded, ...(settled?.turns ?? {}) },
          posting: settled?.posting ?? null,
        })
      }

      case "name-circle": {
        const { ceremonyId, circleId } = body
        if (typeof ceremonyId !== "string" || !ceremonyId.trim()) {
          return NextResponse.json({ error: "Bad Request", message: "ceremonyId required for name-circle" }, { status: 400 })
        }
        const chain = await getMilestoneChain(redis, repository, milestoneNumber)
        if (!chain) {
          return NextResponse.json({ error: "Not Found", message: "Milestone chain not found" }, { status: 404 })
        }
        const ceremony = await wheel().ceremonies.get(ceremonyId)
        if (!ceremony) {
          return NextResponse.json({ error: "Not Found", message: `No ceremony ${ceremonyId}` }, { status: 404 })
        }
        if (isPdeOpeningCeremony(ceremony, chain.rootPdeId)) {
          return NextResponse.json(
            {
              error: "Conflict",
              message: `Ceremony ${ceremonyId} is the opening ceremony of pde:${chain.rootPdeId}; memory leaves it out of the PDE's scope (W11), so no turn posted there would be found`,
            },
            { status: 409 }
          )
        }
        const closed = await wheel().ceremonies.list({ closes: ceremonyId, limit: 1 })
        if (closed.items.length) {
          return NextResponse.json({ error: "Conflict", message: `Ceremony ${ceremonyId} is closed` }, { status: 409 })
        }
        if (circleId !== undefined && ceremony.circle_id && circleId !== ceremony.circle_id) {
          return NextResponse.json(
            { error: "Bad Request", message: `Ceremony ${ceremonyId} is held in circle ${ceremony.circle_id}, not ${circleId}` },
            { status: 400 }
          )
        }

        chain.ceremonyId = ceremonyId
        chain.circleId = typeof circleId === "string" ? circleId : ceremony.circle_id ?? undefined
        chain.updatedAt = new Date().toISOString()
        await saveMilestoneChain(redis, chain)

        const settled = await settleTurns(repository, milestoneNumber)
        trace("api.milestone-chain.nameCircle", {
          repository,
          milestoneNumber,
          ceremonyId,
          circleId: chain.circleId,
          ...(settled?.turns ?? {}),
        })
        return NextResponse.json({
          success: true,
          chain: settled?.chain ?? chain,
          turns: settled?.turns ?? null,
          posting: settled?.posting ?? null,
        })
      }

      case "list-children": {
        const chain = await getMilestoneChain(redis, repository, milestoneNumber)
        if (!chain) {
          return NextResponse.json(
            { error: "Not Found", message: "Milestone chain not found" },
            { status: 404 }
          )
        }

        const children = await listChildPdes(redis, chain.rootPdeId)
        trace("api.milestone-chain.listChildren", {
          repository,
          milestoneNumber,
          rootPdeId: chain.rootPdeId,
          count: children.length,
        })

        return NextResponse.json({ success: true, children, chain })
      }

      case "detach-child": {
        const { childPdeId: detachId } = body
        if (!detachId) {
          return NextResponse.json(
            { error: "Bad Request", message: "childPdeId required for detach-child" },
            { status: 400 }
          )
        }

        const chain = await getMilestoneChain(redis, repository, milestoneNumber)
        if (!chain) {
          return NextResponse.json(
            { error: "Not Found", message: "Milestone chain not found" },
            { status: 404 }
          )
        }

        const removed = await detachChildPde(redis, chain.rootPdeId, detachId, {
          repo: repository,
          milestoneNumber,
        })

        // Neon shadow — durable parity for detach-child (loop-4)
        await shadow(
          "detachChild",
          neon.detachChildPde(chain.rootPdeId, detachId, { repo: repository, milestoneNumber }),
        )

        return NextResponse.json({ success: true, removed })
      }

      case "reset-root": {
        const { rootPdeId: newRootId } = body
        if (!newRootId) {
          return NextResponse.json(
            { error: "Bad Request", message: "rootPdeId required for reset-root" },
            { status: 400 }
          )
        }

        const updated = await updateMilestoneChainRootPde(
          redis,
          repository,
          milestoneNumber,
          newRootId,
        )
        if (!updated) {
          return NextResponse.json(
            { error: "Not Found", message: "Milestone chain not found" },
            { status: 404 }
          )
        }

        // Mirror to Neon if possible — currently no dedicated function,
        // so we trace the gap
        trace("api.milestone-chain.resetRoot.neonGap", {
          repository,
          milestoneNumber,
          newRootPdeId: newRootId,
          note: "pde-neon.ts does not implement resetRoot yet",
        })

        return NextResponse.json({ success: true, chain: updated })
      }

      case "backfill-gh-created-at": {
        let chain = await getMilestoneChain(redis, repository, milestoneNumber)
        if (!chain) {
          return NextResponse.json(
            { error: "Not Found", message: "Milestone chain not found" },
            { status: 404 }
          )
        }

        if (chain.ghMilestoneCreatedAt) {
          return NextResponse.json({
            success: true,
            alreadySet: true,
            ghMilestoneCreatedAt: chain.ghMilestoneCreatedAt,
            chain,
          })
        }

        // Fire-and-forget-safe: attempt GitHub API, but never fail the response
        let ghCreatedAt: string | null = null
        try {
          const ghToken = process.env.GITHUB_TOKEN
          if (!ghToken) throw new Error("GITHUB_TOKEN not configured")
          const [ghOwner, ghRepo] = String(repository).split("/")
          const milestone = await createGithubActions({
            token: ghToken,
            fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
          }).getMilestone({ owner: ghOwner, repo: ghRepo }, Number(milestoneNumber))
          ghCreatedAt = milestone.created_at ?? null
        } catch (err) {
          trace("api.milestone-chain.backfill-gh-created-at.github-error", {
            repository,
            milestoneNumber,
            error: String(err),
          })
          return NextResponse.json({
            success: false,
            message: `GitHub API call failed: ${String(err)}`,
            chain,
          })
        }

        if (ghCreatedAt) {
          const updated = await stampGhMilestoneCreatedAt(redis, repository, milestoneNumber, ghCreatedAt)
          if (updated) chain = updated
        }

        return NextResponse.json({
          success: true,
          backfilled: !!ghCreatedAt,
          ghMilestoneCreatedAt: ghCreatedAt,
          chain,
        })
      }

      case "resolve-child": {
        const { oldChildPdeId, newChildPdeId } = body
        if (!oldChildPdeId || !newChildPdeId) {
          return NextResponse.json(
            { error: "Bad Request", message: "oldChildPdeId and newChildPdeId required for resolve-child" },
            { status: 400 }
          )
        }

        const chain = await getMilestoneChain(redis, repository, milestoneNumber)
        if (!chain) {
          return NextResponse.json(
            { error: "Not Found", message: "Milestone chain not found" },
            { status: 404 }
          )
        }

        const result = await resolveChildPde(
          redis,
          chain.rootPdeId,
          oldChildPdeId,
          newChildPdeId,
          { repo: repository, milestoneNumber }
        )

        // Neon shadow — durable parity for resolve-child (loop-4)
        await shadow(
          "resolveChild",
          neon.resolveChildPde(chain.rootPdeId, oldChildPdeId, newChildPdeId, { repo: repository, milestoneNumber }),
        )

        trace("api.milestone-chain.resolveChild", {
          repository,
          milestoneNumber,
          oldChildPdeId,
          newChildPdeId,
          ...result,
        })

        return NextResponse.json({ success: true, ...result })
      }

      case "reconcile-count": {
        const result = await reconcileMilestoneChainCount(redis, repository, milestoneNumber)
        if (!result) {
          return NextResponse.json(
            { error: "Not Found", message: "Milestone chain not found" },
            { status: 404 }
          )
        }

        return NextResponse.json({
          success: true,
          corrected: result.corrected,
          previousCount: result.previousCount,
          chain: result.chain,
        })
      }

      // ── Operator action: retry invalid-JSON child decomposition via miaco steer (AA) ──
      // POST { action: "retry-child-decomposition", repository, milestoneNumber, childPdeId, workdir?, prompt? }
      //
      // Requires MIADI_MIACO_BIN env var pointing to the absolute miaco binary path.
      // When workdir + a real UUID childPdeId are both supplied AND MIADI_MIACO_BIN is set,
      // executes `miaco steer` directly and resolves the chain entry if a new UUID is recovered.
      // In any other case, returns a deferred response with the exact command to run manually.
      case "retry-child-decomposition": {
        const { childPdeId: retryChildId, workdir: retryWorkdir, prompt: retryPrompt } = body
        if (!retryChildId) {
          return NextResponse.json(
            { error: "Bad Request", message: "childPdeId required for retry-child-decomposition" },
            { status: 400 }
          )
        }

        const retryChain = await getMilestoneChain(redis, repository, milestoneNumber)
        if (!retryChain) {
          return NextResponse.json(
            { error: "Not Found", message: "Milestone chain not found" },
            { status: 404 }
          )
        }

        // Anchored validator — only for identity checks, never for extraction from multi-line output
        const UUID_VALIDATOR_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        // Unanchored extractor — for scanning arbitrary output that may contain UUIDs anywhere
        const UUID_EXTRACT_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

        const isRealUuid = UUID_VALIDATOR_RE.test(retryChildId)

        // Resolve miaco binary from explicit env — do not rely on process PATH in production.
        const miacoBin = process.env.MIADI_MIACO_BIN ?? null

        const deferReason = !miacoBin
          ? "MIADI_MIACO_BIN is not set — cannot safely resolve the miaco binary in this environment. Set MIADI_MIACO_BIN to the absolute binary path and retry."
          : !retryWorkdir
            ? "workdir is required for automated retry — provide it in the POST body"
            : !isRealUuid
              ? "childPdeId is synthetic (no real miaco session yet) — use a full re-decompose command instead"
              : null

        if (deferReason) {
          const steerCmd = isRealUuid
            ? `${miacoBin ?? "miaco"} steer --pde ${retryChildId} --json -w <workdir> -p "Your last output contained invalid JSON. Re-emit as valid JSON only."`
            : `${miacoBin ?? "miaco"} decompose run --parent ${retryChain.rootPdeId} --child-kind issue --format json -p "<issue prompt>" -w <workdir>`

          trace("api.milestone-chain.retryChildDecomposition.deferred", {
            repository,
            milestoneNumber,
            childPdeId: retryChildId,
            isRealUuid,
            miacoBinSet: !!miacoBin,
            reason: deferReason,
          })

          return NextResponse.json({
            success: false,
            retryDeferred: true,
            reason: deferReason,
            steerCommand: steerCmd,
            resolveCommand: `POST /api/pde/milestone-chain { action: "resolve-child", repository: "${repository}", milestoneNumber: ${milestoneNumber}, oldChildPdeId: "${retryChildId}", newChildPdeId: "<recovered-uuid>" }`,
            note: "Run steerCommand from workspace root, then call resolve-child with the recovered UUID.",
          })
        }

        // Validate workdir: must be an absolute path (no null bytes, no traversal tricks).
        if (!retryWorkdir.startsWith("/") || retryWorkdir.includes("\0")) {
          return NextResponse.json(
            { error: "Bad Request", message: "workdir must be an absolute path" },
            { status: 400 }
          )
        }

        // workdir + real UUID + resolved binary present — exec steer directly.
        // execFileSync passes args as an array; no shell is involved, so workdir/prompt
        // cannot be shell-injected regardless of their content.
        try {
          const { execFileSync } = await import("child_process")
          const steerPromptText =
            retryPrompt ??
            "Your last output contained invalid JSON. Please re-emit the decomposition result as valid JSON only, with no additional prose."

          const steerArgs = [
            "steer",
            "--pde", retryChildId,
            "--json",
            "--no-persist",
            "-w", retryWorkdir,
            "-p", steerPromptText,
          ]

          const steerRaw = execFileSync(/*turbopackIgnore: true*/ miacoBin!, steerArgs, {
            encoding: "utf8",
            timeout: 60_000,
            cwd: retryWorkdir,
          })

          // Two-pass UUID extraction: JSON line first, then unanchored regex over full output.
          // UUID_EXTRACT_RE (unanchored) is required here — UUID_VALIDATOR_RE anchors at line
          // boundaries and will never match inside a multi-line string.
          let recoveredUuid: string | null = null
          for (const line of steerRaw.split("\n")) {
            const trimmed = line.trim()
            if (trimmed.startsWith("{")) {
              try {
                recoveredUuid = (JSON.parse(trimmed) as { uuid?: string }).uuid ?? null
              } catch { /* non-JSON line — skip */ }
            }
            if (recoveredUuid) break
          }
          if (!recoveredUuid) {
            const m = steerRaw.match(UUID_EXTRACT_RE)
            recoveredUuid = m?.[0] ?? null
          }

          // Guard: recovered UUID must differ from the input child we are retrying.
          if (recoveredUuid === retryChildId) recoveredUuid = null

          trace("api.milestone-chain.retryChildDecomposition.steer", {
            repository,
            milestoneNumber,
            childPdeId: retryChildId,
            recoveredUuid,
          })

          if (recoveredUuid) {
            const resolveResult = await resolveChildPde(
              redis,
              retryChain.rootPdeId,
              retryChildId,
              recoveredUuid,
              { repo: repository, milestoneNumber }
            )
            return NextResponse.json({
              success: true,
              recoveredUuid,
              resolved: resolveResult.resolved,
              alreadyResolved: resolveResult.alreadyResolved,
            })
          }

          // Steer ran but emitted no recoverable UUID — record the failure so
          // operators can distinguish "never retried" from "retry yielded no UUID".
          // Isolated try/catch: recording errors must NOT fall through to the
          // exec-error catch below, which would misclassify a Redis/Neon write
          // failure as an execution failure and emit a wrong reason + wrong HTTP shape.
          const noUuidFailure = {
            childPdeId: retryChildId,
            parentPdeId: retryChain.rootPdeId,
            repository,
            milestoneNumber,
            reason: "no-uuid" as const,
            attemptedAt: new Date().toISOString(),
          }
          let noUuidRecording: { recorded: boolean; shadowRecorded: boolean }
          try {
            noUuidRecording = await recordRetryFailureWithShadow(
              () => markChildRetryFailed(redis, noUuidFailure),
              () => neon.recordChildRetryFailure(noUuidFailure),
            )
          } catch (recordErr) {
            // The exec itself succeeded (no UUID was emitted); only the failure
            // recording threw.  Return an honest error shape so the operator
            // knows the real cause rather than seeing a fabricated "exec-error".
            return NextResponse.json(
              {
                success: false,
                retryFailure: { recorded: false, shadowRecorded: false, reason: "no-uuid" },
                error: "Failed to record no-uuid retry failure",
                message: String(recordErr),
                note: "Steer ran and emitted no UUID, but the failure could not be persisted.",
              },
              { status: 500 }
            )
          }

          return NextResponse.json(
            {
              success: false,
              retryFailure: { ...noUuidRecording, reason: "no-uuid" },
              note: "Steer executed but no new UUID emitted — child may already be valid or steer needs a different prompt.",
              rawTail: steerRaw.slice(-300),
            },
            { status: 422 }
          )
        } catch (execErr) {
          const execFailure = {
            childPdeId: retryChildId,
            parentPdeId: retryChain.rootPdeId,
            repository,
            milestoneNumber,
            reason: "exec-error" as const,
            errorMessage: String(execErr),
            attemptedAt: new Date().toISOString(),
          }
          // Isolated try/catch: recording errors must NOT escape to the outer
          // catch, which would emit a generic 500 and drop the retryFailure shape.
          let execRecording: { recorded: boolean; shadowRecorded: boolean }
          try {
            execRecording = await recordRetryFailureWithShadow(
              () => markChildRetryFailed(redis, execFailure),
              () => neon.recordChildRetryFailure(execFailure),
            )
          } catch (recordErr) {
            // Steer threw (exec-error) AND the failure recording also threw.
            // Return an honest structured response so the operator sees both facts.
            return NextResponse.json(
              {
                success: false,
                retryFailure: { recorded: false, shadowRecorded: false, reason: "exec-error" },
                error: "Steer exec failed and failure recording also failed",
                execError: String(execErr),
                recordError: String(recordErr),
                note: "Steer execution failed; the exec-error could not be persisted to Redis/Neon.",
              },
              { status: 500 }
            )
          }

          trace("api.milestone-chain.retryChildDecomposition.execError", {
            repository,
            milestoneNumber,
            childPdeId: retryChildId,
            error: String(execErr),
          })
          return NextResponse.json(
            {
              success: false,
              retryFailure: { ...execRecording, reason: "exec-error" },
              error: "Steer exec failed",
              message: String(execErr),
            },
            { status: 500 }
          )
        }
      }

      default:
        return NextResponse.json(
          { error: "Bad Request", message: `Unknown action: ${action}` },
          { status: 400 }
        )
    }
  } catch (error) {
    trace("api.milestone-chain.error", { error: String(error) })
    return NextResponse.json(
      { error: "Internal Server Error", message: String(error) },
      { status: 500 }
    )
  }
}
