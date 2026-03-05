/**
 * POST /api/pde/webhook
 * Webhook endpoint for receiving PDE decomposition payloads from mcp-miadi-code-pde.
 * Stores in Redis under PDE_ROOT_KEY/{id} and optionally triggers .github-hooks/pde-received.
 * 
 * Environment variables:
 *   PDE_ROOT_KEY                — Redis key prefix (default: "pde:decompositions")
 *   PDE_GITHUB_TRIGGER_SESSION  — If "true", triggers .github-hooks/pde-received hook
 *   THREEWAY_EH_TOKEN           — Bearer token for authentication
 *   EH_PDE_TTL                  — Redis TTL in seconds (default: 2592000 = 30 days)
 */

import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import { exec } from "child_process"
import { promises as fs } from "fs"
import { join } from "path"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

interface PdeWebhookPayload {
  decomposition: {
    id: string
    timestamp: string
    prompt: string
    result: {
      primary: { action: string; target: string; urgency: string; confidence: number }
      secondary: Array<{ action: string; target: string; implicit: boolean; dependency: string | null; confidence: number }>
      context: { files_needed: string[]; tools_required: string[]; assumptions: string[] }
      outputs: { artifacts: string[]; updates: string[]; communications: string[] }
      directions: Record<string, Array<{ text: string; confidence: number; implicit: boolean }>>
      actionStack: Array<{ text: string; direction: string; dependency: string | null; completed?: boolean }>
      ambiguities: Array<{ text: string; suggestion: string }>
    }
    options: { extractImplicit: boolean; mapDependencies: boolean }
    markdownPath?: string
  }
  rootKey: string
  workdir: string
  sentAt: string
}

function validateToken(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }
  const token = authHeader.substring(7)
  const expectedToken = process.env.THREEWAY_EH_TOKEN
  if (!expectedToken) {
    console.warn("THREEWAY_EH_TOKEN not configured, skipping auth in non-production")
    return process.env.NODE_ENV !== "production"
  }
  return token === expectedToken
}

export async function POST(request: NextRequest) {
  try {
    trace("pde.webhook.received", { url: request.url })

    if (!validateToken(request)) {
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

    const storedPayload = {
      eventType: "pde_decomposition",
      eventId: `pde:${decomposition.id}`,
      timestamp: sentAt || new Date().toISOString(),
      decomposition,
      workdir,
      processedAt: ts,
      workflow: "pde-webhook",
    }

    // Store in Redis with TTL
    const pdeTTL = parseInt(process.env.EH_PDE_TTL || "2592000") // 30 days default
    await redis.set(redisKey, JSON.stringify(storedPayload), { ex: pdeTTL })
    trace("pde.webhook.stored", { redisKey, ttl: pdeTTL })

    // Push to PDE events queue
    await redis.lpush("pde:events:queue", redisKey)
    trace("pde.webhook.queued", { redisKey })

    // Execute hook if PDE_GITHUB_TRIGGER_SESSION is true
    const shouldTriggerHook = process.env.PDE_GITHUB_TRIGGER_SESSION === "true"
    if (shouldTriggerHook) {
      executePdeHook(body, redisKey, storedPayload).then((hookResults) => {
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
      redisKey,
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
