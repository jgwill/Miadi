/**
 * POST /api/pde/webhook
 * Webhook endpoint for receiving PDE decomposition payloads from mcp-miadi-code-pde.
 * Stores in Redis under PDE_ROOT_KEY/{id} and optionally triggers .github-hooks/pde-received.
 * 
 * Environment variables:
 *   PDE_ROOT_KEY                — Redis key prefix (default: "pde:decompositions")
 *   PDE_GITHUB_TRIGGER_SESSION  — If "true", triggers .github-hooks/pde-received hook
 *   MIADI_API_TOKEN_WRITER      — Bearer token for authentication (a write needs the writer tier)
 *   EH_PDE_TTL                  — Redis TTL in seconds (default: 2592000 = 30 days)
 */

import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import { exec } from "child_process"
import { promises as fs } from "fs"
import { join } from "path"
import type { PdeStoredEvent, StoredDecomposition, DecompositionResult } from "@/lib/pde-types"
import { validateApiToken } from "@/lib/api-access"
import { storePdeDecomposition } from "@/lib/pde-redis"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

interface PdeWebhookPayload {
  decomposition: StoredDecomposition
  rootKey: string
  workdir: string
  sentAt: string
}

// A write: the writer token or a person whose role writes. The reader tier
// once stored and overwrote decompositions here (jgwill/Miadi#712).
async function validateToken(request: Request): Promise<boolean> {
  return validateApiToken(request, true)
}

export async function POST(request: NextRequest) {
  try {
    trace("pde.webhook.received", { url: request.url })

    if (!(await validateToken(request))) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Invalid or missing bearer token" },
        { status: 401 }
      )
    }

    const body: PdeWebhookPayload = await request.json()

    if (!body.decomposition?.id || !body.decomposition?.result?.primary) {
      return NextResponse.json(
        { error: "Bad Request", message: "decomposition.id and decomposition.result.primary are required" },
        { status: 400 }
      )
    }

    const { decomposition, rootKey, workdir, sentAt } = body
    const pdeRootKey = rootKey || process.env.PDE_ROOT_KEY || "pde:decompositions"

    trace("pde.webhook.payload", {
      id: decomposition.id,
      primaryAction: `${decomposition.result.primary.action} ${decomposition.result.primary.target}`,
      secondaryCount: decomposition.result.secondary.length,
      ambiguityCount: decomposition.result.ambiguities.length,
      workdir,
    })

    // Build Redis key: rootKey/id
    const redisKey = `${pdeRootKey}:${decomposition.id}`

    // Create timestamp for structured key
    const now = new Date()
    const ts = `${now.getFullYear().toString().slice(-2)}${(now.getMonth() + 1).toString().padStart(2, "0")}${now.getDate().toString().padStart(2, "0")}${now.getHours().toString().padStart(2, "0")}${now.getMinutes().toString().padStart(2, "0")}${now.getSeconds().toString().padStart(2, "0")}`

    const storedPayload: PdeStoredEvent = {
      eventType: "pde_decomposition",
      eventId: `pde:${decomposition.id}`,
      timestamp: sentAt || new Date().toISOString(),
      decomposition,
      workdir,
      processedAt: ts,
      workflow: "pde-webhook",
    }

    // Store through the shared writer rather than hand-rolling the writes.
    //
    // This route used to do redis.set plus lpush and never zadd the
    // `pde:index:timestamp` sorted set. listPdeDecompositions reads exactly
    // that zrange, so every webhook arrival was invisible to /api/pde/list —
    // proven live: a record readable at GET /api/pde/<id> while list returned
    // count 0. storePdeDecomposition writes all three, and derives its key and
    // TTL from the same PDE_ROOT_KEY / EH_PDE_TTL this route did, so nothing
    // else about the stored record changes.
    const storedKey = await storePdeDecomposition(redis, storedPayload)
    trace("pde.webhook.stored", { redisKey: storedKey })

    // A caller-supplied rootKey no longer picks the prefix — say so rather than
    // discarding it silently.
    if (rootKey && storedKey !== redisKey) {
      trace("pde.webhook.rootkey.ignored", { requested: redisKey, effective: storedKey })
    }

    // Execute hook if PDE_GITHUB_TRIGGER_SESSION is true
    const shouldTriggerHook = process.env.PDE_GITHUB_TRIGGER_SESSION === "true"
    if (shouldTriggerHook) {
      executePdeHook(body, storedKey, storedPayload).then((hookResults) => {
        trace("pde.webhook.hooks.executed", {
          hooksRun: hookResults.length,
          successful: hookResults.filter((r) => r.success).length,
          failed: hookResults.filter((r) => !r.success).length,
        })
      }).catch((error) => {
        trace("pde.webhook.hooks.error", { error: String(error) })
      })
    }

    return NextResponse.json({
      message: "PDE decomposition received and stored",
      id: decomposition.id,
      redisKey: storedKey,
      primaryAction: `${decomposition.result.primary.action} ${decomposition.result.primary.target}`,
      hookTriggered: shouldTriggerHook,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Error processing PDE webhook:", error)
    return NextResponse.json(
      { error: "Internal server error", message: String(error) },
      { status: 500 }
    )
  }
}

interface HookResult {
  hook: string
  success: boolean
  output?: string
  error?: string
}

async function executePdeHook(
  payload: PdeWebhookPayload,
  redisKey: string,
  storedPayload: any
): Promise<HookResult[]> {
  const HOOKS_DIR = join(process.cwd(), ".github-hooks")
  const hookName = "pde-received"
  const hookPath = join(HOOKS_DIR, hookName)

  try {
    const stats = await fs.stat(hookPath)
    if (!stats.isFile() || (stats.mode & 0o111) === 0) {
      trace("pde.hook.not_executable", { hookPath })
      return []
    }

    const env = {
      ...process.env,
      WEBHOOK_EVENT_TYPE: "pde_decomposition",
      WEBHOOK_PDE_ID: payload.decomposition.id,
      WEBHOOK_PDE_PRIMARY_ACTION: payload.decomposition.result.primary.action,
      WEBHOOK_PDE_PRIMARY_TARGET: payload.decomposition.result.primary.target,
      WEBHOOK_PDE_WORKDIR: payload.workdir,
      WEBHOOK_STRUCTURED_KEY: redisKey,
      WEBHOOK_TIMESTAMP: payload.sentAt || new Date().toISOString(),
    }

    const result = await new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
      const child = exec(
        hookPath,
        {
          env,
          cwd: process.cwd(),
          timeout: 30000,
          maxBuffer: 1024 * 1024,
        },
        (error, stdout, stderr) => {
          if (error) {
            reject(error)
          } else {
            resolve({ stdout, stderr })
          }
        }
      )

      if (child.stdin) {
        child.stdin.write(JSON.stringify(storedPayload, null, 2))
        child.stdin.end()
      }
    })

    trace("pde.hook.success", { hookName, outputLength: result.stdout.length })

    return [{
      hook: hookName,
      success: true,
      output: result.stdout,
      error: result.stderr || undefined,
    }]
  } catch (error: any) {
    if (error.code === "ENOENT") {
      trace("pde.hook.not_found", { hookPath })
      return []
    }
    trace("pde.hook.failed", { hookName, error: error.message })
    return [{
      hook: hookName,
      success: false,
      error: error.message || String(error),
    }]
  }
}
