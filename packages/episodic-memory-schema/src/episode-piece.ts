/**
 * The finished pieces an episode holds: a film, a piece of music, a sound or a picture, read from the two
 * records that name them (jgwill/Miadi#1430).
 *
 *   film/<folder>/film.json   schema `miadi.film.v1`: a film with its versions, one of them in force
 *   media: in episode.yaml    a list of { address, title, mime, name?, segment?, … }
 *
 * Both take the same optional fields: `kind`, `made_by`, `starts_from`, `version`, `boundary`, `instruments`,
 * `seconds`, `key`, `tempo`. A record without them stays valid, and nothing is guessed from what is absent.
 *
 * `kind` is what separates music from a narration: an audio file that does not say `kind: music` is a sound.
 * A film's `by` and a version's `by` name the session that wrote them. They are not `made_by`, which is words
 * for a person, so they are not read here.
 *
 * Pure: no fs, no YAML. Reading the files is the host's, and so is who may open a piece.
 */

export const EPISODE_PIECE_KINDS = ["film", "music", "sound", "picture"] as const
export type EpisodePieceKind = (typeof EPISODE_PIECE_KINDS)[number]

/** A stored object, in either spelling: `miadi-media:<sha256>` or `miadi-media://<sha256>`. */
const MEDIA_ADDRESS = /^miadi-media:(?:\/\/)?([0-9a-f]{64})$/

/** The digest a media address names, or null when the value is not one. */
export function mediaDigest(value: unknown): string | null {
  return typeof value === "string" ? (MEDIA_ADDRESS.exec(value.trim())?.[1] ?? null) : null
}

/** What a piece starts from: another piece, by its address, its title or who made it. */
export interface EpisodePieceSource {
  address?: string
  title?: string
  by?: string
}

export interface EpisodePieceVersion {
  /** `v4`. Absent on an entry of `media:` that does not say one. */
  version?: string
  inForce: boolean
  /** `miadi-media:<sha256>` when the file is stored. A version without it is known and cannot be played. */
  address?: string
  seconds?: number
  /** When this version was made, as its record writes it. */
  at?: string
  /** Who watched it, by name. */
  watchedBy?: string
}

export interface EpisodePiece {
  kind: EpisodePieceKind
  /** The name its short address uses. */
  name?: string
  /** A film's second, shorter name. Its short address opens with either. */
  shortName?: string
  title: string
  mime?: string
  /** BCP 47, as written: `fr`, `en`. */
  language?: string
  madeBy?: string
  startsFrom: EpisodePieceSource[]
  boundary?: string
  instruments: string[]
  key?: string
  tempo?: number
  /** The chapter, interlude or part it belongs to. */
  segment?: string
  /** The one in force first, then the others, newest first. Never empty. */
  versions: EpisodePieceVersion[]
}

function text(value: unknown, max = 300): string | undefined {
  if (typeof value !== "string") return undefined
  const line = value.replace(/\s+/g, " ").trim()
  return line ? line.slice(0, max) : undefined
}

function positive(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined
}

function obj(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

/** The entries of a list that are objects. A value that is not a list has none. */
const objects = (value: unknown): Record<string, unknown>[] =>
  (Array.isArray(value) ? value : []).flatMap((entry): Record<string, unknown>[] => {
    const one = obj(entry)
    return one ? [one] : []
  })

function declaredKind(value: unknown): EpisodePieceKind | undefined {
  return (EPISODE_PIECE_KINDS as readonly unknown[]).includes(value) ? (value as EpisodePieceKind) : undefined
}

function kindOfMime(mime: string | undefined): EpisodePieceKind | undefined {
  if (mime?.startsWith("video/")) return "film"
  if (mime?.startsWith("audio/")) return "sound"
  if (mime?.startsWith("image/")) return "picture"
  return undefined
}

/** The fields both records share. */
function shared(raw: Record<string, unknown>) {
  const name = text(raw.name)
  const language = text(raw.language, 35)
  const madeBy = text(raw.made_by)
  const boundary = text(raw.boundary)
  const key = text(raw.key, 40)
  const tempo = positive(raw.tempo)
  const instruments = Array.isArray(raw.instruments) ? raw.instruments : [raw.instruments]
  return {
    ...(name ? { name } : {}),
    ...(language ? { language } : {}),
    ...(madeBy ? { madeBy } : {}),
    ...(boundary ? { boundary } : {}),
    ...(key ? { key } : {}),
    ...(tempo ? { tempo } : {}),
    instruments: instruments.flatMap((one) => text(one, 60) ?? []),
    startsFrom: objects(raw.starts_from).flatMap((source): EpisodePieceSource[] => {
      const address = text(source.address)
      const title = text(source.title)
      const by = text(source.by)
      return title || by || address ? [{ ...(address ? { address } : {}), ...(title ? { title } : {}), ...(by ? { by } : {}) }] : []
    }),
  }
}

const versionNumber = (version: string | undefined) => Number(/^v(\d+)$/.exec(version ?? "")?.[1] ?? -1)

/** `Guillaume, on December 25: found it good` keeps the name. What the person said stays in the record. */
const nameOnly = (value: unknown) => text(text(value)?.split(/[,:;(]/)[0])

function versionOf(raw: Record<string, unknown>, address: unknown, inForce: boolean): EpisodePieceVersion {
  const version = text(raw.version, 40)
  const digest = mediaDigest(address)
  const seconds = positive(raw.seconds)
  const at = text(raw.at, 40)
  const watchedBy = nameOnly(raw.watched_by)
  return {
    ...(version ? { version } : {}),
    inForce,
    ...(digest ? { address: `miadi-media:${digest}` } : {}),
    ...(seconds ? { seconds } : {}),
    ...(at ? { at } : {}),
    ...(watchedBy ? { watchedBy } : {}),
  }
}

/** A `film.json` as a piece, or null when it is not a film record, or names no film or no version. */
export function pieceOfFilm(raw: unknown): EpisodePiece | null {
  const record = obj(raw)
  if (record?.schema !== "miadi.film.v1") return null
  const { name, ...rest } = shared(record)
  if (!name) return null
  const inForce = text(obj(record.in_force)?.version, 40)
  const versions = objects(record.versions)
    .filter((version) => text(version.version, 40))
    .map((version) => versionOf(version, version.media, text(version.version, 40) === inForce))
    .sort((a, b) => Number(b.inForce) - Number(a.inForce) || versionNumber(b.version) - versionNumber(a.version))
  if (versions.length === 0) return null
  const shortName = text(record.short)
  return { kind: "film", name, ...(shortName && shortName !== name ? { shortName } : {}), title: text(record.title) ?? name, ...rest, versions }
}

/**
 * The pieces under `media:`, in the order written. Anything that is not a list of stored objects gives none:
 * episodes 024 and 044 use the word for a map, and 027 for a sentence. When several entries carry one name the
 * last one is in force, as it is at the media door, and the others are its earlier versions.
 */
export function piecesOfMedia(raw: unknown): EpisodePiece[] {
  const pieces: EpisodePiece[] = []
  for (const entry of objects(raw)) {
    const digest = mediaDigest(entry.address)
    const mime = text(entry.mime, 100)
    const kind = declaredKind(entry.kind) ?? kindOfMime(mime)
    if (!digest || !kind) continue
    const fields = shared(entry)
    const segment = text(entry.segment)
    const earlier = fields.name ? pieces.findIndex((piece) => piece.name === fields.name) : -1
    const before = earlier >= 0 ? pieces.splice(earlier, 1)[0]!.versions.map((version) => ({ ...version, inForce: false })) : []
    pieces.push({
      kind,
      title: text(entry.title) ?? fields.name ?? `miadi-media:${digest.slice(0, 12)}`,
      ...(mime ? { mime } : {}),
      ...fields,
      ...(segment ? { segment } : {}),
      versions: [versionOf(entry, entry.address, true), ...before],
    })
  }
  return pieces
}

/** Every piece of one episode, its films first. A stored file that a film's record holds is not shown twice. */
export function readEpisodePieces(records: { films?: readonly unknown[]; media?: unknown }): EpisodePiece[] {
  const films = (records.films ?? []).flatMap((film) => pieceOfFilm(film) ?? [])
  const filmed = new Set(films.flatMap((film) => film.versions.flatMap((version) => version.address ?? [])))
  return [...films, ...piecesOfMedia(records.media).filter((piece) => !piece.versions.some((v) => v.address && filmed.has(v.address)))]
}
