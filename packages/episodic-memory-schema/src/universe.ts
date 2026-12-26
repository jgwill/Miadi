/**
 * A universe: what a creator makes, a world with an owner that holds series
 * (jgwill/Miadi#1264, `rispecs/several-universes/SPEC.md`).
 *
 * It is described by one file, `universe.yaml`, at the root of the repository
 * that holds it. The file says who owns it, who reads it and which series it
 * holds. It holds no path, host address or token. Where a universe is on a
 * given host is that host's configuration, read by `@miadi/inquiry-weave`.
 *
 *   id: 5f0c1b9e-6d3a-4c58-9a41-0e7b2f6d8c13   # made by the machine, never changes
 *   name: their-name                           # in addresses, can change
 *   former_names: []                           # kept, never given to another
 *   title: The title its owner gives it
 *   owners: [node:human:…]
 *   answered_by: node:human:…
 *   readers: members                           # members | signed-in
 *   series:
 *     - id: first-series                       # also its folder
 *       title: The title of the first series
 *
 * `schema/universe.schema.json` is the same contract for a tool that reads
 * JSON Schema. Four rules no schema can say are here only: the person who
 * answers is an owner, a former name is not the present one, no two series
 * share an id, and a series continues another one of the same universe.
 *
 * Pure: no fs, no fetch.
 */

export const UNIVERSE_FILE = "universe.yaml"

/** Who an episode marked `community` is for. */
export const UNIVERSE_READERS = ["members", "signed-in"] as const
export type UniverseReaders = (typeof UNIVERSE_READERS)[number]

export const SERIES_STATES = ["running", "resting", "ended"] as const
export type SeriesState = (typeof SERIES_STATES)[number]

export interface UniverseSeries {
  /** Also the folder that holds its episodes. */
  id: string
  title: string
  state: SeriesState
  continues?: string
  set_in?: string
}

export interface UniverseRecord {
  id: string
  name: string
  former_names: string[]
  title: string
  owners: string[]
  answered_by: string
  successor?: string
  home?: string
  readers: UniverseReaders
  name_known: boolean
  series: UniverseSeries[]
}

/**
 * The universe that holds the Miadi Chronicle, as the factory knows it while
 * its repository has no `universe.yaml`. It has no id until that file is made:
 * a record that needs one cannot be written for it, and none is needed, because
 * its episodes keep the node ids they have (`chronicle:<folder>`).
 */
export const FIRST_UNIVERSE = {
  name: "miadi",
  title: "Miadi",
  readers: "signed-in",
  series: { id: "miadi-chronicle", title: "Miadi Chronicle", state: "running" },
} as const

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const NAME = /^[a-z](?:[a-z0-9-]*[a-z0-9])?$/
const TOKEN = /^\S+$/

/** A UUID as the machine writes it, in lower case. */
export function isUniverseId(value: unknown): value is string {
  return typeof value === "string" && ID.test(value)
}

/**
 * A word an address can carry: lower case letters, digits and hyphens, starting
 * with a letter. It is never shaped like an id, so an address that holds one or
 * the other is read one way only.
 */
export function isUniverseName(value: unknown): value is string {
  return typeof value === "string" && value.length <= 63 && NAME.test(value) && !ID.test(value)
}

/** A series is named by the same kind of word, because its id is in addresses too. */
export const isSeriesId = isUniverseName

const RECORD_KEYS = ["id", "name", "former_names", "title", "owners", "answered_by", "successor", "home", "readers", "name_known", "series"]
const SERIES_KEYS = ["id", "title", "state", "continues", "set_in"]

export type UniverseReading = { ok: true; record: UniverseRecord } | { ok: false; errors: string[] }

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== ""
const isPerson = (value: unknown): value is string => typeof value === "string" && TOKEN.test(value)
const given = (value: unknown) => value !== undefined && value !== null

/**
 * Read a parsed `universe.yaml`. Every error is returned, each naming its field.
 * An unknown field is one: `reader: signed-in` is refused, and not taken as
 * a universe that says nothing about its readers.
 */
export function readUniverseRecord(value: unknown): UniverseReading {
  if (!isObject(value)) return { ok: false, errors: ["the file holds no record"] }
  const errors: string[] = []
  for (const key of Object.keys(value)) if (!RECORD_KEYS.includes(key)) errors.push(`${key}: unknown field`)

  if (!isUniverseId(value.id)) errors.push("id: must be a UUID in lower case, made by the machine")
  if (!isUniverseName(value.name)) errors.push("name: must be lower case letters, digits and hyphens, starting with a letter, 63 at most")
  if (!isText(value.title)) errors.push("title: must not be empty")

  const former = given(value.former_names) ? value.former_names : []
  if (!Array.isArray(former) || !former.every(isUniverseName)) errors.push("former_names: must be a list of names")
  else if (new Set(former).size !== former.length) errors.push("former_names: a name is there twice")
  else if ((former as string[]).includes(String(value.name))) errors.push(`former_names: '${String(value.name)}' is its present name`)

  const owners = value.owners
  if (!Array.isArray(owners) || owners.length === 0 || !owners.every(isPerson)) errors.push("owners: must name at least one person by id")
  else if (new Set(owners).size !== owners.length) errors.push("owners: a person is there twice")
  if (!isPerson(value.answered_by)) errors.push("answered_by: must name a person by id")
  else if (Array.isArray(owners) && !owners.includes(value.answered_by)) errors.push("answered_by: must be one of the owners")
  if (given(value.successor) && !isPerson(value.successor)) errors.push("successor: must name a person by id")
  if (given(value.home) && !isText(value.home)) errors.push("home: must not be empty")

  const readers = given(value.readers) ? value.readers : "members"
  if (!UNIVERSE_READERS.includes(readers as UniverseReaders)) errors.push(`readers: must be ${UNIVERSE_READERS.join(" or ")}`)
  const nameKnown = given(value.name_known) ? value.name_known : false
  if (typeof nameKnown !== "boolean") errors.push("name_known: must be true or false")

  const series: UniverseSeries[] = []
  if (!Array.isArray(value.series) || value.series.length === 0) errors.push("series: must hold at least one series")
  else {
    value.series.forEach((raw: unknown, index: number) => {
      const at = `series[${index}]`
      if (!isObject(raw)) return void errors.push(`${at}: holds no record`)
      for (const key of Object.keys(raw)) if (!SERIES_KEYS.includes(key)) errors.push(`${at}.${key}: unknown field`)
      if (!isSeriesId(raw.id)) errors.push(`${at}.id: must be lower case letters, digits and hyphens, starting with a letter`)
      else if (series.some((other) => other.id === raw.id)) errors.push(`${at}.id: '${raw.id}' is there twice`)
      if (!isText(raw.title)) errors.push(`${at}.title: must not be empty`)
      const state = given(raw.state) ? raw.state : "running"
      if (!SERIES_STATES.includes(state as SeriesState)) errors.push(`${at}.state: must be ${SERIES_STATES.join(", ")}`)
      if (given(raw.set_in) && !isPerson(raw.set_in)) errors.push(`${at}.set_in: must name a universe by id`)
      series.push({
        id: String(raw.id),
        title: String(raw.title),
        state: state as SeriesState,
        ...(given(raw.continues) ? { continues: String(raw.continues) } : {}),
        ...(given(raw.set_in) ? { set_in: String(raw.set_in) } : {}),
      })
    })
    series.forEach((one, index) => {
      if (one.continues === undefined) return
      if (one.continues === one.id || !series.some((other) => other.id === one.continues)) {
        errors.push(`series[${index}].continues: '${one.continues}' is not another series of this universe`)
      }
    })
  }

  if (errors.length > 0) return { ok: false, errors }
  return {
    ok: true,
    record: {
      id: value.id as string,
      name: value.name as string,
      former_names: former as string[],
      title: value.title as string,
      owners: owners as string[],
      answered_by: value.answered_by as string,
      ...(given(value.successor) ? { successor: value.successor as string } : {}),
      ...(given(value.home) ? { home: value.home as string } : {}),
      readers: readers as UniverseReaders,
      name_known: nameKnown as boolean,
      series,
    },
  }
}

/** The part of a universe two of them can clash on. */
export interface NamedUniverse {
  id: string | null
  name: string
  former_names: readonly string[]
}

/** What `word` names among these: an id, a present name or a former one. */
export function findUniverse<T extends NamedUniverse>(universes: readonly T[], word: string): T | undefined {
  return (
    universes.find((universe) => universe.id !== null && universe.id === word) ??
    universes.find((universe) => universe.name === word) ??
    universes.find((universe) => universe.former_names.includes(word))
  )
}

/** Why `candidate` cannot stand beside `others`, or null. A former name counts as taken. */
export function universeClash(candidate: NamedUniverse, others: readonly NamedUniverse[]): string | null {
  for (const other of others) {
    if (candidate.id !== null && candidate.id === other.id) return "its id is already another universe's"
    const taken = [other.name, ...other.former_names]
    const word = [candidate.name, ...candidate.former_names].find((name) => taken.includes(name))
    if (word) return `the name '${word}' is taken`
  }
  return null
}

/**
 * The wheel node of an episode. The first universe keeps the form its nodes
 * have. Any other carries its id, so a name that changes breaks nothing.
 */
export function universeEpisodeNodeId(universe: { id: string | null; first: boolean }, episodeFolder: string): string {
  if (universe.first) return `chronicle:${episodeFolder}`
  if (universe.id === null) throw new Error("a universe with no id has no node of its own")
  return `universe:${universe.id}:${episodeFolder}`
}
