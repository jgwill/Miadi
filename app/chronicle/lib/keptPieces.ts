/**
 * The pieces a turn or a diary entry keeps beside its words, as `media` on the wheel (jgwill/Miadi#1430).
 *
 * Each is kept by the address of the exact file, `miadi-media:<sha256>`: a short address opens the version in force the
 * day it is read, and a turn was about the one that was heard. The words are never changed.
 */

import { MediaMentionsSchema, MEDIA_MENTIONS_MAX, type MediaMention } from "@medicine-wheel/ontology-core"
import { mediaDigest } from "@miadi/episodic-memory-schema"
import { getVisibleManifestFor } from "@/lib/chronicle-audience"
import { parsePieceAddress, pieceAddressesIn } from "@/lib/piece-address"
import { piecesNamed } from "./namedPieces"

export const MEDIA_FORM = `media is a list of at most ${MEDIA_MENTIONS_MAX} pieces, each { address, title? }. An address is <scheme>:<path>, such as miadi-media:<sha256> or https://…`

/** The `media` of a request's body, or null when its form is wrong. A body without one sends none. */
export function sentPieces(media: unknown): MediaMention[] | null {
  if (media === undefined) return []
  const read = MediaMentionsSchema.safeParse(media)
  return read.success ? read.data : null
}

/**
 * What to keep: the pieces sent, then those the words name, each file once, twelve at most. A piece this person may not
 * open, that no record names or that is not stored is left out, and nothing says which, as `GET /api/chronicle/pieces`
 * does. A title is kept only when it was sent: one read from a record would tell it to everyone who reads the turn.
 */
export async function piecesToKeep(request: Request, sent: readonly MediaMention[], words: string): Promise<MediaMention[]> {
  const asked = [...sent, ...pieceAddressesIn(words).map((address): MediaMention => ({ address }))].flatMap(({ address, title }) => {
    const named = parsePieceAddress(address)
    return named ? [{ named, title }] : []
  })
  if (asked.length === 0) return []
  // Where the chronicle cannot be read, the words still hold the addresses they name, so nobody is kept from speaking.
  // A piece sent apart from the words would be lost without a sign: that is an error.
  const episodes = await getVisibleManifestFor(request).then((manifest) => manifest.episodes, (error: unknown) => {
    if (sent.length > 0) throw error
    console.warn("[pieces] the chronicle was not read, so a turn keeps its pieces in its words only:", error)
    return []
  })
  const found = await piecesNamed(episodes, asked.map(({ named }) => named))
  const kept = new Map<string, MediaMention>()
  asked.forEach(({ title }, i) => {
    const digest = mediaDigest(found[i]?.versions[0]?.address)
    if (!digest || kept.has(digest)) return
    kept.set(digest, { address: `miadi-media:${digest}`, ...(title ? { title } : {}) })
  })
  return [...kept.values()].slice(0, MEDIA_MENTIONS_MAX)
}
