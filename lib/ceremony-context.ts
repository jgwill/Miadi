/**
 * What a ceremony card needs to say what the ceremony is about: the title of
 * each episode the listed ceremonies are bound to, the name of each circle
 * they were held in, and the name of each person who took part. Server-only. Pass only ceremonies the reader may read, so
 * nothing is named that the reader could not already reach. Best-effort: a
 * title or name that cannot be read is left out, never an error.
 */

import { circleFromNode, personFromNode } from "@medicine-wheel/community-identity"
import { wheel } from "@/lib/wheel"
import { episodeTitle } from "@/lib/episode-title"
import { EPISODE_PATH } from "@/lib/episode-wheel"
import { episodeNumber, type CeremonyListContext } from "@/lib/ceremony-view"

export async function ceremonyContext(
  ceremonies: readonly { episode_path?: string; circle_id?: string; participants?: readonly string[] }[],
  /** Circle nodes the caller already read, so the wheel is not asked again. */
  circleNodes?: readonly Parameters<typeof circleFromNode>[0][],
): Promise<CeremonyListContext> {
  const paths = [...new Set(ceremonies.map((c) => c.episode_path).filter((p): p is string => !!p && EPISODE_PATH.test(p)))]
  const circleIds = new Set(ceremonies.map((c) => c.circle_id).filter((id): id is string => !!id))
  // Only wheel ids are looked up; a participant logged by hand is already a name.
  const personIds = [...new Set(ceremonies.flatMap((c) => c.participants ?? []))].filter((id) => /^(node|system):/.test(id))

  const episodes: CeremonyListContext["episodes"] = {}
  await Promise.all(
    paths.map(async (path) => {
      const n = episodeNumber(path)
      const title = await episodeTitle(path)
      episodes[path] = { ...(n ? { number: Number(n) } : {}), ...(title ? { title } : {}) }
    }),
  )

  const circles: CeremonyListContext["circles"] = {}
  if (circleIds.size > 0) {
    try {
      const nodes = circleNodes ?? (await wheel().nodes.list({ type: "circle", limit: "all" })).items
      for (const node of nodes) {
        const circle = circleFromNode(node)
        if (circle && circleIds.has(circle.id)) circles[circle.id] = { name: circle.name }
      }
    } catch {
      // Names are a courtesy; the list stands without them.
    }
  }

  // The same lookup the ceremony room makes for its circle and turns (app/api/ceremony/[id]).
  const people: CeremonyListContext["people"] = {}
  await Promise.all(
    personIds.map(async (id) => {
      const person = personFromNode(await wheel().nodes.get(id).catch(() => null))
      if (person) people[id] = { name: person.name }
    }),
  )
  return { episodes, circles, people }
}
