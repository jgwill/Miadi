import { requireApiAccess } from "@/lib/api-access"
import { NextRequest, NextResponse } from "next/server"
import { listDrafts, peek, transcript } from "@miadi/tide"
import { dialogueText } from "@/lib/tide-transcript-text"
import { draftsBySession, draftsSentFromSession, projectDrafts, type HostedDraft } from "@/lib/tide-drafts"
import { draftReach } from "@/lib/tide-drafts-access"
import { accountTranscript } from "@/lib/account-tide"
import { sessionGate } from "@/lib/session-gate"

/**
 * The drafts the pane's session holds, and the ones written there that became a session, as the
 * cockpit's inspector has them (jgwill/Miadi#1120): for the text door of a pane with no agent, so
 * an agent reading it learns the session the pane plans. Only the drafts' author sees which
 * session holds a draft, as on /tide; anyone else, or a runtime that cannot answer, gets none.
 */
async function paneDrafts(req: NextRequest, pane: string): Promise<HostedDraft[]> {
  try {
    if ((await draftReach(req)) !== "author") return []
    const [seen, raws] = await Promise.all([peek(pane, 1), listDrafts({ all: true })])
    const session = (seen as { resolved?: { session_name?: string } }).resolved?.session_name
    if (!session) return []
    const listing = projectDrafts(raws, { reach: "author" })
    return [
      ...(draftsBySession(listing.drafts)[session] ?? []),
      ...(draftsSentFromSession([...listing.became, ...listing.earlier])[session] ?? []),
    ]
  } catch {
    return []
  }
}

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
  const pane = req.nextUrl.searchParams.get("pane")
  // What the reader holds on the session comes first (jgwill/Miadi#1165), as in /api/tide/peek.
  const gate = await sessionGate(req, { account: req.nextUrl.searchParams.get("account"), pane }, "read")
  if (!gate.ok) return gate.response
  if (!gate.granted) {
    const denied = await requireApiAccess(req, { write: true, readOnly: true })
    if (denied) return denied
  }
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
    const data = (gate.other ? await accountTranscript(gate.account.user, pane, limit) : await transcript(pane.startsWith("%") ? pane.slice(1) : pane, limit, { verbatim })) as Awaited<ReturnType<typeof transcript>>
    const status = data.error ? 404 : 200
    if (asText) {
      // The drafts of a pane are read from the factory's own account: another account's are not read here.
      const drafts = data.agent || gate.other ? [] : await paneDrafts(req, pane.startsWith("%") ? pane.slice(1) : pane)
      return new NextResponse(dialogueText(data, { verbatim, drafts }), {
        status,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      })
    }
    return NextResponse.json(data, { status })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "tide operator transcript failed"
    // A runtime older than ironsilk 0.9.81 has no --verbatim: say which version reads it.
    if (verbatim && /No such option '--verbatim'/.test(msg)) {
      return NextResponse.json(
        { error: "the tide runtime on this host is older than ironsilk 0.9.81, which the verbatim reading needs", kind: "runtime_too_old" },
        { status: 501 },
      )
    }
    return NextResponse.json({ error: msg, kind: (err as { kind?: string } | null)?.kind ?? "unknown" }, { status: 500 })
  }
}
