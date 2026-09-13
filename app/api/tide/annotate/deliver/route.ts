import { requireMiadiAuth, isTrustedTailnetRequest } from "@/lib/api-gate"
import { NextRequest, NextResponse } from "next/server"
import { assertVesselDoc, deliver, ANNOTATE_TARGET_PATTERN, TideError } from "@miadi/tide"
import { isWriterToken } from "@/lib/api-tokens"

/**
 * Paste a fetched reply's marks back into the agent's pane.
 *
 * This is a keystroke funnel like /api/tide/steer and carries the same writer
 * gate: a named person on the tailnet, or the writer token. It does NOT carry
 * steer's MIADI_STEER_DEV_BYPASS — there is no reason for an unauthenticated
 * paste in any environment. Delivery itself is the review script's
 * `--from-file` leg: it exports, asks the pane guard whether a human is typing,
 * pastes bracketed, and presses Enter only on `submit`. A guard refusal answers
 * 200 with `held` set — the marks are safe and `redeliver` says how to send
 * them later — because a busy pane is a state, not a failure.
 *
 * The document is bound to the pane it was fetched from: the vessel's
 * `source.json` names that pane, tmux is asked who `pane` is now, and the two
 * must agree or the paste is refused (400) before anything runs. A document
 * without a source identity was not fetched through this surface and is
 * refused too; the terminal command to deliver it is in the message.
 *
 * Body:
 *   pane     tmux target the reply was fetched from        required
 *   doc      absolute path of the vessel's reply.md        required
 *   submit   press Enter after the paste                   optional, default false
 */
function isAuthorizedWriter(request: NextRequest): boolean {
  if (isTrustedTailnetRequest(request)) return true
  const authHeader = request.headers.get("authorization")
  const token = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : undefined
  return Boolean(token && isWriterToken(token))
}

export async function POST(req: NextRequest) {
  const denied = requireMiadiAuth(req, { write: true })
  if (denied) return denied
  if (!isAuthorizedWriter(req)) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Writer token required to deliver a review into a pane" },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
    )
  }

  let body: { pane?: unknown; doc?: unknown; submit?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 })
  }
  const { pane, doc, submit } = body

  if (typeof pane !== "string" || !ANNOTATE_TARGET_PATTERN.test(pane)) {
    return NextResponse.json({ error: 'pane must be a tmux target ("%56", "56", or "session:win.pane")' }, { status: 400 })
  }
  if (submit !== undefined && typeof submit !== "boolean") {
    return NextResponse.json({ error: "submit must be a boolean" }, { status: 400 })
  }

  try {
    const real = await assertVesselDoc(doc)
    const data = await deliver(pane, real, { submit: submit === true })
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : "annotate deliver failed"
    const status = err instanceof TideError && err.kind === "unknown" ? 400 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
