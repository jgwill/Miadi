/**
 *   GET /api/chronicle/episodes/{ref}/relations   what the walks an episode keeps relate to that episode
 *
 * Read from each walk's registration (`captures/screenwalk-<id>/registration.json`) at the time of the request, never
 * copied: the episode's view follows the records, revision by revision (Guillaume's brief of 2026-11-26). Each
 * relation comes with its walk, its label, its timeframes and its note. A relation counts when its target names this
 * episode by number (`miadi-chronicle://257` and `//0257` are one episode) or by folder. jgwill/Miadi#1102.
 *
 * Two gates, as the episode's comments have (jgwill/Miadi#1093). The episode's own: an episode for the community is
 * not named to a visitor (jgwill/Miadi#712). Then the relations': they are read by a person signed in to Miadi. A
 * visitor is answered the episode and no relation.
 */

import { readEpisodeSummary } from "@miadi/episode-vessel"
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"
import { identityOf } from "@/lib/identity"
import { listRegistrations, relationsTowardEpisode } from "@/lib/screenwalk-registry"
import { noStore, resolveEpisodeName, vesselError, vesselOptions, type FilesRouteContext } from "../files/shared"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request, context: FilesRouteContext) {
  try {
    const { ref } = await context.params
    const episode = resolveEpisodeName(ref)
    if (!episode || (await episodeHiddenFromRequest(request, episode))) {
      return noStore({ error: "episode_not_found", message: `No episode answers to ${ref}` }, 404)
    }
    const summary = readEpisodeSummary(episode, vesselOptions())
    const named = { path: summary.episodePath, number: summary.number, title: summary.title }
    const identity = await identityOf(request).catch(() => null)
    if (!identity) return noStore({ episode: named, reader: null, relations: [], readable_by: "a person signed in to Miadi" })
    const relations = relationsTowardEpisode(listRegistrations(), summary.episodePath)
    return noStore({ episode: named, reader: { id: identity.person.id, name: identity.person.name }, relations, count: relations.length, readable_by: "a person signed in to Miadi" })
  } catch (error) {
    return vesselError(error)
  }
}
