/**
 * The shooting view of one episode, for the page and for its route (jgwill/Miadi#1033).
 * Throws DeskError (404) when no single episode with a manifest answers to `ref`.
 */

import { resolveEpisodeDir } from "@miadi/episode-vessel"
import { readGeneratedTakes, readJobRecords } from "@/lib/media-generation"
import { readWorkspace, shootingView } from "@/lib/production-workspace"
import type { ShootView } from "@/lib/shoot"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { resolveDeskEpisode, type DeskEpisode } from "@/app/ncp/desk/lib/desk-store"

export function loadShootView(ref: string): { episode: DeskEpisode; view: ShootView } {
  const episode = resolveDeskEpisode(ref)
  const dir = resolveEpisodeDir(episode.name, { root: chronicleRoot() }).dir
  const view = shootingView({
    episode: { path: episode.name, number: episode.number, title: episode.title, address: episode.address },
    dir,
    read: readWorkspace(dir),
    jobs: readJobRecords(dir),
    takes: readGeneratedTakes(dir),
  })
  return { episode, view }
}
