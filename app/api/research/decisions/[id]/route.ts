/**
 * POST /api/research/decisions/{record id} — approve or decline a connector
 * request from /research, signed in as you are on Miadi. The decision is made
 * by the connector's approval door, as you: Miadi hands it your own token from
 * this request, server to server, so the request runs once with your name on
 * it and the ledger records it exactly as the door's own page would. Needs the
 * write tier. Body: { decision: "approve" | "decline", note? }. jgwill/Miadi#879.
 */

import { NextResponse } from "next/server"
import { personAccess } from "@/lib/api-access"
import { bearerToken } from "@/lib/api-tokens"
import { cookieToken } from "@/lib/identity"
import { APPROVABLE_KINDS, readLedger } from "@/lib/research"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const noStore = { "cache-control": "no-store" }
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

  const body = (await request.json().catch(() => ({}))) as { decision?: string; note?: string }
  if (body.decision !== "approve" && body.decision !== "decline") {
    return NextResponse.json({ error: "invalid_input", message: "decision is approve or decline" }, { status: 400, headers: noStore })
  }
  const record = readLedger().find((r) => r.id === id)
  if (!record || !APPROVABLE_KINDS.has(record.kind)) {
    return NextResponse.json({ error: "not_found", message: `No request ${id} awaits a decision.` }, { status: 404, headers: noStore })
  }
  if (record.approval_state !== "awaiting_approval") {
    return NextResponse.json({ error: "already_decided", approval_state: record.approval_state }, { status: 409, headers: noStore })
  }

  let status: number
  try {
    const res = await fetch(`${connectorUrl()}/approve/${encodeURIComponent(id)}`, {
      method: "POST",
      body: new URLSearchParams({ person_token: token, decision: body.decision, note: String(body.note ?? "").slice(0, 2000) }),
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
