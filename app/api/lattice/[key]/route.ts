import { Redis } from "@upstash/redis"
import { NextResponse } from "next/server"
import { formatLatticeKey, singularFallbackKey } from "@/lib/lattice"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

type LatticeRouteContext = {
  params: Promise<{ key: string }>
}

// Validate authentication token
function validateToken(request: Request, requireWriter = false): boolean {
  const authHeader = request.headers.get("Authorization")

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }

  const token = authHeader.substring(7)

  if (requireWriter) {
    return token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
  } else {
    return (
      token === process.env.ITERAX_TOKEN ||
      token === process.env.ITERAX_TOKEN_READER ||
      token === process.env.ITERAX_TOKEN_WRITER ||
      token === process.env.THREEWAY_TOKEN
    )
  }
}

// GET endpoint for individual lattice
export async function GET(request: Request, { params }: LatticeRouteContext) {
  try {
    if (!validateToken(request)) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Invalid authentication token" },
        { status: 401 }
      )
    }

    const { key } = await params

    if (!key) {
      return NextResponse.json(
        { error: "Missing key parameter", message: "Please provide a Lattice key in the URL path" },
        { status: 400 }
      )
    }

    const redisKey = formatLatticeKey(key)
    
    // Try canonical plural first, then singular legacy storage.
    let value = await redis.get(redisKey)
    if (value === null) {
      value = await redis.get(singularFallbackKey(key))
    }

    if (value === null) {
      return NextResponse.json(
        { error: "Lattice not found", message: `No lattice found for key: ${key}` },
        { status: 404 }
      )
    }

    return NextResponse.json({
      key,
      value,
      timestamp: new Date().toISOString(),
    })

  } catch (error) {
    console.error("Error fetching lattice:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// DELETE endpoint for individual lattice
export async function DELETE(request: Request, { params }: LatticeRouteContext) {
  try {
    if (!validateToken(request, true)) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Writer token required" },
        { status: 401 }
      )
    }

    const { key } = await params

    if (!key) {
      return NextResponse.json(
        { error: "Missing key parameter", message: "Please provide a Lattice key in the URL path" },
        { status: 400 }
      )
    }
    
    const deleted1 = await redis.del(formatLatticeKey(key))
    const deleted2 = await redis.del(singularFallbackKey(key))

    if (!deleted1 && !deleted2) {
      return NextResponse.json(
        { error: "Lattice not found", message: `No lattice found for key: ${key}` },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      key,
      message: "Lattice deleted successfully",
      timestamp: new Date().toISOString(),
    })

  } catch (error) {
    console.error("Error deleting lattice:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// POST endpoint for individual lattice
export async function POST(request: Request, { params }: LatticeRouteContext) {
  try {
    if (!validateToken(request, true)) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Writer token required" },
        { status: 401 }
      )
    }

    const { key } = await params

    if (!key) {
      return NextResponse.json(
        { error: "Missing key parameter", message: "Please provide a Lattice key in the URL path" },
        { status: 400 }
      )
    }

    const body = await request.json()

    if (body.value === undefined) {
      return NextResponse.json(
        { error: "Missing value parameter" },
        { status: 400 }
      )
    }

    const redisKey = formatLatticeKey(key)
    await redis.set(redisKey, body.value)

    return NextResponse.json({
      key,
      value: body.value,
      timestamp: new Date().toISOString(),
      message: "Lattice stored successfully",
    })

  } catch (error) {
    console.error("Error storing lattice:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
