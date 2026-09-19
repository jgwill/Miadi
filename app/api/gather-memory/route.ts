import { Redis } from "@upstash/redis"
import { smartGet } from "@/lib/redis-smart"
import { trace } from "@/lib/tracer"
import {
  decideReaderPattern,
  readerPatternRefusal,
  readerScanIsStrict,
  type PatternDecision,
} from "@/lib/scan-allowlist"
import { apiTierOf } from "@/lib/api-access"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

async function validateToken(request: Request): Promise<{ isValid: boolean; isWriter: boolean }> {
  const tier = await apiTierOf(request)
  return { isValid: tier !== null, isWriter: tier === "write" }
}

export async function GET(request: Request) {
  try {
    const { isValid, isWriter } = await validateToken(request)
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

    const requestedPattern = pattern
    let decision: PatternDecision | undefined

    if (!isWriter) {
      decision = decideReaderPattern(pattern)
      if (decision.clamped && readerScanIsStrict()) {
        return readerPatternRefusal(decision)
      }
      pattern = decision.effectivePattern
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
        // A hash, list, set or sorted set answers GET with WRONGTYPE and failed the
        // whole request (stc:mention:* are hashes); read each key as what it is.
        const { type, value } = await smartGet(redis, key)
        return { key, type, value }
      }),
    )

    const resBody = {
      // `pattern` keeps its historical meaning — what was actually scanned — so
      // existing callers are unaffected. The two fields beside it make a
      // substitution visible instead of silent.
      pattern,
      requestedPattern,
      effectivePattern: pattern,
      clamped: decision?.clamped ?? false,
      regex: regexPattern || undefined,
      items,
      count: items.length,
      scanned: scannedKeys.length,
      total: totalKeys,
      limit,
      timestamp: new Date().toISOString(),
    }
    trace("gather.res", { count: items.length, total: totalKeys, clamped: decision?.clamped ?? false })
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
