// GET  /api/ncp/desk/<episode>/memory   how far the circle's memory can reach from this desk
// POST /api/ncp/desk/<episode>/memory   { question, scope: "episode" | "circle" | "mine", circle?, conversation?, retry_of? }
//
// The talking circle's "Ask the circle's memory" (app/api/ceremony/[id]/memory,
// jgwill/Miadi#690), asked from the Author's Desk. At the desk there is no one
// ceremony, so the reach is: the ceremonies held about this desk's episode, one
// circle the author sits in, or all the author's circles. Miadi decides which
// ceremonies that is, by the ceremony page's own read rule, and the wheel
// answers within them. The answer is material: it enters the writing only when
// the author cites a ceremony on a card (P3). Since 2026-11-07 the author's
// questions are kept as conversations by the wheel, private to them and opened
// from this episode (`chronicle:<episode>`), so the author can reply to an
// answer and come back to it (Q2, jgwill/Miadi#690, jgwill/medicine-wheel#174).
// Asking is the permission `ask_memory`, the author's own desk only. Ref: jgwill/Miadi#780.
import { NextResponse } from "next/server"
import { circleFromNode } from "@medicine-wheel/community-identity"
import { mayWrite } from "@/lib/api-access"
import { requireIdentity, wheelFailure } from "@/lib/identity"
import { ceremonyReader } from "@/lib/ceremony-access"
import { currentMemoryTemplate } from "@/lib/memory-prompt-store"
import { askAndKeep, circlesById, conversationToContinue, reachKindOf, refusalOf } from "@/lib/memory-conversations"
import { answerLanguage } from "@/lib/memory-language"
import { wheel } from "@/lib/wheel"
import { deskCaller, deskErrorResponse } from "@/app/ncp/desk/lib/caller"
import { DeskError, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string }> }

const MAX_QUESTION = 2000
type Ceremony = Awaited<ReturnType<ReturnType<typeof wheel>["ceremonies"]["get"]>> & {}

async function keep<T>(items: readonly T[], allowed: (item: T) => Promise<boolean>): Promise<T[]> {
  const verdicts = await Promise.all(items.map(allowed))
  return items.filter((_, i) => verdicts[i])
}

/** The author, at their own desk, holding `ask_memory`. */
async function asker(request: Request, ref: string) {
  const gate = await requireIdentity(request, { permission: "ask_memory" })
  if (gate.response) return { response: gate.response } as const
  const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
  if (!caller.write || !caller.person) throw new DeskError(403, "The circle's memory is asked from your own desk.")
  return { identity: gate.identity, episode: resolveDeskEpisode(ref) } as const
}

/** The circles the author sits in, with how many ceremonies of each they may read. */
async function circlesOf(mine: Ceremony[]) {
  const counts = new Map<string, number>()
  for (const c of mine) if (c.circle_id) counts.set(c.circle_id, (counts.get(c.circle_id) ?? 0) + 1)
  const out: { id: string; name: string; ceremonies: number }[] = []
  for (const [id, ceremonies] of counts) {
    const node = await wheel().nodes.get(id).catch(() => null)
    const circle = node ? circleFromNode(node) : null
    out.push({ id, name: (circle as { name?: string } | null)?.name ?? node?.name ?? id, ceremonies })
  }
  return out.sort((a, b) => b.ceremonies - a.ceremonies)
}

export async function GET(request: Request, { params }: Context) {
  try {
    const who = await asker(request, (await params).episode)
    if ("response" in who) return who.response
    const canRead = ceremonyReader(who.identity)
    const all = (await wheel().ceremonies.list({ limit: "all" })).items as Ceremony[]
    const ofEpisode = await keep(
      all.filter((c) => c.episode_path === who.episode.name),
      canRead,
    )
    const mine = await keep(all, ceremonyReader(who.identity, { seatOnly: true }))
    return NextResponse.json({ episode: { address: who.episode.address, ceremonies: ofEpisode.length }, circles: await circlesOf(mine), mine: mine.length }, { headers: { "cache-control": "no-store" } })
  } catch (error) {
    if (error instanceof DeskError) return deskErrorResponse(error)
    return wheelFailure(error, "desk memory")
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const who = await asker(request, (await params).episode)
    if ("response" in who) return who.response
    const body = await request.json().catch(() => null)
    const question = typeof body?.question === "string" ? body.question.trim() : ""
    const retryOf = typeof body?.retry_of === "string" && body.retry_of.trim() ? body.retry_of.trim() : null
    const conversationId = typeof body?.conversation === "string" && body.conversation.trim() ? body.conversation.trim() : null
    if (!question && !retryOf) throw new DeskError(400, "Ask a question.")
    if (question.length > MAX_QUESTION) throw new DeskError(400, `A question holds at most ${MAX_QUESTION} characters.`)
    const place = { kind: "desk" as const, episode: who.episode.name }
    const conversation = conversationId ? await conversationToContinue(who.identity, conversationId, place) : null
    const asked = reachKindOf(conversation, body?.scope === "circle" || body?.scope === "mine" ? body.scope : "episode")
    const scope = asked === "circle" || asked === "mine" ? asked : "episode"
    // A reply keeps the circle its conversation was opened with.
    const circle = conversation && typeof conversation.metadata?.circle === "string" ? (conversation.metadata.circle as string) : typeof body?.circle === "string" ? body.circle : ""

    let reach: Ceremony[]
    if (scope === "episode") {
      reach = await keep(
        ((await wheel().ceremonies.list({ limit: "all" })).items as Ceremony[]).filter((c) => c.episode_path === who.episode.name),
        ceremonyReader(who.identity),
      )
    } else if (scope === "circle") {
      if (!circle) throw new DeskError(400, "Name the circle to ask.")
      // Only a circle the author sits in, and only its ceremonies they may read.
      reach = await keep(((await wheel().ceremonies.list({ circle_id: circle, limit: "all" })).items as Ceremony[]), ceremonyReader(who.identity, { seatOnly: true }))
    } else {
      reach = await keep((await wheel().ceremonies.list({ limit: "all" })).items as Ceremony[], ceremonyReader(who.identity, { seatOnly: true }))
    }
    // An empty reach is still a turn: the wheel answers "empty" and the thread says so, as at the other doors.
    const [circles, saved, language] = await Promise.all([circlesById(), currentMemoryTemplate(), answerLanguage(who.identity, body?.language)])
    const out = await askAndKeep({
      identity: who.identity,
      place,
      question,
      conversation,
      retryOf,
      reach,
      reachKind: scope,
      circles,
      template: { text: saved.text, name: saved.name, version: saved.version, source: saved.source },
      language,
      traceName: "desk-memory-ask",
      tags: ["miadi", "circle-memory", "desk"],
      limit: 8,
      readsTakes: await mayWrite(request),
      ...(scope === "circle" && !conversation ? { metadata: { circle } } : {}),
    })
    return NextResponse.json(out, { headers: { "cache-control": "no-store" } })
  } catch (error) {
    if (error instanceof DeskError) return deskErrorResponse(error)
    const refused = refusalOf(error)
    if (refused) return NextResponse.json({ error: refused.error }, { status: refused.status })
    return wheelFailure(error, "desk memory")
  }
}
