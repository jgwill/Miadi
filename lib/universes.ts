/**
 * The universes of this host, and what of each one a reader may open
 * (jgwill/Miadi#1264, `rispecs/several-universes/SPEC.md`).
 *
 * The factory is where the universes meet: one site, one sign-in. It opens none
 * of them. Who may read in a universe is said by that universe (`readers`), so
 * nothing here takes a role: an administrator of the factory is a reader like
 * any other (V5). A place in a universe `for its members` cannot be given yet
 * (step A5), so such a universe opens to nobody, and only what its owner marked
 * `public` is read.
 *
 * "It does not exist" and "it is not open to you" are the same answer, null,
 * and the page and the doors say the same words for it (V3).
 *
 * The Miadi Chronicle keeps its own pages and its own reading
 * (`lib/chronicle-audience.ts`): here it is a universe one goes to, and its
 * episodes are never listed or read by this file. Nothing is kept from one
 * request to the next, so nothing read for one universe is ever served for
 * another. No memory store is asked: a universe has none of its own yet (A4).
 */

import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { chapterTitleFromText, findUniverse, observeEpisodeSegments } from "@miadi/episodic-memory-schema"
import { hostUniverses, isMiadiChronicle, type HostUniverses, type HostedSeries, type HostedUniverse } from "@miadi/inquiry-weave"
import { isOutsideTheRoom, listEpisodes, parseEpisodeManifest, resolveEpisodeFile, type EpisodeSummary } from "@miadi/episode-vessel"
import type { ArtefactInfo } from "@miadi/reference-ui"
import { resolveChronicleRef, universePageRoute, type ParsedChronicleUri, type ParsedUniverseUri } from "@miadi/inquiry-weave/references"

/** What is known of who reads. Their role in the factory is left out on purpose. */
export interface UniverseReader {
  signedIn: boolean
}

export interface UniverseEpisode {
  /** Its folder, which is also its key. */
  name: string
  number: number
  title: string
  date: string
  goal: string
  audience: "public" | "community"
}

export interface OpenSeries {
  series: HostedSeries
  /** Newest first, only what this reader may open. Empty for the Miadi Chronicle, which has its own shelf. */
  episodes: UniverseEpisode[]
  isChronicle: boolean
}

export interface OpenUniverse {
  universe: HostedUniverse
  series: OpenSeries[]
  /** Reads what the universe keeps for its readers, and not only what is public. */
  reads: boolean
}

/** May this reader read what is marked for the readers of this universe? (V4) */
export function readsUniverse(universe: Pick<HostedUniverse, "readers">, reader: UniverseReader): boolean {
  return universe.readers === "signed-in" && reader.signedIn
}

/** Who reads an episode marked `community`, in words a page can say. */
export function readersOf(universe: Pick<HostedUniverse, "readers">): string {
  return universe.readers === "signed-in" ? "everyone signed in" : "the people with a place in it"
}

/**
 * `public` only when the manifest says so. The Chronicle's own rule is the other
 * way round, for its oldest episodes. In a universe of somebody else, an episode
 * that says nothing, or something misspelt, stays with its readers.
 */
function audienceIn(folder: string, name: string): "public" | "community" {
  try {
    const said = parseEpisodeManifest(readFileSync(join(folder, name, "episode.yaml"), "utf8")).audience
    return String(said ?? "").trim().toLowerCase() === "public" ? "public" : "community"
  } catch {
    return "community"
  }
}

function episodesOf(series: HostedSeries, reads: boolean): UniverseEpisode[] {
  let found: EpisodeSummary[]
  try {
    found = listEpisodes({ root: series.folder })
  } catch {
    return [] // The folder is not made yet: a series with nothing in it.
  }
  return found
    .map((one) => ({ name: one.episodePath, number: one.number, title: one.title, date: one.date, goal: one.goal, audience: audienceIn(series.folder, one.episodePath) }))
    .filter((one) => reads || one.audience === "public")
}

function openTo(universe: HostedUniverse, reader: UniverseReader): OpenUniverse | null {
  const reads = readsUniverse(universe, reader)
  const series = universe.series.map((one): OpenSeries => {
    const isChronicle = isMiadiChronicle({ universe, series: one.id })
    return { series: one, isChronicle, episodes: isChronicle ? [] : episodesOf(one, reads) }
  })
  // The Chronicle's shelf opens to everyone and says itself what a visitor may see.
  if (!reads && !series.some((one) => one.isChronicle || one.episodes.length > 0)) return null
  // A reader who has no place learns of a series only by what is public in it.
  return { universe, reads, series: reads ? series : series.filter((one) => one.isChronicle || one.episodes.length > 0) }
}

/** The universes this reader may open something in, the first one first. */
export function universesOpenTo(reader: UniverseReader, host: HostUniverses = hostUniverses()): OpenUniverse[] {
  return host.universes.map((universe) => openTo(universe, reader)).filter((one): one is OpenUniverse => one !== null)
}

/** One universe, by its name, a name it had, or its id. Null when it is not there or not open: never say which. */
export function openUniverse(word: string, reader: UniverseReader, host: HostUniverses = hostUniverses()): OpenUniverse | null {
  const universe = findUniverse(host.universes, word)
  return universe ? openTo(universe, reader) : null
}

export type UniverseTarget =
  | { at: "universe"; open: OpenUniverse }
  | { at: "series"; open: OpenUniverse; series: OpenSeries }
  | { at: "chronicle"; open: OpenUniverse; episode: ParsedChronicleUri }
  | { at: "episode"; open: OpenUniverse; series: OpenSeries; episode: UniverseEpisode; segment?: string }

/** Where an address leads for this reader, or null. The short form is the first series (V9, V10). */
export function universeTarget(parsed: ParsedUniverseUri, reader: UniverseReader, host: HostUniverses = hostUniverses()): UniverseTarget | null {
  const open = openUniverse(parsed.universe, reader, host)
  if (!open) return null
  if (!parsed.series && !parsed.episode) return { at: "universe", open }
  const id = parsed.series ?? open.universe.series[0]!.id
  const series = open.series.find((one) => one.series.id === id)
  if (!series) return null
  if (!parsed.episode) return { at: "series", open, series }
  if (series.isChronicle) return { at: "chronicle", open, episode: parsed.episode }
  const target = resolveChronicleRef(parsed.episode, series.episodes).target
  const episode = target.resolved ? series.episodes.find((one) => one.name === target.name) : undefined
  return episode ? { at: "episode", open, series, episode, ...(parsed.episode.episodeSegment ? { segment: parsed.episode.episodeSegment } : {}) } : null
}

/**
 * The parts of the address the factory shows and stores: the present name, and
 * the series from the day the universe has two (V10).
 */
export function addressParts(universe: HostedUniverse, series?: HostedSeries, episode?: Pick<UniverseEpisode, "number">) {
  return {
    universe: universe.name,
    ...(series && (!episode || universe.series.length > 1) ? { series: series.id } : {}),
    ...(episode ? { episodePath: String(episode.number) } : {}),
  }
}

/** Where a target opens on this site, a chapter and a passage included. */
export function routeOfTarget(target: UniverseTarget, fragment?: string): string {
  const segment = target.at === "episode" ? target.segment : undefined
  // A passage of a text carries the text's own name, since a page holds several (`textsOf`).
  const hash = fragment ? `#${target.at === "episode" ? `${segment ?? "script"}-` : ""}${encodeURI(fragment)}` : segment ? `#${segment}` : ""
  switch (target.at) {
    case "universe":
      return universePageRoute(addressParts(target.open.universe)) + hash
    case "series":
      return universePageRoute(addressParts(target.open.universe, target.series.series)) + hash
    case "episode":
      return universePageRoute(addressParts(target.open.universe, target.series.series, target.episode)) + hash
    case "chronicle":
      // The Chronicle's own door reads the rest as it always has.
      return `/api/chronicle/open?uri=${encodeURIComponent(target.episode.canonical)}`
  }
}

/** An episode of the Miadi Chronicle a reader may see. `route` is its room, absent when the address names a thing in it, which the Chronicle's door finds. */
export interface ChronicleEpisode {
  name: string
  number?: number
  title?: string
  route?: string
}

/** The episode of the Miadi Chronicle an address names, among the entries this reader may see. */
export function chronicleTarget(episode: ParsedChronicleUri, entries: Parameters<typeof resolveChronicleRef>[1]): ChronicleEpisode | null {
  const { target } = resolveChronicleRef(episode, entries)
  return target.resolved && target.name ? { name: target.name, number: target.number, title: target.title, ...(episode.artifact ? {} : { route: target.route }) } : null
}

/** What a chip or the resolve door may say of an address. `chronicle` finds an episode of the Miadi Chronicle among those this reader may see. */
export async function universeInfoOf(
  parsed: ParsedUniverseUri,
  reader: UniverseReader,
  chronicle: (episode: ParsedChronicleUri) => Promise<ChronicleEpisode | null>,
  host: HostUniverses = hostUniverses(),
): Promise<ArtefactInfo> {
  const nothing: ArtefactInfo = { kind: "universe", id: parsed.id, exists: false }
  const target = universeTarget(parsed, reader, host)
  if (!target) return nothing
  const universe = target.open.universe.title
  const found = { kind: "universe" as const, id: parsed.id, exists: true, universe, route: routeOfTarget(target, parsed.fragment) }
  if (target.at === "universe") return { ...found, title: universe }
  if (target.at === "series") return { ...found, title: target.series.series.title }
  // A chapter's address says which chapter: two chips of one episode would read the same without it.
  if (target.at === "episode") return { ...found, title: target.segment ? `${target.episode.title}, ${target.segment}` : target.episode.title, episode: { name: target.episode.name, number: target.episode.number } }
  const episode = await chronicle(target.episode)
  return episode ? { ...found, ...(episode.route ? { route: episode.route } : {}), ...(episode.title ? { title: episode.title } : {}), episode: { name: episode.name, ...(episode.number !== undefined ? { number: episode.number } : {}) } } : nothing
}

export interface EpisodeText {
  /** `script`, or the chapter's id: what an address names (`…/12/chapter-02`). */
  id: string
  title: string
  markdown: string
}

/** The texts of an episode, its script then its chapters, as the Chronicle's room orders them. */
export function textsOf(series: HostedSeries, episode: Pick<UniverseEpisode, "name" | "title">): EpisodeText[] {
  const read = (file: string): string | undefined => {
    try {
      return isOutsideTheRoom(file) ? undefined : readFileSync(resolveEpisodeFile(episode.name, file, { root: series.folder }).path, "utf8")
    } catch {
      return undefined
    }
  }
  const files = readdirSync(join(series.folder, episode.name), { withFileTypes: true }).filter((one) => one.isFile()).map((one) => one.name)
  const { mains, segments } = observeEpisodeSegments(files)
  const texts: EpisodeText[] = []
  const script = mains.script ? read(mains.script) : undefined
  if (script) texts.push({ id: "script", title: episode.title, markdown: script })
  // `chapter-02`, as an address says it, or the whole name when two carry one number.
  const shortOf = (id: string) => /^(?:chapter|interlude|part)-0*\d+/.exec(id)?.[0] ?? id
  for (const segment of segments) {
    const markdown = segment.roles.script ? read(segment.roles.script) : undefined
    if (markdown) texts.push({ id: segments.filter((one) => shortOf(one.id) === shortOf(segment.id)).length === 1 ? shortOf(segment.id) : segment.id, title: chapterTitleFromText(markdown) ?? segment.title ?? segment.id, markdown })
  }
  return texts
}
