/**
 * POST /api/session/newsession
 * Webhook endpoint for receiving new Claude session creation events from newsessionuuid bash function
 * This receives session context (prompts, tooling, directories) when a new session is created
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

interface NewSessionPayload {
  event: "new_session"
  session_id: string
  namespace: string
  prompt: string
  mcp_configs: string[]
  add_dirs: string[]
  executed_in_folder: string
  created_at: string
  launcher_path: string
  session_dir: string
}

// Validate bearer token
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
    trace("session.newsession.received", { url: request.url })

    // Validate auth token
    if (!validateToken(request)) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Invalid or missing bearer token" },
        { status: 401 }
      )
    }

    const body: NewSessionPayload = await request.json()

    // Validate required fields
    if (!body.session_id || !body.namespace) {
      return NextResponse.json(
        { error: "Bad Request", message: "session_id and namespace are required" },
        { status: 400 }
      )
    }

    trace("session.newsession.payload", {
      session_id: body.session_id,
      namespace: body.namespace,
      has_prompt: !!body.prompt,
      mcp_count: body.mcp_configs?.length || 0,
      add_dirs_count: body.add_dirs?.length || 0,
    })

    // Create timestamp for Redis key
    const now = new Date()
    const timestamp = `${now.getFullYear().toString().slice(-2)}${(now.getMonth() + 1).toString().padStart(2, "0")}${now.getDate().toString().padStart(2, "0")}${now.getHours().toString().padStart(2, "0")}${now.getMinutes().toString().padStart(2, "0")}${now.getSeconds().toString().padStart(2, "0")}`

    // Create structured key for the session event
    const structuredKey = `Session.claude.${body.namespace}:newsession.${body.session_id.slice(0, 8)}.${timestamp}`

    // Prepare agent-friendly session data
    const agentData = {
      eventType: "newsession",
      eventId: `session:newsession:${body.session_id}`,
      timestamp: body.created_at || new Date().toISOString(),
      session: {
        id: body.session_id,
        namespace: body.namespace,
        prompt: body.prompt,
        mcpConfigs: body.mcp_configs || [],
        addDirs: body.add_dirs || [],
        executedInFolder: body.executed_in_folder,
        launcherPath: body.launcher_path,
        sessionDir: body.session_dir,
      },
      sender: {
        login: process.env.USER || "agent",
        type: "User" as const,
        url: "",
      },
      action: "created",
    }

    // Store in Redis with TTL
    const sessionTTL = parseInt(process.env.EH_SESSION_TTL || "2592000") // 30 days default
    await redis.set(
      structuredKey,
      JSON.stringify({
        originalEventId: agentData.eventId,
        agentData,
        processedAt: timestamp,
        workflow: "newsession-webhook",
      }),
      { ex: sessionTTL }
    )
    trace("session.newsession.stored", { structuredKey, ttl: sessionTTL })

    // Push to events queue for agents to discover
    await redis.lpush("session:events:queue", structuredKey)
    trace("session.newsession.queued", { structuredKey })

    // Execute hooks (non-blocking) - similar to github webhook hooks
    executeSessionHooks(body, structuredKey, agentData).then((hookResults) => {
      trace("session.newsession.hooks.executed", {
        hooksRun: hookResults.length,
        successful: hookResults.filter((r) => r.success).length,
        failed: hookResults.filter((r) => !r.success).length,
      })
    }).catch((error) => {
      trace("session.newsession.hooks.error", { error: String(error) })
    })

    return NextResponse.json({
      message: "New session event received and stored",
      session_id: body.session_id,
      namespace: body.namespace,
      structuredKey,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Error processing newsession webhook:", error)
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

async function executeSessionHooks(
  payload: NewSessionPayload,
  structuredKey: string,
  agentData: any
): Promise<HookResult[]> {
  const HOOKS_DIR = join(process.cwd(), ".github-hooks")
  const hookName = "newsessionuuid"
  const hookPath = join(HOOKS_DIR, hookName)

  try {
    // Check if hook exists and is executable
    const stats = await fs.stat(hookPath)
    if (!stats.isFile() || (stats.mode & 0o111) === 0) {
      trace("session.hook.not_executable", { hookPath })
      return []
    }

    // Prepare environment variables
    const env = {
      ...process.env,
      WEBHOOK_EVENT_TYPE: "newsession",
      WEBHOOK_SESSION_ID: payload.session_id,
      WEBHOOK_NAMESPACE: payload.namespace,
      WEBHOOK_STRUCTURED_KEY: structuredKey,
      WEBHOOK_TIMESTAMP: payload.created_at || new Date().toISOString(),
      WEBHOOK_EXECUTED_IN: payload.executed_in_folder,
      WEBHOOK_LAUNCHER_PATH: payload.launcher_path,
      WEBHOOK_SESSION_DIR: payload.session_dir,
    }

    // Execute hook with payload via stdin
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
        child.stdin.write(JSON.stringify(agentData, null, 2))
        child.stdin.end()
      }
    })

    trace("session.hook.success", { hookName, outputLength: result.stdout.length })

    return [{
      hook: hookName,
      success: true,
      output: result.stdout,
      error: result.stderr || undefined,
    }]
  } catch (error: any) {
    if (error.code === "ENOENT") {
      trace("session.hook.not_found", { hookPath })
      return []
    }
    trace("session.hook.failed", { hookName, error: error.message })
    return [{
      hook: hookName,
      success: false,
      error: error.message || String(error),
    }]
  }
}
