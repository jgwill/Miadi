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
    token === process.env.ITERAX_TOKEN ||
    token === process.env.ITERAX_TOKEN_WRITER ||
    token === process.env.THREEWAY_TOKEN
  )
}

export async function GET(request: Request) {
  try {
    if (!validateToken(request)) {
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

    const { searchParams } = new URL(request.url)
    const centerKey = searchParams.get("key")
    const depth = parseInt(searchParams.get("depth") || "1", 10)

    if (!centerKey) {
      return new Response(
        JSON.stringify({
          error: "Missing key parameter",
          message: "Please provide a center key for cluster visualization",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Build cluster visualization from the center key
    const nodes: Array<{ id: string; type: string; label: string }> = []
    const edges: Array<{ source: string; target: string; relationship: string }> = []
    const visited = new Set<string>()

    async function explore(key: string, currentDepth: number) {
      if (visited.has(key) || currentDepth > depth) return
      visited.add(key)

      const exists = await redis.exists(key)
      if (!exists) return

      const keyType = await redis.type(key)
      nodes.push({
        id: key,
        type: keyType,
        label: key.split(":").pop() || key,
      })

      if (currentDepth < depth) {
        // Find related keys by prefix patterns
        const parts = key.split(":")
        if (parts.length > 1) {
          const prefix = parts[0]
          const relatedKeys = await redis.keys(`${prefix}:*`)
          const limited = relatedKeys.slice(0, 20)
          for (const related of limited) {
            if (related !== key) {
              edges.push({
                source: key,
                target: related,
                relationship: "sibling",
              })
              await explore(related, currentDepth + 1)
            }
          }
        }
      }
    }

    await explore(centerKey, 0)

    return new Response(
      JSON.stringify({
        centerKey,
        depth,
        nodes,
        edges,
        nodeCount: nodes.length,
        edgeCount: edges.length,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error building cluster visualization:", error)
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while building cluster visualization",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
