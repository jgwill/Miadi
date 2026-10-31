/**
 * POST /api/research/decisions/{record id} — approve or decline a connector
 * request from /research, signed in as you are on Miadi. The decision is made
 * by the connector's approval door, as you: Miadi hands it your own token from
 * this request, server to server, so the request runs once with your name on
 * it and the ledger records it exactly as the door's own page would. Needs the
 * write tier. Body: { decision, instructions? } where decision is approve,
 * approve_with_changes (instructions carried into what runs), request_revision
 * (sent back to whoever asked, with instructions) or decline. jgwill/Miadi#879.
 * `rerun` runs again a request that was approved and whose run failed, with the
 * instructions it was approved with (jgwill/Miadi#884).
 */

import { NextResponse } from "next/server"
import { personAccess } from "@/lib/api-access"
import { bearerToken } from "@/lib/api-tokens"
import { cookieToken } from "@/lib/identity"
import { APPROVABLE_KINDS, readLedger } from "@/lib/research"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const noStore = { "cache-control": "no-store" }
const DECISIONS = ["approve", "approve_with_changes", "request_revision", "decline", "rerun"]
const connectorUrl = () => (process.env.MIADI_CONNECTOR_URL || "http://127.0.0.1:3337").replace(/\/$/, "")

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  const access = await personAccess(request, "POST")
  if (!access || access.identity.system) {
    return NextResponse.json({ error: "sign_in", message: "Sign in at /me to decide." }, { status: 401, headers: noStore })
  }
  if (access.tier !== "write") {
    return NextResponse.json({ error: "forbidden", message: `Deciding needs the write tier; ${access.identity.person.name} has ${access.tier ?? "no API tier"}.` }, { status: 403, headers: noStore })
  }
  const token = bearerToken(request) ?? request.headers.get("x-miadi-token")?.trim() ?? cookieToken(request)
  if (!token) return NextResponse.json({ error: "sign_in", message: "Sign in at /me to decide." }, { status: 401, headers: noStore })

  const body = (await request.json().catch(() => ({}))) as { decision?: string; instructions?: string; note?: string }
  const decision = String(body.decision ?? "")
  if (!DECISIONS.includes(decision)) {
    return NextResponse.json({ error: "invalid_input", message: `decision is one of ${DECISIONS.join(", ")}` }, { status: 400, headers: noStore })
  }
  const instructions = String(body.instructions ?? body.note ?? "").trim().slice(0, 20000)
  if ((decision === "approve_with_changes" || decision === "request_revision") && !instructions) {
    return NextResponse.json({ error: "invalid_input", message: decision === "request_revision" ? "Say what to revise." : "Write the changes to apply." }, { status: 400, headers: noStore })
  }
  const record = readLedger().find((r) => r.id === id)
  if (!record || !APPROVABLE_KINDS.has(record.kind)) {
    return NextResponse.json({ error: "not_found", message: `No request ${id} awaits a decision.` }, { status: 404, headers: noStore })
  }
  const rerunnable = (record.approval_state === "approved" || record.approval_state === "approved_with_changes") && record.state === "blocked"
  if (decision === "rerun" ? !rerunnable : record.approval_state !== "awaiting_approval") {
    return NextResponse.json({ error: "already_decided", approval_state: record.approval_state, state: record.state }, { status: 409, headers: noStore })
  }

  let status: number
  try {
    const res = await fetch(`${connectorUrl()}/approve/${encodeURIComponent(id)}`, {
      method: "POST",
      body: new URLSearchParams({ person_token: token, decision, instructions, via: "miadi-research" }),
      signal: AbortSignal.timeout(300_000),
    })
    status = res.status
  } catch (error) {
    return NextResponse.json({ error: "connector_unreachable", message: error instanceof Error ? error.message : String(error) }, { status: 502, headers: noStore })
  }
  const after = readLedger().find((r) => r.id === id)
  if (status !== 200) {
    return NextResponse.json({ error: status === 409 ? "already_decided" : "connector_refused", status, approval_state: after?.approval_state }, { status: status === 409 ? 409 : 502, headers: noStore })
  }
  return NextResponse.json(
    { ref: id, approval_state: after?.approval_state, state: after?.state, receipt: after?.completion_receipt ?? null },
    { headers: noStore },
  )
}
