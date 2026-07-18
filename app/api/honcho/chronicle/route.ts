import { NextRequest, NextResponse } from "next/server"
import { createAuthError, createValidationError, validateToken } from "@/lib/auth-utils"
import { checkEpisode, chronicleCensus, registerEpisode } from "@/lib/honcho-chronicle"
import { isHonchoEnabled } from "@/lib/honcho-memory"
import { trace } from "@/lib/tracer"

export const maxDuration = 60

/**
 * GET /api/honcho/chronicle            → census {count, highest, numbers, duplicates, gaps}
 * GET /api/honcho/chronicle?check=N    → {episode, taken, entries}
 * POST /api/honcho/chronicle           → register {number, title, slug?, date?, dir?, goal?}
 *                                        (writer auth)
 */
export async function GET(request: NextRequest) {
  if (!validateToken(request)) return createAuthError()
  if (!isHonchoEnabled()) {
    return NextResponse.json({ disabled: true }, { status: 503 })
  }

  const check = request.nextUrl.searchParams.get("check")
  if (check !== null) {
    const episode = Number(check)
    if (!Number.isSafeInteger(episode) || episode < 1) {
      return createValidationError("check must be a positive integer")
    }
    const result = await checkEpisode(episode)
    if (!result) {
      return NextResponse.json({ error: "Honcho unreachable" }, { status: 502 })
    }
    return NextResponse.json(result)
  }

  const census = await chronicleCensus()
  if (!census) {
    return NextResponse.json({ error: "Honcho unreachable" }, { status: 502 })
  }
  return NextResponse.json(census)
}

export async function POST(request: NextRequest) {
  if (!validateToken(request, true)) return createAuthError()
  if (!isHonchoEnabled()) {
    return NextResponse.json({ disabled: true }, { status: 503 })
  }

  const body = await request.json().catch(() => null)
  const episode = Number(body?.number ?? body?.episode)
  if (!Number.isSafeInteger(episode) || episode < 1) {
    return createValidationError("number must be a positive integer")
  }
  if (!body?.title || typeof body.title !== "string") {
    return createValidationError("title is required")
  }

  trace("honcho.api.chronicle.register", { episode })
  const result = await registerEpisode({
    episode,
    title: body.title,
    slug: typeof body.slug === "string" ? body.slug : undefined,
    date: typeof body.date === "string" ? body.date : undefined,
    dir: typeof body.dir === "string" ? body.dir : undefined,
    goal: typeof body.goal === "string" ? body.goal : undefined,
    source: typeof body.source === "string" ? body.source : "api",
  })
  const status = result.state === "error" ? 502 : 200
  return NextResponse.json(result, { status })
}
