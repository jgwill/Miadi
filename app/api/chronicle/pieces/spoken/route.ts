/**
 * Where finished pieces were spoken about, for the person who asks (jgwill/Miadi#1430). A turn or a diary entry speaks
 * about the pieces kept beside its words (`media` on the wheel) and those its words name.
 *
 *   GET /api/chronicle/pieces/spoken?episode=<folder name>
 *
 * The pieces that people named in this episode's ceremonies: `{ pieces: [{ address, piece, said: [{ ceremony, in, id, at }] }] }`,
 * the last one spoken about first.
 *
 *   GET /api/chronicle/pieces/spoken?address=<address of a piece>
 *
 * The turns and the diary entries of any ceremony that speak about this piece, in any of its versions:
 * `{ said: [{ ceremony, in, id, at, who, called }] }`, the last first. `called` names the ceremony: its circle, or what
 * kind it is.
 *
 * Two rules apply, each as its own page applies it: only a ceremony this person may read is read out, and only a piece
 * in an episode this person may open is shown. What either leaves out is not said, not even as a number.
 */

import { NextResponse } from "next/server"
import { circleFromNode, personFromNode } from "@medicine-wheel/community-identity"
import { mediaDigest } from "@miadi/episodic-memory-schema"
import { ceremonyReader } from "@/lib/ceremony-access"
import { ceremonyTypeLabel } from "@/lib/ceremony-view"
import { getVisibleManifestFor } from "@/lib/chronicle-audience"
import { EPISODE_PATH } from "@/lib/episode-wheel"
import { requireIdentity, wheelFailure, type Identity } from "@/lib/identity"
import { eachPieceOnce, parsePieceAddress, pieceAddressesOf, type PieceAddress, type Said } from "@/lib/piece-address"
import { splitResponses } from "@/lib/turn-response"
import { wheel } from "@/lib/wheel"
import { piecesNamed } from "@/app/chronicle/lib/namedPieces"
import type { PieceView, SaidAt, SaidBy, SpokenPiece } from "@/app/chronicle/lib/pieces"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const MOST = 24
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })
const newestFirst = (a: { at: string }, b: { at: string }) => Date.parse(b.at) - Date.parse(a.at)

export async function GET(request: Request) {
  const gate = await requireIdentity(request)
  if (gate.response) return gate.response
  const asked = new URL(request.url).searchParams
  const address = asked.get("address")
  return address === null ? spokenInEpisode(request, gate.identity, asked.get("episode") ?? "") : spokenOfPiece(request, gate.identity, address)
}

async function spokenInEpisode(request: Request, identity: Identity, folder: string) {
  if (!EPISODE_PATH.test(folder)) return reply({ error: "episode is the name of an episode's folder" }, 400)
  const { episodes } = await getVisibleManifestFor(request)
  if (!episodes.some((episode) => episode.name === folder)) return reply({ error: "No such episode" }, 404)
  try {
    const canRead = ceremonyReader(identity, { agentView: true })
    const held = (await wheel().ceremonies.list({ episode_path: folder, limit: "all" })).items
    const readable = (await Promise.all(held.map(async (ceremony) => ((await canRead(ceremony)) ? [ceremony.id] : [])))).flat()
    if (readable.length === 0) return reply({ pieces: [] })
    const [beats, diaries] = await Promise.all([
      wheel().beats.list({ limit: "all" }),
      Promise.all(readable.map((id) => wheel().diary.list({ ceremony_id: id, limit: "all" }))),
    ])

    const heard: { said: Said; where: SaidAt }[] = []
    readable.forEach((ceremony, i) => {
      const { turns } = splitResponses(beats.items.filter((beat) => beat.ceremonies?.includes(ceremony)))
      for (const turn of turns) heard.push({ said: { text: turn.prose ?? turn.description, media: turn.media }, where: { ceremony, in: "turn", id: turn.id, at: turn.timestamp } })
      for (const entry of diaries[i]!.items) heard.push({ said: { text: entry.content, media: entry.media }, where: { ceremony, in: "diary", id: entry.id, at: entry.timestamp } })
    })

    const addresses = [...new Set(heard.flatMap(({ said }) => pieceAddressesOf(said)))]
    const found = await piecesNamed(episodes, addresses.map((address) => parsePieceAddress(address)!))
    const at = new Map(addresses.map((address, i) => [address, found[i]!]))
    // Two addresses may name one version: a short one, and the file's own. They are one piece here.
    const pieces = new Map<string, SpokenPiece>()
    for (const { said, where } of heard) {
      const named = pieceAddressesOf(said).flatMap((address) => { const piece = at.get(address); return piece ? [{ address, piece }] : [] })
      for (const { address, piece } of eachPieceOnce(named, said.media)) {
        const key = piece.versions[0]!.src!
        const known = pieces.get(key) ?? { address, piece, said: [] }
        pieces.set(key, { ...known, said: [...known.said, where].sort(newestFirst) })
      }
    }
    const newest = [...pieces.values()].sort((a, b) => newestFirst(a.said[0]!, b.said[0]!))
    return reply({ pieces: newest.slice(0, MOST) })
  } catch (err) {
    return wheelFailure(err, "the pieces spoken about in an episode")
  }
}

/** The digests of a piece's stored versions. */
const digestsOf = (piece: PieceView | null | undefined) => (piece?.versions ?? []).flatMap((version) => mediaDigest(version.address) ?? [])

async function spokenOfPiece(request: Request, identity: Identity, address: string) {
  const asked = parsePieceAddress(address)
  if (!asked) return reply({ error: "address is the address of a finished piece" }, 400)
  const { episodes } = await getVisibleManifestFor(request)
  const [piece] = await piecesNamed(episodes, [asked])
  // The same answer for a piece nothing names and for one this person may not open.
  if (!piece) return reply({ said: [] })
  try {
    const [beats, diary] = await Promise.all([wheel().beats.list({ limit: "all" }), wheel().diary.list({ limit: "all" })])
    const heard: { said: Said; ceremonies: readonly string[]; by?: string; name?: string; where: Omit<SaidAt, "ceremony"> }[] = [
      ...splitResponses(beats.items).turns.map((turn) => ({ said: { text: turn.prose ?? turn.description, media: turn.media }, ceremonies: turn.ceremonies ?? [], by: turn.speaker, where: { in: "turn" as const, id: turn.id, at: turn.timestamp } })),
      ...diary.items.map(({ metadata, ...entry }) => ({ said: { text: entry.content, media: entry.media }, ceremonies: typeof metadata?.ceremony_id === "string" ? [metadata.ceremony_id] : [], by: entry.participant, name: typeof metadata?.participant_name === "string" ? metadata.participant_name : undefined, where: { in: "diary" as const, id: entry.id, at: entry.timestamp } })),
    ]

    // Every address that opens this piece: each stored file's own, and the short ones as the media door reads them today.
    const files = new Set(digestsOf(piece))
    const short = new Map<string, PieceAddress>()
    for (const { said } of heard) {
      for (const one of pieceAddressesOf(said)) {
        const named = parsePieceAddress(one)!
        if (!("digest" in named) && named.episode === piece.episode?.number) short.set(one, named)
      }
    }
    const opened = await piecesNamed(episodes, [...short.values()])
    const opens = new Set([...short.keys()].filter((_, i) => digestsOf(opened[i]).some((digest) => files.has(digest))))
    const speaksOfIt = (said: Said) => pieceAddressesOf(said).some((one) => { const named = parsePieceAddress(one)!; return "digest" in named ? files.has(named.digest) : opens.has(one) })

    const canRead = ceremonyReader(identity, { agentView: true })
    const once = <T,>(read: (id: string) => Promise<T>) => {
      const held = new Map<string, Promise<T>>()
      return (id: string) => held.get(id) ?? held.set(id, read(id)).get(id)!
    }
    const readable = once(async (id) => {
      const ceremony = await wheel().ceremonies.get(id)
      return ceremony && (await canRead(ceremony)) ? ceremony : null
    })
    // A name is a courtesy: without it the way to the turn still stands.
    const personName = once(async (id) => personFromNode(await wheel().nodes.get(id).catch(() => null))?.name)
    const circleName = once(async (id) => circleFromNode(await wheel().nodes.get(id).catch(() => null))?.name)

    const said = await Promise.all(
      heard.filter((one) => speaksOfIt(one.said)).map(async ({ ceremonies, by, name, where }): Promise<SaidBy[]> => {
        for (const id of ceremonies) {
          const ceremony = await readable(id)
          if (!ceremony) continue
          const who = name ?? (by ? await personName(by) : undefined)
          const circle = ceremony.circle_id ? await circleName(ceremony.circle_id) : undefined
          return [{ ceremony: id, ...where, ...(who ? { who } : {}), called: circle ?? ceremonyTypeLabel(ceremony.type) }]
        }
        return []
      }),
    )
    return reply({ said: said.flat().sort(newestFirst) })
  } catch (err) {
    return wheelFailure(err, "where a piece was spoken about")
  }
}
