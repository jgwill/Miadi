/**
 * The film at an address of the Chronicle, `/chronicle/film/<episode>/<name>`, for the person who reads the page
 * (jgwill/Miadi#1309). The two words are those of its address at the media host. Null when they name no stored film,
 * and when its episode is not open to this person: the page says the same thing for both.
 */

import { getVisibleManifest } from "@/lib/chronicle-audience"
import { parsePieceAddress } from "@/lib/piece-address"
import { piecesNamed } from "./namedPieces"
import type { PieceView } from "./pieces"

export async function filmAtAddress(episode: string, name: string): Promise<PieceView | null> {
  const address = parsePieceAddress(`https://media.sanctuaireagentique.com/${episode}/${name}`)
  // One spelling: an address that says a version, a query or an encoded sign is not this page's.
  if (!address || "digest" in address || String(address.episode) !== episode || address.name !== name || address.version) return null
  const [film] = await piecesNamed((await getVisibleManifest()).episodes, [address])
  return film?.kind === "film" ? film : null
}
