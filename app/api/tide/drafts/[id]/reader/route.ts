import { NextRequest, NextResponse } from "next/server"
import { seatedAddresses } from "@/lib/tide-drafts"
import { DRAFT_ID, askRefusal, showingFor, latestRequestOf, readerDraft, readerRequest } from "@/lib/tide-draft-readers"
import { readReaders, readersDir, ReadersStoreError } from "@/lib/tide-draft-readers-store"
import { draftAuthor, draftReaderCircles, openableFor, readerOf } from "@/lib/tide-drafts-access"
import { listDrafts, TideError } from "@miadi/tide"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * One draft as the reader it is shown to sees it (jgwill/Miadi#1023; Episode 548,
 * pre-session-draft-audience.md, the observer W3 and the rules every projection keeps).
 *
 *   GET /api/tide/drafts/<id>/reader → { draft, request, may_ask, preview }
 *
 * `draft` is lib/tide-draft-readers.ts's projection: state, team, the session it would
 * start, its version and when it changed, and the addresses, packages and capabilities
 * it touches, limited to what this person can open. Never its words, pane, digest,
 * paths, repositories or issues. Read from tide on each request and kept nowhere, so a
 * new version or a withdrawal shows at the next read. `request` is this reader's newest
 * question and its answer. The author reads the same page as a preview (`preview: true`).
 *
 * The record is the grant: a named person the draft is shown to reads this whatever
 * their role reads elsewhere. Anyone else, and an id tide does not hold, get the same 404.
 *   401  no named person      404  not shown to this person      502  tide could not be asked
 */
type RouteContext = { params: Promise<{ id: string }> }

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store, private", "x-robots-tag": "noindex" } })
const notShown = () => json({ error: "No draft with this link is shown to you." }, 404)

export async function GET(req: NextRequest, context: RouteContext) {
  const person = await readerOf(req)
  if (!person) {
    return NextResponse.json(
      { error: "Unauthorized", message: "A draft is shown to a signed-in person: sign in at /me" },
      { status: 401, headers: { "WWW-Authenticate": "Bearer", "cache-control": "no-store" } },
    )
  }
  const { id } = await context.params
  if (!DRAFT_ID.test(id)) return notShown()
  try {
    const dir = readersDir()
    const me = person.person.id
    const preview = person.person.id === draftAuthor()
    const current = readReaders(dir, id)
    const circles = !preview && current.shown_to_circles?.length ? await draftReaderCircles(me) : new Set<string>()
    if (!preview && !showingFor(readReaders(dir, id), me, circles)) return notShown()
    const raws = await listDrafts({ all: true })
    const raw = raws.find((d) => (d as { id?: unknown }).id === id)
    if (!raw) return notShown()
    const draft = readerDraft(raw, await openableFor(person, seatedAddresses([raw])))
    if (!draft) return notShown()
    const record = readReaders(dir, id)
    if (!preview && !showingFor(record, me, circles)) return notShown()
    const latest = latestRequestOf(record, me)
    return json({
      draft,
      request: latest ? readerRequest(latest) : null,
      may_ask: !preview && askRefusal(record, me, draft, circles) === null,
      preview,
    })
  } catch (err) {
    if (!(err instanceof ReadersStoreError) && !(err instanceof TideError)) console.error("[tide/drafts/reader]", err)
    return json({ error: err instanceof Error ? err.message : String(err) }, err instanceof TideError ? 502 : 500)
  }
}
