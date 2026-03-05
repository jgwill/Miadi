import { Redis } from "@upstash/redis"
import { formatLatticeKey, singularFallbackKey, isStoryLattice } from "@/lib/lattice"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

function validateToken(request: Request, requireWriter = false): boolean {
  const authHeader = request.headers.get("Authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false
  const token = authHeader.substring(7)
  if (requireWriter) {
    return token === process.env.ITERAX_TOKEN_WRITER
  }
  return token === process.env.ITERAX_TOKEN || token === process.env.ITERAX_TOKEN_WRITER
}

export async function GET(request: Request) {
  try {
    if (!validateToken(request)) {
      return new Response(
        JSON.stringify({ error: "Unauthorized", message: "Invalid or missing authentication token" }),
        { status: 401, headers: { "Content-Type": "application/json", "WWW-Authenticate": "Bearer" } },
      )
    }

    const url = new URL(request.url)
    const pathParts = url.pathname.split("/")
    const key = pathParts[pathParts.length - 1]

    if (!key || key === "lattices") {
      return new Response(
        JSON.stringify({ error: "Missing key parameter", message: "Please provide a Lattice key in the URL path" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      )
    }

    // Try lattices: then lattice: prefix
    const primaryKey = formatLatticeKey(key)
    let value = await redis.get(primaryKey)
    let resolvedKey = primaryKey

    if (value === null) {
      const fallbackKey = singularFallbackKey(key)
      value = await redis.get(fallbackKey)
      if (value !== null) resolvedKey = fallbackKey
    }

    if (value === null) {
      return new Response(
        JSON.stringify({ error: "Lattice not found", message: `No Lattice found for key: ${key}` }),
        { status: 404, headers: { "Content-Type": "application/json" } },
      )
    }

    const isStructured = isStoryLattice(value) || (typeof value === "string" && (() => { try { return isStoryLattice(JSON.parse(value)) } catch { return false } })())

    return new Response(
      JSON.stringify({ key, resolvedKey, value, is_lattice: isStructured, timestamp: new Date().toISOString() }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  } catch (error) {
    console.error("Error fetching Lattice:", error)
    return new Response(
      JSON.stringify({ error: "Internal server error", message: "An error occurred while fetching the Lattice" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    )
  }
}

export async function POST(request: Request) {
  try {
    if (!validateToken(request, true)) {
      return new Response(
        JSON.stringify({ error: "Unauthorized", message: "Invalid or missing writer authentication token" }),
        { status: 401, headers: { "Content-Type": "application/json", "WWW-Authenticate": "Bearer" } },
      )
    }

    const url = new URL(request.url)
    const pathParts = url.pathname.split("/")
    const key = pathParts[pathParts.length - 1]

    if (!key || key === "lattices") {
      return new Response(
        JSON.stringify({ error: "Missing key parameter", message: "Please provide a Lattice key in the URL path" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      )
    }

    const body = await request.json()

    if (body.value === undefined) {
      return new Response(
        JSON.stringify({ error: "Missing value parameter", message: "Please provide a value in the request body" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      )
    }

    const redisKey = formatLatticeKey(key)
    const isStructured = isStoryLattice(body.value)

    await redis.set(redisKey, body.value)

    return new Response(
      JSON.stringify({ key, redisKey, value: body.value, is_lattice: isStructured, timestamp: new Date().toISOString(), message: "Lattice stored successfully" }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  } catch (error) {
    console.error("Error storing Lattice:", error)
    return new Response(
      JSON.stringify({ error: "Internal server error", message: "An error occurred while storing the Lattice" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    )
  }
}
