// GET  /api/ncp/desk/<episode>[?author=<key>]  the desk, its revision, what Backstage holds, the last crossing
// PUT  /api/ncp/desk/<episode>[?author=<key>]  { desk, expectedRevision }  save over the revision you were shown
//
// Without ?author= the desk is the signed-in person's own (`person-<id>`). A
// person writes only that desk; the shared writer token writes `agent-<name>`
// desks. A save is refused (422) when it would overwrite what the desk keeps
// (validateDeskChange), and (409) when the desk moved since it was read; the
// caller keeps its text either way. Ref: jgwill/Miadi#780.
import { validateDesk, type AuthorsDesk } from "@miadi/authors-desk"
import { backstageOf } from "@/app/ncp/desk/lib/backstage"
import { AGENT_PREFIX, agentDeskKey, deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { revisedCard, runDeskTurn, turnReadiness, type TurnState } from "@/app/ncp/desk/lib/turn"
import { DeskError, landDesk, readCrossing, readDesk, resolveDeskEpisode, saveDesk } from "@/app/ncp/desk/lib/desk-store"
import { visitorCanOpen } from "@/app/ncp/desk/lib/doorway"
import { proposalsFor } from "@/app/ncp/desk/lib/proposals"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string }> }

export async function GET(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.read) throw new DeskError(403, "The desk takes a reader of the story studio.")
    const episode = resolveDeskEpisode(ref)
    const stored = readDesk(episode, caller.key)
    return noStore({
      episode,
      author: { key: caller.key, name: stored.desk?.author ?? (caller.key === caller.ownKey ? caller.person?.name : null) ?? null, own: caller.key === caller.ownKey },
      canWrite: caller.write,
      ...stored,
      backstage: backstageOf(episode, { transcripts: caller.transcripts }),
      proposals: proposalsFor(episode),
      crossing: readCrossing(episode, caller.key),
    })
  } catch (error) {
    return deskErrorResponse(error)
  }
}

export async function PUT(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.write) {
      throw new DeskError(
        403,
        caller.key.startsWith(AGENT_PREFIX)
          ? "An agent's desk is written with the shared writer token."
          : "A person's desk is written by that person only. An agent reaches it through a suggestion.",
      )
    }
    const episode = resolveDeskEpisode(ref)
    const body = (await request.json().catch(() => null)) as { desk?: unknown; expectedRevision?: unknown } | null
    const own = validateDesk(body?.desk)
    if (!body || !own.valid) throw new DeskError(422, "The desk does not hold together.", { issues: own.errors })
    const next = body.desk as AuthorsDesk
    const expected = typeof body.expectedRevision === "string" ? body.expectedRevision : null
    const current = readDesk(episode, caller.key)

    if (!current.desk) {
      // A new desk carries its author's name: the person's own, or the agent's its key is made from.
      const fits = caller.key === caller.ownKey ? next.author === caller.person?.name : agentDeskKey(next.author) === caller.key
      if (!fits) throw new DeskError(422, caller.key === caller.ownKey ? `A new desk's author is ${caller.person?.name}.` : "A new agent desk's author must give its key.")
    }
    if (next.episode !== undefined && next.episode !== episode.address) throw new DeskError(422, `This desk is held by ${episode.address}.`)
    const known = new Set((current.desk?.onstage?.doorway ?? []).map((item) => item.address))
    for (const item of next.onstage?.doorway ?? []) {
      if (known.has(item.address)) continue
      const verdict = await visitorCanOpen(item.address)
      if (!verdict.ok) throw new DeskError(422, `The doorway shows what a visitor can open, and ${item.address} is not that: ${verdict.reason}.`)
    }
    const stored = saveDesk(episode, caller.key, next, expected)
    // Every save lands in the chronicle's git, so every host holds it (P6, rispec Q3).
    const landing = await landDesk(episode, caller.key, { author: next.author, act: `${caller.person?.name ?? next.author} saved revision ${stored.revision ? stored.revision.slice(0, 8) : "?"}` })
    // The agents' turn after the author writes, when the author switched it on (Episode 560, B4). It runs after this answer.
    let turn: TurnState | null = null
    const revised = next.turn?.on ? revisedCard(current.desk, next) : null
    if (revised) {
      const readiness = await turnReadiness(episode, next, caller)
      if (readiness.ready) {
        void runDeskTurn(episode, caller.key, revised, readiness.prompt)
        turn = { state: "queued", prompt: readiness.prompt.address }
      } else {
        turn = { state: "waiting", reason: readiness.reason }
      }
    }
    return noStore({ ...stored, episode, landing, turn })
  } catch (error) {
    return deskErrorResponse(error)
  }
}
