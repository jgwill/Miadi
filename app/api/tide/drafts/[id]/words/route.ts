import { NextRequest, NextResponse } from "next/server"
import { readsDraftWords } from "@/lib/tide-drafts-access"
import { TideError, draftWords } from "@miadi/tide"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * A draft's words, for its author and the agent the author lets reach their sessions in full
 * (jgwill/Miadi#691, Episode 548 PT1, W1; H2 of jgwill/Miadi#1203).
 *
 *   GET /api/tide/drafts/<id>/words   → { id, version, text }
 *
 * The author is the person who types at the prompts of the account this server
 * runs as (lib/tide-drafts-access.ts `draftAuthor`), signed in by a person token or
 * the /me cookie, or their agent with `session_full` on its service relation (Guillaume's
 * answer of 2026-12-07). Anyone else gets 403 and nothing about the words. The words are read from tide
 * on each request, kept nowhere, never logged, and the answer is never cached.
 *   400  not a draft id
 *   403  neither the drafts' author nor their agent with full reach
 *   404  tide holds no such open draft
 *   502  tide could not be asked
 */
type RouteContext = { params: Promise<{ id: string }> }

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store, private", "x-robots-tag": "noindex" } })

export async function GET(req: NextRequest, context: RouteContext) {
  if (!(await readsDraftWords(req))) {
    return json({ error: "Only the author of a draft, and an agent the author lets reach their sessions in full, read its words" }, 403)
  }
  const { id } = await context.params
  if (!/^[0-9a-f]{4,64}$/.test(id)) return json({ error: `"${id}" is not a draft id` }, 400)
  try {
    const words = await draftWords(id)
    if (!words) return json({ error: `tide holds no open draft ${id}` }, 404)
    return json(words)
  } catch (err) {
    // The error carries tide's stderr and argv, never its stdout: no words here.
    const message = err instanceof Error ? err.message : "tide drafts list failed"
    return json({ error: message }, err instanceof TideError ? 502 : 500)
  }
}
