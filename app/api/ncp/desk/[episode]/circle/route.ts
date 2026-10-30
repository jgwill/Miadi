// GET  /api/ncp/desk/<episode>/circle[?author=<key>]
//      the episode's main circle and its main ceremony, as this desk's reader sees them.
// POST /api/ncp/desk/<episode>/circle   { cardId }
//      the author says the card's current revision in the main ceremony: a diary
//      entry in their own name, recorded on the card with the entry's address.
//
// Episode 560, B6. Guillaume, 2026-10-30: « Un épisode a au moins un cercle de
// parole et une cérémonie dans laquelle il est possible de prendre parole ou
// d'écrire différentes formes de journal » … « j'aimerais être jamais et plus
// jamais dans une session ». The entry is written as the ceremony's diary door
// writes one (POST /api/ceremony/<id>/diary): the person's own voice, the right
// to speak (`create_beats`), a ceremony they may read. Ref: jgwill/Miadi#780.
import { circleFromNode, mainCeremonyOf, mainCircleOf } from "@medicine-wheel/community-identity"
import { currentRevision, recordSaid } from "@miadi/authors-desk"
import { deskCaller, deskErrorResponse, noStore } from "@/app/ncp/desk/lib/caller"
import { DeskError, landDesk, readDesk, resolveDeskEpisode, updateDesk, type DeskEpisode } from "@/app/ncp/desk/lib/desk-store"
import { canReadCeremony } from "@/lib/ceremony-access"
import { audit, may } from "@/lib/identity"
import { wheel } from "@/lib/wheel"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ episode: string }> }

async function mainOf(episode: DeskEpisode) {
  const nodes = await wheel().nodes.list({ type: "circle", limit: "all" })
  const circle = mainCircleOf(episode.name, nodes.items.map(circleFromNode).filter((c): c is NonNullable<typeof c> => c !== null))
  if (!circle) return { circle: null, ceremony: null }
  const ceremony = mainCeremonyOf((await wheel().ceremonies.list({ circle_id: circle.id, limit: "all" })).items, { episode_path: episode.name, circle_id: circle.id })
  return { circle, ceremony: ceremony ?? null }
}

export async function GET(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.read) throw new DeskError(403, "The desk takes a reader of the story studio.")
    const episode = resolveDeskEpisode(ref)
    const { circle, ceremony } = await mainOf(episode)
    if (!circle) return noStore({ circle: null, ceremony: null, reason: `${episode.address} has no main circle yet.` })
    // A circle is private to its members: a reader who may not read the ceremony learns only that one exists.
    const readable = caller.identity && ceremony ? await canReadCeremony(caller.identity, ceremony) : false
    return noStore({
      circle: { id: circle.id, name: circle.name },
      ceremony: ceremony && readable ? { id: ceremony.id, address: `miadi-ceremony:${ceremony.id}` } : null,
      canSpeak: !!(caller.write && caller.identity && readable && (await may(caller.identity, "create_beats"))),
      ...(ceremony ? (readable ? {} : { reason: "The main ceremony is open to the circle's members." }) : { reason: "The main circle has no open ceremony." }),
    })
  } catch (error) {
    return deskErrorResponse(error)
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const { episode: ref } = await params
    const caller = await deskCaller(request, new URL(request.url).searchParams.get("author"))
    if (!caller.write || !caller.identity) throw new DeskError(403, "Only the desk's author says a card in the circle, in their own name.")
    const identity = caller.identity
    if (!(await may(identity, "create_beats"))) throw new DeskError(403, "Speaking in a ceremony takes the right to speak (create_beats).")
    const episode = resolveDeskEpisode(ref)
    const body = (await request.json().catch(() => null)) as { cardId?: unknown } | null
    const { desk } = readDesk(episode, caller.key)
    const card = desk?.cards.find((c) => c.id === body?.cardId)
    const rev = card ? currentRevision(card) : undefined
    if (!card || !rev) throw new DeskError(404, "Open a card with your words on it first.")
    const { circle, ceremony } = await mainOf(episode)
    if (!circle || !ceremony) throw new DeskError(409, `${episode.address} has no main circle with an open ceremony yet.`)
    if (!(await canReadCeremony(identity, ceremony))) throw new DeskError(403, "The main ceremony is open to the circle's members.")

    const cardAddress = `${episode.address}/desk/${caller.key}.desk.json#${card.id}`
    const content = rev.title?.trim() ? `${rev.title.trim()}\n\n${rev.text}` : rev.text
    const entry = await wheel().diary.create({
      participant: identity.person.id,
      agent: "miadi",
      phase: "nindokendaan",
      entryType: "reflection",
      content,
      ceremony_id: ceremony.id,
      chronicle: `chronicle:${episode.name}`,
      metadata: { participant_name: identity.person.name, source: cardAddress, revision: rev.n, tags: ["authors-desk"] },
    })
    await audit(identity, "diary.written", { type: "diary", id: entry.id }, { ceremony_id: ceremony.id, phase: "nindokendaan", entryType: "reflection", source: cardAddress }, request)

    const at = new Date().toISOString()
    const ceremonyAddress = `miadi-ceremony:${ceremony.id}`
    const stored = updateDesk(episode, caller.key, (d) => recordSaid(d, card.id, { ceremony: ceremonyAddress, entry: entry.id, revision: rev.n, at }))
    const landing = await landDesk(episode, caller.key, { author: desk!.author, act: `${identity.person.name} said a card in the circle` })
    return noStore({ entry: { id: entry.id }, ceremony: ceremonyAddress, revision: stored.revision, desk: stored.desk, landing }, 201)
  } catch (error) {
    return deskErrorResponse(error)
  }
}
