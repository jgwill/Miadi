import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

function validateToken(request: Request): { isValid: boolean; isWriter: boolean } {
  const authHeader = request.headers.get("Authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { isValid: false, isWriter: false }
  }
  const token = authHeader.substring(7)
  if (token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN) {
    return { isValid: true, isWriter: true }
  }
  if (token === process.env.ITERAX_TOKEN) {
    return { isValid: true, isWriter: false }
  }
  return { isValid: false, isWriter: false }
}

export async function GET(request: Request) {
  try {
    const { isValid, isWriter } = validateToken(request)
    trace("gather.req", { ip: request.headers.get("x-forwarded-for"), url: request.url })
    if (!isValid) {
      return new Response(
        JSON.stringify({ error: "Unauthorized", message: "Invalid or missing authentication token" }),
        { status: 401, headers: { "Content-Type": "application/json", "WWW-Authenticate": "Bearer" } },
      )
    }

    const { searchParams } = new URL(request.url)
    let pattern = searchParams.get("pattern") || "*"
    const regexPattern = searchParams.get("regex")
    const limit = Number.parseInt(searchParams.get("limit") || "100", 10)
    const scanLimit = Number.parseInt(searchParams.get("scanLimit") || "3000", 10)

    if (!isWriter) {
      // Allow agent-related patterns and standard prefixes for non-writers
      const isAllowedPattern = 
        pattern.startsWith("redstones:") ||
        pattern.startsWith("lattice:") ||
        pattern.startsWith("lattices:") ||
        pattern.startsWith("Mia:") ||
        pattern.startsWith("Miette:") ||
        pattern.startsWith("ResoNova:") ||
        pattern.startsWith("Seraphine:") ||
        pattern.startsWith("Workspace.") ||
        pattern === "redstones:*" ||
        pattern === "lattice:*" ||
        pattern === "lattices:*" ||
        pattern === "Mia:*" ||
        pattern === "Miette:*" ||
        pattern === "ResoNova:*" ||
        pattern === "Seraphine:*" ||
        pattern === "Workspace.*"

      if (!isAllowedPattern) {
        pattern = "{redstones:*,lattice:*,lattices:*,Mia:*,Miette:*,ResoNova:*,Seraphine:*,Workspace.*}"
      }
      if (regexPattern) {
        return new Response(
          JSON.stringify({ error: "Forbidden", message: "Regex pattern matching is only available for writer tokens" }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        )
      }
    }

    let keys: string[]
    if (regexPattern && isWriter) {
      const allKeys = await redis.keys("*")
      try {
        const regex = new RegExp(regexPattern)
        keys = allKeys.filter((key) => regex.test(key))
      } catch (regexError) {
        return new Response(
          JSON.stringify({ error: "Invalid regex", message: "The provided regex pattern is invalid", details: (regexError as Error).message }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        )
      }
    } else {
      keys = await redis.keys(pattern)
    }

    const totalKeys = keys.length
    const scannedKeys = keys.slice(0, scanLimit)
    const limitedKeys = scannedKeys.slice(0, limit)

    const items = await Promise.all(
      limitedKeys.map(async (key) => {
        const value = await redis.get(key)
        return { key, value }
      }),
    )

    const resBody = {
      pattern,
      regex: regexPattern || undefined,
      items,
      count: items.length,
      scanned: scannedKeys.length,
      total: totalKeys,
      limit,
      timestamp: new Date().toISOString(),
    }
    trace("gather.res", { count: items.length, total: totalKeys })
    return new Response(
      JSON.stringify(resBody),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  } catch (error) {
    console.error("Error gathering Redis keys with values:", error)
    return new Response(
      JSON.stringify({ error: "Internal server error", message: "An error occurred while gathering Redis keys" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    )
  }
}
