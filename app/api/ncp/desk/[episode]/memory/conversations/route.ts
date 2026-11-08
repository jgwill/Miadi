import { NextResponse } from "next/server"
import { requireIdentity, wheelFailure } from "@/lib/identity"
import { listConversations } from "@/lib/memory-conversation-doors"
import { refusalOf } from "@/lib/memory-conversations"
import { deskCaller, deskErrorResponse } from "@/app/ncp/desk/lib/caller"
import { DeskError, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
type Context = { params: Promise<{ episode: string }> }

// GET /api/ncp/desk/<episode>/memory/conversations — the author's conversations
// with the circles' memory opened at this desk, private to them (Q2). The
// writing host reaches the desk's doors and nothing under /api/circles, so the
// desk lists, reads, renames and deletes its conversations here, limited to its
// own (lib/memory-conversation-doors.ts). jgwill/Miadi#690, jgwill/Miadi#780
export async function GET(request: Request, { params }: Context) {
  try {
    const gate = await requireIdentity(request)
    if (gate.response) return gate.response
    const caller = await deskCaller(request, null)
    if (!caller.write || !caller.person) throw new DeskError(403, "Your conversations with the memory are read at your own desk.")
    const episode = resolveDeskEpisode((await params).episode)
    const out = await listConversations(gate.identity, { desk: episode.name })
    return NextResponse.json(out.body, { status: out.status, headers: { "cache-control": "no-store" } })
  } catch (error) {
    if (error instanceof DeskError) return deskErrorResponse(error)
    const refused = refusalOf(error)
    if (refused) return NextResponse.json({ error: refused.error }, { status: refused.status })
    return wheelFailure(error, "desk memory conversations")
  }
}
