import { peekDenied } from "@/lib/tide-annotate-access"
import { NextRequest, NextResponse } from "next/server"
import { peek, HERDR_PANE_ID_PATTERN } from "@miadi/tide"
import { accountPeek } from "@/lib/account-tide"
import { sessionGate } from "@/lib/session-gate"

export async function GET(req: NextRequest) {
  const pane = req.nextUrl.searchParams.get("pane")
  const lines = req.nextUrl.searchParams.get("lines") ?? "30"
  const multiplexer = req.nextUrl.searchParams.get("multiplexer")
  // What the reader holds on the session comes first (jgwill/Miadi#1165): `account` names its
  // account when it is not the factory's own. A witness reads the screen by that relation
  // alone. The own seat, and a request with no person, pass the gate this route had.
  const account = req.nextUrl.searchParams.get("account")
  if (account && multiplexer === "herdr") return NextResponse.json({ error: "a herdr pane names no account" }, { status: 400 })
  const gate = multiplexer === "herdr" ? null : await sessionGate(req, { account, pane }, "read")
  if (gate && !gate.ok) return gate.response
  if (!(gate?.ok && gate.granted)) {
    const denied = await peekDenied(req);
    if (denied) return denied;
  }
  const paneLabel = req.nextUrl.searchParams.get("paneLabel")
  // The session belongs to the address on the read path exactly as it does on
  // the write path: without it, `herdr pane read` asks `default` about an id
  // scoped to another session. That is why the voice room's screen box sat at
  // "reading…" forever for a card published from a non-default session while
  // the pane itself was alive and printing. 2026-08-05.
  const sessionParam = req.nextUrl.searchParams.get("session")

  if (multiplexer !== null && multiplexer !== "tmux" && multiplexer !== "herdr") {
    return NextResponse.json({ error: `multiplexer must be "tmux" or "herdr"` }, { status: 400 })
  }

  if (multiplexer === "herdr") {
    // herdr targeting mirrors /api/tide/steer: EITHER a session-scoped pane id
    // OR a durable pane label (label wins — re-resolved to the current id at
    // read time, so peeks survive herdr restarts).
    const label = paneLabel !== null && paneLabel.trim().length > 0 ? paneLabel : undefined
    if (paneLabel !== null && label === undefined) {
      return NextResponse.json({ error: "paneLabel must be a non-empty string" }, { status: 400 })
    }
    const paneId = pane !== null && pane.length > 0 ? pane : undefined
    if (paneId !== undefined && !HERDR_PANE_ID_PATTERN.test(paneId)) {
      return NextResponse.json({ error: `pane must be a herdr pane id (e.g. "w1:p2")` }, { status: 400 })
    }
    if (paneId === undefined && label === undefined) {
      return NextResponse.json({ error: "herdr peek requires a pane id or a non-empty paneLabel" }, { status: 400 })
    }
    const session =
      sessionParam !== null && sessionParam.trim().length > 0 ? sessionParam.trim() : undefined
    if (session !== undefined && !/^[A-Za-z0-9._-]{1,120}$/.test(session)) {
      return NextResponse.json(
        { error: "session must be a herdr session name (letters, digits, . _ -)" },
        { status: 400 },
      )
    }
    const linesInt = Math.min(200, Math.max(1, parseInt(lines, 10) || 30))

    try {
      const data = await peek(paneId ?? "", linesInt, { multiplexer: "herdr", paneLabel: label, session })
      return NextResponse.json(data)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "tide operator peek failed"
      // `kind` lets the inspector ask again after a restart ("killed") without
      // parsing the sentence.
      return NextResponse.json({ error: msg, kind: (err as { kind?: string } | null)?.kind ?? "unknown" }, { status: 500 })
    }
  }

  // tmux path — behavior unchanged. paneLabel is rejected here (400) so the
  // package-level TideError never surfaces as a 500 for a caller-shape mistake.
  if (paneLabel !== null) {
    return NextResponse.json({ error: `paneLabel is herdr-only — pass multiplexer: "herdr"` }, { status: 400 })
  }
  // Accepts both spellings, because a voice message's origin carries the form
  // tmux itself reports (`%118`) and a human reading a cockpit URL should not
  // have to know which half of the system wants which.
  if (!pane || !/^%?\d+$/.test(pane)) {
    return NextResponse.json(
      { error: "pane must be a tmux pane index (118) or pane id (%118)" },
      { status: 400 },
    )
  }
  // The `%` is stripped HERE rather than passed through, and that asymmetry with
  // the steer path is deliberate rather than sloppy: peek() interpolates
  // `%${pane}` unconditionally (packages/tide/src/client.ts:236) while sendKeys()
  // routes through normalizePaneTarget(), which is idempotent. Handing `%118`
  // straight to peek() would ask tmux for `%%118`.
  const paneIndex = pane.startsWith("%") ? pane.slice(1) : pane
  const linesInt = Math.min(200, Math.max(1, parseInt(lines, 10) || 30))

  try {
    const data = gate?.ok && gate.other ? await accountPeek(gate.account.user, paneIndex, linesInt) : await peek(paneIndex, linesInt)
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : "tide operator peek failed"
    return NextResponse.json({ error: msg, kind: (err as { kind?: string } | null)?.kind ?? "unknown" }, { status: 500 })
  }
}
