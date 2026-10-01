/**
 * Which chronicle episodes this reader may see.
 *
 * An episode says who it is for in its `episode.yaml` (`audience: public` or
 * `audience: community`, read and written by @miadi/episode-vessel). The
 * chronicle stays public, as jgwill/Miadi#635 decided, except for an episode
 * marked `community`: a person signed in at /me sees it, a visitor does not
 * see it anywhere — not on the shelf, not in a room, not through its files,
 * its audio, its book, its voices or its Attention record (jgwill/Miadi#712).
 *
 * One reading per request: the shelf is listed once and every surface asks
 * the same set.
 */

import { cache } from "react"
import type { ChronicleManifest } from "@miadi/episodic-memory-schema"
import { listEpisodes, readEpisodeAudience } from "@miadi/episode-vessel"
import { chronicleRoot, getManifest } from "@/app/chronicle/lib/getManifest"
import { identityOf } from "@/lib/identity"
import { currentIdentity } from "@/lib/session"

/** Folder names whose manifest says `audience: community`. */
export const communityEpisodes = cache((): Set<string> => {
  try {
    return new Set(
      listEpisodes({ root: chronicleRoot() })
        .filter((episode) => episode.audience === "community")
        .map((episode) => episode.episodePath),
    )
  } catch {
    return new Set()
  }
})

/** True when the reader of this page (server component) sees community episodes. */
export const readerIsSignedIn = cache(async (): Promise<boolean> => Boolean(await currentIdentity()))

/** True when the caller of this route sees community episodes. */
export async function requestIsSignedIn(request: Request): Promise<boolean> {
  return Boolean(await identityOf(request).catch(() => null))
}

/** True when this episode is for the community and the reader is a visitor. */
export function hiddenFrom(signedIn: boolean, folder: string): boolean {
  if (signedIn) return false
  try {
    return readEpisodeAudience(folder, { root: chronicleRoot() }) === "community"
  } catch {
    return false
  }
}

/** For a page: is this episode hidden from whoever is reading? */
export async function episodeHiddenFromReader(folder: string): Promise<boolean> {
  return hiddenFrom(await readerIsSignedIn(), folder)
}

/** For a route: is this episode hidden from the caller? */
export async function episodeHiddenFromRequest(request: Request, folder: string): Promise<boolean> {
  return hiddenFrom(await requestIsSignedIn(request), folder)
}

/** The catalog with community episodes removed when the reader is a visitor. */
export function visibleTo(manifest: ChronicleManifest, signedIn: boolean): ChronicleManifest {
  if (signedIn) return manifest
  const hidden = communityEpisodes()
  if (hidden.size === 0) return manifest
  return {
    ...manifest,
    episodes: manifest.episodes
      .filter((episode) => !hidden.has(episode.name))
      // A public episode's lineage must not name a hidden one either.
      .map((episode) => ({
        ...episode,
        relations: episode.relations.filter((relation) => !mentionsHidden(relation, hidden)),
      })),
  }
}

function mentionsHidden(relation: unknown, hidden: Set<string>): boolean {
  const text = JSON.stringify(relation)
  for (const folder of hidden) if (text.includes(folder)) return true
  return false
}

/** The catalog this page's reader may see. */
export async function getVisibleManifest(): Promise<ChronicleManifest> {
  return visibleTo(await getManifest(), await readerIsSignedIn())
}

/** The catalog this route's caller may see. */
export async function getVisibleManifestFor(request: Request): Promise<ChronicleManifest> {
  return visibleTo(await getManifest(), await requestIsSignedIn(request))
}
