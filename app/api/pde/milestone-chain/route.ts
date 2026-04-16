/**
 * POST /api/pde/milestone-chain
 * GET  /api/pde/milestone-chain?repo=owner/repo&milestone=42
 *
 * Manages milestone chains — lifecycle tracking for milestone-scoped PDE orchestration.
 * Uses idempotent get-or-create (SETNX) to prevent race conditions from duplicate webhooks.
 *
 * POST body:
 *   { action: "get-or-create", repository: string, milestoneNumber: number, rootPdeId: string }
 *   { action: "update-status", repository: string, milestoneNumber: number, status: MilestoneChainStatus }
 *   { action: "attach-child", repository: string, milestoneNumber: number, parentPdeId: string, childPdeId: string, issueNumber?: number }
 */

import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import type { MilestoneChain, MilestoneChainStatus } from "@/lib/pde-types"
import {
  getOrCreateMilestoneChain,
  getMilestoneChain,
  updateMilestoneChainStatus,
  attachChildPde,
} from "@/lib/pde-redis"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

export async function GET(request: NextRequest) {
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

  const chain = await getMilestoneChain(redis, repo, milestoneNumber)
  if (!chain) {
    return NextResponse.json({ exists: false, chain: null })
  }

  return NextResponse.json({ exists: true, chain })
}

export async function POST(request: NextRequest) {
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
        const { rootPdeId } = body
        if (!rootPdeId) {
          return NextResponse.json(
            { error: "Bad Request", message: "rootPdeId required for get-or-create" },
            { status: 400 }
          )
        }

        const result = await getOrCreateMilestoneChain(redis, repository, milestoneNumber, rootPdeId)
        trace("api.milestone-chain.getOrCreate", {
          repository,
          milestoneNumber,
          created: result.created,
          rootPdeId: result.chain.rootPdeId,
        })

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

        return NextResponse.json({ success: true, chain: updated })
      }

      case "attach-child": {
        const { parentPdeId, childPdeId, issueNumber } = body
        if (!parentPdeId || !childPdeId) {
          return NextResponse.json(
            { error: "Bad Request", message: "parentPdeId and childPdeId required" },
            { status: 400 }
          )
        }

        await attachChildPde(redis, parentPdeId, childPdeId, issueNumber, {
          repo: repository,
          milestoneNumber,
        })

        return NextResponse.json({ success: true })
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
