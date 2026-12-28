/**
 * The finished pieces of one episode, for its page and for the Chronicle's FILM and MUSIC (jgwill/Miadi#1430).
 * What a record says is read by `readEpisodePieces` in @miadi/episodic-memory-schema. This file reads the two
 * records from the episode's folder and adds where each stored version plays.
 *
 * A stored file plays through the media door at `/media/o/<digest>` on the app's own host, where the door reads
 * the sign-in cookie (jgwill/Miadi#1218). It refuses a visitor, so a visitor is shown no piece and no count.
 */

import fs from "node:fs/promises"
import path from "node:path"
import { JSON_SCHEMA, load } from "js-yaml"
import { mediaDigest, readEpisodePieces, type EpisodePiece, type EpisodePieceVersion } from "@miadi/episodic-memory-schema"
// By its path and its ending: scripts/ops/film-book.mjs reads this file with node alone.
import { filmBookPath, hasFilmBook } from "../../../lib/film-book.mjs"

export interface PieceVersionView extends EpisodePieceVersion {
  /** Where it plays. Absent when the version is not stored. */
  src?: string
  /** The page of the book made for this exact file, on the version in force of a film (jgwill/Miadi#1309). */
  book?: string
}

export interface PieceView extends Omit<EpisodePiece, "versions"> {
  versions: PieceVersionView[]
  /** Its short address on the media host, `<door>/<episode number>/<name>`, when that address opens it. */
  href?: string
  /** The episode that holds it, on a page that shows several. */
  episode?: { name: string; number?: number; title?: string }
}

/** Where a piece was spoken about: a turn or a diary entry of one ceremony. */
export interface SaidAt {
  ceremony: string
  in: "turn" | "diary"
  /** The turn's or the entry's own id: the ceremony's page goes to it by `#<in>-<id>`. */
  id: string
  at: string
}

/** One place where a piece was spoken about, as the piece's own page says it. */
export interface SaidBy extends SaidAt {
  /** Who spoke or wrote. Absent when the wheel has no name for them. */
  who?: string
  /** The ceremony, by the name of its circle, or by its kind when it has none. */
  called: string
}

/** A piece that people named in an episode's ceremonies, the last place first. */
export interface SpokenPiece {
  address: string
  piece: PieceView
  said: SaidAt[]
}

/** The kinds that have a page of their own. A sound stays in the episode's Voice card. */
export type ShelfKind = "film" | "music"

/** A name the media door reads in a short address (`PIECE_NAME` in packages/media-door/src/pages.ts). */
export const PIECE_NAME = /^[a-z0-9][a-z0-9-]{0,79}$/

/** The `media:` value of an `episode.yaml`, or undefined when there is none or it does not parse. */
export function mediaValue(rawYaml: string | undefined): unknown {
  if (!rawYaml || !/^media:/m.test(rawYaml)) return undefined
  try {
    return (load(rawYaml, { schema: JSON_SCHEMA }) as { media?: unknown } | null)?.media
  } catch {
    return undefined
  }
}

/** The film records under `film/`. A linked folder is not one of them, and one that does not parse is left out alone. */
async function filmRecords(dir: string): Promise<unknown[]> {
  const films = path.join(dir, "film")
  const folders = await fs.readdir(/*turbopackIgnore: true*/ films, { withFileTypes: true }).catch(() => [])
  const records = await Promise.all(
    folders
      .filter((folder) => folder.isDirectory())
      .map((folder) => folder.name)
      .sort()
      .map(async (folder) => {
        const file = path.join(films, folder, "film.json")
        try {
          if (!(await fs.lstat(/*turbopackIgnore: true*/ file)).isFile()) return []
          return [JSON.parse(await fs.readFile(/*turbopackIgnore: true*/ file, "utf8")) as unknown]
        } catch {
          return []
        }
      }),
  )
  return records.flat()
}

function pieceView(piece: EpisodePiece, episodeNumber: number | undefined, sharedNames: ReadonlySet<string>): PieceView {
  const door = (process.env.MIADI_MEDIA_DOOR_URL ?? "https://media.sanctuaireagentique.com").replace(/\/+$/, "")
  const versions = piece.versions.map((version): PieceVersionView => {
    const digest = mediaDigest(version.address)
    return digest ? { ...version, src: `/media/o/${digest}?raw=1` } : version
  })
  // The short address opens the version in force, and opens nothing when two pieces carry the name.
  const opens = versions.some((v) => v.inForce && v.src) && piece.name !== undefined && PIECE_NAME.test(piece.name) && !sharedNames.has(piece.name)
  return { ...piece, versions, ...(opens && episodeNumber !== undefined ? { href: `${door}/${episodeNumber}/${piece.name}` } : {}) }
}

/** True when no other episode carries this number. The door opens a short address only then. */
async function aloneWithNumber(dir: string, episodeNumber: number): Promise<boolean> {
  const folder = new RegExp(`^\\d{4}-\\d{2}-\\d{2}-episode-0*${episodeNumber}-`)
  const all = await fs.readdir(/*turbopackIgnore: true*/ path.dirname(dir)).catch(() => [])
  return all.filter((name) => folder.test(name)).length === 1
}

/** Every finished piece the episode in `dir` holds, whoever may see it: the caller decides that. */
export async function readPiecesOf(dir: string, rawYaml: string | undefined, episodeNumber?: number): Promise<PieceView[]> {
  const pieces = readEpisodePieces({ films: await filmRecords(dir), media: mediaValue(rawYaml) })
  if (pieces.length === 0) return []
  const number = episodeNumber !== undefined && (await aloneWithNumber(dir, episodeNumber)) ? episodeNumber : undefined
  // A film opens by its name and by its short one, so either may be the name of another piece.
  const names = pieces.flatMap((piece) => [piece.name, piece.shortName])
  const shared = new Set(names.filter((name, i): name is string => name !== undefined && names.indexOf(name) !== i))
  return Promise.all(pieces.map((piece) => withBook(pieceView(piece, number, shared), number)))
}

/** The film with the address of its book. The book's page is found by the film's short address, so without one there is none. */
async function withBook(piece: PieceView, episodeNumber: number | undefined): Promise<PieceView> {
  const digest = mediaDigest(piece.versions[0]?.address)
  if (piece.kind !== "film" || !piece.href || !piece.name || episodeNumber === undefined || !digest || !(await hasFilmBook(digest))) return piece
  const [inForce, ...earlier] = piece.versions
  return { ...piece, versions: [{ ...inForce!, book: filmBookPath(episodeNumber, piece.name) }, ...earlier] }
}
