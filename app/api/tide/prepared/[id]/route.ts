import { requireApiAccess } from "@/lib/api-access"
import { mayWithdrawPrepared, preparedRow, seesPrepared } from "@/lib/tide-prepared"
import { preparedActor, preparedViewer } from "@/lib/tide-prepared-access"
import { preparedDir, PreparedStoreError, readPrepared, withdrawPrepared } from "@/lib/tide-prepared-store"
import { NextRequest, NextResponse } from "next/server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * One prepared session (jgwill/Miadi#1022).
 *
 * GET answers the record with its first prompt, to a viewer it is shown to (lib/tide-prepared.ts,
 * `seesPrepared`), and `may_withdraw`. A record that no longer waits is answered without its
 * prompt. To anyone else, and for an id that does not exist, the answer is the same 404.
 *
 * DELETE withdraws a record that waits: whoever prepared it, or an admin it is shown to. The
 * record keeps its file and says who withdrew it. Nothing is deleted.
 *
 * Answers: 200 the record; 401 no identity; 403 another site, or not theirs to withdraw; 404 not
 * shown to this viewer; 409 it no longer waits; 500 the store.
 */

type RouteContext = { params: Promise<{ id: string }> }

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })
const notShown = () => json({ error: "No prepared session with this id is shown to you." }, 404)
const signIn = () =>
  NextResponse.json(
    { error: "Unauthorized", message: "A prepared session is shown to a signed-in person: sign in at /me" },
    { status: 401, headers: { "WWW-Authenticate": "Bearer", "cache-control": "no-store" } },
  )

const failure = (err: unknown) => {
  if (!(err instanceof PreparedStoreError)) console.error("[tide/prepared]", err)
  return json({ error: err instanceof Error ? err.message : String(err) }, 500)
}

export async function GET(req: NextRequest, context: RouteContext) {
  const denied = await requireApiAccess(req)
  if (denied) return denied
  const who = await preparedViewer(req)
  if (!who) return signIn()
  const { id } = await context.params
  try {
    const record = readPrepared(preparedDir(), id)
    if (!record || !seesPrepared(record, who.viewer)) return notShown()
    const may_withdraw = record.state === "waiting" && mayWithdrawPrepared(record, who.viewer, who.person?.person.role === "admin")
    return json({ prepared: record.state === "waiting" ? record : preparedRow(record), may_withdraw })
  } catch (err) {
    return failure(err)
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const site = req.headers.get("sec-fetch-site")
  if (site === "cross-site" || site === "same-site") return json({ error: "Withdrawing a prepared session is refused from another site" }, 403)
  const denied = await requireApiAccess(req, { write: true })
  if (denied) return denied
  const who = await preparedViewer(req)
  if (!who) return signIn()
  const { id } = await context.params
  try {
    const record = readPrepared(preparedDir(), id)
    if (!record || !seesPrepared(record, who.viewer)) return notShown()
    if (!mayWithdrawPrepared(record, who.viewer, who.person?.person.role === "admin")) {
      return json({ error: "Only whoever prepared it, or an admin it is shown to, withdraws a prepared session." }, 403)
    }
    const withdrawn = withdrawPrepared(preparedDir(), id, await preparedActor(req))
    if (!withdrawn) return json({ error: `It no longer waits: it was ${record.state}.`, state: record.state }, 409)
    return json({ prepared: preparedRow(withdrawn) })
  } catch (err) {
    return failure(err)
  }
}
