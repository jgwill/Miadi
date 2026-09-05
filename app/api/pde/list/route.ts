/**
 * GET /api/pde/list
 * List PDE decompositions merged from Redis and the `.pde/` filesystem roots.
 *
 * Query params:
 *   ?limit=20    — max results (1–100, default 20)
 *   ?session=ID  — scope to a specific session
 *   ?workspace=ID — scope to one workspace (stc-workspaces id, or "miadi-chronicle"); omit or "all" for every root
 *
 * Response: PdeListResponse (lib/pde-types.ts). Redis is optional: an
 * unreachable Redis yields zero redis items, never a 500.
 *
 * Ref: jgwill/Miadi — fs+redis merge for the /pde web UI.
 */

import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import { listPdeDecompositions } from "@/lib/pde-redis"
import { listFsDecompositions, listFsWorkspaces, pdeRoots } from "@/lib/pde/fs-store"
import { isReaderToken } from "@/lib/api-tokens"
import type { PdeListResponse, PdeSummary } from "@/lib/pde-types"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

function validateToken(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false
  const token = authHeader.substring(7)
  return isReaderToken(token)
}

function byTimestampDesc(a: PdeSummary, b: PdeSummary): number {
  return a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0
}

export async function GET(request: NextRequest) {
  try {
    if (!validateToken(request)) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Invalid or missing bearer token" },
        { status: 401 },
      )
    }

    const url = new URL(request.url)
    const limitParam = parseInt(url.searchParams.get("limit") || "20", 10)
    const limit = Math.max(1, Math.min(isNaN(limitParam) ? 20 : limitParam, 100))
    const sessionId = url.searchParams.get("session") || undefined
    const workspaceParam = url.searchParams.get("workspace")?.trim() || ""
    const workspace = workspaceParam && workspaceParam !== "all" ? workspaceParam : null

    trace("pde.list.received", { limit, sessionId, workspace })

    // Redis records carry no workspace; a workspace filter is a disk-only view.
    let redisItems: PdeSummary[] = []
    if (!workspace) {
      try {
        redisItems = await listPdeDecompositions(redis, { sessionId, limit })
      } catch (error) {
        trace("pde.list.redis.unavailable", { message: String(error) })
        redisItems = []
      }
    }

    const fsItems = await listFsDecompositions({ sessionId, limit, workspace: workspace ?? undefined })
    const workspaces = listFsWorkspaces()

    // Merge by id. Redis wins for hasValidation; fs contributes folderPath/root/episode/...
    const merged = new Map<string, PdeSummary>()
    for (const item of fsItems) {
      merged.set(item.id, { ...item, source: "fs" })
    }
    const redisIds = new Set<string>()
    for (const item of redisItems) {
      redisIds.add(item.id)
      const existing = merged.get(item.id)
      merged.set(item.id, {
        ...existing,
        ...item,
        hasValidation: item.hasValidation,
        source: "redis",
      })
    }

    const items = Array.from(merged.values()).sort(byTimestampDesc).slice(0, limit)
    const sources = {
      fs: items.filter((i) => i.folderPath !== undefined).length,
      redis: items.filter((i) => redisIds.has(i.id)).length,
    }
    const roots = pdeRoots()

    trace("pde.list.ok", { count: items.length, sessionId, sources })

    const body: PdeListResponse = {
      items,
      count: items.length,
      limit,
      sessionId: sessionId ?? null,
      sources,
      roots,
      workspaces,
      workspace,
    }
    return NextResponse.json(body)
  } catch (error) {
    console.error("Error listing PDE decompositions:", error)
    return NextResponse.json(
      { error: "Internal server error", message: String(error) },
      { status: 500 },
    )
  }
}
