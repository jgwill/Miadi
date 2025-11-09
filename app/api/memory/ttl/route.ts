import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

function validateToken(request: Request, requireWriter = false): boolean {
  const authHeader = request.headers.get("Authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }
  const token = authHeader.substring(7)
  if (requireWriter) {
    return token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
  }
  return token === process.env.ITERAX_TOKEN || token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
}

export async function POST(request: Request) {
  try {
    if (!validateToken(request, true)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Invalid or missing writer authentication token",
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

    const body = await request.json()
    const { key, ttl = -1 } = body

    if (!key) {
      return new Response(
        JSON.stringify({
          error: "Missing parameters",
          message: "Key is required",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    let result
    if (ttl === -1) {
      result = await redis.persist(key)
    } else {
      result = await redis.expire(key, ttl)
    }

    return new Response(
      JSON.stringify({
        key,
        ttl,
        result,
        timestamp: new Date().toISOString(),
        message: "TTL updated successfully",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error updating TTL:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while updating TTL",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
