import { NextRequest, NextResponse } from "next/server"
import { sendKeys, buildSendKeysPlan, buildHerdrSendKeysPlan, HERDR_PANE_ID_PATTERN } from "@miadi/tide"

/**
 * Steer a tmux pane. One direct round-trip — `tmux send-keys` via the @miadi/tide
 * client (execFile arg-arrays, no shell). No reviewed-proposal pipeline.
 *
 * Body:
 *   pane         tmux: numeric pane index (without `%`)   required (tmux)
 *                herdr: session-scoped pane id ("w1:p2")  required unless paneLabel
 *   message      literal text to type into the pane       required, ≤2000 chars
 *   submit       send Enter (C-m / Enter) after the text  optional, default true
 *   preview      build the command plan but DO NOT send   optional, default false
 *   multiplexer  "tmux" (default when absent) | "herdr"   optional
 *   paneLabel    herdr only: durable pane label, resolved optional
 *                to the current pane id at execution time
 *                (survives herdr restarts)
 */
export async function POST(req: NextRequest) {
  let body: {
    pane?: unknown
    message?: unknown
    submit?: unknown
    preview?: unknown
    multiplexer?: unknown
    paneLabel?: unknown
  }
  try { body = await req.json() } catch { return NextResponse.json({ error: "invalid JSON" }, { status: 400 }) }

  const { pane, message, submit, preview, multiplexer, paneLabel } = body

  if (multiplexer !== undefined && multiplexer !== "tmux" && multiplexer !== "herdr") {
    return NextResponse.json({ error: `multiplexer must be "tmux" or "herdr"` }, { status: 400 })
  }

  if (multiplexer === "herdr") {
    // herdr targeting: EITHER a session-scoped pane id OR a durable pane label
    // (label wins at execution time — @miadi/tide re-resolves it to the current
    // id so steering survives herdr restarts). When both are given, the pane id
    // must still be well-formed.
    const label = typeof paneLabel === "string" && paneLabel.trim().length > 0 ? paneLabel : undefined
    if (paneLabel !== undefined && label === undefined) {
      return NextResponse.json({ error: "paneLabel must be a non-empty string" }, { status: 400 })
    }
    const paneId = typeof pane === "string" && pane.length > 0 ? pane : undefined
    if (paneId !== undefined && !HERDR_PANE_ID_PATTERN.test(paneId)) {
      return NextResponse.json({ error: `pane must be a herdr pane id (e.g. "w1:p2")` }, { status: 400 })
    }
    if (paneId === undefined && label === undefined) {
      return NextResponse.json({ error: "herdr steer requires a pane id or a non-empty paneLabel" }, { status: 400 })
    }
    if (typeof message !== "string" || message.trim().length === 0) {
      return NextResponse.json({ error: "message required" }, { status: 400 })
    }
    if (message.length > 2000) {
      return NextResponse.json({ error: "message too long (max 2000 chars)" }, { status: 400 })
    }
    const withEnter = submit !== false

    try {
      if (preview === true) {
        if (paneId === undefined) {
          // A label-only preview cannot show the real argv: label→id resolution
          // happens at execution time (`herdr pane list` round-trip in the send path).
          return NextResponse.json(
            { error: "herdr preview requires a pane id — paneLabel→id resolution happens at execution time" },
            { status: 400 },
          )
        }
        const result = buildHerdrSendKeysPlan(paneId, message, withEnter, label)
        return NextResponse.json({ mode: "preview", result })
      }
      const result = await sendKeys(paneId ?? "", message, { submit: withEnter, multiplexer: "herdr", paneLabel: label })
      return NextResponse.json({ mode: "sent", result })
    } catch (err) {
      const msg = err instanceof Error ? err.message : "tide steer failed"
      return NextResponse.json({ error: msg }, { status: 500 })
    }
  }

  // tmux path — behavior unchanged. paneLabel is rejected here (400) so the
  // package-level TideError never surfaces as a 500 for a caller-shape mistake.
  if (paneLabel !== undefined) {
    return NextResponse.json({ error: `paneLabel is herdr-only — pass multiplexer: "herdr"` }, { status: 400 })
  }
  if (typeof pane !== "string" || !/^\d+$/.test(pane)) {
    return NextResponse.json({ error: "pane must be a numeric index" }, { status: 400 })
  }
  if (typeof message !== "string" || message.trim().length === 0) {
    return NextResponse.json({ error: "message required" }, { status: 400 })
  }
  if (message.length > 2000) {
    return NextResponse.json({ error: "message too long (max 2000 chars)" }, { status: 400 })
  }
  // Default to submitting Enter; only an explicit `false` keeps the text unsent.
  const withEnter = submit !== false

  // No manual shell escaping: @miadi/tide invokes tmux via execFile arg-arrays (no shell).
  try {
    if (preview === true) {
      const result = buildSendKeysPlan(pane, message, withEnter)
      return NextResponse.json({ mode: "preview", result })
    }
    const result = await sendKeys(pane, message, { submit: withEnter })
    return NextResponse.json({ mode: "sent", result })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "tide steer failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
