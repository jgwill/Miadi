/** The Chronicle's films, or its music, across the episodes this page's reader may see (jgwill/Miadi#1430). */

import fs from "node:fs/promises"
import path from "node:path"
import { getVisibleManifest } from "@/lib/chronicle-audience"
import { chronicleRoot } from "./getManifest"
import { readPiecesOf, type PieceView, type ShelfKind } from "./pieces"

/** When the version in force was made, else the episode's own date. 0 when neither says. */
function madeAt(piece: PieceView, episodeDate: string | undefined): number {
  return Date.parse(piece.versions[0]?.at ?? "") || Date.parse(episodeDate ?? "") || 0
}

/** The pieces of one kind, newest first. */
export async function listPieces(kind: ShelfKind): Promise<PieceView[]> {
  const { episodes } = await getVisibleManifest()
  const root = chronicleRoot()
  const found = await Promise.all(
    episodes.map(async ({ name, number, title, date }) => {
      const dir = path.join(root, name)
      const rawYaml = await fs.readFile(/*turbopackIgnore: true*/ path.join(dir, "episode.yaml"), "utf8").catch(() => undefined)
      const pieces = await readPiecesOf(dir, rawYaml, number)
      return pieces
        .filter((piece) => piece.kind === kind)
        .map((piece) => ({ at: madeAt(piece, date), piece: { ...piece, episode: { name, ...(number !== undefined ? { number } : {}), ...(title ? { title } : {}) } } }))
    }),
  )
  return found.flat().sort((a, b) => b.at - a.at).map(({ piece }) => piece)
}
