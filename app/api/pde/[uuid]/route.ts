/**
 * GET /api/pde/[uuid]
 * Retrieve a single PDE decomposition by UUID: Redis first, then the `.pde/`
 * filesystem roots. 404 only when both miss.
 *
 * Response: PdeDetailResponse (lib/pde-types.ts).
 *
 * Ref: jgwill/Miadi — fs+redis merge for the /pde web UI.
 */

import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import { getPdeWithValidation } from "@/lib/pde-redis"
import { getFsDecomposition } from "@/lib/pde/fs-store"
import { validateApiToken } from "@/lib/api-access"
import type { PdeDetailResponse } from "@/lib/pde-types"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

async function validateToken(request: Request): Promise<boolean> {
  return validateApiToken(request)
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  try {
    if (!(await validateToken(request))) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Invalid or missing bearer token" },
        { status: 401 },
      )
    }

    const { uuid } = await params
    trace("pde.get.received", { uuid })

    let redisResult: Awaited<ReturnType<typeof getPdeWithValidation>> = null
    try {
      redisResult = await getPdeWithValidation(redis, uuid)
    } catch (error) {
      trace("pde.get.redis.unavailable", { uuid, message: String(error) })
      redisResult = null
    }

    if (redisResult) {
      // Served from Redis; the on-disk copy, when present, adds folder provenance only.
      const fsCopy = await getFsDecomposition(uuid)
      trace("pde.get.ok", { uuid, source: "redis", hasValidation: !!redisResult.validation })
      const body: PdeDetailResponse = {
        ...redisResult.event,
        validation: redisResult.validation ?? redisResult.event.validation ?? null,
        source: "redis",
        ...(fsCopy
          ? {
              folderPath: fsCopy.folderPath,
              root: fsCopy.root,
              episode: fsCopy.episode,
              workspace: fsCopy.workspace,
              branch: fsCopy.branch,
              worktree: fsCopy.worktree,
              meta: fsCopy.meta,
              artifacts: fsCopy.artifacts,
              steers: fsCopy.steers,
            }
          : {}),
      }
      return NextResponse.json(body)
    }

    const fsResult = await getFsDecomposition(uuid)
    if (!fsResult) {
      return NextResponse.json(
        { error: "Not Found", message: `Decomposition ${uuid} not found` },
        { status: 404 },
      )
    }

    trace("pde.get.ok", { uuid, source: "fs", episode: fsResult.episode })
    const body: PdeDetailResponse = {
      ...fsResult.event,
      validation: null,
      source: "fs",
      folderPath: fsResult.folderPath,
      root: fsResult.root,
      episode: fsResult.episode,
      workspace: fsResult.workspace,
      branch: fsResult.branch,
      worktree: fsResult.worktree,
      meta: fsResult.meta,
      artifacts: fsResult.artifacts,
      steers: fsResult.steers,
    }
    return NextResponse.json(body)
  } catch (error) {
    console.error("Error fetching PDE decomposition:", error)
    return NextResponse.json(
      { error: "Internal server error", message: String(error) },
      { status: 500 },
    )
  }
}
