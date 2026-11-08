import { Redis } from "@upstash/redis"
import { smartGet } from "@/lib/redis-smart"
import { trace } from "@/lib/tracer"
import { isWriterRequest, validateApiToken } from "@/lib/api-access"
import { isSecretKey } from "@/lib/scan-allowlist"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

async function validateToken(request: Request): Promise<boolean> {
  return validateApiToken(request)
}

// Helper: safely extract nested value from object using dot-notation path
function getNestedValue(obj: any, path: string): any {
  return path
    .split(".")
    .reduce((acc: any, key: string) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj)
}

export async function POST(request: Request) {
  try {
    trace("collect.req", { url: request.url })
    if (!(await validateToken(request))) {
      return new Response(
        JSON.stringify({ error: "Unauthorized", message: "Invalid or missing authentication token" }),
        { status: 401, headers: { "Content-Type": "application/json", "WWW-Authenticate": "Bearer" } },
      )
    }

    const body = await request.json()
    const keys: string[] = Array.isArray(body.keys) ? body.keys : []
    const limit = typeof body.limit === "number" ? body.limit : keys.length

    if (keys.length === 0) {
      return new Response(
        JSON.stringify({ error: "Missing keys", message: "Provide an array of keys in the request body" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      )
    }

    // Credential-holding keys are left out unless the caller writes (jgwill/Miadi#712).
    const writer = await isWriterRequest(request)
    const selected = keys.slice(0, limit).filter((key) => writer || !isSecretKey(key))
    const items = await Promise.all(
      selected.map(async (key) => {
        // A hash, list, set or sorted set answers GET with WRONGTYPE and failed the
        // whole request (stc:mention:* are hashes); read each key as what it is.
        const { type, value } = await smartGet(redis, key)
        return { key, type, value }
      })
    )

    const resBody = {
      items,
      count: items.length,
      total: keys.length,
      limit,
      timestamp: new Date().toISOString(),
    }
    trace("collect.res", { count: items.length })
    return new Response(
      JSON.stringify(resBody),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  } catch (error) {
    console.error("Error collecting Redis keys with values:", error)
    return new Response(
      JSON.stringify({ error: "Internal server error", message: "An error occurred while collecting Redis keys" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    )
  }
}
