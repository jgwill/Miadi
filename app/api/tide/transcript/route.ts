import { requireApiAccess } from "@/lib/api-access"
import { NextRequest, NextResponse } from "next/server"
import { transcript } from "@miadi/tide"
import { dialogueText } from "@/lib/tide-transcript-text"

/**
 * The whole dialogue of the agent in a tmux pane, read from its transcript
 * (jgwill/Miadi#726). `/api/tide/peek` reads the screen, and a Claude TUI draws
 * on the alternate screen, so the screen holds one screenful of the conversation.
 *
 * Query: pane (`118` or `%118`, required), limit (newest N entries, 0 = all),
 * verbatim=1 (each tool call's whole input and result, jgwill/Miadi#1031) and
 * format=text (plain text: the session's frame, then every entry; the door an agent
 * reads with the cockpit's sign-in or a person token).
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
  const verbatim = req.nextUrl.searchParams.get("verbatim") === "1"
  const asText = req.nextUrl.searchParams.get("format") === "text"
  try {
    const data = await transcript(pane.startsWith("%") ? pane.slice(1) : pane, limit, { verbatim })
    const status = data.error ? 404 : 200
    if (asText) {
      return new NextResponse(dialogueText(data, { verbatim }), {
        status,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      })
    }
    return NextResponse.json(data, { status })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "tide operator transcript failed"
    return NextResponse.json({ error: msg, kind: (err as { kind?: string } | null)?.kind ?? "unknown" }, { status: 500 })
  }
}
