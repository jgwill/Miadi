/**
 * Everything the browser reads, each through the library that already owns
 * it. The browser holds no chronicle rules of its own:
 *
 * - the catalog and the readings: `@miadi/inquiry-weave`
 * - a vessel's summary, files, file text, full-text search, the room rule and
 *   an episode's audience: `@miadi/episode-vessel`
 * - the doors a reference opens, and OSC 8 links: `@miadi/inquiry-weave`
 * - the five-stage proof: `@miadi/inquiry-weave` (git and the wheel, so only on demand)
 *
 * It shows a reader what the web room would show them (jgwill/Miadi#712): a
 * visitor sees no `community` episode and nothing under `captures/` or
 * `ceremonies/`; a reader the app lets write sees everything, as the room's
 * file reader allows them.
 */

import { spawn } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import {
  buildChronicleCatalog,
  episodeDoorStatus,
  readWebBases,
  resolveChronicleRef,
  resolveDoorContext,
  resolveForTerminal,
  resolveFoundationRefForTerminal,
  resolveWheelRefForTerminal,
  parseMiadiChronicleUri,
  type Destination,
  type EpisodeStatus,
  type ResolvableEpisode,
  type TextReference,
} from "@miadi/inquiry-weave"
import {
  DOCUMENT_EXTENSIONS,
  MEDIA_EXTENSIONS,
  TEXT_EXTENSIONS,
  isOutsideTheRoom,
  listEpisodeFiles,
  listEpisodes,
  readEpisodeSummary,
  readEpisodeText,
  resolveChronicleRoot,
  searchVessels,
  type EpisodeFile,
  type EpisodeSummary,
  type SearchResult,
} from "@miadi/episode-vessel"
import { renderUnicodeCompact } from "uqr"
import { ARTEFACT_REF_KINDS, artefactDoors } from "./holdings.js"
import { sortRows, toRow, type EpisodeRow } from "./model.js"
import type { MiadiApi } from "./api.js"
import type { EpisodeManifestEntry } from "@miadi/episodic-memory-schema"

export interface Chronicle {
  /** The folder it is read from, or the app's address when it is read from the app. */
  root: string
  rows: EpisodeRow[]
  /** Read from the Miadi app: no file of it is on this host. */
  remote?: boolean
}

/** A chronicle read from the app has the app's address as its root: nothing of it is read from this disk. */
export function isRemoteRoot(root: string): boolean {
  return /^https?:\/\//i.test(root)
}

const ON_THE_APP = "Its files are on the app's host, not this one: o opens its room there."

/**
 * The episodes this reader may see, from the Miadi app (`GET /api/chronicle/catalog`), for a host
 * that holds no chronicle (rispecs/events/02, S4). Its root is the app's address.
 */
export async function loadRemoteChronicle(api: MiadiApi): Promise<Chronicle> {
  const answer = await api.get<{ episodes?: Array<{ entry: EpisodeManifestEntry; audience?: string }> }>("/api/chronicle/catalog")
  const rows = (answer.episodes ?? []).map(({ entry, audience }) => toRow(entry, audience === "community" ? "community" : "public"))
  return { root: api.base, rows: sortRows(rows), remote: true }
}

/** The web bases a door is built on: the app the chronicle was read from is its public front. */
function basesFor(chronicle: Pick<Chronicle, "root" | "remote">) {
  const bases = readWebBases()
  return chronicle.remote ? { ...bases, public: chronicle.root } : bases
}

/** What this reader may see: decided by the app, most closed until it answers. */
export interface Access {
  /** The app named a reader (a person or the writer): community episodes show. */
  signedIn: boolean
  /** The app would record a write from this reader: the room's private folders show. */
  mayWrite: boolean
}

export const VISITOR: Access = { signedIn: false, mayWrite: false }

export async function loadChronicle(root: string): Promise<Chronicle> {
  const real = resolveChronicleRoot(root)
  const catalog = await buildChronicleCatalog(real)
  const audience = new Map<string, "public" | "community">()
  try {
    for (const episode of listEpisodes({ root: real })) audience.set(episode.episodePath, episode.audience === "community" ? "community" : "public")
  } catch {
    // An unreadable shelf leaves every episode public, as the catalog does.
  }
  return { root: real, rows: sortRows(catalog.episodes.map((entry) => toRow(entry, audience.get(entry.name)))) }
}

/** The rows this reader sees. */
export function visibleRows(rows: readonly EpisodeRow[], access: Access): EpisodeRow[] {
  return access.signedIn ? [...rows] : rows.filter((row) => row.audience !== "community")
}

/** The room rule for this reader: a path it may list, read and search. */
export function inRoom(access: Access): (relativePath: string) => boolean {
  return (relativePath) => access.mayWrite || !isOutsideTheRoom(relativePath)
}

export interface EpisodeDetail {
  summary: EpisodeSummary | null
  files: EpisodeFile[]
  error?: string
}

export function loadDetail(root: string, name: string, access: Access): EpisodeDetail {
  if (isRemoteRoot(root)) return { summary: null, files: [], error: ON_THE_APP }
  try {
    const allowed = inRoom(access)
    return { summary: readEpisodeSummary(name, { root }), files: listEpisodeFiles(name, { root, include: (file) => allowed(file) }) }
  } catch (error) {
    return { summary: null, files: [], error: (error as Error).message }
  }
}

export function loadText(root: string, name: string, file: string, access: Access): { content: string } | { error: string } {
  if (isRemoteRoot(root)) return { error: ON_THE_APP }
  if (!inRoom(access)(file)) return { error: `${file} is outside the room: it opens for a reader the app lets write there.` }
  try {
    return { content: readEpisodeText(name, file, { root }).content }
  } catch (error) {
    return { error: (error as Error).message }
  }
}

/**
 * Up to 1000 hits over the episodes this reader sees, newest episode first,
 * file and line order kept inside each episode.
 */
export async function search(
  root: string,
  query: string,
  rows: readonly EpisodeRow[],
  access: Access,
  signal?: AbortSignal,
): Promise<SearchResult> {
  if (isRemoteRoot(root)) throw new Error("Full-text search reads the files on the app's host; from here, the title filter searches.")
  const visible = visibleRows(rows, access)
  const result = await searchVessels(query, {
    root,
    limit: 1000,
    order: "newest-first",
    episodes: visible.map((row) => row.name),
    include: inRoom(access),
    signal,
  })
  const rank = new Map(visible.map((row, index) => [row.name, index]))
  const order = (name: string) => rank.get(name) ?? Number.MAX_SAFE_INTEGER
  const hits = result.hits
    .map((hit, index) => ({ hit, index }))
    .sort((a, b) => order(a.hit.episodePath) - order(b.hit.episodePath) || a.index - b.index)
    .map(({ hit }) => hit)
  return { ...result, hits }
}

const resolvable = (rows: readonly EpisodeRow[]): ResolvableEpisode[] =>
  rows.map((row) => ({ name: row.name, number: row.number, slug: row.slug, date: row.date, title: row.title }))

/** The episode a chronicle reference names among `rows`, or null when it names none or several. */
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
  const result = await resolveForTerminal(`miadi-chronicle:${name}`, resolvable(chronicle.rows), chronicle.remote ? "" : chronicle.root, {
    bases: basesFor(chronicle),
  })
  // The vessel door is a folder on this disk: a chronicle read from the app has none here.
  const own = (result?.destinations ?? []).filter((door) => !(chronicle.remote && door.kind === "vessel"))
  const doors = own.map((door): Destination => {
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
 * The doors of a reference found in a file. A ceremony or circle opens its
 * pages only, which ask for the reader's seat: the wheel's record answers
 * anyone, so it is never offered here (D9; jgwill/Miadi#706 security review, F6).
 */
export async function referenceDoors(chronicle: Chronicle, ref: TextReference, rows: readonly EpisodeRow[]): Promise<Doors> {
  if (ref.kind === "chronicle") {
    const result = await resolveForTerminal(ref.uri, resolvable(rows), chronicle.remote ? "" : chronicle.root, { bases: basesFor(chronicle) })
    return { title: ref.uri, doors: (result?.destinations ?? []).filter((door) => !(chronicle.remote && door.kind === "vessel")) }
  }
  // A foundation packet is public grounding: its page on each front, and its
  // file when MIADI_FOUNDATIONS_ROOT holds it (jgwill/Miadi#713).
  if (ref.kind === "foundation") {
    const result = await resolveFoundationRefForTerminal(ref.uri, { bases: readWebBases() })
    return { title: ref.uri, doors: result?.destinations ?? [] }
  }
  // What an episode holds opens through the app's open door (jgwill/Miadi#769).
  if (ARTEFACT_REF_KINDS.has(ref.kind)) return artefactDoors(ref.uri)
  return wheelDoors(ref.kind === "circle" ? "circle" : "ceremony", ref.uri)
}

/** The pages of a ceremony or circle, by its `miadi-ceremony:` / `miadi-circle:` address or its id. */
export async function wheelDoors(kind: "ceremony" | "circle", idOrUri: string): Promise<Doors> {
  const uri = /^miadi-(ceremony|circle):/i.test(idOrUri) ? idOrUri : `miadi-${kind}:${idOrUri}`
  const result = await resolveWheelRefForTerminal(uri, { bases: readWebBases() })
  return {
    title: uri,
    doors: (result?.destinations ?? []).filter((door) => door.kind === "room"),
    note: `A ${kind} is private until its page sees your seat. Only its pages are offered here.`,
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
  if (isRemoteRoot(root)) throw new Error("The five-stage proof reads git on the app's host; from here, o opens the episode's room, which shows it.")
  const context = resolveDoorContext({ chronicleRoot: root })
  return episodeDoorStatus(context, name)
}

/** Keys an opener never inherits: tokens and secrets, and whatever `--env` loaded. */
const SECRET_NAME = /TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|API_KEY|PRIVATE_KEY/i

function openerEnv(withheld: readonly string[]): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (SECRET_NAME.test(key) || withheld.includes(key)) continue
    env[key] = value
  }
  return env
}

const OPENABLE_FILE = new Set([...TEXT_EXTENSIONS, ...DOCUMENT_EXTENSIONS, ...MEDIA_EXTENSIONS])

/**
 * Why a door may not be handed to the system opener, or null when it may: an
 * http(s) page, or a `file:` path inside the chronicle that is a folder or a
 * text, document or media file. Anything else (another scheme, a path outside,
 * a script, a `.desktop` entry) stays text to copy
 * (jgwill/Miadi#706 security review, F4).
 */
export function refuseToOpen(url: string, root: string): string | null {
  if (/[\u0000- \u007f-\u009f]/.test(url)) return "the address holds a control character or a space"
  if (/^https?:\/\//i.test(url)) return null
  if (!/^file:\/\//i.test(url)) return "only web pages and files inside the chronicle open from here"
  let file: string
  try {
    file = decodeURIComponent(new URL(url).pathname)
  } catch {
    return "the file address does not parse"
  }
  let real: string
  try {
    real = fs.realpathSync(file)
  } catch {
    return "that file is not on this machine"
  }
  const chronicle = fs.realpathSync(root)
  if (real !== chronicle && !real.startsWith(`${chronicle}${path.sep}`)) return "that file is outside the chronicle"
  const stat = fs.statSync(real)
  if (stat.isDirectory()) return null
  if (!stat.isFile() || !OPENABLE_FILE.has(path.extname(real).toLowerCase())) return "only text, documents and media open from here"
  return null
}

/**
 * Hand a door to the system opener. Returns the command used, or the reason it
 * was not opened. The opener never inherits a token.
 */
export function openUrl(url: string, root: string, withheld: readonly string[] = []): { opened: string } | { refused: string } {
  const reason = refuseToOpen(url, root)
  if (reason) return { refused: reason }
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
    const child = spawn(command, args, { detached: true, stdio: "ignore", env: openerEnv(withheld) })
    child.on("error", () => {})
    child.unref()
    return { opened: command }
  }
  return { refused: "no opener here (xdg-open, termux-open-url or open)" }
}
