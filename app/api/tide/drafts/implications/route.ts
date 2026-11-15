import { NextRequest, NextResponse } from "next/server"
import { listReaders, readersDir, ReadersStoreError } from "@/lib/tide-draft-readers-store"
import { readersCaller } from "@/lib/tide-drafts-access"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * Every reader's question, across drafts (jgwill/Miadi#1023): what a seat of the factory
 * reads to run the advance gate on the ones that wait, or to answer the approved ones.
 *
 *   GET /api/tide/drafts/implications            → { requests }
 *   GET /api/tide/drafts/implications?state=asked|approved|declined|answered
 *
 * For the drafts' author, or the writer token naming no person. Oldest first. A request
 * names its draft and who asked; a draft's words are never here.
 */
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function GET(req: NextRequest) {
  const who = await readersCaller(req)
  if (!who.author && !who.software) {
    return who.person
      ? json({ error: "Only the author of the drafts, or a seat of the factory, reads what their readers asked" }, 403)
      : NextResponse.json({ error: "Unauthorized", message: "Sign in at /me" }, { status: 401, headers: { "WWW-Authenticate": "Bearer", "cache-control": "no-store" } })
  }
  const state = new URL(req.url).searchParams.get("state")
  try {
    const requests = listReaders(readersDir())
      .flatMap((record) => record.requests)
      .filter((r) => !state || r.state === state)
      .sort((a, b) => a.asked_at.localeCompare(b.asked_at))
    return json({ requests })
  } catch (err) {
    if (!(err instanceof ReadersStoreError)) console.error("[tide/drafts/implications]", err)
    return json({ error: err instanceof Error ? err.message : String(err) }, 500)
  }
}
