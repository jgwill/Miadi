import { NextRequest, NextResponse } from "next/server"
import { send, steerProposal } from "@miadi/tide"

export async function POST(req: NextRequest) {
  let body: { pane?: unknown; message?: unknown; execute?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: "invalid JSON" }, { status: 400 }) }

  const { pane, message, execute } = body
  if (typeof pane !== "string" || !/^\d+$/.test(pane)) {
    return NextResponse.json({ error: "pane must be a numeric index" }, { status: 400 })
  }
  if (typeof message !== "string" || message.trim().length === 0) {
    return NextResponse.json({ error: "message required" }, { status: 400 })
  }
  if (message.length > 2000) {
    return NextResponse.json({ error: "message too long (max 2000 chars)" }, { status: 400 })
  }

  // No manual shell escaping: @miadi/tide invokes via execFile arg-arrays (no shell).
  try {
    if (execute) {
      const result = await send(pane, message)
      return NextResponse.json({ mode: "sent", result })
    }
    const result = await steerProposal(pane, message, 10)
    return NextResponse.json({ mode: "proposal", result })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "tide operator failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
