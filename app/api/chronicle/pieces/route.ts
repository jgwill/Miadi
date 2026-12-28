/**
 *   GET /api/chronicle/pieces?address=<address>[&address=…]
 *
 * The finished pieces that addresses in a turn or a diary page name, for the person who reads it (jgwill/Miadi#1430):
 * `{ pieces: [{ address, piece }] }`, at most twelve. An address is `https://media.sanctuaireagentique.com/<episode>/<name>`,
 * with `/v2` for one version, or `miadi-media:<sha256>`. One that no record names, that is not stored, or that sits in an
 * episode the caller may not open is left out, and the answer never says which. A visitor is refused, as the door refuses them.
 *
 *   GET /api/chronicle/pieces
 *
 * With no address it answers the films and the music the caller may name, newest first, each with the address that opens
 * it: what "Add a piece" lists. One with no stored file is left out, because its address would play nothing.
 */

import { NextResponse } from "next/server"
import { getVisibleManifestFor, requestIsSignedIn } from "@/lib/chronicle-audience"
import { readableFromPhonePage } from "@/lib/phone-page-origin"
import { MOST_PIECES, parsePieceAddress } from "@/lib/piece-address"
import { piecesNamed } from "@/app/chronicle/lib/namedPieces"
import { piecesIn } from "@/app/chronicle/lib/pieceList"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function GET(request: Request) {
  // A companion's phone page asks too, from its own address and with its reader's sign-in here, to play a piece in a card.
  return readableFromPhonePage(request, await answer(request))
}

async function answer(request: Request) {
  if (!(await requestIsSignedIn(request))) return reply({ error: "sign_in", message: "A finished piece plays for a person signed in to Miadi." }, 401)
  const addresses = new URL(request.url).searchParams.getAll("address")
  if (addresses.length === 0) {
    const pieces = await piecesIn((await getVisibleManifestFor(request)).episodes, ["film", "music"])
    return reply({
      pieces: pieces.flatMap((piece) => {
        const [inForce] = piece.versions
        // The short address when it is one a turn is read for, else the file's own.
        const address = piece.href && parsePieceAddress(piece.href) ? piece.href : inForce?.address
        return inForce?.src && address ? [{ address, piece }] : []
      }),
    })
  }
  const asked = [...new Set(addresses)].slice(0, MOST_PIECES)
  const named = asked.flatMap((address) => {
    const parsed = parsePieceAddress(address)
    return parsed ? [{ address, parsed }] : []
  })
  if (named.length === 0) return reply({ pieces: [] })
  const { episodes } = await getVisibleManifestFor(request)
  const pieces = await piecesNamed(episodes, named.map((one) => one.parsed))
  return reply({ pieces: named.flatMap(({ address }, i) => (pieces[i] ? [{ address, piece: pieces[i] }] : [])) })
}
