/**
 * Everything the browser reads, each through the library that already owns
 * it. The browser holds no chronicle rules of its own:
 *
 * - the catalog and the readings: `@miadi/inquiry-weave`
 * - a vessel's summary, files, file text and full-text search: `@miadi/episode-vessel`
 * - the doors a reference opens, and OSC 8 links: `@miadi/inquiry-weave`
 * - the five-stage proof: `@miadi/inquiry-weave` (git and the wheel, so only on demand)
 */

import { spawn } from "node:child_process"
import fs from "node:fs"
import {
  buildChronicleCatalog,
  episodeDoorStatus,
  readWebBases,
  resolveChronicleRef,
  resolveDoorContext,
  resolveForTerminal,
  resolveWheelRefForTerminal,
  parseMiadiChronicleUri,
  type Destination,
  type EpisodeStatus,
  type ResolvableEpisode,
  type TextReference,
} from "@miadi/inquiry-weave"
import {
  listEpisodeFiles,
  readEpisodeSummary,
  readEpisodeText,
  resolveChronicleRoot,
  searchVessels,
  type EpisodeFile,
  type EpisodeSummary,
  type SearchResult,
} from "@miadi/episode-vessel"
import { renderUnicodeCompact } from "uqr"
import { sortRows, toRow, type EpisodeRow } from "./model.js"

export interface Chronicle {
  root: string
  rows: EpisodeRow[]
}

export async function loadChronicle(root: string): Promise<Chronicle> {
  const real = resolveChronicleRoot(root)
  const catalog = await buildChronicleCatalog(real)
  return { root: real, rows: sortRows(catalog.episodes.map(toRow)) }
}

export interface EpisodeDetail {
  summary: EpisodeSummary | null
  files: EpisodeFile[]
  error?: string
}

export function loadDetail(root: string, name: string): EpisodeDetail {
  try {
    return { summary: readEpisodeSummary(name, { root }), files: listEpisodeFiles(name, { root }) }
  } catch (error) {
    return { summary: null, files: [], error: (error as Error).message }
  }
}

export function loadText(root: string, name: string, file: string): { content: string } | { error: string } {
  try {
    return { content: readEpisodeText(name, file, { root }).content }
  } catch (error) {
    return { error: (error as Error).message }
  }
}

/** Up to 1000 hits, newest episode first, file and line order kept inside each episode. */
export async function search(root: string, query: string, rows: readonly EpisodeRow[] = []): Promise<SearchResult> {
  const result = await searchVessels(query, { root, limit: 1000 })
  const rank = new Map(rows.map((row, index) => [row.name, index]))
  const order = (name: string) => rank.get(name) ?? Number.MAX_SAFE_INTEGER
  const hits = result.hits
    .map((hit, index) => ({ hit, index }))
    .sort((a, b) => order(a.hit.episodePath) - order(b.hit.episodePath) || a.index - b.index)
    .map(({ hit }) => hit)
  return { ...result, hits }
}

const resolvable = (rows: readonly EpisodeRow[]): ResolvableEpisode[] =>
  rows.map((row) => ({ name: row.name, number: row.number, slug: row.slug, date: row.date, title: row.title }))

/** The episode a chronicle reference names, or null when it names none or several. */
export function episodeOfReference(rows: readonly EpisodeRow[], uri: string): string | null {
  const parsed = parseMiadiChronicleUri(uri)
  if (!parsed) return null
  const resolution = resolveChronicleRef(parsed, resolvable(rows))
  return resolution.target.name ?? null
}

export interface Doors {
  title: string
  doors: Destination[]
  note?: string
}

/**
 * The doors of an episode, or of a file inside it. The room addresses an open
 * file as `?file=<path>` (app/chronicle/components/EpisodeFiles.tsx), and the
 * vessel door becomes the file itself. The wheel doors stay the episode's.
 */
export async function episodeDoors(chronicle: Chronicle, name: string, file?: string): Promise<Doors> {
  const result = await resolveForTerminal(`miadi-chronicle:${name}`, resolvable(chronicle.rows), chronicle.root, {
    bases: readWebBases(),
  })
  const doors = (result?.destinations ?? []).map((door): Destination => {
    if (!file) return door
    if (door.kind === "room") return { ...door, url: `${door.url}${door.url.includes("?") ? "&" : "?"}file=${encodeURIComponent(file)}` }
    if (door.kind === "vessel") return { ...door, url: `${door.url}/${file.split("/").map(encodeURIComponent).join("/")}` }
    return door
  })
  const row = chronicle.rows.find((candidate) => candidate.name === name)
  const label = row?.number !== undefined ? `ep ${row.number}` : name
  return { title: file ? `${label} · ${file}` : `${label} · ${row?.title ?? name}`, doors }
}

/**
 * The doors of a reference found in a file. A ceremony or circle shows its
 * URLs only (D9): the page it opens asks the reader for their seat, and
 * nothing the wheel holds about it is read here.
 */
export async function referenceDoors(chronicle: Chronicle, ref: TextReference): Promise<Doors> {
  if (ref.kind === "chronicle") {
    const result = await resolveForTerminal(ref.uri, resolvable(chronicle.rows), chronicle.root, { bases: readWebBases() })
    return { title: ref.uri, doors: result?.destinations ?? [] }
  }
  const result = await resolveWheelRefForTerminal(ref.uri, { bases: readWebBases() })
  return {
    title: ref.uri,
    doors: result?.destinations ?? [],
    note: `A ${ref.kind} is private until its page sees your seat. Only its addresses are shown here.`,
  }
}

/** The door a phone can open: the tailnet room, then the public one, then the first. */
export function phoneDoor(doors: readonly Destination[]): Destination | undefined {
  return (
    doors.find((door) => door.kind === "room" && door.base === "internal") ??
    doors.find((door) => door.kind === "room" && door.base === "public") ??
    doors.find((door) => /^https?:/.test(door.url) && !/127\.0\.0\.1|localhost/.test(door.url)) ??
    doors[0]
  )
}

export function qrLines(url: string, invert = false): string[] {
  return renderUnicodeCompact(url, { border: 1, invert }).split("\n")
}

export async function proof(root: string, name: string): Promise<EpisodeStatus> {
  const context = resolveDoorContext({ chronicleRoot: root })
  return episodeDoorStatus(context, name)
}

/** Hand a URL to the system opener. Returns the command used, or null when none exists. */
export function openUrl(url: string): string | null {
  const candidates: Array<[string, string[]]> =
    process.platform === "darwin"
      ? [["open", [url]]]
      : [
          ["termux-open-url", [url]],
          ["xdg-open", [url]],
        ]
  for (const [command, args] of candidates) {
    const onPath = (process.env.PATH ?? "").split(":").some((dir) => dir && fs.existsSync(`${dir}/${command}`))
    if (!onPath) continue
    const child = spawn(command, args, { detached: true, stdio: "ignore" })
    child.on("error", () => {})
    child.unref()
    return command
  }
  return null
}
