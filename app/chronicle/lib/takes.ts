// Which episode holds a take. A thread may cite a take recorded in another episode: Episode 549's
// threads cite five takes William recorded into Episode 339 on 2026-09-30. Ref: jgwill/Miadi#780.
import fs from "node:fs"
import path from "node:path"
import { listEpisodes, resolveEpisodeDir } from "@miadi/episode-vessel"
import { chronicleRoot } from "./getManifest"

const found = new Map<string, { folder: string; address: string }>()

/** The episode whose captures/ holds this take, or null when none does. */
export function findTakeEpisode(id: string): { folder: string; address: string } | null {
  const known = found.get(id)
  if (known) return known
  const root = chronicleRoot()
  const all = listEpisodes({ root })
  for (const episode of all) {
    let dir: string
    try {
      dir = resolveEpisodeDir(episode.episodePath, { root }).dir
    } catch {
      continue
    }
    if (!fs.existsSync(path.join(dir, "captures", id))) continue
    const unique = all.filter((e) => e.number === episode.number).length === 1
    const holder = { folder: episode.episodePath, address: `miadi-chronicle:${unique ? episode.number : episode.episodePath}` }
    found.set(id, holder)
    return holder
  }
  return null
}

/** Where a beat's ref opens: a commit on GitHub, or a take through the door in whichever episode holds it. */
export function refHref(ref: string, fallbackAddress: string): string | null {
  const commit = /^([\w.-]+)\/([\w.-]+)@([0-9a-f]{7,40})$/i.exec(ref)
  if (commit) return `https://github.com/${commit[1]}/${commit[2]}/commit/${commit[3]}`
  const take = /^take\s+(\d{6,})$/i.exec(ref)
  if (take) {
    const holder = findTakeEpisode(take[1]!)
    return `/api/chronicle/open?uri=${encodeURIComponent(`${holder?.address ?? fallbackAddress}/captures/${take[1]}`)}`
  }
  const review = /^miadi-review:([0-9a-f-]{36})$/i.exec(ref)
  if (review) return `/api/chronicle/open?uri=${encodeURIComponent(ref)}`
  return null
}
