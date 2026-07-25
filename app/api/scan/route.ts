import { Redis } from "@upstash/redis"
import {
  decideReaderPattern,
  readerPatternRefusal,
  readerScanIsStrict,
  type PatternDecision,
} from "@/lib/scan-allowlist"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})


// Validate the token and determine permission level
function validateToken(request: Request): { isValid: boolean; isWriter: boolean } {
  // Get the Authorization header
  const authHeader = request.headers.get("Authorization")

  // Check if the header exists and starts with "Bearer "
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { isValid: false, isWriter: false }
  }

  // Extract the token
  const token = authHeader.substring(7) // Remove "Bearer " prefix

  // Check if it's a writer token
  if (token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN) {
    return { isValid: true, isWriter: true }
  }

  // Check if it's a reader token
  if (token === process.env.ITERAX_TOKEN) {
    return { isValid: true, isWriter: false }
  }

  // Invalid token
  return { isValid: false, isWriter: false }
}

// GET endpoint to scan Redis keys
export async function GET(request: Request) {
  try {
    // Validate the token
    const { isValid, isWriter } = validateToken(request)

    if (!isValid) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Invalid or missing authentication token",
        }),
        {
          status: 401,
          headers: {
            "Content-Type": "application/json",
            "WWW-Authenticate": "Bearer",
          },
        },
      )
    }

    // Get the URL object to extract query parameters
    const { searchParams } = new URL(request.url)

    // Get the pattern parameter (default to "*" if not provided)
    let pattern = searchParams.get("pattern") || "*"

    // Get the regex parameter (optional)
    const regexPattern = searchParams.get("regex")

    // Get the limit parameter (default to 100 if not provided)
    const limit = Number.parseInt(searchParams.get("limit") || "3500", 10)

    // Remember what was asked before any substitution, so the response can say so
    const requestedPattern = pattern
    let decision: PatternDecision | undefined

    // If not a writer, restrict to allowed patterns
    if (!isWriter) {
      decision = decideReaderPattern(pattern)

      // Strict deployments refuse rather than substitute — same shape as the
      // regex denial immediately below. Opt-in; see lib/scan-allowlist.ts.
      if (decision.clamped && readerScanIsStrict()) {
        return readerPatternRefusal(decision)
      }

      pattern = decision.effectivePattern

      // Disallow regex for non-writers
      if (regexPattern) {
        return new Response(
          JSON.stringify({
            error: "Forbidden",
            message: "Regex pattern matching is only available for writer tokens",
          }),
          {
            status: 403,
            headers: { "Content-Type": "application/json" },
          },
        )
      }
    }

    // Fetch keys from Redis
    let keys: string[]

    if (regexPattern && isWriter) {
      // Get all keys and then filter using the provided regex
      const scanResult = await redis.scan("0", { match: "*", count: 10000 })
      // redis.scan returns a [cursor, keys[]] tuple; the second element is the
      // key list. Narrowed explicitly — the previous form left this as
      // `string | string[]` and failed typecheck.
      const allKeys: string[] =
        Array.isArray(scanResult) && scanResult.length === 2 && Array.isArray(scanResult[1])
          ? (scanResult[1] as string[])
          : []

      try {
        // Create a RegExp object from the provided pattern
        const regex = new RegExp(regexPattern)

        // Filter keys using the regex
        keys = allKeys.filter((key) => regex.test(key))
      } catch (regexError) {
        return new Response(
          JSON.stringify({
            error: "Invalid regex",
            message: "The provided regex pattern is invalid",
            details: (regexError as Error).message,
          }),
          {
            status: 400,
            headers: { "Content-Type": "application/json" },
          },
        )
      }
    } else {
      // Scan for keys using the provided pattern with proper cursor handling
      const scanResult = await redis.scan("0", { match: pattern, count: 10000 })
      // Redis scan returns [cursor, keys[]] tuple
      keys = Array.isArray(scanResult) && scanResult.length === 2 ? scanResult[1] : []
    }

    // Apply limit
    keys = keys.slice(0, limit)

    // Return the keys as JSON
    return new Response(
      JSON.stringify({
        // `pattern` keeps its historical meaning — what was actually scanned.
        // The two fields beside it make a substitution visible instead of silent.
        pattern,
        requestedPattern,
        effectivePattern: pattern,
        clamped: decision?.clamped ?? false,
        regex: regexPattern || undefined,
        keys,
        count: keys.length,
        limit,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error scanning Redis keys:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while scanning Redis keys",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
