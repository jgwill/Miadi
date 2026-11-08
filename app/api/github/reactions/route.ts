import { requireApiAccess } from "@/lib/api-access"
/**
 * Reactions on GitHub issues and comments, as stored by the pipeline.
 *
 * GitHub sends no webhook for reactions, so they are polled
 * (lib/github-reactions-store.ts). This route is the door for the CLI
 * (`scripts/miadi-react`) and for any agent that wants to read or refresh them.
 *
 * GET /api/github/reactions
 *   ?thread=owner/repo#N       the reactions stored for one thread
 *   ?events=1[&thread=][&limit=50]   the added/removed feed, newest first
 *   (no parameters)            the watched threads, most recently active first
 *
 * POST /api/github/reactions   (write)
 *   { "thread": "owner/repo#N" }          scan that thread from GitHub now
 *   { "poll": true, "days": 7, "max": 40 } rescan every thread active in the window
 *
 * Ref: jgwill/Miadi#688
 */

import { NextRequest, NextResponse } from "next/server"
import { parseThreadRef } from "@/lib/github-reactions"
import { pollWatched, readEvents, readThread, readWatch, scanThread, watchThread } from "@/lib/github-reactions-store"

export const dynamic = "force-dynamic"

function clamp(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number.parseInt(String(value ?? ""), 10)
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : fallback
}

function badThread(value: unknown): NextResponse {
  return NextResponse.json(
    { error: `"${String(value ?? "")}" is not a thread — expected owner/repo#N or a GitHub issue URL` },
    { status: 400 },
  )
}

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request)
  if (denied) return denied
  const { searchParams } = new URL(request.url)
  const threadParam = searchParams.get("thread")
  const thread = threadParam ? parseThreadRef(threadParam) : null
  if (threadParam && !thread) return badThread(threadParam)

  try {
    if (searchParams.get("events")) {
      const limit = clamp(searchParams.get("limit"), 50, 1, 1000)
      return NextResponse.json({ events: await readEvents({ limit, thread }) })
    }
    if (thread) return NextResponse.json(await readThread(thread))
    return NextResponse.json({ watch: await readWatch(clamp(searchParams.get("limit"), 100, 1, 1000)) })
  } catch (error) {
    return NextResponse.json({ error: String(error instanceof Error ? error.message : error) }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true })
  if (denied) return denied
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>

  try {
    if (body.poll) {
      return NextResponse.json(
        await pollWatched({ days: clamp(body.days, 7, 1, 90), max: clamp(body.max, 40, 1, 200) }),
      )
    }
    const thread = parseThreadRef(String(body.thread ?? ""))
    if (!thread) return badThread(body.thread)
    await watchThread(thread)
    return NextResponse.json(await scanThread(thread))
  } catch (error) {
    return NextResponse.json({ error: String(error instanceof Error ? error.message : error) }, { status: 502 })
  }
}
