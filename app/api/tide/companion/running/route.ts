import { join } from "node:path"
import { NextRequest, NextResponse } from "next/server"
import { episodeOf } from "@medicine-wheel/client"
import { circleFromNode } from "@medicine-wheel/community-identity"
import { resolveEpisode } from "@miadi/inquiry-weave"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { ceremonyReader } from "@/lib/ceremony-access"
import { episodeOpensTo, startableCompanions } from "@/lib/companion-place"
import { identityOf, wheelFailure } from "@/lib/identity"
import { companionsOfEpisode, withTargets } from "@/lib/running-companions"
import { companionOfSessionName, type RunningCompanion, type RunningCompanionsAnswer } from "@/lib/running-companion-words"
import { wheel } from "@/lib/wheel"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * GET /api/tide/companion/running — the companions that run in one place, what each does now, and the
 * way to each: its phone page and its pane in the cockpit, with their QR codes (jgwill/Miadi#1197).
 *
 *   ?ceremony=<id>        those that take their place in this ceremony
 *   ?circle=<id>          those in every ceremony of this circle
 *   ?episode=<ref>        the episode's own, then those of its ceremonies
 *   ?session=<tmux name>  the one that runs in this session, for the cockpit
 *
 * Read by a person who may open a companion there: the gate of `POST /api/tide/companion`, then the
 * ceremony's own circle. The phone page asks nobody to sign in, so its address goes to nobody else, and
 * a companion in a ceremony the reader does not sit in is left out as if it did not run.
 * `answered` is false when the phone service of this host did not answer.
 */
export async function GET(request: NextRequest) {
  const identity = await identityOf(request)
  const starts = await startableCompanions(request)
  if (starts.companions.length === 0) {
    return NextResponse.json({ error: "The companions that run are read by a person who may open one" }, { status: identity ? 403 : 401, headers: NO_STORE })
  }
  const asked = (["ceremony", "circle", "episode", "session"] as const).flatMap((scope) => {
    const value = request.nextUrl.searchParams.get(scope)?.trim()
    return value ? [{ scope, value }] : []
  })
  if (asked.length !== 1) return NextResponse.json({ error: "Name one of ceremony, circle, episode or session" }, { status: 400, headers: NO_STORE })
  const { scope, value } = asked[0]!
  try {
    const reads = identity ? ceremonyReader(identity) : null
    // In the episode's room and in the cockpit, the episode's own companion is a door of its own, whoever
    // sits in its root ceremony: it is named there without the ceremony. A person who was given the permission to
    // start a companion sees it where their seat opens the episode (jgwill/Miadi#1427).
    const roomDoor = scope === "episode" || scope === "session"

    let episodes: string[]
    let only: (one: RunningCompanion) => boolean = () => true
    if (scope === "ceremony") {
      const ceremony = await wheel().ceremonies.get(value)
      if (!ceremony) return missing(`No ceremony ${value}`)
      const bound = episodeOf(ceremony)?.episode_path
      episodes = bound ? [bound] : []
      only = (one) => one.ceremony === ceremony.id
    } else if (scope === "circle") {
      const held = (await wheel().ceremonies.list({ circle_id: value, limit: "all" })).items
      const ids = new Set(held.map((c) => c.id))
      episodes = [...new Set(held.flatMap((c) => episodeOf(c)?.episode_path ?? []))]
      only = (one) => !!one.ceremony && ids.has(one.ceremony)
    } else if (scope === "episode") {
      episodes = [value]
    } else {
      const named = companionOfSessionName(value)
      episodes = named ? [String(named.episode)] : []
      only = (one) => one.session === value
    }

    const read = await Promise.all(
      episodes.map(async (ref) => {
        const at = await folderOf(ref)
        if (!at) return null
        const [found, ownStands] = await Promise.all([companionsOfEpisode(at.folder, at.number, at.dir), roomDoor && (starts.by === "role" || episodeOpensTo(identity, at.folder))])
        return { ...found, companions: found.companions.map((one) => ({ one, ownStands })) }
      }),
    )
    if (scope === "episode" && read[0] === null) return missing(`No episode ${value}`)
    const companions = await Promise.all(read.flatMap((r) => r?.companions ?? []).filter(({ one }) => only(one)).map(({ one, ownStands }) => shownTo(one, reads, ownStands)))
    const answer: RunningCompanionsAnswer = { companions: companions.filter((one) => one !== null), answered: read.every((r) => r === null || r.answered) }
    return NextResponse.json(answer, { headers: NO_STORE })
  } catch (err) {
    return wheelFailure(err, "running companions")
  }
}

const NO_STORE = { "cache-control": "no-store" }
const missing = (error: string) => NextResponse.json({ error }, { status: 404, headers: NO_STORE })

/** An episode by its folder or its number, as the opener's own door resolves it. */
async function folderOf(ref: string): Promise<{ folder: string; dir: string; number?: number } | null> {
  const root = chronicleRoot()
  const folder = ref.includes("/") ? null : await resolveEpisode(root, ref).then((e) => e.name, () => null)
  if (!folder) return null
  const number = /-episode-(\d+)(?:-|$)/.exec(folder)?.[1]
  return { folder, dir: join(root, folder), ...(number ? { number: Number(number) } : {}) }
}

/** The companion with its ceremony named and its addresses, or null when this reader does not sit in that ceremony. */
async function shownTo(one: RunningCompanion, reads: ReturnType<typeof ceremonyReader> | null, ownStands: boolean): Promise<RunningCompanion | null> {
  const ceremony = one.ceremony ? await wheel().ceremonies.get(one.ceremony) : null
  if (!ceremony || !reads || !(await reads(ceremony))) {
    if (!one.own || !ownStands) return null
    const { ceremony: _unread, ...rest } = one
    return withTargets(rest)
  }
  const circle = ceremony.circle_id ? circleFromNode(await wheel().nodes.get(ceremony.circle_id).catch(() => null)) : null
  return withTargets({ ...one, held: { type: ceremony.type, timestamp: ceremony.timestamp, ...(circle ? { circle: { id: circle.id, name: circle.name } } : {}) } })
}
