import { NextRequest, NextResponse } from "next/server"
import { DRAFT_ID, askRefusal, readerDraft, readerRequest, showingFor } from "@/lib/tide-draft-readers"
import { addRequest, readReaders, readersDir, ReadersStoreError } from "@/lib/tide-draft-readers-store"
import { draftReaderCircles, fromAnotherSite, readerOf, readersCaller } from "@/lib/tide-drafts-access"
import { listDrafts, TideError } from "@miadi/tide"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * "What does it imply?": a reader's question about a draft shown to them (jgwill/Miadi#1023).
 *
 *   POST /api/tide/drafts/<id>/implication   → { request }   the reader asks
 *   GET  /api/tide/drafts/<id>/implication   → { requests }  the author, or a seat of the factory
 *
 * A request is a record on the author's side: who asked, when, about which version.
 * It carries no question text and starts nothing. The advance gate reads it, the author
 * decides it when the gate does not, and an approved request is answered
 * (…/implication/<request>). One request of a reader is open at a time.
 *   401  no named person      403  another site
 *   404  the draft is not shown to this person
 *   409  the draft is no longer being prepared, or an earlier request is still open
 *   502  tide could not be asked
 */
type RouteContext = { params: Promise<{ id: string }> }

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })
const notShown = () => json({ error: "No draft with this link is shown to you." }, 404)
const signIn = (message: string) =>
  NextResponse.json({ error: "Unauthorized", message }, { status: 401, headers: { "WWW-Authenticate": "Bearer", "cache-control": "no-store" } })
const failure = (err: unknown) => {
  if (!(err instanceof ReadersStoreError) && !(err instanceof TideError)) console.error("[tide/drafts/implication]", err)
  return json({ error: err instanceof Error ? err.message : String(err) }, err instanceof TideError ? 502 : 500)
}

export async function POST(req: NextRequest, context: RouteContext) {
  if (fromAnotherSite(req)) return json({ error: "Asking about a draft is refused from another site" }, 403)
  const person = await readerOf(req)
  if (!person) return signIn("A question about a draft comes from a signed-in person: sign in at /me")
  const { id } = await context.params
  if (!DRAFT_ID.test(id)) return notShown()
  try {
    const dir = readersDir()
    const me = person.person.id
    const record = readReaders(dir, id)
    const circles = record.shown_to_circles?.length ? await draftReaderCircles(me) : new Set<string>()
    if (!showingFor(readReaders(dir, id), me, circles)) return notShown()
    const raw = (await listDrafts({ all: true })).find((d) => (d as { id?: unknown }).id === id)
    const draft = raw ? readerDraft(raw) : null
    const refusal = askRefusal(readReaders(dir, id), me, draft, circles)
    if (refusal) return refusal === "This draft is not shown to you." ? notShown() : json({ error: refusal }, 409)
    const request = addRequest(dir, id, { id: me, name: person.person.name }, draft?.version ?? 0)
    return json({ request: readerRequest(request) })
  } catch (err) {
    return failure(err)
  }
}

export async function GET(req: NextRequest, context: RouteContext) {
  const who = await readersCaller(req)
  if (!who.author && !who.software) {
    return who.person ? json({ error: "Only the author of a draft reads what its readers asked" }, 403) : signIn("Sign in at /me")
  }
  const { id } = await context.params
  if (!DRAFT_ID.test(id)) return json({ error: `"${id}" is not a draft id` }, 400)
  try {
    return json({ requests: readReaders(readersDir(), id).requests })
  } catch (err) {
    return failure(err)
  }
}
