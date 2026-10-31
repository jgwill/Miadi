import { NextRequest, NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { projectDrafts, seatedAddresses } from "@/lib/tide-drafts"
import { draftReach, observerOf, openableFor, withdrawerOf } from "@/lib/tide-drafts-access"
import { listDrafts, TideError } from "@miadi/tide"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * The drafts tide holds, for the "Drafts being prepared" card on /tide
 * (jgwill/Miadi#691, Episode 548 S2).
 *
 *   GET /api/tide/drafts            mctgo drafts: sessions being prepared on a team
 *   GET /api/tide/drafts?shell=1    shell drafts too (the author's listing only)
 *
 * Answers { drafts, reach, shell, shell_count?, withdraw, ready }. Each draft is
 * lib/tide-drafts.ts's projection for the caller's reach: never the words.
 * `withdraw` and `ready` say whether this caller's POST to …/<id>/withdraw, and to
 * …/<id>/ready and …/<id>/unready, would be admitted (one gate, a named person).
 * Gate: the reader tier, as /api/tide/terminals.
 *   502  tide could not be asked
 */
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function GET(req: NextRequest) {
  const denied = await requireApiAccess(req)
  if (denied) return denied

  let raws: unknown[]
  try {
    raws = await listDrafts()
  } catch (err) {
    const message = err instanceof Error ? err.message : "tide drafts list failed"
    return json({ error: message }, err instanceof TideError ? 502 : 500)
  }

  const reach = await draftReach(req)
  const openable = reach === "observer" ? await openableFor(await observerOf(req), seatedAddresses(raws)) : undefined
  const listing = projectDrafts(raws, { reach, shell: req.nextUrl.searchParams.get("shell") === "1", openable })
  const acts = reach === "author" && "person" in (await withdrawerOf(req))
  return json({ ...listing, withdraw: acts, ready: acts })
}
