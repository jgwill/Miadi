/**
 * The foundation packets an episode holds, read for the reference layer and
 * the resolve door (SPEC §10, jgwill/Miadi#713):
 *
 *   miadi-chronicle:<ep>/foundations          the packets the episode holds
 *   miadi-chronicle:<ep>/foundations/<topic>  a packet it wrote itself
 *
 * Server-only. Every path goes through the room's root guard.
 */

import { readFileSync, statSync } from "node:fs"
import path from "node:path"
import { listEpisodeFoundations, resolveDoorContext } from "@miadi/inquiry-weave"
import { isFoundationSlug, type ObservedEpisodeFoundation } from "@miadi/episodic-memory-schema"
import { headingOf } from "@/lib/foundations"
import { chronicleRoot } from "./getManifest"
import { resolveWithinRoot } from "./episodeRoom"

export interface EpisodeOwnFoundation {
  slug: string
  title?: string
  exists: boolean
}

/** An episode's own packet: `foundations/<topic>/` in its vessel, titled by its README. */
export function episodeOwnFoundation(episodeFolder: string, topic: string): EpisodeOwnFoundation {
  if (!isFoundationSlug(topic)) return { slug: topic, exists: false }
  const dir = resolveWithinRoot(episodeFolder, path.join("foundations", topic))
  if (!dir) return { slug: topic, exists: false }
  try {
    if (!statSync(dir).isDirectory()) return { slug: topic, exists: false }
  } catch {
    return { slug: topic, exists: false }
  }
  let title: string | undefined
  try {
    title = headingOf(readFileSync(path.join(dir, "README.md"), "utf8"))
  } catch {
    title = undefined
  }
  return { slug: topic, exists: true, ...(title ? { title } : {}) }
}

/** The packets the episode's manifest holds. Empty when it holds none or cannot be read. */
export async function episodeHeldFoundations(episodeFolder: string): Promise<ObservedEpisodeFoundation[]> {
  try {
    return (await listEpisodeFoundations(resolveDoorContext({ chronicleRoot: chronicleRoot() }), episodeFolder)).foundations
  } catch {
    return []
  }
}
