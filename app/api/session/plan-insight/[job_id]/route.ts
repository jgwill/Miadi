/**
 * GET /api/session/plan-insight/[job_id]
 *
 * Polls job state and returns result including miette_perspective content
 * when processing is complete. The caller (hook) writes miette_perspective.md
 * to disk — no filesystem mount back into /src/_sessiondata required.
 *
 * Part of the Mighty Eagle pattern — jgwill/Miadi#354.
 *
 * Auth: Authorization: Bearer <MIADI_API_TOKEN_READER | MIADI_API_TOKEN_WRITER>
 * — the same reader-tier gate the sibling POST enforces. Added 2026-08-13 for
 * jgwill/Miadi#607 finding 1: this route echoes session-context lines that the
 * background job read from the sessiondata filesystem, and it answered without
 * any token through the public ngrok door.
 */

import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import type { PlanInsightJob } from "@/lib/plan-insight/types"
import { isReaderToken } from "@/lib/api-tokens"

// ─── Redis ───────────────────────────────────────────────────────────────────

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

const KEY_PREFIX_JOB = "plan-insight:job:"

// ─── Auth ────────────────────────────────────────────────────────────────────
// Identical to the sibling POST route's gate (../route.ts) — deliberately the
// same mechanism, invented nowhere: a Bearer token that isReaderToken accepts.

function validateToken(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization")
  if (!authHeader?.startsWith("Bearer ")) return false
  const token = authHeader.substring(7)
  return isReaderToken(token)
}

// ─── GET handler ─────────────────────────────────────────────────────────────

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ job_id: string }> }
) {
  try {
    if (!validateToken(request)) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Invalid or missing bearer token" },
        { status: 401 }
      )
    }

    const { job_id } = await params

    if (!job_id) {
      return NextResponse.json(
        { error: "Bad Request", message: "job_id is required" },
        { status: 400 }
      )
    }

    trace("plan-insight.get.poll", { job_id })

    const raw = await redis.get<string>(KEY_PREFIX_JOB + job_id)
    if (!raw) {
      return NextResponse.json(
        { error: "Not Found", message: "Job not found or expired" },
        { status: 404 }
      )
    }

    const job: PlanInsightJob =
      typeof raw === "string" ? JSON.parse(raw) : (raw as unknown as PlanInsightJob)

    const response: Record<string, unknown> = {
      job_id: job.job_id,
      status: job.status,
      idempotency_key: job.idempotency_key,
      session_id: job.payload.session_id,
      plan_filename: job.payload.plan_filename,
      source_agent: job.payload.source_agent,
      created_at: job.created_at,
      updated_at: job.updated_at,
    }

    if (job.status === "completed" && job.result) {
      response.result = job.result
      // Top-level convenience field for hook write-back
      response.miette_perspective = job.result.miette_perspective
    }

    if (job.status === "failed") {
      response.error = job.error
    }

    return NextResponse.json(response, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    })
  } catch (error) {
    console.error("plan-insight GET error:", error)
    trace("plan-insight.get.error", { error: String(error) })
    return NextResponse.json(
      { error: "Internal server error", message: String(error) },
      { status: 500 }
    )
  }
}
