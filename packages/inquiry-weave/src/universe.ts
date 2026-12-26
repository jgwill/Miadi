/**
 * Which universe, and which series, an act is in (jgwill/Miadi#1264,
 * `rispecs/several-universes/SPEC.md`, V14).
 *
 * One resolver for every page, tool and command. It takes the first of these
 * that is present:
 *
 *   1. the universe it was given: an address, or `--universe`
 *   2. `MIADI_UNIVERSE`, set for the session by its launcher
 *   3. the folder one is in, when it belongs to a universe
 *   4. the only universe, when the host has one
 *
 * With several and none named, it refuses. When 2 and 3 name two universes, it
 * refuses to write. It never guesses a series either.
 *
 * The first universe is the one that holds the Miadi Chronicle. It is where
 * `MIADI_CHRONICLE_ROOT` says, as before, with or without a `universe.yaml`.
 * Any other is on the list `MIADI_UNIVERSES_FILE` names, a file of this host:
 *
 *   universes:
 *     - folder: /srv/…/their-repository    # the folder that holds universe.yaml
 *       memory: http://…                   # its own memory store, when it has one
 *
 * With no such file the host has one universe, and everything answers what it
 * answered before. `MIADI_CHRONICLE_ROOT` says where the Chronicle is. It does
 * not choose a universe once a host has several.
 */

import { accessSync, constants, existsSync, readFileSync, realpathSync } from "node:fs"
import { dirname, isAbsolute, join, relative, resolve } from "node:path"
import { parse as parseYaml } from "yaml"
import {
  FIRST_UNIVERSE,
  UNIVERSE_FILE,
  findUniverse,
  readUniverseRecord,
  universeClash,
  type SeriesState,
  type UniverseReaders,
  type UniverseRecord,
} from "@miadi/episodic-memory-schema"

export const DEFAULT_CHRONICLE_ROOT = "/srv/miadi/episodes/miadi-chronicle"
/** The file of this host that lists the universes beside the first. */
export const UNIVERSES_FILE_ENV = "MIADI_UNIVERSES_FILE"
/** The universe a session works in. */
export const UNIVERSE_ENV = "MIADI_UNIVERSE"

/**
 * What someone with no place is told, and what an address that names nothing is
 * answered: the same words, so the answer never says which of the two it is (V3).
 */
export const NOTHING_OPEN_TO_YOU =
  "Nothing here is open to you. Either this address does not exist, or you have no place in it. If someone invited you, ask them."

export interface HostedSeries {
  id: string
  title: string
  state: SeriesState
  /** Where its episodes are on this host. */
  folder: string
}

export interface HostedUniverse {
  /** Null for the first universe while its repository has no `universe.yaml`. */
  id: string | null
  name: string
  former_names: readonly string[]
  title: string
  readers: UniverseReaders
  name_known: boolean
  /** The one that holds the Miadi Chronicle. */
  first: boolean
  /** The folder that belongs to it on this host. */
  folder: string
  series: HostedSeries[]
  /** Its own memory store. Never the first one's: with none configured, it has none here. */
  memory?: string
}

export interface HostUniverses {
  universes: HostedUniverse[]
  /** How many this host names, the ones that could not be read included. */
  named: number
  /** What could not be read, for the person who administers the host. Never shown on a page. */
  problems: string[]
}

export type UniverseErrorCode =
  | "universe_not_named"
  | "universe_disagreement"
  | "universe_not_open"
  | "series_not_named"
  | "series_unknown"
  | "series_closed"
  | "universe_memory_missing"

export class UniverseError extends Error {
  constructor(
    readonly code: UniverseErrorCode,
    message: string,
  ) {
    super(message)
    this.name = "UniverseError"
  }
}

const text = (value: string | undefined): string | undefined => (value !== undefined && value.trim() !== "" ? value : undefined)

/** The path itself, links followed, or the path as given when it is not there. */
function real(path: string): string {
  try {
    return realpathSync(path)
  } catch {
    return resolve(path)
  }
}

function holds(folder: string, path: string): boolean {
  const inside = relative(real(folder), real(path))
  return inside === "" || (!inside.startsWith("..") && !isAbsolute(inside))
}

/** `universe.yaml` in this folder: the record, why it cannot be read, or null when there is none. */
export function readUniverseFile(folder: string): { record: UniverseRecord } | { errors: string[] } | null {
  const file = join(folder, UNIVERSE_FILE)
  let raw: string
  try {
    raw = readFileSync(file, "utf8")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null
    return { errors: [`${file}: ${(error as Error).message}`] }
  }
  try {
    const reading = readUniverseRecord(parseYaml(raw))
    return reading.ok ? { record: reading.record } : { errors: reading.errors.map((error) => `${file}: ${error}`) }
  } catch (error) {
    return { errors: [`${file}: ${String((error as Error).message).split("\n")[0]}`] }
  }
}

function hosted(record: UniverseRecord, folder: string, first: boolean, memory?: string): HostedUniverse {
  return {
    id: record.id,
    name: record.name,
    former_names: record.former_names,
    title: record.title,
    readers: record.readers,
    name_known: record.name_known,
    first,
    folder,
    series: record.series.map((one) => ({ id: one.id, title: one.title, state: one.state, folder: join(folder, one.id) })),
    ...(memory ? { memory } : {}),
  }
}

/**
 * The first universe, where `MIADI_CHRONICLE_ROOT` says. A `universe.yaml` that
 * cannot be read does not close the Chronicle: it is reported, and the universe
 * is the one the factory has always had.
 */
function firstUniverse(chronicleRoot: string, problems: string[]): HostedUniverse {
  const above = dirname(chronicleRoot)
  const reading = readUniverseFile(above)
  if (reading && "record" in reading) {
    const universe = hosted(reading.record, above, true)
    const chronicle = universe.series.find((one) => real(one.folder) === real(chronicleRoot))
    if (chronicle) {
      chronicle.folder = chronicleRoot
      return universe
    }
    problems.push(`${join(above, UNIVERSE_FILE)}: none of its series is the folder MIADI_CHRONICLE_ROOT names`)
  } else if (reading) problems.push(...reading.errors)
  const { series, ...known } = FIRST_UNIVERSE
  return {
    ...known,
    id: null,
    former_names: [],
    name_known: true,
    first: true,
    // The repository when the Chronicle is a folder of one, else the Chronicle alone.
    folder: existsSync(join(above, ".git")) ? above : chronicleRoot,
    series: [{ ...series, folder: chronicleRoot }],
  }
}

/** The universes this host has, the first one first. */
export function hostUniverses(env: NodeJS.ProcessEnv = process.env): HostUniverses {
  const problems: string[] = []
  const universes = [firstUniverse(text(env.MIADI_CHRONICLE_ROOT) ?? DEFAULT_CHRONICLE_ROOT, problems)]
  let named = 1
  const list = text(env[UNIVERSES_FILE_ENV])?.trim()
  if (!list) return { universes, named, problems }

  let entries: unknown
  try {
    entries = (parseYaml(readFileSync(list, "utf8")) as { universes?: unknown } | null)?.universes ?? []
    if (!Array.isArray(entries)) throw new Error("`universes` is not a list")
  } catch (error) {
    problems.push(`${list}: ${String((error as Error).message).split("\n")[0]}`)
    // A list nobody can read may name any number: none is taken for the only one.
    return { universes, named: named + 1, problems }
  }
  ;(entries as unknown[]).forEach((entry, index) => {
    const at = `${list}: universes[${index}]`
    const { folder: written, memory } = (typeof entry === "object" && entry !== null ? entry : {}) as { folder?: unknown; memory?: unknown }
    named += 1
    if (typeof written !== "string" || !written.trim()) return void problems.push(`${at}: names no folder`)
    if (memory !== undefined && (typeof memory !== "string" || !/^https?:\/\//.test(memory))) return void problems.push(`${at}: its memory is not an http address`)
    const folder = resolve(dirname(list), written.trim())
    if (real(folder) === real(universes[0]!.folder)) {
      named -= 1 // The first one, listed again: it is already here.
      return
    }
    const reading = readUniverseFile(folder)
    if (reading === null) return void problems.push(`${at}: ${folder} holds no ${UNIVERSE_FILE} this account can see`)
    if ("errors" in reading) return void problems.push(...reading.errors)
    const clash = universeClash(reading.record, universes)
    if (clash) return void problems.push(`${at}: ${clash}`)
    universes.push(hosted(reading.record, folder, false, memory?.replace(/\/+$/, "")))
  })
  return { universes, named, problems }
}

/** The universe this folder belongs to: one of the host's, one the host does not name, or none. */
function universeOfFolder(folder: string, host: HostUniverses): HostedUniverse | "unknown" | null {
  const inside = host.universes.filter((universe) => holds(universe.folder, folder)).sort((a, b) => real(b.folder).length - real(a.folder).length)[0]
  for (let at = real(folder); ; at = dirname(at)) {
    if (inside && at === real(inside.folder)) return inside
    if (existsSync(join(at, UNIVERSE_FILE))) return "unknown"
    if (dirname(at) === at) return null
  }
}

export interface UniverseRequest {
  /** A universe by its name, a former name or its id: what an address or `--universe` says. */
  universe?: string
  /** A series of it, by id. */
  series?: string
  /** The folder one is in. Default: the process's. Null: do not look at it. */
  cwd?: string | null
  /** False for a read. Default true, so a caller that forgets is held to the stricter rule. */
  write?: boolean
}

export type UniverseNamedBy = "given" | "session" | "folder" | "only"

export interface UniversePlace {
  universe: HostedUniverse
  series: HostedSeries
  by: UniverseNamedBy
}

function mayWrite(universe: HostedUniverse): boolean {
  return universe.series.some((one) => {
    try {
      accessSync(one.folder, constants.W_OK)
      return true
    } catch {
      return false
    }
  })
}

function known(host: HostUniverses, word: string): HostedUniverse {
  const universe = findUniverse(host.universes, word)
  if (!universe) throw new UniverseError("universe_not_open", NOTHING_OPEN_TO_YOU)
  return universe
}

function whichUniverse(request: UniverseRequest, host: HostUniverses, env: NodeJS.ProcessEnv): Omit<UniversePlace, "series"> {
  const given = text(request.universe)?.trim()
  if (given) return { universe: known(host, given), by: "given" }

  const here = request.cwd === null ? null : universeOfFolder(request.cwd ?? process.cwd(), host)
  const session = text(env[UNIVERSE_ENV])?.trim()
  if (session) {
    const universe = known(host, session)
    if (request.write !== false && here !== null && here !== universe) {
      const folder = here === "unknown" ? "a universe this host does not list" : `'${here.name}'`
      throw new UniverseError(
        "universe_disagreement",
        `this session is in the universe '${universe.name}' and this folder belongs to ${folder}. Nothing was written. Name the one you mean with --universe.`,
      )
    }
    return { universe, by: "session" }
  }
  if (here === "unknown") {
    throw new UniverseError("universe_not_named", "this folder belongs to a universe this host does not list. Name the one you mean with --universe.")
  }
  if (here && host.named > 1) return { universe: here, by: "folder" }
  if (host.named === 1) return { universe: host.universes[0]!, by: "only" }
  const open = host.universes.filter(mayWrite).map((universe) => universe.name)
  throw new UniverseError(
    "universe_not_named",
    `this host has several universes and none was named. Nothing was done. Name one with --universe or ${UNIVERSE_ENV}${open.length ? `. You may write in: ${open.join(", ")}` : ""}.`,
  )
}

/** The universe and the series an act is in, or a `UniverseError` that says what to name. */
export function resolveUniverse(
  request: UniverseRequest = {},
  env: NodeJS.ProcessEnv = process.env,
  host: HostUniverses = hostUniverses(env),
): UniversePlace {
  const { universe, by } = whichUniverse(request, host, env)
  const asked = text(request.series)?.trim()
  const list = universe.series.map((one) => one.id).join(", ")
  let series: HostedSeries | undefined
  if (asked) {
    series = universe.series.find((one) => one.id === asked)
    if (!series) throw new UniverseError("series_unknown", `the universe '${universe.name}' has no series '${asked}'. It has: ${list}.`)
  } else if (universe.series.length === 1) series = universe.series[0]
  else {
    const cwd = request.cwd === null ? null : (request.cwd ?? process.cwd())
    series = cwd === null ? undefined : universe.series.find((one) => holds(one.folder, cwd))
    if (!series) throw new UniverseError("series_not_named", `the universe '${universe.name}' has several series and none was named. Nothing was done. Name one with --series: ${list}.`)
  }
  if (request.write !== false && series!.state !== "running") {
    throw new UniverseError("series_closed", `the series '${series!.id}' of '${universe.name}' is ${series!.state}: it takes no new work until its owner opens it again.`)
  }
  return { universe, series: series!, by }
}

/** The universe and series that keep their episodes in exactly this folder, or null. */
export function placeOfSeriesFolder(folder: string, host: HostUniverses): Omit<UniversePlace, "by"> | null {
  const at = real(folder)
  for (const universe of host.universes) {
    const series = universe.series.find((one) => real(one.folder) === at)
    if (series) return { universe, series }
  }
  return null
}

/** The Miadi Chronicle itself: the one series whose memory and doors exist today. */
export function isMiadiChronicle(place: { universe: Pick<HostedUniverse, "first"> | null; series: string }): boolean {
  return place.universe === null || (place.universe.first && place.series === FIRST_UNIVERSE.series.id)
}

/**
 * The acts that reach a memory store are for the Miadi Chronicle alone, until
 * another universe has a store of its own that was made and read back (step A4).
 * An episode of another universe sent to the first one's memory would be read
 * by everyone who reads the first.
 */
export function refuseWithoutMemory(place: { universe: Pick<HostedUniverse, "name" | "first"> | null; series: string }, act: string): void {
  if (isMiadiChronicle(place)) return
  throw new UniverseError(
    "universe_memory_missing",
    `${act} writes in a memory store, and '${place.series}' of the universe '${place.universe!.name}' has none that is ready. Nothing was written.`,
  )
}
