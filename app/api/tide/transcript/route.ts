import { requireApiAccess } from "@/lib/api-access"
import { NextRequest, NextResponse } from "next/server"
import { transcript } from "@miadi/tide"

/**
 * The whole dialogue of the agent in a tmux pane, read from its transcript
 * (jgwill/Miadi#726). `/api/tide/peek` reads the screen, and a Claude TUI draws
 * on the alternate screen, so the screen holds one screenful of the conversation.
 *
 * Query: pane (`118` or `%118`, required), limit (newest N entries, 0 = all).
 * Same gate as /api/tide/peek: a transcript is no more private than the pane.
 * A pane with no readable dialogue answers 404 with the runtime's reason.
 */
export async function GET(req: NextRequest) {
  const denied = await requireApiAccess(req, { write: true, readOnly: true })
  if (denied) return denied
  const pane = req.nextUrl.searchParams.get("pane")
  if (!pane || !/^%?\d+$/.test(pane)) {
    return NextResponse.json(
      { error: "pane must be a tmux pane index (118) or pane id (%118)" },
      { status: 400 },
    )
  }
  const limit = Math.max(0, parseInt(req.nextUrl.searchParams.get("limit") ?? "0", 10) || 0)
  try {
    const data = await transcript(pane.startsWith("%") ? pane.slice(1) : pane, limit)
    return NextResponse.json(data, { status: data.error ? 404 : 200 })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "tide operator transcript failed"
    return NextResponse.json({ error: msg, kind: (err as { kind?: string } | null)?.kind ?? "unknown" }, { status: 500 })
  }
}
