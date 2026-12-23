// GET  /api/screenwalks/registrations/<id>[?format=brief]   one registration, or the Markdown brief a model reads
// POST /api/screenwalks/registrations/<id>                   one act on it, naming the revision read:
//   { action: "decide",  expected_revision, decision: approve | approve_with_changes | reject, changes?, note?, testimonies? }
//   { action: "propose", expected_revision, proposal, basis?, submit?, agent? }     a new round (after a rejection, or to revise approved names)
//   { action: "revise",  expected_revision, proposal?, submit? }                     the open round, before anyone decided it
//   { action: "verify",  expected_revision, part, index, against }                  one item of knowledge checked against a transcript
//   { action: "transcript", expected_revision, text, source, agent? }               the video's transcript, stored in its folder
//   { action: "purpose", expected_revision, list: { id, purpose, label, domain?, perspective?, question?, segments } }
//                                                                                   one purpose's list of timeframes (steward)
//   { action: "purpose_segment", expected_revision, list, segment: { id, start, end, label, note?, unfinished? } }
//   { action: "route", expected_revision, list, segment, kind, ref, note? }         where a segment was sent
//   { action: "verify", …, part: "purpose", list, segment, against }                a purpose segment checked
// Version 2 (non-linear registration, Guillaume's ruling of 2026-11-21), each naming expected_revision:
//   { action: "placement", ref, placement: { start, end, set, as_given?, note? } }   another timeframe for an item (steward)
//   { action: "topic", topic: { id, label, placements, note? } }                     a topic with every placement (steward)
//   { action: "topic_placement", topic, placement }                                 one more placement for a topic (steward)
//   { action: "segmentation", segmentation: { id, label, set, segments, note? } }   another complete segmentation (steward)
//   { action: "notice", notice: { id, kind, text, list? } }                         above the whole record or one list (steward)
//   { action: "withdraw_notice", id, note? }                                         (steward)
//   { action: "relate", relation: { id, kind, target, label?, note? } }              a typed link (steward)
//   { action: "name", name: { id, heard, likely?, likely_by?, where?, note? } }      a name as heard (steward)
//   { action: "settle_name", id, state: confirmed | corrected | as-heard, name? }     a person settles it (reviewer, as a person)
//   { action: "duplicate", list, of, extent: identical | partial, note?, same? }      a list repeats another answer (steward)
//   { action: "prompt_state", type, state?, set?, attempts?, covers?, note? }         what came of one question set (steward)
//   { action: "coverage", level: thin | partial | complete, note? }                  (steward)
//   { action: "segment_fields", list, segment, owner?: { name, by?, ref? }, left_open? } (steward)
//   { action: "hold", list, segment, note? }                                         not routed now, on purpose (steward or reviewer)
//   { action: "resupply", request: { id, ask, sets?, refs?, from? } }                asked again of the questioning (steward)
//   { action: "supplied", id, note? }                                                (steward)
//   { action: "migrate", plan }                                                      version 1 to 2, once, by a plan (steward)
// GET …?format=brief&purpose=<list id> gives an agent the brief with that purpose's list only; ?format=moments the
// moment index, one row per timeframe with everything that sits there.
//
// Deciding and verifying are a person's, from the page under their own sign-in (`screenwalk_review`, a steward, or
// a facilitator of a circle of the episode). Storing a transcript is theirs too, and a steward's by token: a script
// stores the one the factory's captions reader or local transcription made, naming the agent that ran it in `agent`
// (jgwill/Miadi#1182). Proposing and revising take `screenwalk_steward`; the writer token names its agent in `agent`.
// Every change is landed in the chronicle.
// jgwill/Miadi#1016.
import { randomUUID } from "node:crypto"
import path from "node:path"
import { noStore, refusedAsNotThePage } from "@/app/explorer/lib/access"
import { identityOf } from "@/lib/identity"
import { scheduleTakeUp } from "@/lib/follow-up-take-up"
import { bringFollowUps } from "@/lib/screenwalk-portal"
import { schedulePublish } from "@/lib/screenwalk-review-publish"
import {
  actorOf,
  amendRefusal,
  findRegistration,
  identityGate,
  landRegistration,
  registrationErrorResponse,
  registrationSummary,
  registrationAddresses,
  registryRights,
  removeTestRegistration,
  saveRegistration,
  stewardGate,
  storeTranscriptText,
  syncScreenwalkRecord,
} from "@/lib/screenwalk-registry"
import { transcriptActRefusal } from "@/lib/screenwalk-transcript"
import {
  decideRegistration,
  isRegistrationDecision,
  proposeAgain,
  registrationBrief,
  reviseOpenRound,
  storeTranscript,
  addPurposeList,
  addPurposeSegment,
  routePurposeSegment,
  verifyPurposeSegment,
  verifyKnowledge,
  addHeardName,
  addNotice,
  addPlacement,
  addRelation,
  addSegmentation,
  addTopic,
  addTopicPlacement,
  holdPurposeSegment,
  markDuplicate,
  markSupplied,
  migrateRegistration,
  momentIndex,
  requestResupply,
  setCoverage,
  setPromptState,
  setSegmentFields,
  settleHeardName,
  withdrawNotice,
  amendRegistration,
  removalProblems,
  type MigrationPlan,
  type ScreenwalkRegistration,
} from "@/packages/episodic-memory-schema/src/screenwalk-registration"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ id: string }> }

const PARTS = ["segments", "aspects", "sources", "questions"] as const

export async function GET(request: Request, { params }: Context) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first." }, 401)
  const found = findRegistration((await params).id)
  if (!found) return noStore({ error: "not_found", message: "No screenwalk registration answers to that id." }, 404)
  const rights = await registryRights(identity, found.episodeFolder)
  if (!rights.steward && !rights.reviewer) return noStore({ error: "not_found", message: "No screenwalk registration answers to that id." }, 404)
  const query = new URL(request.url).searchParams
  if (query.get("format") === "brief") {
    const purpose = query.get("purpose")
    if (purpose && !found.record.purposes.some((l) => l.id === purpose)) return noStore({ error: "not_found", message: `No purpose list "${purpose}" in this registration.` }, 404)
    return new Response(registrationBrief(found.record, purpose ? { purpose } : {}), { headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "no-store" } })
  }
  if (query.get("format") === "moments") return noStore({ screenwalk: found.record.screenwalk, revision: found.record.revision, moments: momentIndex(found.record) })
  return noStore({ registration: found.record, summary: registrationSummary(found, rights) })
}

export async function POST(request: Request, { params }: Context) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first." }, 401)
  const found = findRegistration((await params).id)
  if (!found) return noStore({ error: "not_found", message: "No screenwalk registration answers to that id." }, 404)
  const rights = await registryRights(identity, found.episodeFolder)
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return noStore({ error: "bad_request", message: "The body is JSON." }, 400)
  const expected = Number(body.expected_revision)
  if (!Number.isInteger(expected) || expected < 1) return noStore({ error: "bad_request", message: "Name the revision you read: expected_revision." }, 400)
  const at = new Date().toISOString()
  const text = (v: unknown) => (typeof v === "string" ? v : undefined)

  let next: ScreenwalkRegistration
  let subject: string
  let transcriptFile: string | null = null
  try {
    switch (body.action) {
      case "decide": {
        const notThePage = refusedAsNotThePage(request)
        if (notThePage) return notThePage
        if (!rights.reviewer) return noStore({ error: "forbidden", message: "Deciding on a screenwalk's names takes the right to review them, or a facilitator's seat in a circle of its episode." }, 403)
        if (!isRegistrationDecision(body.decision)) return noStore({ error: "bad_request", message: "decision is approve, approve_with_changes or reject." }, 400)
        const by = actorOf(identity)
        next = decideRegistration(found.record, {
          id: randomUUID(),
          at,
          by,
          decision: body.decision,
          ...(body.changes && typeof body.changes === "object" ? { changes: body.changes as never } : {}),
          ...(text(body.note) ? { note: text(body.note) } : {}),
          ...(Array.isArray(body.testimonies) ? { testimonies: body.testimonies.filter((t): t is string => typeof t === "string") } : {}),
          expectedRevision: expected,
        })
        const round = next.decisions[next.decisions.length - 1].round
        subject = `screenwalk ${next.screenwalk}: round ${round} ${body.decision === "approve" ? "approved" : body.decision === "approve_with_changes" ? "approved with changes" : "rejected, to be proposed again"} by ${by.name}`
        break
      }
      case "propose":
      case "revise": {
        if (!rights.steward) return noStore({ error: "forbidden", message: "Proposing a screenwalk's names takes the right to steward screenwalk registrations." }, 403)
        const by = actorOf(identity, body.agent)
        if (body.action === "propose") {
          next = proposeAgain(found.record, {
            at,
            by,
            proposal: (body.proposal ?? {}) as never,
            ...(text(body.basis) ? { basis: text(body.basis) } : {}),
            submit: body.submit !== false,
            expectedRevision: expected,
          })
          subject = `screenwalk ${next.screenwalk}: round ${next.rounds.length} proposed by ${by.name}`
        } else {
          next = reviseOpenRound(found.record, {
            ...(body.proposal && typeof body.proposal === "object" ? { proposal: body.proposal as never } : {}),
            ...(typeof body.submit === "boolean" ? { submit: body.submit } : {}),
            expectedRevision: expected,
          })
          subject = `screenwalk ${next.screenwalk}: open round revised by ${by.name}`
        }
        break
      }
      case "verify": {
        if (!(rights.steward || rights.reviewer) || !rights.person) return noStore({ error: "forbidden", message: "Marking knowledge as checked is a steward's or a reviewer's, signed in as a person." }, 403)
        const against = text(body.against)?.trim()
        if (body.part === "purpose") {
          const list = text(body.list)
          const segment = text(body.segment)
          if (!list || !segment || !against) return noStore({ error: "bad_request", message: "Name the list, the segment and what it was checked against." }, 400)
          next = verifyPurposeSegment(found.record, { list, segment, by: identity.person.name, at, against: against.slice(0, 300), expectedRevision: expected })
          subject = `screenwalk ${next.screenwalk}: ${list}/${segment} checked against ${against.slice(0, 60)} by ${identity.person.name}`
          break
        }
        const part = PARTS.find((p) => p === body.part)
        if (!part || !Number.isInteger(body.index) || !against) return noStore({ error: "bad_request", message: "Name the part, the item's index and what it was checked against." }, 400)
        next = verifyKnowledge(found.record, { part, index: body.index as number, by: identity.person.name, at, against: against.slice(0, 300), expectedRevision: expected })
        subject = `screenwalk ${next.screenwalk}: ${part} ${body.index} checked against ${against.slice(0, 60)} by ${identity.person.name}`
        break
      }
      case "transcript": {
        // From the page, a person who stewards or reviews. By token, a steward: the entry door's own rule, for a
        // transcript a machine made (jgwill/Miadi#1182).
        const byToken = !!(request.headers.get("authorization") || request.headers.get("x-miadi-token"))
        const refused = transcriptActRefusal({ byToken, fromThePage: !byToken && !refusedAsNotThePage(request) }, rights)
        if (refused) return noStore({ error: "forbidden", message: refused }, 403)
        const storedBy = byToken ? actorOf(identity, body.agent).name : identity.person.name
        const source = text(body.source)?.trim() ?? ""
        if (!source) return noStore({ error: "bad_request", message: "Say where the transcript comes from." }, 400)
        if (found.record.revision !== expected) return noStore({ error: "conflict", message: `The registration changed since it was read: revision ${found.record.revision}, not ${expected}. Read it again.` }, 409)
        const relative = storeTranscriptText(found, text(body.text) ?? "", new Date(at))
        transcriptFile = path.join(found.episodeDir, relative)
        next = storeTranscript(found.record, { file: relative, source: source.slice(0, 300), by: storedBy, at, expectedRevision: expected })
        subject = `screenwalk ${next.screenwalk}: transcript stored by ${storedBy} (${source.slice(0, 60)})`
        break
      }
      case "purpose":
      case "purpose_segment": {
        if (!rights.steward) return noStore({ error: "forbidden", message: "Adding a purpose list or a segment takes the right to steward screenwalk registrations." }, 403)
        const by = actorOf(identity, body.agent)
        if (body.action === "purpose") {
          const list = { ...((body.list ?? {}) as Record<string, unknown>), by: by.name, at }
          next = addPurposeList(found.record, list, expected)
          const added = next.purposes[next.purposes.length - 1]
          subject = `screenwalk ${next.screenwalk}: purpose list ${added.id} (${added.purpose}, ${added.segments.length} segments) added by ${by.name}`
        } else {
          const list = text(body.list) ?? ""
          next = addPurposeSegment(found.record, list, body.segment, expected)
          subject = `screenwalk ${next.screenwalk}: a segment added to ${list} by ${by.name}`
        }
        break
      }
      case "route": {
        if (!(rights.steward || rights.reviewer)) return noStore({ error: "forbidden", message: "Recording where a segment went takes the right to review or steward screenwalk registrations." }, 403)
        const by = actorOf(identity, body.agent)
        const list = text(body.list) ?? ""
        const segment = text(body.segment) ?? ""
        next = routePurposeSegment(found.record, {
          list,
          segment,
          route: { kind: body.kind as never, ref: (text(body.ref) ?? "").trim().slice(0, 300), by: by.name, at, ...(text(body.note)?.trim() ? { note: text(body.note)!.trim().slice(0, 1000) } : {}) },
          expectedRevision: expected,
        })
        subject = `screenwalk ${next.screenwalk}: ${list}/${segment} sent (${String(body.kind)}) by ${by.name}`
        break
      }
      case "placement":
      case "topic":
      case "topic_placement":
      case "segmentation":
      case "notice":
      case "withdraw_notice":
      case "relate":
      case "name":
      case "duplicate":
      case "prompt_state":
      case "coverage":
      case "segment_fields":
      case "resupply":
      case "supplied":
      case "migrate": {
        if (!rights.steward) return noStore({ error: "forbidden", message: "Structuring a registration takes the right to steward screenwalk registrations." }, 403)
        const by = actorOf(identity, body.agent).name
        const r = found.record
        const one = (key: string) => ({ ...((body[key] ?? {}) as Record<string, unknown>), by, at })
        switch (body.action) {
          case "placement":
            next = addPlacement(r, { ref: text(body.ref) ?? "", placement: body.placement, expectedRevision: expected })
            subject = `screenwalk ${r.screenwalk}: another timeframe for ${text(body.ref)} by ${by}`
            break
          case "topic":
            next = addTopic(r, one("topic"), expected)
            subject = `screenwalk ${r.screenwalk}: topic ${next.topics[next.topics.length - 1].id} with ${next.topics[next.topics.length - 1].placements.length} placements, by ${by}`
            break
          case "topic_placement":
            next = addTopicPlacement(r, { topic: text(body.topic) ?? "", placement: body.placement, expectedRevision: expected })
            subject = `screenwalk ${r.screenwalk}: another placement for topic ${text(body.topic)} by ${by}`
            break
          case "segmentation":
            next = addSegmentation(r, one("segmentation"), expected)
            subject = `screenwalk ${r.screenwalk}: another segmentation by ${by}`
            break
          case "notice":
            next = addNotice(r, one("notice"), expected)
            subject = `screenwalk ${r.screenwalk}: a notice (${next.notices[next.notices.length - 1].kind}) by ${by}`
            break
          case "withdraw_notice":
            next = withdrawNotice(r, { id: text(body.id) ?? "", by, at, ...(text(body.note) ? { note: text(body.note) } : {}), expectedRevision: expected })
            subject = `screenwalk ${r.screenwalk}: notice ${text(body.id)} withdrawn by ${by}`
            break
          case "relate":
            next = addRelation(r, one("relation"), expected)
            subject = `screenwalk ${r.screenwalk}: ${next.relations[next.relations.length - 1].kind} ${next.relations[next.relations.length - 1].target}, by ${by}`
            break
          case "name":
            next = addHeardName(r, one("name"), expected)
            subject = `screenwalk ${r.screenwalk}: a name as heard, “${next.names[next.names.length - 1].heard}”, by ${by}`
            break
          case "duplicate":
            next = markDuplicate(r, {
              list: text(body.list) ?? "",
              of: text(body.of) ?? "",
              extent: body.extent === "identical" ? "identical" : "partial",
              by,
              at,
              ...(text(body.note) ? { note: text(body.note) } : {}),
              ...(Array.isArray(body.same) ? { same: body.same as { segment: string; as: string }[] } : {}),
              expectedRevision: expected,
            })
            subject = `screenwalk ${r.screenwalk}: ${text(body.list)} marked as repeating ${text(body.of)} by ${by}`
            break
          case "prompt_state":
            next = setPromptState(r, { ...(body as Record<string, never>), type: text(body.type) ?? "", expectedRevision: expected })
            subject = `screenwalk ${r.screenwalk}: question set ${text(body.type)} ${text(body.state) ?? "described"} by ${by}`
            break
          case "coverage":
            next = setCoverage(r, { level: body.level as never, ...(text(body.note) ? { note: text(body.note) } : {}), by, at, expectedRevision: expected })
            subject = `screenwalk ${r.screenwalk}: coverage ${String(body.level)} by ${by}`
            break
          case "segment_fields":
            next = setSegmentFields(r, {
              list: text(body.list) ?? "",
              segment: text(body.segment) ?? "",
              ...(body.owner && typeof body.owner === "object" ? { owner: body.owner as { name: string } } : {}),
              ...(text(body.left_open) ? { left_open: text(body.left_open) } : {}),
              expectedRevision: expected,
            })
            subject = `screenwalk ${r.screenwalk}: owner or left-open of ${text(body.list)}/${text(body.segment)} by ${by}`
            break
          case "resupply":
            next = requestResupply(r, one("request"), expected)
            subject = `screenwalk ${r.screenwalk}: asked again of the questioning by ${by}`
            break
          case "supplied":
            next = markSupplied(r, { id: text(body.id) ?? "", by, at, ...(text(body.note) ? { note: text(body.note) } : {}), expectedRevision: expected })
            subject = `screenwalk ${r.screenwalk}: ${text(body.id)} supplied, by ${by}`
            break
          default:
            next = migrateRegistration(r, (body.plan ?? {}) as MigrationPlan, { by, at, expectedRevision: expected })
            subject = `screenwalk ${r.screenwalk}: migrated to ${next.schema} by ${by}`
        }
        break
      }
      case "settle_name": {
        const notThePage = refusedAsNotThePage(request)
        if (notThePage) return notThePage
        if (!(rights.steward || rights.reviewer) || !rights.person) return noStore({ error: "forbidden", message: "Settling a name is a steward's or a reviewer's, signed in as a person." }, 403)
        const state = body.state === "confirmed" || body.state === "corrected" || body.state === "as-heard" ? body.state : null
        if (!state) return noStore({ error: "bad_request", message: "state is confirmed, corrected or as-heard." }, 400)
        const by = actorOf(identity)
        next = settleHeardName(found.record, { id: text(body.id) ?? "", state, ...(text(body.name) ? { name: text(body.name) } : {}), by, at, expectedRevision: expected })
        const settled = next.names.find((n) => n.id === text(body.id))
        subject = `screenwalk ${next.screenwalk}: “${settled?.heard}” settled as ${settled?.confirmed?.name} by ${by.name}`
        break
      }
      case "hold": {
        if (!(rights.steward || rights.reviewer)) return noStore({ error: "forbidden", message: "Holding a segment takes the right to review or steward screenwalk registrations." }, 403)
        const by = actorOf(identity, body.agent)
        next = holdPurposeSegment(found.record, { list: text(body.list) ?? "", segment: text(body.segment) ?? "", by: by.name, at, ...(text(body.note)?.trim() ? { note: text(body.note)!.trim().slice(0, 1000) } : {}), expectedRevision: expected })
        subject = `screenwalk ${next.screenwalk}: ${text(body.list)}/${text(body.segment)} held, not routed now, by ${by.name}`
        break
      }
      default:
        return noStore({ error: "bad_request", message: "Say what to do: decide, propose, revise, verify, transcript, purpose, purpose_segment, route, hold, settle_name, or a structuring act (placement, topic, topic_placement, segmentation, notice, withdraw_notice, relate, name, duplicate, prompt_state, coverage, segment_fields, resupply, supplied, migrate)." }, 400)
    }
    const file = saveRegistration(found.episodeDir, next, expected)
    // The two acts that add a purpose's segments bear the follow-ups those bring, as an amendment does (jgwill/Miadi#1323).
    const adds = body.action === "purpose" || body.action === "purpose_segment"
    const brought = adds ? bringFollowUps({ file, record: next, identity, agent: body.agent, by: "amendment" }) : null
    const synced = syncScreenwalkRecord(found, next)
    const landing = await landRegistration([file, ...(synced ? [synced] : []), ...(transcriptFile ? [transcriptFile] : []), ...(brought?.files ?? [])], subject)
    schedulePublish(next, subject)
    const asked = brought ? scheduleTakeUp({ file, record: next }, brought.born) : null
    return noStore({ registration: next, summary: registrationSummary({ ...found, record: next }, rights), ...(brought ? { followups: { born: brought.born, ...(brought.owed ? { owed: brought.owed } : {}), ...(asked ? { take_up: asked } : {}) } } : {}), landing })
  } catch (error) {
    return registrationErrorResponse(error)
  }
}

/** Control fields of an amendment; every other key is a part it replaces. */
const AMEND_CONTROL = new Set(["expected_revision", "note", "agent", "dry_run"])

/**
 * The entry door's amend operation: replace parts of a registration, each whole, under the same validation as an
 * entry. Names the revision read and says why (`note`). A person's acts on the record are kept exactly. One
 * revision, logged in the record's `amendments`. `dry_run: true` writes nothing and answers with the result.
 * Made by the person who registered the walk or by a steward (`amendRefusal`), as the entry door's POST is.
 */
export async function PATCH(request: Request, { params }: Context) {
  const gate = await identityGate(request)
  if (gate.response) return gate.response
  const found = findRegistration((await params).id)
  if (!found) return noStore({ error: "not_found", message: "No screenwalk registration answers to that id. Create it with POST /api/screenwalks/registrations." }, 404)
  const refusal = amendRefusal(gate.identity, gate.global, found.record)
  if (refusal) return refusal
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== "object" || Array.isArray(body)) return noStore({ error: "invalid", message: "The body is one JSON object: expected_revision, note, and the parts to replace.", problems: [{ path: "(the body)", problem: "must be a JSON object" }] }, 400)
  const expected = Number(body.expected_revision)
  if (!Number.isInteger(expected) || expected < 1) return noStore({ error: "invalid", message: "Name the revision you read: expected_revision.", problems: [{ path: "expected_revision", problem: `is required: the record is at revision ${found.record.revision}` }] }, 400)
  const parts = Object.fromEntries(Object.entries(body).filter(([k]) => !AMEND_CONTROL.has(k)))
  const by = actorOf(gate.identity, body.agent)
  try {
    const next = amendRegistration(found.record, { parts, note: typeof body.note === "string" ? body.note : "", by: by.name, at: new Date().toISOString(), expectedRevision: expected })
    const where = registrationAddresses(request, next.screenwalk)
    if (body.dry_run === true) return noStore({ dry_run: true, written: false, revision: next.revision, followups: { would_be_born: bringFollowUps({ file: found.file, record: next, identity: gate.identity, agent: body.agent, by: "amendment", dryRun: true }).born }, ...where, registration: next, brief: registrationBrief(next) })
    const file = saveRegistration(found.episodeDir, next, expected)
    const brought = bringFollowUps({ file, record: next, identity: gate.identity, agent: body.agent, by: "amendment" })
    const synced = next.test ? null : syncScreenwalkRecord(found, next)
    const landing = await landRegistration([file, ...(synced ? [synced] : []), ...brought.files], `screenwalk ${next.screenwalk}: amended through the entry door by ${by.name} (${Object.keys(parts).join(", ")})`)
    schedulePublish(next, `amended by ${by.name}, revision ${next.revision}`)
    const asked = scheduleTakeUp({ file, record: next }, brought.born)
    return noStore({ amended: true, id: next.screenwalk, reference: next.reference, revision: next.revision, parts: Object.keys(parts), followups: { born: brought.born, ...(brought.owed ? { owed: brought.owed } : {}), ...(asked ? { take_up: asked } : {}) }, ...where, landing, registration: next })
  } catch (error) {
    return registrationErrorResponse(error)
  }
}

/**
 * The entry door's remove operation, for a test record only: named by its reference (`confirm`) at the revision read
 * (`expected_revision`), in the query or the body. The registration of a real walk is never removed through the door.
 */
export async function DELETE(request: Request, { params }: Context) {
  const gate = await stewardGate(request)
  if (gate.response) return gate.response
  const found = findRegistration((await params).id)
  if (!found) return noStore({ error: "not_found", message: "No screenwalk registration answers to that id." }, 404)
  const query = new URL(request.url).searchParams
  const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>
  const expected = Number(body.expected_revision ?? query.get("expected_revision"))
  const confirm = String(body.confirm ?? query.get("confirm") ?? "")
  const problems = removalProblems(found.record, { expectedRevision: Number.isInteger(expected) ? expected : undefined, confirm })
  if (problems.length) return noStore({ error: found.record.test ? "invalid" : "forbidden", message: `Not removed: ${problems.map((p) => `${p.path} ${p.problem}`).join("; ")}.`, problems }, found.record.test ? 400 : 403)
  const by = actorOf(gate.identity, body.agent)
  const landing = await removeTestRegistration(found, `screenwalk ${found.record.screenwalk}: test record removed through the entry door by ${by.name}`)
  return noStore({ removed: true, id: found.record.screenwalk, reference: found.record.reference, revision: found.record.revision, landing })
}
