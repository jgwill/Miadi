// GET  /api/screenwalks/registrations/<id>/followups              the walk's follow-ups grouped as the Portal shows them:
//      Needs attention, In hand, Blocked, Done (with evidence), Declined or superseded
//      ?format=events&since=<seq>                                    the log itself, from an event on (what a feed reads)
// POST /api/screenwalks/registrations/<id>/followups              one follow-up born from a cited source:
//      { source: { kind: segment, purpose, segment } | { kind: question, question } | { kind: validation, ref }
//                | { kind: discovery, ref } | { kind: addition, said_by, where },
//        text?, kind?, candidate?, capacity?, agent?, expected_seq?, expected_revision? }
//      or every segment of a purpose list not yet born: { seed: { purpose: "follow-ups" }, capacity?, agent?, expected_seq?, expected_revision? }
//      expected_revision: the registration revision the birth was read at; refused when the registration moved since
//      (the record page's birth act sends it, jgwill/Miadi#1323).
// A walk registered from 2026-12-21 23:50 UTC on needs no birth by an act: its segments are born as candidates at
// registration (../../route.ts). A segment born here for such a walk, because its birth was owed, is a candidate too.
//      or { take_up: "unread" | ["fu-1", …] }: ask the take-up model about them now, and wait for its answers. Such a
//      walk only. A run adds an answer and hides none. GET answers each follow-up's take_up: standing, readings, rulings.
//
// Iggy's Portal, the FollowUp lifecycle: the registration's segment stays the source citation, the FollowUp carries the
// lifecycle in an append-only log beside it. jgwill/Miadi#1241.
import { actContext, appendLog, bodyOf, landPortal, portalAccess, portalErrorResponse, portalFile, portalJson, readLog, staleDays } from "@/lib/screenwalk-portal"
import type { Identity } from "@/lib/identity"
import type { FoundRegistration } from "@/lib/screenwalk-registry"
import { readTakeUp, scheduleTakeUp, takeUpCovers, takeUpNotes, takeUpNow, takeUpUnavailable } from "@/lib/follow-up-take-up"
import {
  FOLLOWUP_STATES,
  SCREENWALK_DISCOVERY_FILE,
  SCREENWALK_FOLLOWUP_FILE,
  TAKE_UP_LEAD,
  TAKE_UP_WORDS,
  bornFollowUp,
  discoveriesOf,
  followUpsOf,
  groupFollowUps,
  seedFollowUps,
  takeUpCounts,
  type CitableRegistration,
  type DiscoveryEvent,
  type FollowUpEvent,
} from "@/packages/episodic-memory-schema/src/screenwalk-portal"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  const access = await portalAccess(request, (await params).id, { write: false })
  if (access.response) return access.response
  const { found, rights } = access
  try {
    const events = readLog<FollowUpEvent>(portalFile(found, SCREENWALK_FOLLOWUP_FILE))
    const last_seq = events.length ? events[events.length - 1].seq : 0
    const query = new URL(request.url).searchParams
    if (query.get("format") === "events") {
      const since = Number(query.get("since") ?? 0) || 0
      return portalJson({ screenwalk: found.record.screenwalk, last_seq, events: events.filter((e) => e.seq > since) })
    }
    const followups = followUpsOf(events, found.record.screenwalk)
    const counts = Object.fromEntries(FOLLOWUP_STATES.map((s) => [s, followups.filter((f) => f.state === s).length]))
    return portalJson({
      screenwalk: found.record.screenwalk,
      reference: found.record.reference,
      revision: found.record.revision,
      last_seq,
      total: followups.length,
      counts,
      ...groupFollowUps(followups, { now: new Date().toISOString(), staleDays: staleDays() }),
      // What the take-up model answered, for an agent that reads this to take one up.
      ...(takeUpCovers(found.record)
        ? {
            take_up: {
              ...takeUpCounts(followups),
              words: Object.fromEntries(Object.entries(TAKE_UP_WORDS).map(([k, w]) => [k, w.row])),
              how: `${TAKE_UP_LEAD} An agent promotes (act: confirm) only a follow-up whose take_up.standing is agent_now, under its own name.`,
              ...(takeUpUnavailable() ? { unavailable: takeUpUnavailable() } : {}),
            },
          }
        : {}),
      rights: { steward: rights.steward, reviewer: rights.reviewer, registrant: rights.registrant },
    })
  } catch (error) {
    return portalErrorResponse(error)
  }
}

export async function POST(request: Request, { params }: Context) {
  const access = await portalAccess(request, (await params).id, { write: true })
  if (access.response) return access.response
  const { identity, found } = access
  const body = await bodyOf(request)
  if (!body) return portalJson({ error: "bad_request", message: "Send a JSON object: { source, text?, kind? }, { seed: { purpose } } or { take_up: \"unread\" }." }, 400)
  if (body.take_up !== undefined) return askTakeUp(identity, found, body)
  const expectedRevision = body.expected_revision
  if (expectedRevision !== undefined && expectedRevision !== null && expectedRevision !== "" && Number(expectedRevision) !== found.record.revision) {
    return portalJson({ error: "conflict", message: `The registration moved since it was read: it is at revision ${found.record.revision}, not ${expectedRevision}. Read it again.` }, 409)
  }
  const file = portalFile(found, SCREENWALK_FOLLOWUP_FILE)
  const registration = found.record as unknown as CitableRegistration
  let born: FollowUpEvent[]
  try {
    // Read, check and append with no await between them.
    const events = readLog<FollowUpEvent>(file)
    const ctx = actContext(identity, body)
    if (body.seed && typeof body.seed === "object") {
      born = seedFollowUps(events, registration, String((body.seed as Record<string, unknown>).purpose ?? ""), ctx)
    } else {
      const discoveries = discoveriesOf(readLog<DiscoveryEvent>(portalFile(found, SCREENWALK_DISCOVERY_FILE)))
      born = [bornFollowUp(events, registration, body, ctx, discoveries)]
    }
    appendLog(file, born)
  } catch (error) {
    return portalErrorResponse(error)
  }
  const ids = born.map((e) => e.followup)
  const followups = followUpsOf(readLog<FollowUpEvent>(file), found.record.screenwalk).filter((f) => ids.includes(f.id))
  const landing = born.length
    ? await landPortal([file], `screenwalk ${found.record.screenwalk}: follow-up${ids.length > 1 ? "s" : ""} ${ids.join(", ")} born from revision ${found.record.revision}`, 1241)
    : { state: "written" as const, observed: "nothing new to bear: every segment of the list is born already" }
  const notes = takeUpNotes(scheduleTakeUp(found, ids))
  return portalJson({ followups, events: born, landing, ...(notes.length ? { notes } : {}) }, born.length ? 201 : 200)
}

/** Ask the take-up model about follow-ups by id, or about every one it has not read, and answer once it has. */
async function askTakeUp(identity: Identity, found: FoundRegistration, body: Record<string, unknown>) {
  if (!takeUpCovers(found.record)) return portalJson({ error: "conflict", message: "The take-up model reads the walks whose follow-ups are born at registration, from 2026-12-21 23:50 UTC on. This walk is older." }, 409)
  const unavailable = takeUpUnavailable()
  if (unavailable) return portalJson({ error: "unavailable", message: `The take-up model cannot be asked: ${unavailable}.` }, 503)
  try {
    const list = followUpsOf(readLog<FollowUpEvent>(portalFile(found, SCREENWALK_FOLLOWUP_FILE)), found.record.screenwalk)
    const asked = body.take_up === "unread" ? takeUpCounts(list).unread : Array.isArray(body.take_up) ? [...new Set(body.take_up.map(String))] : null
    if (!asked) return portalJson({ error: "invalid", message: 'take_up is "unread", or a list of follow-up ids.' }, 400)
    const unknown = asked.filter((id) => !list.some((f) => f.id === id))
    if (unknown.length) return portalJson({ error: "not_found", message: `No follow-up ${unknown.join(", ")} in this walk's log.` }, 404)
    const ctx = actContext(identity, { ...body, capacity: body.capacity ?? { capacity: "Asked the take-up model to read them", mandate_source: "jgwill/Miadi#1323" } })
    // One being read already is not asked, and not paid for, a second time.
    const { reading } = takeUpNow(found.record.screenwalk, asked)
    const free = asked.filter((id) => !reading.has(id))
    const run = free.length ? await readTakeUp(found, free, ctx) : { read: [], unread: [] }
    return portalJson({ ...run, ...(reading.size ? { being_read: [...reading] } : {}) }, run.unread.length && !run.read.length ? 502 : 200)
  } catch (error) {
    return portalErrorResponse(error)
  }
}
