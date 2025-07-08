import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

function validateToken(request: Request): boolean {
  const authHeader = request.headers.get("Authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }
  const token = authHeader.substring(7)
  return (
    token === process.env.ITERAX_TOKEN_WRITER || token === process.env.ITERAX_TOKEN
  )
}

// Helper: safely extract nested value from object using dot-notation path
function getNestedValue(obj: any, path: string): any {
  return path
    .split(".")
    .reduce((acc: any, key: string) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj)
}

export async function POST(request: Request) {
  try {
    if (!validateToken(request)) {
      return new Response(
        JSON.stringify({ error: "Unauthorized", message: "Invalid or missing authentication token" }),
        { status: 401, headers: { "Content-Type": "application/json", "WWW-Authenticate": "Bearer" } },
      )
    }

    const body = await request.json()
    const keys: string[] = Array.isArray(body.keys) ? body.keys : []
    const limit = typeof body.limit === "number" ? body.limit : keys.length

    // NEW: targeted extraction
    const fieldPath: string | undefined = typeof body.field === "string" ? body.field : undefined
    const arrayLimit: number | undefined =
      typeof body.arrayLimit === "number" && body.arrayLimit > 0 ? body.arrayLimit : undefined

    if (keys.length === 0) {
      return new Response(
        JSON.stringify({ error: "Missing keys", message: "Provide an array of keys in the request body" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      )
    }

    const selected = keys.slice(0, limit)
    const items = await Promise.all(
      selected.map(async (key) => {
        const rawValue = await redis.get(key)

        if (!fieldPath) {
          return { key, value: rawValue }
        }

        let extracted: any = rawValue
        try {
          const parsed = typeof rawValue === "string" ? JSON.parse(rawValue) : rawValue
          extracted = getNestedValue(parsed, fieldPath)
          if (arrayLimit && Array.isArray(extracted)) {
            extracted = extracted.slice(0, arrayLimit)
          }
        } catch (_) {
          extracted = { error: "JSONParseError", original: rawValue }
        }

        return { key, value: extracted }
      })
    )

    return new Response(
      JSON.stringify({
        items,
        count: items.length,
        total: keys.length,
        limit,
        field: fieldPath,
        arrayLimit,
        timestamp: new Date().toISOString(),
      }),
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
