/**
 * The finished pieces an address names, among the episodes the caller may see (jgwill/Miadi#1430). A turn and a
 * diary page play them. An address no record names, or whose file is not stored, answers nothing, and so does a
 * name that two pieces or two episodes carry: the media door opens none of those either.
 */

import fs from "node:fs/promises"
import path from "node:path"
import type { ChronicleManifest } from "@miadi/episodic-memory-schema"
import type { PieceAddress } from "@/lib/piece-address"
import { chronicleRoot } from "./getManifest"
import { readPiecesOf, type PieceView } from "./pieces"

type Episode = ChronicleManifest["episodes"][number]

/** Pictures are shown by the page of their episode, not played. */
const PLAYS = new Set(["film", "music", "sound"])

async function piecesOf({ name, number, title }: Episode): Promise<PieceView[]> {
  const dir = path.join(chronicleRoot(), name)
  const rawYaml = await fs.readFile(/*turbopackIgnore: true*/ path.join(dir, "episode.yaml"), "utf8").catch(() => undefined)
  const pieces = await readPiecesOf(dir, rawYaml, number)
  return pieces
    .filter((piece) => PLAYS.has(piece.kind))
    .map((piece) => ({ ...piece, episode: { name, ...(number !== undefined ? { number } : {}), ...(title ? { title } : {}) } }))
}

/** The piece with the version the address names first, which is the one its card plays. Null when it is not stored. */
function playing(piece: PieceView, is: (version: PieceView["versions"][number]) => boolean): PieceView | null {
  const named = piece.versions.find(is)
  return named?.src ? { ...piece, versions: [named, ...piece.versions.filter((version) => version !== named)] } : null
}

/** What each address names, in the order asked. Null where it names nothing the caller may play. */
export async function piecesNamed(episodes: Episode[], addresses: PieceAddress[]): Promise<(PieceView | null)[]> {
  const read = new Map<string, Promise<PieceView[]>>()
  const once = (episode: Episode) => {
    const held = read.get(episode.name) ?? piecesOf(episode)
    read.set(episode.name, held)
    return held
  }
  return Promise.all(
    addresses.map(async (address) => {
      if ("digest" in address) {
        const src = `/media/o/${address.digest}?raw=1`
        const all = (await Promise.all(episodes.map(once))).flat()
        const piece = all.find((one) => one.versions.some((version) => version.src === src))
        return piece ? playing(piece, (version) => version.src === src) : null
      }
      const carrying = episodes.filter((episode) => episode.number === address.episode)
      if (carrying.length !== 1) return null
      const named = (await once(carrying[0]!)).filter((piece) => piece.name === address.name || piece.shortName === address.name)
      if (named.length !== 1) return null
      return playing(named[0]!, (version) => (address.version ? version.version === address.version : version.inForce))
    }),
  )
}
