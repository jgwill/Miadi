/**
 * What people record in private stays out of the factory's media storage: takes, captures, what is said in a
 * ceremony, a companion's voice. This is the one function that decides it, for Miadi's delivery door, for the media
 * door's own `PUT /o` and for the `miadi-media` command (jgwill/Miadi#1218, jgwill/Miadi#1390).
 *
 * It reads what the piece is said to be, how it is named, and its bytes: a file of the same size and the same
 * SHA-256 under a `captures/`, `ceremonies/` or `companion/` folder of the Chronicle, or under a folder the host
 * names in MIADI_PRIVATE_MEDIA_DIRS, is that recording whatever it is called now. So is a file named as a take,
 * wherever it lies in the Chronicle. Case does not matter, and a link is followed to what it names. When a folder
 * cannot be read the comparison did not run, and the piece is refused.
 *
 * A recording that was cut or converted has other bytes and passes. The person who approves reads the file's name.
 */

import { createHash } from "node:crypto"
import { createReadStream, type Dirent, type Stats } from "node:fs"
import { readdir, readlink, realpath, stat } from "node:fs/promises"
import { basename, dirname, join, resolve } from "node:path"
import { DEFAULT_CHRONICLE_ROOT } from "./env.js"

export interface PrivateMediaPlaces {
  chronicleRoot?: string
  /** More folders whose files are private, whole: absolute paths on this host. */
  folders?: readonly string[]
}

export interface PrivateMediaInput {
  nature?: unknown
  /** Everything the piece is called: its file's name, its title, its short name. */
  names?: readonly (string | undefined)[]
  /** The file on this host, when there is one: its path counts as a name, and its bytes are read from it. */
  file?: string
  /** The bytes, when the file is not on this host yet. */
  sha256?: string
  bytes?: number
}

export interface PrivateMediaRefusal {
  /** `private`: it is a recording, or is said or named as one. `not_compared`: a folder could not be read. */
  code: "private" | "not_compared"
  /** For a person. It gives no path of this host. */
  reason: string
  /** Where on this host, for its own log or its own terminal, never for an answer that leaves it. */
  at?: string
}

const PRIVATE_FOLDERS = new Set(["captures", "ceremonies", "companion"])
/** Folders that hold no recording, and thousands of files. */
const PASSED_OVER = new Set([".git", "node_modules"])
/** A phone take is named by its moment: 261223142537.m4a. */
const TAKE_NAME = /^(?:take[-_ ]?)?\d{12}(?:[-_.][^/]*)?$/i

const segments = (path: string) => path.split(/[\\/]+/).map((p) => p.trim())
/** A folder whose name holds the word: 04-captures, captures-261012. An episode's own folder is not one. */
const HOLDS_CAPTURES = /^(?!\d{4}-\d\d-\d\d-episode-)(?:.*[^a-z])?captures(?![a-z])/i
const isPrivateFolder = (name: string) => PRIVATE_FOLDERS.has(name.trim().toLowerCase()) || HOLDS_CAPTURES.test(name.trim())
/** A name may be a title: there the word captures says nothing, in its last part or among other words. */
const isUnderPrivate = (parts: readonly string[]) => parts.slice(0, -1).some((p) => PRIVATE_FOLDERS.has(p.toLowerCase()) || (!/\s/.test(p) && HOLDS_CAPTURES.test(p))) || PRIVATE_FOLDERS.has(parts[parts.length - 1]!.toLowerCase())

/** Where this host keeps private recordings: MIADI_CHRONICLE_ROOT, and MIADI_PRIVATE_MEDIA_DIRS (paths separated by a colon). */
export function privateMediaPlaces(env: Readonly<Record<string, string | undefined>> = process.env): PrivateMediaPlaces {
  return {
    chronicleRoot: env.MIADI_CHRONICLE_ROOT?.trim() || DEFAULT_CHRONICLE_ROOT,
    folders: (env.MIADI_PRIVATE_MEDIA_DIRS ?? "").split(":").map((p) => p.trim()).filter(Boolean),
  }
}

/** Why something is not stored or delivered, read from what it is said to be and how it is named alone. */
export function mediaRefusal(input: { nature?: unknown; names?: readonly (string | undefined)[] }): string | null {
  if (input.nature !== "rendering") return "Only a finished piece is delivered: say nature rendering. A take, a capture, a ceremony file or a companion's voice is not delivered here."
  for (const name of input.names ?? []) {
    if (!name) continue
    const parts = segments(name)
    if (isUnderPrivate(parts)) return `${name} is under a folder whose files stay private: takes, captures and what is said in ceremonies are not delivered here.`
    if (TAKE_NAME.test(parts[parts.length - 1]!)) return `${name} is named as a take, by the moment it was recorded. A take is not delivered here.`
  }
  return null
}

const codeOf = (error: unknown) => (error as NodeJS.ErrnoException | null)?.code
/** A file or a folder that went away while the others were read is no longer there to compare. */
const wentAway = (error: unknown): null => {
  if (codeOf(error) === "ENOENT") return null
  throw error
}
const leadsNowhere = (at: string) => (error: unknown): never => {
  throw codeOf(error) === "ENOENT" ? Object.assign(new Error(`${at} leads nowhere.`), { code: "a link leads nowhere", path: at }) : error
}

/** A private file as it was when the folders were read. `stamp` changes when its content does. */
interface KeptFile {
  path: string
  stamp: string
}
/** Every private file, by its size. */
type KeptFiles = ReadonlyMap<number, readonly KeptFile[]>

/** Questions to the disk at one time. All at once, thousands of answers together would hold the process. */
const AT_ONCE = 16

function inTurn(): <T>(work: () => Promise<T>) => Promise<T> {
  let free = AT_ONCE
  const waiting: (() => void)[] = []
  return async (work) => {
    if (free > 0) free--
    else await new Promise<void>((go) => waiting.push(go))
    try {
      return await work()
    } finally {
      const next = waiting.shift()
      if (next) next()
      else free++
    }
  }
}

/** Reads every private place once. Throws when a folder that may hold a recording cannot be read. */
async function readPlaces(places: PrivateMediaPlaces): Promise<KeptFiles> {
  if (!places.chronicleRoot) throw Object.assign(new Error("No Chronicle is configured."), { code: "no chronicle is configured" })
  const found = new Map<string, { size: number; stamp: string }>()
  const visited = new Set<string>()
  const turn = inTurn()
  const keep = (path: string, s: Stats) => void found.set(path, { size: s.size, stamp: `${s.dev}:${s.ino}:${s.size}:${s.mtimeMs}:${s.ctimeMs}` })

  async function read(folder: string, inside: boolean): Promise<void> {
    await readReal(await realpath(folder), inside, false)
  }

  async function readReal(real: string, inside: boolean, mayGoAway: boolean): Promise<void> {
    // A link may lead back to where it is: a real folder is read once as itself, and once as a private one.
    const visit = `${inside ? "private" : "open"}:${real}`
    if (visited.has(visit)) return
    visited.add(visit)
    const entries = await turn(() => readdir(real, { withFileTypes: true })).catch((error) => (mayGoAway ? wentAway(error) : Promise.reject(error)))
    if (!entries) return
    await Promise.all(entries.map((entry) => look(real, entry, inside)))
  }

  async function look(folder: string, entry: Dirent, inside: boolean): Promise<void> {
    const at = join(folder, entry.name)
    const isPrivate = inside || isPrivateFolder(entry.name)
    if (entry.isDirectory()) {
      if (isPrivate || !PASSED_OVER.has(entry.name)) await readReal(at, isPrivate, true)
      return
    }
    if (entry.isSymbolicLink()) {
      const target = await realpath(at).catch(async () => resolve(dirname(at), await readlink(at)))
      const underPrivate = isPrivate || segments(target).some(isPrivateFolder)
      if (!underPrivate && !TAKE_NAME.test(entry.name) && !TAKE_NAME.test(basename(target))) return
      // A link that leads nowhere is not a file that went away: what it named cannot be compared.
      const named = await stat(at).catch(leadsNowhere(at))
      if (named.isDirectory()) return underPrivate ? read(at, true) : undefined
      if (named.isFile()) keep(target, named)
      return
    }
    if (!entry.isFile() || !(inside || TAKE_NAME.test(entry.name))) return
    const file = await turn(() => stat(at)).catch(wentAway)
    if (file) keep(at, file)
  }

  await Promise.all([read(places.chronicleRoot, false), ...(places.folders ?? []).map((folder) => read(folder, true))])
  const bySize = new Map<number, KeptFile[]>()
  for (const [path, { size, stamp }] of found) {
    const alike = bySize.get(size)
    if (alike) alike.push({ path, stamp })
    else bySize.set(size, [{ path, stamp }])
  }
  return bySize
}

const readings = new Map<string, { running?: Promise<KeptFiles>; next?: Promise<KeptFiles> }>()

/**
 * The private files as they are now. Questions that come together share one reading, so many at once cost the process
 * no more than two. One that comes during a reading waits for the next: the first may have passed the folder where a
 * recording was just written.
 */
function keptFiles(places: PrivateMediaPlaces): Promise<KeptFiles> {
  const key = JSON.stringify([places.chronicleRoot, places.folders ?? []])
  const turn = readings.get(key) ?? {}
  readings.set(key, turn)
  const begin = (): Promise<KeptFiles> => {
    turn.next = undefined
    const reading = readPlaces(places)
    turn.running = reading
    const done = () => {
      turn.running = undefined
      if (!turn.next) readings.delete(key)
    }
    reading.then(done, done)
    return reading
  }
  if (turn.next) return turn.next
  if (!turn.running) return begin()
  turn.next = turn.running.then(begin, begin)
  return turn.next
}

async function sha256Of(file: string): Promise<string> {
  const hash = createHash("sha256")
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer)
  return hash.digest("hex")
}

/** What the private files compared so far hash to, in memory: a large one is read once, until it changes. */
const digests = new Map<string, { stamp: string; sha256: Promise<string> }>()
const MOST_DIGESTS = 1000

function digestOf(kept: KeptFile): Promise<string> {
  const known = digests.get(kept.path)
  if (known?.stamp === kept.stamp) return known.sha256
  if (digests.size >= MOST_DIGESTS) digests.clear()
  const read = { stamp: kept.stamp, sha256: sha256Of(kept.path) }
  digests.set(kept.path, read)
  read.sha256.catch(() => {
    if (digests.get(kept.path) === read) digests.delete(kept.path)
  })
  return read.sha256
}

/** Why this piece is not stored, or null when nothing says it is private. */
export async function refusePrivateMedia(input: PrivateMediaInput, places: PrivateMediaPlaces): Promise<PrivateMediaRefusal | null> {
  const file = input.file === undefined ? undefined : resolve(input.file)
  const said = mediaRefusal({ nature: input.nature, names: [...(input.names ?? []), ...(file ? [file, await realpath(file)] : [])] })
  if (said) return { code: "private", reason: said }
  try {
    const size = file ? (await stat(file)).size : input.bytes
    const alike = size === undefined ? [] : ((await keptFiles(places)).get(size) ?? [])
    const sha256 = alike.length ? (input.sha256 ?? (file ? await sha256Of(file) : undefined)) : undefined
    for (const kept of alike) {
      if ((await digestOf(kept).catch(wentAway)) === sha256) {
        return { code: "private", reason: "This file is a private recording: a take, a capture, a ceremony's file or a companion's voice. It is not stored, whatever it is named.", at: kept.path }
      }
    }
    return null
  } catch (error) {
    return {
      code: "not_compared",
      reason: `This file could not be compared with the private recordings, because one of their folders cannot be read (${codeOf(error) ?? "unknown"}). Nothing was stored. Tell whoever keeps this Miadi.`,
      at: (error as NodeJS.ErrnoException | null)?.path ?? (error instanceof Error ? error.message : String(error)),
    }
  }
}
