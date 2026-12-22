import { requireApiAccess } from "@/lib/api-access"
import { loadSessionModels } from "@/lib/factory-models"
import { mayWithdrawPrepared, parsePreparedBody, preparedHref, preparedRow, seesPrepared } from "@/lib/tide-prepared"
import { preparedActor, preparedViewer } from "@/lib/tide-prepared-access"
import { createPrepared, listPrepared, preparedDir, PreparedStoreError } from "@/lib/tide-prepared-store"
import { teamStartChoices, TideError } from "@miadi/tide"
import { NextRequest, NextResponse } from "next/server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * Sessions prepared for a person to start from the cockpit (jgwill/Miadi#1022).
 *
 * GET answers the records that wait for whoever asks, without their prompts, and the models a
 * session starts on. A person sees the records that name them and the ones they prepared. Software
 * holding the writer token sees the ones software prepared. Each row says whether whoever asks
 * may withdraw it. A request the gate admits that names nobody (the tailnet) gets an empty list
 * with `signed_in: false`.
 *
 * POST takes { team, session, folder, launch, model, remote, prompt, note, shown_to } as JSON and
 * keeps it as a record that waits. It answers the record and `href`, the link that opens it in
 * the New session part. Gate: the write tier, as the other tide writes. Preparing starts nothing
 * and gives nobody a permission: the people in `shown_to` see the record, and a start still goes
 * through POST /api/tide/teams/sessions with its own gate. A record that software prepares must
 * name who it is shown to.
 *
 * Answers: 200 the list; 201 the record; 400 a bad body; 401 no identity; 403 another site, or no
 * write tier; 415 not JSON; 500 the store; 502 `mct` failed.
 */

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

const failure = (err: unknown) => {
  if (!(err instanceof PreparedStoreError) && !(err instanceof TideError)) console.error("[tide/prepared]", err)
  return json({ error: err instanceof Error ? err.message : String(err) }, err instanceof TideError ? 502 : 500)
}

export async function GET(req: NextRequest) {
  const denied = await requireApiAccess(req)
  if (denied) return denied
  const who = await preparedViewer(req)
  if (!who) return json({ prepared: [], models: loadSessionModels(), signed_in: false })
  const admin = who.person?.person.role === "admin"
  try {
    const waiting = listPrepared(preparedDir()).filter((r) => r.state === "waiting" && seesPrepared(r, who.viewer))
    return json({ prepared: waiting.map((r) => ({ ...preparedRow(r), may_withdraw: mayWithdrawPrepared(r, who.viewer, admin) })), models: loadSessionModels(), signed_in: true })
  } catch (err) {
    return failure(err)
  }
}

export async function POST(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site")
  if (site === "cross-site" || site === "same-site") return json({ error: "Preparing a session is refused from another site" }, 403)
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) return json({ error: "The body must be application/json" }, 415)
  const denied = await requireApiAccess(req, { write: true })
  if (denied) return denied

  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    return json({ error: "invalid JSON" }, 400)
  }

  try {
    const choices = await teamStartChoices()
    const parsed = parsePreparedBody(raw, choices.launches.map((l) => l.launch), loadSessionModels())
    if ("error" in parsed) return json({ error: parsed.error }, 400)
    if (!choices.teams.some((t) => t.id === parsed.input.team)) return json({ error: `There is no team ${parsed.input.team} on this host.` }, 400)
    const by = await preparedActor(req)
    if (by.kind !== "person" && parsed.input.shown_to.length === 0) return json({ error: "shown_to names at least one person: nobody else would see this record." }, 400)
    const record = createPrepared(preparedDir(), parsed.input, by)
    return json({ prepared: record, href: preparedHref(record.id) }, 201)
  } catch (err) {
    return failure(err)
  }
}
