import { Redis } from "@upstash/redis"
import { formatLatticeKey } from "@/lib/lattice"
import { normalizeLatticeListPattern, stripLatticeListPrefix, buildLatticeKeyList } from "@/lib/lattice-listing"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

function validateToken(request: Request, requireWriter = false): boolean {
  const authHeader = request.headers.get("Authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false
  const token = authHeader.substring(7)
  if (requireWriter) {
    return token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
  }
  return (
    token === process.env.ITERAX_TOKEN ||
    token === process.env.ITERAX_TOKEN_READER ||
    token === process.env.ITERAX_TOKEN_WRITER ||
    token === process.env.THREEWAY_TOKEN
  )
}

// GET endpoint to retrieve Lattice content via gather/list operations
export async function GET(request: Request) {
  try {
    if (!validateToken(request)) {
      return new Response(
        JSON.stringify({ error: "Unauthorized", message: "Invalid or missing authentication token" }),
        { status: 401, headers: { "Content-Type": "application/json", "WWW-Authenticate": "Bearer" } },
      )
    }

    const url = new URL(request.url)
    const { searchParams } = url
    const pattern = searchParams.get("pattern") ?? undefined
    const limit = Number.parseInt(searchParams.get("limit") || "100", 10)
    const scanLimit = Number.parseInt(searchParams.get("scanLimit") || "3000", 10)
    const list = searchParams.get("list")

    try {
      const redisPattern = normalizeLatticeListPattern(pattern)
      const rawKeys = await redis.keys(redisPattern)

      if (list === "true") {
        return new Response(
          JSON.stringify({
            ...buildLatticeKeyList(rawKeys, redisPattern, limit, scanLimit),
            timestamp: new Date().toISOString(),
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        )
      }

      // Gather mode
      const totalKeys = rawKeys.length
      const scannedKeys = rawKeys.slice(0, scanLimit)
      const limitedKeys = scannedKeys.slice(0, limit)

      const items = await Promise.all(
        limitedKeys.map(async (redisKey) => {
          const value = await redis.get(redisKey)
          return { key: stripLatticeListPrefix(redisKey), value }
        }),
      )

      return new Response(
        JSON.stringify({
          pattern: redisPattern,
          items,
          count: items.length,
          scanned: scannedKeys.length,
          total: totalKeys,
          limit,
          scanLimit,
          timestamp: new Date().toISOString(),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      )
    } catch (error) {
      console.error("Error gathering Lattices:", error)
      return new Response(
        JSON.stringify({ error: "Internal server error", message: "An error occurred while gathering Lattices" }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      )
    }
  } catch (error) {
    console.error("Error fetching Lattices:", error)
    return new Response(
      JSON.stringify({ error: "Internal server error", message: "An error occurred while fetching Lattices" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    )
  }
}

// POST endpoint to collect multiple Lattices
export async function POST(request: Request) {
  try {
    if (!validateToken(request)) {
      return new Response(
        JSON.stringify({ error: "Unauthorized", message: "Invalid or missing authentication token" }),
        { status: 401, headers: { "Content-Type": "application/json", "WWW-Authenticate": "Bearer" } },
      )
    }

    const body = await request.json()

    if (body.keys && Array.isArray(body.keys)) {
      const keys: string[] = body.keys
      const limit = typeof body.limit === "number" ? body.limit : keys.length

      if (keys.length === 0) {
        return new Response(
          JSON.stringify({ error: "Missing keys", message: "Provide an array of Lattice keys in the request body" }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        )
      }

      try {
        const selected = keys.slice(0, limit)
        const items = await Promise.all(
          selected.map(async (key) => {
            const value = await redis.get(formatLatticeKey(key))
            return { key, value }
          }),
        )

        return new Response(
          JSON.stringify({
            items,
            count: items.length,
            total: keys.length,
            limit,
            timestamp: new Date().toISOString(),
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        )
      } catch (error) {
        console.error("Error collecting Lattices:", error)
        return new Response(
          JSON.stringify({ error: "Internal server error", message: "An error occurred while collecting Lattices" }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        )
      }
    }

    return new Response(
      JSON.stringify({
        error: "Invalid request",
        message: "This endpoint only supports collect operations. Use /api/lattice/{key} for individual Lattice operations.",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    )
  } catch (error) {
    console.error("Error in Lattice operation:", error)
    return new Response(
      JSON.stringify({ error: "Internal server error", message: "An error occurred while processing the Lattice operation" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    )
  }
}
