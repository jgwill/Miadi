/**
 * The drawings a ceremony holds, beside its episode's (rispecs/ceremony-drawings/SPEC.md, jgwill/Miadi#1197).
 *
 *   <episode>/ceremonies/<ceremony id>/diagrams/<name>.<kind>.json          a drawing
 *                                               <name>.<kind>.marks.json    its marks (lib/drawing-marks.ts)
 *                                               <name>.<kind>.origin.json   where a copied one came from
 *
 * They are read by whoever reads the ceremony, signed in, whatever the episode's audience is: every route and
 * the page pass `ceremonyDrawingsDoor` or `mayReadDrawings` first. The companion's seat keeps the same record
 * and the same rules on the host (jgwill/miadi-orchestration-kit, `companion-drawings.mjs`).
 * Server-only.
 */

import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { NextResponse } from "next/server"
import { episodeOf } from "@medicine-wheel/client"
import { marksWaitingOn } from "@miadi/stateloom-protocol"
import { readRootCeremony } from "@miadi/companion-ui/node"
import { personaLabel, type CompanionStep } from "@miadi/companion-ui/thread"
import { resolveEpisodeDir } from "@miadi/episode-vessel"
import { companionStateDir, readCompanionPresence, type CompanionPresence } from "@/app/chronicle/lib/companionPresence"
import { CEREMONY_DRAWING_FILE, episodeDiagramsDir, marksFileOf, readDrawingsIn, type EpisodeDrawing, type EpisodeSystem } from "@/app/chronicle/lib/drawings"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { canReadCeremony } from "@/lib/ceremony-access"
import { exchangeOf } from "@/lib/ceremony-exchange"
import { requireIdentity, type Identity } from "@/lib/identity"
import { episodeFolderOf, parseEpisodeDrawingAddress } from "@/lib/weaverbird/episode-drawing"
import { wheel } from "@/lib/wheel"

const ORIGIN_SCHEMA = "miadi.drawing-origin.v1"
const MAX_BYTES = 1_500_000
const CEREMONY_ID = /^[a-z0-9][a-z0-9:._-]*$/i
const CONVERSATION = /^(\d{10})-([a-z][a-z0-9-]*)$/
const NO_STORE = { "cache-control": "no-store" }

export type Ceremony = NonNullable<Awaited<ReturnType<ReturnType<typeof wheel>["ceremonies"]["get"]>>>

export interface CeremonyHome {
  ceremony: string
  /** The episode's folder name, and its number when the ceremony or the folder says it. */
  episode: string
  number?: number
  episodeDir: string
  /** `<episode>/ceremonies/<id>/diagrams`, which may not exist yet. */
  dir: string
  /** The episode's root ceremony, whose companion is the episode's own seat. */
  root: boolean
}

export interface DrawingOrigin {
  /** What the page says and links: never a path of the host. */
  label: string
  href?: string
  copiedAt: string
  copiedBy: string
  /** The source read again and compared with what was copied. */
  since: "same" | "changed" | "unreachable"
}

export type CeremonyDrawing = EpisodeDrawing & { origin?: DrawingOrigin }

/** The companion that answers here, and whether its seat listens. Null when none is open in the ceremony. */
export type CeremonySeat = { name: string; state: CompanionPresence } | null

export interface CeremonyWalk {
  id: string
  at: string
  text: string
  steps: CompanionStep[]
  mark?: { id: string; doc: string }
}

export interface CeremonyDrawingsView {
  ceremony: string
  episode: { path: string; number?: number } | null
  drawings: CeremonyDrawing[]
  systems: EpisodeSystem[]
  companion: CeremonySeat
  walks: CeremonyWalk[]
  /** The ceremony is closed: its drawings stay as they are, unmarked and unadded to. */
  closed: boolean
  /** May this reader mark a drawing and bring one in. */
  mayWrite: boolean
  /** Changes when a drawing, a mark or an answer does: what an open page asks for before it reads again. */
  version: string
}

export const drawingsHref = (ceremony: string, file?: string) => `/ceremony/${encodeURIComponent(ceremony)}/drawings${file ? `?diagram=${encodeURIComponent(file)}` : ""}`

/** Where a ceremony's drawings are kept. Null when it is held outside any episode, or its episode is not on this host. */
export function ceremonyHome(ceremony: Ceremony): CeremonyHome | null {
  const bound = episodeOf(ceremony)
  if (!bound?.episode_path || !CEREMONY_ID.test(ceremony.id)) return null
  try {
    const episodeDir = resolveEpisodeDir(bound.episode_path, { root: chronicleRoot() }).dir
    const number = bound.episode_number ?? Number(/-episode-(\d+)-/.exec(bound.episode_path)?.[1] ?? NaN)
    return {
      ceremony: ceremony.id,
      episode: path.basename(episodeDir),
      ...(Number.isFinite(number) ? { number } : {}),
      episodeDir,
      dir: path.join(episodeDir, "ceremonies", ceremony.id, "diagrams"),
      root: readRootCeremony(episodeDir)?.id === ceremony.id,
    }
  } catch {
    return null
  }
}

/** The one rule of reading, for the page and the routes: who reads the ceremony, the agent's view included. */
export const mayReadDrawings = (identity: Identity, ceremony: Ceremony) => canReadCeremony(identity, ceremony, { agentView: true })

export type Door = { response: NextResponse } | { response?: undefined; identity: Identity; ceremony: Ceremony; home: CeremonyHome | null }

/** 401 for a visitor, 404 for no ceremony, 403 for a person who does not read it. */
export async function ceremonyDrawingsDoor(request: Request, id: string): Promise<Door> {
  const gate = await requireIdentity(request)
  if (gate.response) return { response: gate.response }
  const refuse = (status: number, error: string) => ({ response: NextResponse.json({ error }, { status, headers: NO_STORE }) })
  const ceremony = await wheel().ceremonies.get(id)
  if (!ceremony) return refuse(404, `No ceremony ${id}`)
  if (!(await mayReadDrawings(gate.identity, ceremony))) return refuse(403, "This ceremony's circle is not open to you")
  return { identity: gate.identity, ceremony, home: ceremonyHome(ceremony) }
}

/** A closed ceremony keeps its drawings and takes no new voice; the root one stays open as long as its episode. */
export async function isClosed(home: CeremonyHome): Promise<boolean> {
  return !home.root && (await wheel().ceremonies.list({ closes: home.ceremony, limit: 1 })).items.length > 0
}

const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex")
const originFileOf = (file: string) => file.replace(/\.json$/i, ".origin.json")

function readRegular(file: string): Buffer {
  const stat = fs.lstatSync(file)
  if (!stat.isFile()) throw new Error("not a file")
  if (stat.size > MAX_BYTES) throw new Error("larger than 1.5 MB")
  return fs.readFileSync(file)
}

/** A folder that is a link is not the ceremony's own. */
function ownFolder(dir: string): boolean {
  try {
    return fs.lstatSync(dir).isDirectory()
  } catch {
    return false
  }
}

function originOf(home: CeremonyHome, file: string): DrawingOrigin | undefined {
  let record: Record<string, unknown>
  try {
    record = JSON.parse(readRegular(path.join(/*turbopackIgnore: true*/ home.dir, originFileOf(file))).toString("utf8")) as Record<string, unknown>
  } catch {
    return undefined
  }
  if (record.schema !== ORIGIN_SCHEMA || typeof record.source !== "string") return undefined
  const by = (record.copied_by as { name?: unknown } | null)?.name
  const held = { copiedAt: typeof record.copied_at === "string" ? record.copied_at : "", copiedBy: typeof by === "string" ? by : "" }
  const since = (source: string | null): DrawingOrigin["since"] => {
    if (!source) return "unreachable"
    try {
      return digest(readRegular(source)) === record.sha256 ? "same" : "changed"
    } catch {
      return "unreachable"
    }
  }
  const address = parseEpisodeDrawingAddress(record.source)
  if (address.ok) {
    const { episode, file: name } = address.value
    const found = episodeFolderOf(episode)
    const dir = found ? episodeDiagramsDir(found.folder) : null
    return {
      label: `Episode ${found?.number ?? episode}, ${name}`,
      ...(found ? { href: `/chronicle/${encodeURIComponent(found.folder)}?diagram=${encodeURIComponent(name)}` } : {}),
      ...held,
      since: since(dir ? path.join(/*turbopackIgnore: true*/ dir, name) : null),
    }
  }
  // A file of the host: its name is said, its folder is not.
  const file_ = /^file:(\/.+)$/.exec(record.source)?.[1] ?? null
  return { label: file_ ? `a file, ${path.basename(file_)}` : "a source this page cannot read", ...held, since: since(file_) }
}

interface Conversation { path: string; companion: string }

/** The conversations open in the ceremony, oldest first: `companion/<yyMMddHHmm>-<companion>/` with no `closed_at`. */
function openConversations(home: CeremonyHome): Conversation[] {
  const base = path.join(home.episodeDir, "ceremonies", home.ceremony, "companion")
  let names: string[]
  try {
    names = fs.readdirSync(/*turbopackIgnore: true*/ base).filter((name) => CONVERSATION.test(name)).sort()
  } catch {
    return []
  }
  return names.flatMap((name) => {
    try {
      const record = JSON.parse(fs.readFileSync(path.join(/*turbopackIgnore: true*/ base, name, "conversation.json"), "utf8")) as Record<string, unknown>
      return record.closed_at ? [] : [{ path: name, companion: CONVERSATION.exec(name)![2]! }]
    } catch {
      return []
    }
  })
}

/** The seat that answers a mark here: the episode's own for its root ceremony, else a conversation's, a listening one first. */
export function seatOf(home: CeremonyHome): CeremonySeat {
  const dir = companionStateDir()
  if (home.root) return { name: "Mia", state: readCompanionPresence(dir, home.episode) }
  const seats = openConversations(home).map((one) => ({ name: personaLabel(one.companion), state: readCompanionPresence(dir, `${home.ceremony}.${one.path}`) }))
  return seats.find((seat) => seat.state !== "away") ?? seats[0] ?? null
}

/** The files whose change an open page shows: the drawings with their marks and origins, and the exchange with the companion. */
function versionOf(home: CeremonyHome): string {
  const hash = createHash("sha256")
  const add = (dir: string, keep: RegExp, depth: number) => {
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(/*turbopackIgnore: true*/ dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
    } catch {
      return
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (depth > 0) add(path.join(dir, entry.name), keep, depth - 1)
      } else if (keep.test(entry.name)) {
        try {
          const stat = fs.statSync(path.join(/*turbopackIgnore: true*/ dir, entry.name))
          hash.update(`${entry.name}:${stat.size}:${stat.mtimeMs};`)
        } catch {
          // Gone between the two looks: the next one says so.
        }
      }
    }
  }
  add(home.dir, /\.json$/, 0)
  add(path.join(home.episodeDir, "ceremonies", home.ceremony, "companion"), /^p\d+\.jsonl$/, 1)
  return hash.digest("hex").slice(0, 16)
}

/** A copy keeps the name written inside it, so two that share one say their file too. */
function readDrawings(home: CeremonyHome) {
  const held = (ownFolder(home.dir) && readDrawingsIn(home.dir, CEREMONY_DRAWING_FILE)) || { drawings: [], systems: [] }
  const shared = new Set(held.drawings.map((d) => d.name).filter((name, i, all) => all.indexOf(name) !== i))
  const stem = (file: string) => file.replace(/\.[a-z]+\.json$/i, "")
  return {
    ...held,
    // By the name without its ending, so `river` comes before its copy `river-2`.
    drawings: held.drawings.map((d) => (shared.has(d.name) ? { ...d, name: `${d.name} (${stem(d.file)})` } : d)).sort((a, b) => stem(a.file).localeCompare(stem(b.file)) || a.file.localeCompare(b.file)),
  }
}

/**
 * What a reader of the ceremony is given. `writes`: may they write in the factory; the folders of the host are
 * named to them alone, since the companion finds a drawing they speak about by its path.
 */
export async function readCeremonyDrawings(ceremony: Ceremony, home: CeremonyHome | null, writes: boolean): Promise<CeremonyDrawingsView> {
  if (!home) return { ceremony: ceremony.id, episode: null, drawings: [], systems: [], companion: null, walks: [], closed: false, mayWrite: false, version: "" }
  const version = versionOf(home)
  const { drawings, systems } = readDrawings(home)
  const walks = (exchangeOf(ceremony)?.exchange.replies ?? []).flatMap((r) => (r.steps?.length ? [{ id: r.id, at: r.at, text: r.text, steps: r.steps, ...(r.mark ? { mark: r.mark } : {}) }] : []))
  const closed = await isClosed(home)
  const view: CeremonyDrawingsView = {
    ceremony: ceremony.id,
    episode: { path: home.episode, ...(home.number !== undefined ? { number: home.number } : {}) },
    drawings: drawings.map((d) => {
      const origin = originOf(home, d.file)
      return origin ? { ...d, origin } : d
    }),
    systems,
    companion: seatOf(home),
    walks,
    closed,
    mayWrite: writes && !closed,
    version,
  }
  return writes ? view : (JSON.parse(JSON.stringify(view).split(`${path.dirname(home.episodeDir)}/`).join("")) as CeremonyDrawingsView)
}

/** What the ceremony's page, the phone's menu and an open drawings page ask: how many, and what waits on the companion. */
export function drawingsSummary(ceremony: Ceremony, home: CeremonyHome | null) {
  const drawings = home ? readDrawings(home).drawings.map((d) => ({
    file: d.file, name: d.name, kind: d.kind, open: drawingsHref(ceremony.id, d.file),
    waiting: marksWaitingOn(d.marks, "agent").length, answers: marksWaitingOn(d.marks, "person").length,
  })) : []
  return {
    ceremony: ceremony.id,
    href: drawingsHref(ceremony.id),
    /** False when the ceremony is held outside any episode: it has no folder to keep a drawing in. */
    held: home !== null,
    count: drawings.length,
    /** Marks waiting on the companion, and marks where it spoke last, waiting on the person. */
    waiting: drawings.reduce((n, d) => n + d.waiting, 0),
    answers: drawings.reduce((n, d) => n + d.answers, 0),
    drawings,
    companion: home ? seatOf(home) : null,
    version: home ? versionOf(home) : "",
  }
}

// ── Bringing one in ─────────────────────────────────────────────────────────

export interface DrawingSource { address: string; file: string; name: string; kind: string; episode: string; number: number; /** The digest of what is listed, sent back as `expect` so what is copied is what was shown. */ sha256: string }
type Refused = { ok: false; status: number; error: string; suggested?: string }

/** The drawings an episode holds at its root, that could be brought in. `hidden`: this episode is not the caller's to read. */
export async function drawingSources(episode: string, hidden: (folder: string) => Promise<boolean>): Promise<{ ok: true; episode: string; number: number; sources: DrawingSource[] } | Refused> {
  const found = episodeFolderOf(episode.trim())
  if (!found || (await hidden(found.folder))) return { ok: false, status: 404, error: `No episode ${episode}` }
  const dir = episodeDiagramsDir(found.folder)
  const drawings = (dir && readDrawingsIn(dir, CEREMONY_DRAWING_FILE)?.drawings) || []
  return {
    ok: true, episode: found.folder, number: found.number,
    sources: drawings.map((d) => ({ sha256: digest(readRegular(path.join(/*turbopackIgnore: true*/ dir!, d.file))), address: `miadi-chronicle://${found.folder}/diagrams/${d.file}`, file: d.file, name: d.name, kind: d.kind, episode: found.folder, number: found.number })),
  }
}

const taken = (dir: string, file: string) => [file, marksFileOf(file), originFileOf(file)].some((name) => fs.existsSync(path.join(/*turbopackIgnore: true*/ dir, name)))

function freeName(dir: string, file: string): string {
  const kind = CEREMONY_DRAWING_FILE.exec(file)![1]!
  const stem = file.slice(0, -`.${kind}.json`.length)
  for (let n = 2; ; n += 1) if (!taken(dir, `${stem}-${n}.${kind}.json`)) return `${stem}-${n}.${kind}.json`
}

/** Copies an episode's drawing into the ceremony, with where it came from. Changes nothing when it refuses, and never replaces a file. */
export async function bringDrawing(
  home: CeremonyHome,
  request: { source: string; as?: string; expect?: string },
  by: { id: string; name: string },
  hidden: (folder: string) => Promise<boolean>,
): Promise<{ ok: true; file: string; files: string[]; source: string } | Refused> {
  const address = parseEpisodeDrawingAddress(request.source)
  if (!address.ok) return { ok: false, status: 400, error: `Name a drawing of an episode: miadi-chronicle://<episode>/diagrams/<file>. ${address.error}` }
  const { episode, file: named } = address.value
  if (!CEREMONY_DRAWING_FILE.test(named)) return { ok: false, status: 400, error: "A state machine, a data drawing, a scenario or a decision model is brought in. A system is not: bring its drawings." }
  const found = episodeFolderOf(episode)
  if (!found || (await hidden(found.folder))) return { ok: false, status: 404, error: `No episode ${episode}` }
  const file = request.as?.trim() || named
  const kind = CEREMONY_DRAWING_FILE.exec(file)?.[1]
  if (kind !== CEREMONY_DRAWING_FILE.exec(named)![1]) return { ok: false, status: 400, error: `${named} keeps its kind: name it <name>.${CEREMONY_DRAWING_FILE.exec(named)![1]}.json` }

  let bytes: Buffer
  try {
    bytes = readRegular(path.join(/*turbopackIgnore: true*/ episodeDiagramsDir(found.folder) ?? "", named))
    JSON.parse(bytes.toString("utf8"))
  } catch (error) {
    const gone = (error as NodeJS.ErrnoException).code === "ENOENT"
    return { ok: false, status: gone ? 404 : 422, error: gone ? `Episode ${found.number} holds no ${named}` : `${named} does not read as a drawing: ${(error as Error).message}` }
  }

  if (request.expect && request.expect !== digest(bytes)) return { ok: false, status: 409, error: `${named} changed in Episode ${found.number} since it was shown here. Read its drawings again.` }

  // The ceremony's own folder, never one a link leads to.
  for (const folder of [path.join(home.episodeDir, "ceremonies"), path.dirname(home.dir), home.dir]) {
    if (fs.existsSync(/*turbopackIgnore: true*/ folder) && !ownFolder(folder)) return { ok: false, status: 409, error: "The ceremony's folder is not a folder of its episode" }
  }
  const inTheWay = (): Refused => ({ ok: false, status: 409, error: `This ceremony already holds ${file}. It is left as it is.`, suggested: freeName(home.dir, file) })
  if (taken(home.dir, file)) return inTheWay()
  const source = `miadi-chronicle://${found.folder}/diagrams/${named}`
  const origin = { schema: ORIGIN_SCHEMA, source, sha256: digest(bytes), copied_at: new Date().toISOString(), copied_by: by }
  const at = (name: string) => path.join(/*turbopackIgnore: true*/ home.dir, name)
  fs.mkdirSync(home.dir, { recursive: true })
  try {
    // `wx`: a file that appeared since the look above is refused, not replaced.
    fs.writeFileSync(at(originFileOf(file)), `${JSON.stringify(origin, null, 2)}\n`, { flag: "wx", mode: 0o664 })
    try {
      fs.writeFileSync(at(file), bytes, { flag: "wx", mode: 0o664 })
    } catch (error) {
      fs.rmSync(at(originFileOf(file)), { force: true })
      throw error
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return inTheWay()
    return { ok: false, status: 500, error: `The drawing was not written: ${(error as Error).message}` }
  }
  return { ok: true, file, files: [at(file), at(originFileOf(file))], source }
}
