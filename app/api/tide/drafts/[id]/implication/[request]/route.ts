import { NextRequest, NextResponse } from "next/server"
import { ANSWERING_TEAM, DRAFT_ID, REQUEST_ID, answerRequest, answeringPrompt, answeringSession, decideRequest, gateRead, type ImplicationRequest, type ReaderActor } from "@/lib/tide-draft-readers"
import { attachPrepared, changeRequest, readersDir, ReadersStoreError } from "@/lib/tide-draft-readers-store"
import { draftAuthor, fromAnotherSite, readersActor, readersCaller } from "@/lib/tide-drafts-access"
import { loadSessionModels } from "@/lib/factory-models"
import { parsePreparedBody } from "@/lib/tide-prepared"
import { createPrepared, preparedDir } from "@/lib/tide-prepared-store"
import { TideError, draftWords, listDrafts, teamStartChoices } from "@miadi/tide"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * What happens to one reader's question about a draft (jgwill/Miadi#1023).
 *
 *   POST /api/tide/drafts/<id>/implication/<request>
 *     { act: "gate", band, decision_id }   the advance gate's reading (Episode 564,
 *                                          advance-gate-261114): `advance` approves the
 *                                          request, any other band leaves it to the author
 *     { act: "approve" } | { act: "decline" }   the author's decision on a request that waits
 *     { act: "answer", wording }           wording about the draft, for an approved request
 *
 * The gate's reading and the answer come from the drafts' author or from a seat of the
 * factory (the writer token, naming no person). A decision is the author's alone. The
 * wording is checked against the draft where it is: one that repeats a run of the
 * draft's words is refused, and the words are kept nowhere.
 *
 * An approval, the author's or the gate's, sets down a prepared session
 * (jgwill/Miadi#1022) for the agent that answers, shown to the drafts' author alone:
 * the request then carries its id as `prepared`. Nothing starts: the author starts
 * that session from the cockpit. When none can be prepared the approval stands
 * without it.
 *   400  a bad body      401  nobody      403  not theirs to do, or another site
 *   404  no such request      409  the request's state does not allow it
 *   502  tide could not be asked
 */
type RouteContext = { params: Promise<{ id: string; request: string }> }

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

/** The prepared session of the agent that answers `request`, shown to the drafts' author, or null. */
async function prepareAnswering(request: ImplicationRequest, by: ReaderActor): Promise<string | null> {
  const author = draftAuthor()
  if (!author) return null
  try {
    const choices = await teamStartChoices()
    const team = choices.teams.find((t) => t.id === ANSWERING_TEAM)
    if (!team) return null
    const launches = choices.launches.map((l) => l.launch)
    const draft = (await listDrafts({ all: true })).find((d) => (d as { id?: unknown }).id === request.draft) as { target_session?: unknown } | undefined
    const models = loadSessionModels()
    const parsed = parsePreparedBody(
      {
        team: team.id,
        session: answeringSession(request.draft),
        folder: process.cwd(),
        launch: launches.includes("miadia2") ? "miadia2" : (launches[0] ?? null),
        // The first Fable of the list (jgwill/Miadi#1338), else the launcher's own model.
        model: models.find((m) => m.id.startsWith("claude-fable-"))?.id ?? null,
        remote: true,
        prompt: answeringPrompt(request, typeof draft?.target_session === "string" ? draft.target_session : null),
        note: `Answers ${request.asked_by.name}'s question about what draft ${request.draft} implies. It reads your draft on this host and writes wording about it for their page.`,
        shown_to: [author],
      },
      launches,
      models,
    )
    if ("error" in parsed) {
      console.error("[tide/drafts/implication] no session was prepared for the answer:", parsed.error)
      return null
    }
    const actor = by.kind === "person" && by.id && by.name ? { kind: "person" as const, id: by.id, name: by.name } : { kind: "writer token" as const }
    return createPrepared(preparedDir(), parsed.input, actor).id
  } catch (err) {
    console.error("[tide/drafts/implication] no session was prepared for the answer:", err instanceof Error ? err.message : err)
    return null
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
  if (fromAnotherSite(req)) return json({ error: "Deciding on a reader's question is refused from another site" }, 403)
  const who = await readersCaller(req)
  if (!who.author && !who.software) {
    return who.person
      ? json({ error: "Only the author of a draft, or a seat of the factory, acts on what its readers asked" }, 403)
      : NextResponse.json({ error: "Unauthorized", message: "Sign in at /me" }, { status: 401, headers: { "WWW-Authenticate": "Bearer", "cache-control": "no-store" } })
  }
  const { id, request } = await context.params
  if (!DRAFT_ID.test(id) || !REQUEST_ID.test(request)) return json({ error: "No such request" }, 404)
  const body = (await req.json().catch(() => null)) as { act?: unknown; band?: unknown; decision_id?: unknown; wording?: unknown } | null
  const act = body?.act
  const by = readersActor(who.person)
  const dir = readersDir()
  try {
    let result
    if (act === "gate") {
      result = changeRequest(dir, id, request, "gate", by, (r, at) => gateRead(r, body?.band, body?.decision_id, by, at))
    } else if (act === "approve" || act === "decline") {
      if (!who.author) return json({ error: "A decision on a reader's question is the author's" }, 403)
      const verdict = act === "approve" ? "approved" : "declined"
      result = changeRequest(dir, id, request, verdict, by, (r, at) => decideRequest(r, verdict, by, at))
    } else if (act === "answer") {
      // Read for the check alone: never kept, never logged, never answered back.
      const words = await draftWords(id)
      if (!words) return json({ error: `tide holds no open draft ${id}: an answer is about a draft still being prepared` }, 409)
      result = changeRequest(dir, id, request, "answered", by, (r, at) => answerRequest(r, body?.wording, words.text, by, at, typeof words.version === "number" ? words.version : null))
    } else {
      return json({ error: "act is one of gate, approve, decline, answer" }, 400)
    }
    if (!result) return json({ error: "No such request" }, 404)
    if ("error" in result) return json({ error: result.error }, /^(band|The decision|wording|The wording)/.test(result.error) ? 400 : 409)
    if (result.request.state === "approved" && !result.request.prepared) {
      const prepared = await prepareAnswering(result.request, by)
      if (prepared) return json({ request: attachPrepared(dir, id, request, prepared) ?? result.request })
    }
    return json({ request: result.request })
  } catch (err) {
    if (!(err instanceof ReadersStoreError) && !(err instanceof TideError)) console.error("[tide/drafts/implication]", err)
    return json({ error: err instanceof Error ? err.message : String(err) }, err instanceof TideError ? 502 : 500)
  }
}
