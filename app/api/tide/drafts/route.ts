import { NextRequest, NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { projectDrafts, seatedAddresses } from "@/lib/tide-drafts"
import { summarize, type ReadersSummary } from "@/lib/tide-draft-readers"
import { listReaders, readersDir } from "@/lib/tide-draft-readers-store"
import { draftReach, readsDraftWords, mayRunDrafts, observerOf, openableFor, withdrawerOf } from "@/lib/tide-drafts-access"
import { listDrafts, TideError } from "@miadi/tide"
import { factorySeatDenied } from "@/lib/session-gate"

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
 * `words` says whether this caller is the drafts' author, who alone reads a draft's
 * words through …/<id>/words (Episode 548 PT1). The listing never carries them.
 * `readers`, for the author alone, says per draft how many people it is shown to and
 * how many of their questions wait for a decision (jgwill/Miadi#1023).
 * Gate: the reader tier, as /api/tide/terminals, then a named person's draft
 * permissions (lib/tide-drafts-access.ts): 403 for a person who holds neither.
 *   502  tide could not be asked
 */
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function GET(req: NextRequest) {
  const denied = await requireApiAccess(req)
  if (denied) return denied

  let raws: unknown[]
  try {
    // --all: the drafts that became a session in the last day are listed too, as `became`.
    raws = await listDrafts({ all: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : "tide drafts list failed"
    return json({ error: message }, err instanceof TideError ? 502 : 500)
  }

  const reached = await draftReach(req)
  if (reached === "none") {
    // Say the cause that holds: a person who holds nothing on this cockpit's sessions reads no draft
    // whatever permission they hold (lib/tide-drafts-access.ts), and was told to ask for one they
    // already held (Iggy, jgwill/Miadi#1203). Only then is it a permission.
    if (await factorySeatDenied(req, "read")) return json({ error: "The drafts are those of this cockpit's sessions, and you hold nothing on them: no seat, no relation, no agent grant." }, 403)
    return json({ error: `reading drafts being prepared needs "Read drafts being prepared" (tide_drafts_read) or "Decide on drafts being prepared" (tide_drafts_write), given in /admin` }, 403)
  }
  const reach = reached
  const openable = reach === "observer" ? await openableFor(await observerOf(req), seatedAddresses(raws)) : undefined
  const listing = projectDrafts(raws, { reach, shell: req.nextUrl.searchParams.get("shell") === "1", openable })
  const acts = reach === "author" && "person" in (await withdrawerOf(req))
  const words = await readsDraftWords(req)
  let readers: Record<string, ReadersSummary> | undefined
  if (words) {
    try {
      readers = Object.fromEntries(listReaders(readersDir()).map((record) => [record.draft, summarize(record)]))
    } catch (err) {
      console.error("[tide/drafts] who the drafts are shown to could not be read", err instanceof Error ? err.message : err)
    }
  }
  return json({ ...listing, withdraw: acts, ready: acts, run: await mayRunDrafts(req), words, ...(readers ? { readers } : {}) })
}
