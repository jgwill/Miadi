import { NextRequest, NextResponse } from "next/server"
import { sendKeys, buildSendKeysPlan } from "@miadi/tide"

/**
 * Steer a tmux pane. One direct round-trip — `tmux send-keys` via the @miadi/tide
 * client (execFile arg-arrays, no shell). No reviewed-proposal pipeline.
 *
 * Body:
 *   pane     numeric pane index (without `%`)        required
 *   message  literal text to type into the pane      required, ≤2000 chars
 *   submit   send Enter (C-m) after the text         optional, default true
 *   preview  build the tmux command plan but DO NOT  optional, default false
 *            send (lets the cockpit show the exact
 *            commands before steering)
 */
export async function POST(req: NextRequest) {
  let body: { pane?: unknown; message?: unknown; submit?: unknown; preview?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: "invalid JSON" }, { status: 400 }) }

  const { pane, message, submit, preview } = body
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
