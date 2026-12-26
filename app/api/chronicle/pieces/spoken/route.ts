/**
 *   GET /api/chronicle/pieces/spoken?episode=<folder name>
 *
 * The finished pieces that people named in this episode's ceremonies, for the person who asks (jgwill/Miadi#1430):
 * `{ pieces: [{ address, piece, said: [{ ceremony, in, id, at }] }] }`, the last one spoken about first. Two rules apply,
 * each as its own page applies it: only a ceremony this person may read is read, and only a piece in an episode this
 * person may open is shown. What either leaves out is not said.
 */

import { NextResponse } from "next/server"
import { ceremonyReader } from "@/lib/ceremony-access"
import { getVisibleManifestFor } from "@/lib/chronicle-audience"
import { EPISODE_PATH } from "@/lib/episode-wheel"
import { requireIdentity, wheelFailure } from "@/lib/identity"
import { parsePieceAddress, pieceAddressesIn } from "@/lib/piece-address"
import { splitResponses } from "@/lib/turn-response"
import { wheel } from "@/lib/wheel"
import { piecesNamed } from "@/app/chronicle/lib/namedPieces"
import type { SaidAt, SpokenPiece } from "@/app/chronicle/lib/pieces"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const MOST = 24
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function GET(request: Request) {
  const gate = await requireIdentity(request)
  if (gate.response) return gate.response
  const folder = new URL(request.url).searchParams.get("episode") ?? ""
  if (!EPISODE_PATH.test(folder)) return reply({ error: "episode is the name of an episode's folder" }, 400)
  const { episodes } = await getVisibleManifestFor(request)
  if (!episodes.some((episode) => episode.name === folder)) return reply({ error: "No such episode" }, 404)
  try {
    const canRead = ceremonyReader(gate.identity, { agentView: true })
    const held = (await wheel().ceremonies.list({ episode_path: folder, limit: "all" })).items
    const readable = (await Promise.all(held.map(async (ceremony) => ((await canRead(ceremony)) ? [ceremony.id] : [])))).flat()
    if (readable.length === 0) return reply({ pieces: [] })
    const [beats, diaries] = await Promise.all([
      wheel().beats.list({ limit: "all" }),
      Promise.all(readable.map((id) => wheel().diary.list({ ceremony_id: id, limit: "all" }))),
    ])

    const said = new Map<string, SaidAt[]>()
    const hear = (text: string | undefined, where: SaidAt) => {
      for (const address of pieceAddressesIn(text ?? "")) said.set(address, [...(said.get(address) ?? []), where])
    }
    readable.forEach((ceremony, i) => {
      const { turns } = splitResponses(beats.items.filter((beat) => beat.ceremonies?.includes(ceremony)))
      for (const turn of turns) hear(turn.prose ?? turn.description, { ceremony, in: "turn", id: turn.id, at: turn.timestamp })
      for (const entry of diaries[i]!.items) hear(entry.content, { ceremony, in: "diary", id: entry.id, at: entry.timestamp })
    })

    // Two addresses may name one version: a short one, and the file's own. They are one piece here.
    const addresses = [...said.keys()]
    const found = await piecesNamed(episodes, addresses.map((address) => parsePieceAddress(address)!))
    const pieces = new Map<string, SpokenPiece>()
    addresses.forEach((address, i) => {
      const piece = found[i]
      if (!piece) return
      const key = piece.versions[0]!.src!
      const known = pieces.get(key)
      pieces.set(key, { address: known?.address ?? address, piece: known?.piece ?? piece, said: [...(known?.said ?? []), ...said.get(address)!].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)) })
    })
    const newest = [...pieces.values()].sort((a, b) => Date.parse(b.said[0]!.at) - Date.parse(a.said[0]!.at))
    return reply({ pieces: newest.slice(0, MOST) })
  } catch (err) {
    return wheelFailure(err, "the pieces spoken about in an episode")
  }
}
