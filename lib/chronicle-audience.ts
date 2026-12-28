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

import fs from "node:fs"
import path from "node:path"
import { cache } from "react"
import type { ChronicleManifest } from "@miadi/episodic-memory-schema"
import { listEpisodes, parseEpisodeFolder, readEpisodeAudience } from "@miadi/episode-vessel"
import { isExchangeFile, isOutsideTheRoom } from "@/lib/chronicle-room"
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

/**
 * True when this episode is for the community and the reader is a visitor.
 * Anything that is not exactly an episode folder name counts as hidden for a
 * visitor: `<folder>/.` and `./<folder>` resolve to the same directory on disk
 * but not in the manifest reader, and opened a community room (#712, review 2).
 */
export function hiddenFrom(signedIn: boolean, folder: string): boolean {
  if (signedIn) return false
  // parseEpisodeFolder takes any slug, `/.` included, so the bare-name test is ours.
  if (!parseEpisodeFolder(folder) || /[\\/]/.test(folder) || folder.startsWith(".")) return true
  try {
    return !opensToVisitors(folder, chronicleRoot())
  } catch {
    return true
  }
}

/**
 * True when the episode's manifest says so, or when it has none. The vessel answers `public` for a manifest it could
 * not open too, and that one may say `community`: it stays closed until it can be read.
 */
function opensToVisitors(folder: string, root: string): boolean {
  try {
    fs.readFileSync(path.join(root, folder, "episode.yaml"))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") return false
  }
  return readEpisodeAudience(folder, { root }) === "public"
}

/**
 * Episode numbers a visitor does not see. Books are keyed by number and numbers
 * collide, so a number shared with a public episode is hidden too: fail closed.
 */
export function hiddenEpisodeNumbers(signedIn: boolean): Set<number> {
  if (signedIn) return new Set()
  const numbers = new Set<number>()
  for (const folder of communityEpisodes()) {
    const parsed = parseEpisodeFolder(folder)
    if (parsed) numbers.add(parsed.number)
  }
  return numbers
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

/**
 * True for a file a visitor may read through /v because a public episode room
 * already shows it: inside the chronicle root (symlinks followed), in an
 * episode folder whose audience is public, outside `ceremonies/` and
 * `captures/`, not a drawing's marks, with no dot segment. Page posts, scripts and their images are
 * linked from public pages through /v/asset; closing /v to visitors broke
 * them (jgwill/Miadi#712).
 */
export function isPublicChronicleFile(filePath: string): boolean {
  let root: string
  let real: string
  try {
    root = fs.realpathSync(chronicleRoot())
    real = fs.realpathSync(filePath)
  } catch {
    return false
  }
  const relative = path.relative(root, real)
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) return false
  const segments = relative.split(path.sep)
  if (segments.length < 2 || segments.some((segment) => segment.startsWith("."))) return false
  const [folder, ...inside] = segments
  if (!parseEpisodeFolder(folder!)) return false
  if (isOutsideTheRoom(inside.join("/")) || isExchangeFile(inside.join("/"))) return false
  return opensToVisitors(folder!, root)
}
