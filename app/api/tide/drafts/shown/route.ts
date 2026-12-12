import { NextRequest, NextResponse } from "next/server"
import { seatedAddresses } from "@/lib/tide-drafts"
import { askRefusal, showingFor, latestRequestOf, readerDraft, readerRequest, type ReaderDraft } from "@/lib/tide-draft-readers"
import { listReaders, readReaders, readersDir, ReadersStoreError } from "@/lib/tide-draft-readers-store"
import { draftAuthor, draftReaderCircles, openableFor, readerOf } from "@/lib/tide-drafts-access"
import { listDrafts, TideError } from "@miadi/tide"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * Every draft shown to the person asking (rispecs/events/02-drafts-followed-from-another-host.spec.md,
 * S2; jgwill/Miadi#1054). A reader on another host lists here what `…/<id>/reader` shows them one
 * link at a time, so no link has to be sent by hand.
 *
 *   GET /api/tide/drafts/shown[?since=<cursor>] → { drafts, cursor }
 *
 * Each entry is `…/<id>/reader`'s projection of the draft (state, team, the session it would start,
 * its version and when it changed, and the addresses, packages and capabilities this person can
 * open), with who showed it, when, this reader's newest request and whether they may ask. Never a
 * draft's words. Newest change first. `since` answers only the drafts whose draft, showing or request
 * changed after that cursor; the answer's `cursor` is where the next call starts. A draft tide no
 * longer holds is answered as `withdrawn` with no relation, and once its change is behind the cursor
 * it is not answered again. The author asks too, and reads what they showed to anyone (`preview`).
 *
 *   401  no named person      502  tide could not be asked
 */
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store, private", "x-robots-tag": "noindex" } })

/** A cursor is the moment of the newest change already answered (ISO 8601). */
const moment = (value: string | null | undefined): number => {
  const t = value ? Date.parse(value) : NaN
  return Number.isNaN(t) ? 0 : t
}

export interface ShownDraft {
  draft: ReaderDraft
  /** Who showed it, and when. */
  shown_by: string | null
  shown_at: string
  request: ReturnType<typeof readerRequest> | null
  may_ask: boolean
  /** The newest of the draft's change, its showing and this reader's request. */
  changed: string
}

/** What a draft tide no longer holds reads as: its ending, no relation. */
const gone = (id: string, at: string): ReaderDraft => ({
  id,
  state: "withdrawn",
  preparing: false,
  team: null,
  target_session: null,
  version: 0,
  changed_at: at,
  send_at: null,
  scheduler: null,
  labels: {},
  started_session: null,
  started_at: null,
})

export async function GET(req: NextRequest) {
  const person = await readerOf(req)
  if (!person) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Drafts are shown to a signed-in person: sign in at /me" },
      { status: 401, headers: { "WWW-Authenticate": "Bearer", "cache-control": "no-store" } },
    )
  }
  const since = moment(req.nextUrl.searchParams.get("since"))
  const me = person.person.id
  const preview = me === draftAuthor()
  try {
    const dir = readersDir()
    const all = listReaders(dir)
    const circles = !preview && all.some((r) => r.shown_to_circles?.length) ? await draftReaderCircles(me) : new Set<string>()
    const records = all.filter((record) => showingFor(record, me, circles, preview))
    if (records.length === 0) return json({ drafts: [], cursor: req.nextUrl.searchParams.get("since") || new Date(0).toISOString(), preview })
    const raws = await listDrafts({ all: true })
    const byId = new Map(raws.map((raw) => [(raw as { id?: unknown }).id, raw]))
    const held = records.map((record) => byId.get(record.draft)).filter((raw) => raw !== undefined)
    const openable = await openableFor(person, seatedAddresses(held))
    const shown: ShownDraft[] = []
    for (const stored of records) {
      const record = readReaders(dir, stored.draft)
      const showing = showingFor(record, me, circles, preview)
      if (!showing) continue
      const raw = byId.get(record.draft)
      const draft = raw === undefined ? gone(record.draft, showing.at) : readerDraft(raw, openable)
      if (!draft) continue
      const latest = preview ? null : latestRequestOf(record, me)
      const request = latest ? readerRequest(latest) : null
      const times = [draft.changed_at, showing.at, latest?.asked_at, latest?.decided?.at, latest?.answer?.at]
      const newest = times.reduce<string>((a, b) => (b && moment(b) > moment(a) ? b : a), showing.at)
      if (moment(newest) <= since) continue
      shown.push({
        draft,
        shown_by: showing.by.name ?? null,
        shown_at: showing.at,
        request,
        may_ask: !preview && askRefusal(record, me, draft, circles) === null,
        changed: newest,
      })
    }
    shown.sort((a, b) => moment(b.changed) - moment(a.changed))
    const cursor = shown.length ? shown[0]!.changed : req.nextUrl.searchParams.get("since") || new Date(0).toISOString()
    return json({ drafts: shown, cursor, preview })
  } catch (err) {
    if (!(err instanceof ReadersStoreError) && !(err instanceof TideError)) console.error("[tide/drafts/shown]", err)
    return json({ error: err instanceof Error ? err.message : String(err) }, err instanceof TideError ? 502 : 500)
  }
}
