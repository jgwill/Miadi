// GET  /api/screenwalks/registrations/<id>[?format=brief]   one registration, or the Markdown brief a model reads
// POST /api/screenwalks/registrations/<id>                   one act on it, naming the revision read:
//   { action: "decide",  expected_revision, decision: approve | approve_with_changes | reject, changes?, note?, testimonies? }
//   { action: "propose", expected_revision, proposal, basis?, submit?, agent? }     a new round (after a rejection, or to revise approved names)
//   { action: "revise",  expected_revision, proposal?, submit? }                     the open round, before anyone decided it
//   { action: "verify",  expected_revision, part, index, against }                  one item of knowledge checked against a transcript
//   { action: "transcript", expected_revision, text, source }                       the video's transcript, stored in its folder
//
// Deciding, verifying and storing a transcript are a person's, from the page under their own sign-in
// (`screenwalk_review`, a steward, or a facilitator of a circle of the episode). Proposing and revising take
// `screenwalk_steward`; the writer token names its agent in `agent`. Every change is landed in the chronicle.
// jgwill/Miadi#1016.
import { randomUUID } from "node:crypto"
import path from "node:path"
import { noStore, refusedAsNotThePage } from "@/app/explorer/lib/access"
import { identityOf } from "@/lib/identity"
import {
  actorOf,
  findRegistration,
  landRegistration,
  registrationErrorResponse,
  registrationSummary,
  registryRights,
  saveRegistration,
  storeTranscriptText,
  syncScreenwalkRecord,
} from "@/lib/screenwalk-registry"
import {
  decideRegistration,
  isRegistrationDecision,
  proposeAgain,
  registrationBrief,
  reviseOpenRound,
  storeTranscript,
  verifyKnowledge,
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
  if (new URL(request.url).searchParams.get("format") === "brief") {
    return new Response(registrationBrief(found.record), { headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "no-store" } })
  }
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
        const part = PARTS.find((p) => p === body.part)
        const against = text(body.against)?.trim()
        if (!part || !Number.isInteger(body.index) || !against) return noStore({ error: "bad_request", message: "Name the part, the item's index and what it was checked against." }, 400)
        next = verifyKnowledge(found.record, { part, index: body.index as number, by: identity.person.name, at, against: against.slice(0, 300), expectedRevision: expected })
        subject = `screenwalk ${next.screenwalk}: ${part} ${body.index} checked against ${against.slice(0, 60)} by ${identity.person.name}`
        break
      }
      case "transcript": {
        const notThePage = refusedAsNotThePage(request)
        if (notThePage) return notThePage
        if (!(rights.steward || rights.reviewer) || !rights.person) return noStore({ error: "forbidden", message: "Storing a transcript is a steward's or a reviewer's, signed in as a person." }, 403)
        const source = text(body.source)?.trim() ?? ""
        if (!source) return noStore({ error: "bad_request", message: "Say where the transcript comes from." }, 400)
        if (found.record.revision !== expected) return noStore({ error: "conflict", message: `The registration changed since it was read: revision ${found.record.revision}, not ${expected}. Read it again.` }, 409)
        const relative = storeTranscriptText(found, text(body.text) ?? "", new Date(at))
        transcriptFile = path.join(found.episodeDir, relative)
        next = storeTranscript(found.record, { file: relative, source: source.slice(0, 300), by: identity.person.name, at, expectedRevision: expected })
        subject = `screenwalk ${next.screenwalk}: transcript stored by ${identity.person.name} (${source.slice(0, 60)})`
        break
      }
      default:
        return noStore({ error: "bad_request", message: "Say what to do: decide, propose, revise, verify or transcript." }, 400)
    }
    const file = saveRegistration(found.episodeDir, next, expected)
    const synced = syncScreenwalkRecord(found, next)
    const landing = await landRegistration([file, ...(synced ? [synced] : []), ...(transcriptFile ? [transcriptFile] : [])], subject)
    return noStore({ registration: next, summary: registrationSummary({ ...found, record: next }, rights), landing })
  } catch (error) {
    return registrationErrorResponse(error)
  }
}
