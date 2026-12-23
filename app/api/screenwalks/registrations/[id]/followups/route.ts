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
//
// Iggy's Portal, the FollowUp lifecycle: the registration's segment stays the source citation, the FollowUp carries the
// lifecycle in an append-only log beside it. jgwill/Miadi#1241.
import { actContext, appendLog, bodyOf, landPortal, portalAccess, portalErrorResponse, portalFile, portalJson, readLog, staleDays } from "@/lib/screenwalk-portal"
import {
  FOLLOWUP_STATES,
  SCREENWALK_DISCOVERY_FILE,
  SCREENWALK_FOLLOWUP_FILE,
  bornFollowUp,
  discoveriesOf,
  followUpsOf,
  groupFollowUps,
  seedFollowUps,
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
  if (!body) return portalJson({ error: "bad_request", message: "Send a JSON object: { source, text?, kind? } or { seed: { purpose } }." }, 400)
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
  return portalJson({ followups, events: born, landing }, born.length ? 201 : 200)
}
