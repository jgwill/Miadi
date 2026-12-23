/**
 * Who can read an episode: said, and set, through one act (jgwill/Miadi#950).
 *
 * The line `audience:` of `episode.yaml` carries it, and
 * `@medicine-wheel/episode-vessel` reads and writes that line. What a visitor
 * sees in an episode open to the public is that package's rule too
 * (`isOutsideTheRoom`), so this file counts files and decides nothing about them.
 *
 * Opening an episode shows it to everyone. The first call answers with the files
 * a visitor would then see and writes nothing. The code it gives stands for that
 * list, and the second call carries it.
 */

import { createHash } from "node:crypto"
import { readdirSync } from "node:fs"
import { join, relative } from "node:path"
import { isOutsideTheRoom, listEpisodeFiles, readEpisodeAudience, writeEpisodeAudience } from "@medicine-wheel/episode-vessel"
import { hasEpisodeManifest, missingManifestRemedy, type EpisodeIdentity } from "./episode.js"
import { chronicleGitRoot, landPaths, preflightChronicle, withChronicleLock, type LandPathsResult } from "./git-landing.js"
import {
  EPISODE_AUDIENCE_READERS,
  EpisodeServiceError,
  parseNewEpisodeAudience,
  resolveDoorEpisode,
  type EpisodeDoorContext,
  type NewEpisodeAudience,
} from "./mint.js"

/** The files a visitor sees when the episode is open to the public. */
export interface VisitorFiles {
  count: number
  /** How many of each kind: text, document, media, image. */
  kinds: Record<string, number>
  /** Files the page does not list (a folder too deep, another type) and a visitor can open by address. */
  unlisted: number
}

export interface EpisodeAudienceReading {
  episode: string
  number?: number
  audience: NewEpisodeAudience
  readBy: string
  visitorFiles: VisitorFiles
}

export interface EpisodeAudienceChange extends EpisodeAudienceReading {
  /** `confirm`: nothing is written, and `confirm` is the code to send back. */
  state: "set" | "unchanged" | "would-set" | "confirm"
  before: NewEpisodeAudience
}

export interface EpisodeAudienceResult {
  dryRun: boolean
  episodes: Array<EpisodeAudienceReading | EpisodeAudienceChange>
  /** Opening an episode: every file a visitor would see, and the code that stands for that list. */
  opening?: { files: string[]; unlisted: string[]; confirm: string; next: string }
  landing?: LandPathsResult | null
}

export interface EpisodeAudienceInput {
  /** `community` or `public`. Absent: the call only reads. */
  set?: string
  /** Why, kept in the commit. Required with `set`. */
  because?: string
  /** The code the first call answered, to open an episode to the public. */
  confirm?: string
  dryRun?: boolean
  land?: boolean
}

const vessel = (context: EpisodeDoorContext) => ({ root: context.chronicleRoot })

function visitorFileList(context: EpisodeDoorContext, identity: EpisodeIdentity) {
  return listEpisodeFiles(identity.name, {
    ...vessel(context),
    maxFiles: Number.MAX_SAFE_INTEGER,
    include: (path: string) => !isOutsideTheRoom(path),
  })
}

/** Every file the room does not hold back, listed or not. A name that starts with a dot is never served. */
function reachableFiles(dir: string, under = ""): string[] {
  return readdirSync(join(dir, under), { withFileTypes: true }).flatMap((entry) => {
    const path = under ? `${under}/${entry.name}` : entry.name
    if (entry.name.startsWith(".")) return []
    if (entry.isDirectory()) return reachableFiles(dir, path)
    return isOutsideTheRoom(path) ? [] : [path]
  })
}

type ReadingWithFiles = EpisodeAudienceReading & { files: string[]; unlisted: string[] }

function readingOf(context: EpisodeDoorContext, identity: EpisodeIdentity): ReadingWithFiles {
  const files = visitorFileList(context, identity)
  const kinds: Record<string, number> = {}
  for (const file of files) kinds[file.kind] = (kinds[file.kind] ?? 0) + 1
  const audience = readEpisodeAudience(identity.name, vessel(context))
  const listed = files.map((file) => file.relativePath).sort()
  const known = new Set(listed)
  const unlisted = reachableFiles(identity.dir).filter((path) => !known.has(path)).sort()
  return {
    episode: identity.name,
    number: identity.number,
    audience,
    readBy: EPISODE_AUDIENCE_READERS[audience],
    visitorFiles: { count: listed.length, kinds, unlisted: unlisted.length },
    files: listed,
    unlisted,
  }
}

/** The code changes when the episode or the list a visitor would see changes. */
function openingCode(episode: string, files: string[]): string {
  return createHash("sha256").update([episode, ...files].join("\n")).digest("hex").slice(0, 10)
}

/** Read who can read each episode and, with `set`, change it in one commit. */
export async function episodeAudience(
  context: EpisodeDoorContext,
  refs: string[],
  input: EpisodeAudienceInput = {},
): Promise<EpisodeAudienceResult> {
  if (refs.length === 0) throw new EpisodeServiceError("invalid_ref", "name at least one episode")
  // Every reference answers before any episode changes.
  const byName = new Map<string, EpisodeIdentity>()
  for (const ref of refs) {
    const identity = await resolveDoorEpisode(context, ref)
    byName.set(identity.name, identity)
  }
  const identities = [...byName.values()]
  const dryRun = input.dryRun === true

  if (input.set === undefined) {
    return { dryRun, episodes: identities.map((identity) => withoutFiles(readingOf(context, identity))) }
  }

  // A birth reads null as the default. A change does not: it names an audience.
  const audience = parseNewEpisodeAudience(input.set ?? "null")
  const because = input.because?.trim()
  if (!because) throw new EpisodeServiceError("identity_required", "say why in because: it is kept in the commit")
  for (const identity of identities) {
    if (!hasEpisodeManifest(identity.dir)) throw new EpisodeServiceError("manifest_missing", missingManifestRemedy(identity.dir))
  }
  if (audience === "public" && identities.length > 1) {
    throw new EpisodeServiceError("invalid_audience", "open one episode at a time: each one shows its own files to everyone")
  }

  const gitRoot = context.gitRoot ?? (await chronicleGitRoot(context.chronicleRoot))
  return withChronicleLock(gitRoot, async () => {
    const readings = identities.map((identity) => readingOf(context, identity))
    if (audience === "public" && readings[0].audience !== "public") {
      const { episode, files, unlisted } = readings[0]
      const confirm = openingCode(episode, [...files, ...unlisted])
      const opening = { files, unlisted, confirm, next: `read the list, then repeat the call with confirm ${confirm}` }
      if (dryRun || input.confirm !== confirm) {
        return {
          dryRun,
          episodes: [{ ...withoutFiles(readings[0]), state: "confirm", before: readings[0].audience }],
          opening,
          landing: null,
        }
      }
    }
    if (!dryRun && input.land !== false) {
      const preflight = await preflightChronicle(gitRoot)
      if (!preflight.ok) throw new EpisodeServiceError(preflight.code!, preflight.message!)
    }

    const paths: string[] = []
    const episodes = readings.map((reading, index): EpisodeAudienceChange => {
      const after = { ...withoutFiles(reading), audience, readBy: EPISODE_AUDIENCE_READERS[audience], before: reading.audience }
      if (dryRun) return { ...after, state: reading.audience === audience ? "unchanged" : "would-set" }
      const { changed } = writeEpisodeAudience(reading.episode, audience, vessel(context))
      if (changed) paths.push(relative(gitRoot, join(identities[index].dir, "episode.yaml")))
      return { ...after, state: changed ? "set" : "unchanged" }
    })

    const landing =
      paths.length && input.land !== false
        ? await landPaths({ gitRoot, paths, subject: subjectOf(episodes.filter((one) => one.state === "set"), audience), body: because })
        : null
    return { dryRun, episodes, landing }
  })
}

function withoutFiles(reading: ReadingWithFiles): EpisodeAudienceReading {
  const { files: _files, unlisted: _unlisted, ...rest } = reading
  return rest
}

function subjectOf(episodes: EpisodeAudienceReading[], audience: NewEpisodeAudience): string {
  const names = episodes.map((one) => String(one.number ?? one.episode))
  const which = names.length === 1 ? `Episode ${names[0]}` : names.length <= 6 ? `Episodes ${names.join(", ")}` : `${names.length} episodes`
  return `${which}: read by ${EPISODE_AUDIENCE_READERS[audience]} (audience: ${audience})`
}
