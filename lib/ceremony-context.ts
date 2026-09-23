/**
 * What a ceremony card needs to say what the ceremony is about: the title of
 * each episode the listed ceremonies are bound to, and the name of each circle
 * they were held in. Server-only. Pass only ceremonies the reader may read, so
 * nothing is named that the reader could not already reach. Best-effort: a
 * title or name that cannot be read is left out, never an error.
 */

import { circleFromNode } from "@medicine-wheel/community-identity"
import { wheel } from "@/lib/wheel"
import { episodeTitle } from "@/lib/episode-title"
import { EPISODE_PATH } from "@/lib/episode-wheel"
import { episodeNumber, type CeremonyListContext } from "@/lib/ceremony-view"

export async function ceremonyContext(
  ceremonies: readonly { episode_path?: string; circle_id?: string }[],
): Promise<CeremonyListContext> {
  const paths = [...new Set(ceremonies.map((c) => c.episode_path).filter((p): p is string => !!p && EPISODE_PATH.test(p)))]
  const circleIds = new Set(ceremonies.map((c) => c.circle_id).filter((id): id is string => !!id))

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
      const nodes = await wheel().nodes.list({ type: "circle", limit: "all" })
      for (const node of nodes.items) {
        const circle = circleFromNode(node)
        if (circle && circleIds.has(circle.id)) circles[circle.id] = { name: circle.name }
      }
    } catch {
      // Names are a courtesy; the list stands without them.
    }
  }
  return { episodes, circles }
}
