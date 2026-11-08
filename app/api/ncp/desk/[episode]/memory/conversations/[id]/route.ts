import { NextResponse } from "next/server"
import { requireIdentity, wheelFailure } from "@/lib/identity"
import { changeConversation, readConversation, removeConversation, type DoorAnswer, type Where } from "@/lib/memory-conversation-doors"
import { refusalOf } from "@/lib/memory-conversations"
import { deskCaller, deskErrorResponse } from "@/app/ncp/desk/lib/caller"
import { DeskError, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
type Context = { params: Promise<{ episode: string; id: string }> }

// One conversation opened at this desk: GET it, PATCH { title } to rename it,
// DELETE it. Only the author's own, only this desk's (a conversation from
// elsewhere answers 404 here). jgwill/Miadi#690, jgwill/Miadi#780
async function at(request: Request, params: Context["params"]) {
  const gate = await requireIdentity(request)
  if (gate.response) return { response: gate.response } as const
  const caller = await deskCaller(request, null)
  if (!caller.write || !caller.person) throw new DeskError(403, "Your conversations with the memory are read at your own desk.")
  const p = await params
  const here: Where = { desk: resolveDeskEpisode(p.episode).name }
  return { identity: gate.identity, id: decodeURIComponent(p.id), here } as const
}

const send = (out: DoorAnswer) => NextResponse.json(out.body, { status: out.status, headers: { "cache-control": "no-store" } })

function failure(error: unknown, where: string) {
  if (error instanceof DeskError) return deskErrorResponse(error)
  const refused = refusalOf(error)
  if (refused) return NextResponse.json({ error: refused.error }, { status: refused.status })
  return wheelFailure(error, where)
}

export async function GET(request: Request, { params }: Context) {
  try {
    const a = await at(request, params)
    if ("response" in a) return a.response
    return send(await readConversation(a.identity, a.id, a.here, a.here))
  } catch (error) {
    return failure(error, "desk memory conversation")
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const a = await at(request, params)
    if ("response" in a) return a.response
    const body = await request.json().catch(() => null)
    // At the desk a conversation is renamed; it is not shared from here (Q2).
    return send(await changeConversation(a.identity, a.id, { title: body?.title }, a.here, a.here))
  } catch (error) {
    return failure(error, "desk memory conversation change")
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const a = await at(request, params)
    if ("response" in a) return a.response
    return send(await removeConversation(a.identity, a.id, a.here))
  } catch (error) {
    return failure(error, "desk memory conversation removal")
  }
}
