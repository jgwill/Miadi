/**
 * The compositions an episode came from, read for rendering.
 *
 * The CONTRACT lives in `@miadi/musical-composition-to-episode` (`linked.ts`) — one
 * owner for every surface, the way `attention.ts` defers to
 * `@miadi/episodic-memory-schema`. This module is only the app's shell: it
 * hands the reader this deployment's roots and turns what comes back into
 * something the room can paint.
 *
 * The honest badge is the point, exactly as with attention. Three episodes in
 * this chronicle record a composition at
 *
 *   /data/data/com.termux/files/home/compositions-nyro/…
 *
 * — the Android device's own storage, woven before the studio had a name. That
 * link is real and it resolves on no host but the phone. It renders as
 * `unresolved` here rather than being hidden or quietly dropped, because a
 * provenance the reader cannot follow is a fact about the chronicle, not a bug
 * to paper over.
 */

import {
  compositionsForEpisode,
  type EpisodeCompositionLink,
} from "@miadi/musical-composition-to-episode"
import { chronicleRoot } from "./getManifest"

export type { EpisodeCompositionLink }

export const DEFAULT_STUDIO_DIR = "/srv/miadi/episodes/miadi-studio"

/** Where this deployment keeps the studio. `$MIADI_STUDIO_DIR`, then the default. */
export function studioRoot(): string {
  const fromEnv = process.env.MIADI_STUDIO_DIR?.trim()
  return fromEnv && fromEnv.length > 0 ? fromEnv : DEFAULT_STUDIO_DIR
}

export interface EpisodeCompositions {
  links: EpisodeCompositionLink[]
  /** How many of them name a place this host cannot reach. */
  unresolved: number
  studio: string
}

/**
 * Read one episode's composition links; null when it records none, so the room
 * can omit the panel entirely rather than render an empty box.
 */
export async function readEpisodeCompositions(
  episode: string,
): Promise<EpisodeCompositions | null> {
  let links: EpisodeCompositionLink[]
  try {
    links = await compositionsForEpisode(episode, {
      chronicleRoot: chronicleRoot(),
      studioRoot: studioRoot(),
    })
  } catch {
    // A vessel whose manifest will not parse is a separate defect with its own
    // owner; it must not take the room down with it.
    return null
  }

  if (links.length === 0) return null

  return {
    links,
    unresolved: links.filter((link) => !link.resolvable).length,
    studio: studioRoot(),
  }
}
