/**
 * POST /api/session/plan-insight
 *
 * Receives Claude Code ExitPlanMode plan events, deduplicates by
 * sha256(session_id + plan_filename), stores job state in Upstash Redis,
 * and triggers async perspective generation.
 *
 * Part of the Mighty Eagle pattern — jgwill/Miadi#354.
 *
 * Auth: Authorization: Bearer <MIADI_API_TOKEN_READER | MIADI_API_TOKEN_WRITER>
 */

import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { createHash, randomUUID } from "crypto"
import { trace } from "@/lib/tracer"
import { generatePerspective } from "@/lib/plan-insight/generatePerspective"
import { isAcceptableSessionFolder } from "@/lib/plan-insight/readSessionContext"
import type { PlanInsightPayload, PlanInsightJob } from "@/lib/plan-insight/types"
import { isReaderToken } from "@/lib/api-tokens"

// ─── Redis ───────────────────────────────────────────────────────────────────

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

const JOB_TTL = 7 * 24 * 60 * 60 // 7 days
const KEY_PREFIX_JOB = "plan-insight:job:"
const KEY_PREFIX_IDEM = "plan-insight:idempotency:"

// ─── Auth ────────────────────────────────────────────────────────────────────

function validateToken(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization")
  if (!authHeader?.startsWith("Bearer ")) return false
  const token = authHeader.substring(7)
  return isReaderToken(token)
}

// ─── Idempotency key ─────────────────────────────────────────────────────────

function computeIdempotencyKey(sessionId: string, planFilename: string, planContent: string): string {
  return createHash("sha256").update(sessionId + planFilename + planContent).digest("hex")
}

// ─── Background processor ────────────────────────────────────────────────────

async function processJob(job: PlanInsightJob): Promise<void> {
  const jobKey = KEY_PREFIX_JOB + job.job_id

  try {
    // Mark as processing
    const updatedJob: PlanInsightJob = {
      ...job,
      status: "processing",
      updated_at: new Date().toISOString(),
    }
    await redis.set(jobKey, JSON.stringify(updatedJob), { ex: JOB_TTL })

    // Generate Mia + Miette perspective
    const result = await generatePerspective(job.payload, job.job_id)
    result.idempotency_key = job.idempotency_key

    // Mark as completed
    const completedJob: PlanInsightJob = {
      ...updatedJob,
      status: "completed",
      updated_at: new Date().toISOString(),
      result,
    }
    await redis.set(jobKey, JSON.stringify(completedJob), { ex: JOB_TTL })

    trace("plan-insight.job.completed", {
      job_id: job.job_id,
      session_id: job.payload.session_id,
      stc_status: result.stc_reference?.status,
      trace_status: result.trace_reference?.status,
    })
  } catch (err: any) {
    const failedJob: PlanInsightJob = {
      ...job,
      status: "failed",
      updated_at: new Date().toISOString(),
      error: err?.message || String(err),
    }
    await redis.set(jobKey, JSON.stringify(failedJob), { ex: JOB_TTL })

    trace("plan-insight.job.failed", {
      job_id: job.job_id,
      error: failedJob.error,
    })
  }
}

// ─── POST handler ─────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    trace("plan-insight.post.received", { url: request.url })

    if (!validateToken(request)) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Invalid or missing bearer token" },
        { status: 401 }
      )
    }

    const body: Partial<PlanInsightPayload> = await request.json()

    // Validate required fields
    const required: (keyof PlanInsightPayload)[] = [
      "plan_content",
      "plan_path",
      "plan_filename",
      "session_id",
      "session_folder",
      "source_agent",
    ]
    const missing = required.filter((f) => !body[f])
    if (missing.length > 0) {
      return NextResponse.json(
        { error: "Bad Request", message: `Missing required fields: ${missing.join(", ")}` },
        { status: 400 }
      )
    }

    // CONTAINMENT — jgwill/Miadi#607 finding 1. `session_folder` reaches
    // fs.readFile in the background job and its contents are echoed back
    // through the job GET route, so only a folder inside the sessiondata
    // root(s) is accepted (realpath-checked when it exists, lexically when it
    // does not — see lib/plan-insight/readSessionContext.ts, which re-checks
    // with realpath before any byte is read). The attempted path is deliberately
    // NOT echoed back into the response; it goes to the server-side trace only.
    if (!(await isAcceptableSessionFolder(body.session_folder))) {
      trace("plan-insight.post.session_folder_rejected", {
        session_id: body.session_id,
        session_folder: body.session_folder,
      })
      return NextResponse.json(
        {
          error: "Bad Request",
          message:
            "session_folder must be an absolute path inside the sessiondata root " +
            "(MIADI_SESSIONDATA_ROOT, default /src/_sessiondata)",
        },
        { status: 400 }
      )
    }

    const payload = body as PlanInsightPayload
    const idempotencyKey = computeIdempotencyKey(payload.session_id, payload.plan_filename, payload.plan_content)
    const idemRedisKey = KEY_PREFIX_IDEM + idempotencyKey

    // Atomic claim: SET NX ensures only one writer wins even under concurrent requests
    const jobId = randomUUID()
    const claimed = await redis.set(idemRedisKey, jobId, { nx: true, ex: JOB_TTL })
    if (!claimed) {
      // Lost the race — fetch what was stored by the winner
      const existingJobId = await redis.get<string>(idemRedisKey)
      trace("plan-insight.post.duplicate", {
        idempotency_key: idempotencyKey,
        existing_job_id: existingJobId,
      })
      return NextResponse.json(
        {
          status: "duplicate",
          idempotency_key: idempotencyKey,
          existing_job_id: existingJobId ?? "unknown",
        },
        { status: 409 }
      )
    }

    // Create job
    const now = new Date().toISOString()

    const job: PlanInsightJob = {
      job_id: jobId,
      idempotency_key: idempotencyKey,
      status: "queued",
      payload,
      created_at: now,
      updated_at: now,
    }

    // Persist job state (idempotency key was already set atomically above)
    await redis.set(KEY_PREFIX_JOB + jobId, JSON.stringify(job), { ex: JOB_TTL })

    trace("plan-insight.post.accepted", {
      job_id: jobId,
      idempotency_key: idempotencyKey,
      session_id: payload.session_id,
      plan_filename: payload.plan_filename,
      source_agent: payload.source_agent,
    })

    // Trigger background processing (non-blocking — hook returns fast)
    Promise.resolve()
      .then(() => processJob(job))
      .catch((err) => {
        trace("plan-insight.background.error", { job_id: jobId, error: String(err) })
      })

    return NextResponse.json(
      {
        status: "processing",
        job_id: jobId,
        idempotency_key: idempotencyKey,
      },
      { status: 202 }
    )
  } catch (error) {
    console.error("plan-insight POST error:", error)
    trace("plan-insight.post.error", { error: String(error) })
    return NextResponse.json(
      { error: "Internal server error", message: String(error) },
      { status: 500 }
    )
  }
}
