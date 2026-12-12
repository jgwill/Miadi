import { NextRequest, NextResponse } from "next/server"
import { circleFromNode, personFromNode } from "@medicine-wheel/community-identity"
import { DRAFT_ID, READER_CIRCLE_ID, READER_PERSON_ID, isPreparingDraft, readerPath, type AnsweringSession, type AuthorRequest, type ImplicationRequest } from "@/lib/tide-draft-readers"
import { missionFromTerminalDraft } from "@/lib/mission-drafts"
import { preparedDir, readPrepared } from "@/lib/tide-prepared-store"
import { readReaders, readersDir, ReadersStoreError, setDraftCircle, showDraft, unshowDraft } from "@/lib/tide-draft-readers-store"
import { draftReaderCircles, fromAnotherSite, readersActor, readersCaller } from "@/lib/tide-drafts-access"
import { wheel } from "@/lib/wheel"
import { listDrafts, TideError } from "@miadi/tide"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * Who one draft is shown to (jgwill/Miadi#1023). Showing a draft is its author's choice
 * alone: the person who types at the prompts of the account this server runs as
 * (lib/tide-drafts-access.ts `draftAuthor`), signed in. A writer token names nobody
 * and shows nothing.
 *
 *   GET    /api/tide/drafts/<id>/readers             → { shown_to, requests, path }
 *          each approved request carries `agent`: the session prepared for its answer as
 *          its record stands now (waiting, started under a name, withdrawn), or null
 *   POST   /api/tide/drafts/<id>/readers { person }  → the draft is shown to that person
 *   DELETE /api/tide/drafts/<id>/readers { person }  → it no longer is; their requests are kept
 *
 * A JSON body with `circle` in place of `person` grants or withdraws the
 * relation-only view for current members (jgwill/Miadi#1274).
 *   400  not a draft id, not a person id, a draft that starts no session
 *   401  no named person      403  not the drafts' author, or another site
 *   404  tide holds no such draft, or the wheel no such active person
 *   409  already shown to as many people as a draft is
 *   502  tide could not be asked
 */
type RouteContext = { params: Promise<{ id: string }> }

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

async function author(req: NextRequest): Promise<{ id: string; by: ReturnType<typeof readersActor> } | { response: Response }> {
  const who = await readersCaller(req)
  if (!who.person) {
    return { response: NextResponse.json({ error: "Unauthorized", message: "Who a draft is shown to is its author's choice: sign in at /me" }, { status: 401, headers: { "WWW-Authenticate": "Bearer", "cache-control": "no-store" } }) }
  }
  if (!who.author) return { response: json({ error: "Only the author of a draft chooses who it is shown to" }, 403) }
  return { id: who.person.person.id, by: readersActor(who.person) }
}

const failure = (err: unknown) => {
  if (!(err instanceof ReadersStoreError)) console.error("[tide/drafts/readers]", err)
  return json({ error: err instanceof Error ? err.message : String(err) }, err instanceof TideError ? 502 : 500)
}

/** The session prepared for a request's answer, read from its record now. */
function answering(request: ImplicationRequest): AuthorRequest {
  if (!request.prepared) return request
  let agent: AnsweringSession | null = null
  try {
    const record = readPrepared(preparedDir(), request.prepared)
    if (record) agent = { id: record.id, state: record.state, session: record.session, ...(record.started ? { started_as: record.started.session } : {}) }
  } catch (err) {
    console.error("[tide/drafts/readers] the session prepared for an answer could not be read", err instanceof Error ? err.message : err)
  }
  return { ...request, agent }
}

export async function GET(req: NextRequest, context: RouteContext) {
  const gate = await author(req)
  if ("response" in gate) return gate.response
  const { id } = await context.params
  if (!DRAFT_ID.test(id)) return json({ error: `"${id}" is not a draft id` }, 400)
  try {
    const record = readReaders(readersDir(), id)
    const mission = missionFromTerminalDraft(gate.id, id)
    return json({ shown_to: record.shown_to, shown_to_circles: record.shown_to_circles ?? [], requests: record.requests.map(answering), path: readerPath(id), ...(mission ? { mission } : {}) })
  } catch (err) {
    return failure(err)
  }
}

function audienceNamed(body: unknown): { id: string; kind: "circle" | "person" } | { error: string } {
  const { person, circle } = (body ?? {}) as { person?: unknown; circle?: unknown }
  if (person === undefined && typeof circle === "string" && READER_CIRCLE_ID.test(circle)) return { id: circle, kind: "circle" }
  if (circle === undefined && typeof person === "string" && READER_PERSON_ID.test(person)) return { id: person, kind: "person" }
  return { error: "Name one audience with person or circle." }
}

export async function POST(req: NextRequest, context: RouteContext) {
  if (fromAnotherSite(req)) return json({ error: "Showing a draft is refused from another site" }, 403)
  const gate = await author(req)
  if ("response" in gate) return gate.response
  const { id } = await context.params
  if (!DRAFT_ID.test(id)) return json({ error: `"${id}" is not a draft id` }, 400)
  const named = audienceNamed(await req.json().catch(() => null))
  if ("error" in named) return json({ error: named.error }, 400)
  try {
    const raw = (await listDrafts({ all: true })).find((d) => d.id === id)
    if (!raw) return json({ error: `tide holds no draft ${id}` }, 404)
    if (raw.kind !== "mctgo") return json({ error: "Only a draft that starts a session on a team is shown to a reader" }, 400)
    if (named.kind === "circle") {
      if (!isPreparingDraft(raw.state)) return json({ error: "Choose the circle while preparing the terminal draft." }, 409)
      const circle = circleFromNode(await wheel().nodes.get(named.id).catch(() => null))
      if (!circle) return json({ error: "No Talking Circle with this id" }, 404)
      if (!(await draftReaderCircles(gate.id)).has(circle.id)) return json({ error: "Choose a Talking Circle you sit in." }, 403)
      const result = setDraftCircle(readersDir(), id, circle, true, gate.by)
      if ("error" in result) return json({ error: result.error }, 409)
      return json({ shown_to: result.record.shown_to, shown_to_circles: result.record.shown_to_circles ?? [], added: result.changed, path: readerPath(id) })
    }
    const person = personFromNode(await wheel().nodes.get(named.id).catch(() => null))
    if (!person || person.status !== "active") return json({ error: "No active person with this id" }, 404)
    const shown = showDraft(readersDir(), id, { id: person.id, name: person.name }, gate.by)
    if ("error" in shown) return json({ error: shown.error }, 409)
    return json({ shown_to: shown.record.shown_to, added: shown.added, path: readerPath(id) })
  } catch (err) {
    return failure(err)
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  if (fromAnotherSite(req)) return json({ error: "Changing who a draft is shown to is refused from another site" }, 403)
  const gate = await author(req)
  if ("response" in gate) return gate.response
  const { id } = await context.params
  if (!DRAFT_ID.test(id)) return json({ error: `"${id}" is not a draft id` }, 400)
  const named = audienceNamed(await req.json().catch(() => null))
  if ("error" in named) return json({ error: named.error }, 400)
  try {
    if (named.kind === "circle") {
      const result = setDraftCircle(readersDir(), id, named, false, gate.by)
      if ("error" in result) return json({ error: result.error }, 409)
      return json({ shown_to: result.record.shown_to, shown_to_circles: result.record.shown_to_circles ?? [], removed: result.changed })
    }
    const result = unshowDraft(readersDir(), id, named.id, gate.by)
    return json({ shown_to: result.record.shown_to, removed: result.removed })
  } catch (err) {
    return failure(err)
  }
}
