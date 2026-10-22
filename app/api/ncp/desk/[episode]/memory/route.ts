// GET  /api/ncp/desk/<episode>/memory   how far the circle's memory can reach from this desk
// POST /api/ncp/desk/<episode>/memory   { question, scope: "episode" | "circle" | "mine", circle? }
//
// The talking circle's "Ask the circle's memory" (app/api/ceremony/[id]/memory,
// jgwill/Miadi#690), asked from the Author's Desk. At the desk there is no one
// ceremony, so the reach is: the ceremonies held about this desk's episode, one
// circle the author sits in, or all the author's circles. Miadi decides which
// ceremonies that is, by the ceremony page's own read rule, and the wheel
// answers within them. The answer is material: nothing of it is kept at the
// desk unless the author cites a ceremony on a card (P3). Asking is the
// permission `ask_memory`, the author's own desk only. Ref: jgwill/Miadi#780.
import { NextResponse } from "next/server"
import { circleFromNode } from "@medicine-wheel/community-identity"
import { requireIdentity, wheelFailure } from "@/lib/identity"
import { ceremonyReader } from "@/lib/ceremony-access"
import { ceremonyHeadline } from "@/lib/ceremony-view"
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
    if (!question) throw new DeskError(400, "Ask a question.")
    if (question.length > MAX_QUESTION) throw new DeskError(400, `A question holds at most ${MAX_QUESTION} characters.`)
    const scope = body?.scope === "circle" || body?.scope === "mine" ? body.scope : "episode"

    let reach: Ceremony[]
    if (scope === "episode") {
      reach = await keep(
        ((await wheel().ceremonies.list({ limit: "all" })).items as Ceremony[]).filter((c) => c.episode_path === who.episode.name),
        ceremonyReader(who.identity),
      )
    } else if (scope === "circle") {
      const circle = typeof body?.circle === "string" ? body.circle : ""
      if (!circle) throw new DeskError(400, "Name the circle to ask.")
      // Only a circle the author sits in, and only its ceremonies they may read.
      reach = await keep(((await wheel().ceremonies.list({ circle_id: circle, limit: "all" })).items as Ceremony[]), ceremonyReader(who.identity, { seatOnly: true }))
    } else {
      reach = await keep((await wheel().ceremonies.list({ limit: "all" })).items as Ceremony[], ceremonyReader(who.identity, { seatOnly: true }))
    }
    if (reach.length === 0) {
      return NextResponse.json({ mode: "empty", answer: null, note: "No ceremony you may read is held there yet.", scope, reached: 0, sources: [] }, { headers: { "cache-control": "no-store" } })
    }
    const held = new Map(reach.map((c) => [c.id, c]))
    const out = await wheel().memory.ask({ question, scope: { ceremonies: [...held.keys()] }, reasoning_level: "low", limit: 8 })
    return NextResponse.json(
      {
        mode: out.mode,
        answer: out.answer ?? null,
        note: out.note ?? null,
        scope,
        reached: reach.length,
        sources: out.sources.map((s) => {
          const ceremonyOf = s.ceremony_id ? held.get(s.ceremony_id) : undefined
          return {
            id: `${s.provider}:${s.wheel_id}`,
            kind: s.wheel_kind,
            speaker: s.speaker_name ?? s.speaker ?? "",
            speaker_kind: s.speaker_kind ?? null,
            content: s.excerpt,
            created_at: s.at ?? null,
            ceremony: ceremonyOf ? { id: ceremonyOf.id, title: ceremonyHeadline(ceremonyOf).title, timestamp: ceremonyOf.timestamp } : null,
          }
        }),
      },
      { headers: { "cache-control": "no-store" } },
    )
  } catch (error) {
    if (error instanceof DeskError) return deskErrorResponse(error)
    return wheelFailure(error, "desk memory")
  }
}
