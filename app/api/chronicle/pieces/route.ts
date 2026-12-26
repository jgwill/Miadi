/**
 *   GET /api/chronicle/pieces?address=<address>[&address=…]
 *
 * The finished pieces that addresses in a turn or a diary page name, for the person who reads it (jgwill/Miadi#1430):
 * `{ pieces: [{ address, piece }] }`, at most six. An address is `https://media.sanctuaireagentique.com/<episode>/<name>`,
 * with `/v2` for one version, or `miadi-media:<sha256>`. One that no record names, that is not stored, or that sits in an
 * episode the caller may not open is left out, and the answer never says which. A visitor is refused, as the door refuses them.
 */

import { NextResponse } from "next/server"
import { getVisibleManifestFor, requestIsSignedIn } from "@/lib/chronicle-audience"
import { parsePieceAddress } from "@/lib/piece-address"
import { piecesNamed } from "@/app/chronicle/lib/namedPieces"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function GET(request: Request) {
  if (!(await requestIsSignedIn(request))) return reply({ error: "sign_in", message: "A finished piece plays for a person signed in to Miadi." }, 401)
  const asked = [...new Set(new URL(request.url).searchParams.getAll("address"))].slice(0, 6)
  const named = asked.flatMap((address) => {
    const parsed = parsePieceAddress(address)
    return parsed ? [{ address, parsed }] : []
  })
  if (named.length === 0) return reply({ pieces: [] })
  const { episodes } = await getVisibleManifestFor(request)
  const pieces = await piecesNamed(episodes, named.map((one) => one.parsed))
  return reply({ pieces: named.flatMap(({ address }, i) => (pieces[i] ? [{ address, piece: pieces[i] }] : [])) })
}
