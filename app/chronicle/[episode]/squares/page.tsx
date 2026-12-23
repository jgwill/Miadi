import fs from "node:fs"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { JSON_SCHEMA, load } from "js-yaml"
import { readThreadRecord } from "@miadi/squares-ui"
import { accessDoor } from "@/components/community/access-door"
import { episodeHiddenFromReader, readerIsSignedIn } from "@/lib/chronicle-audience"
import { forReader } from "@/lib/host-text"
import { pageTitle } from "@/lib/page-title"
import { getEpisodeRoom, resolveWithinRoot } from "../../lib/episodeRoom"
import { openPageOfNumber } from "../../lib/numberDoor"
import { EpisodeSquares } from "../../components/EpisodeSquares"
import { PALETTE, FONT_SANS } from "../../lib/theme"

export const dynamic = "force-dynamic"

/**
 * An episode's plot threads as squares, during ceremony: one square per thread
 * (or per session, when the record names sessions), each opening onto its
 * beats in date order, with lights for the latest day, a state or one thread.
 * Reads `<episode>/threads.yaml` and nothing else; writes nothing.
 * Ref: jgwill/Miadi#780.
 */

function readThreads(episode: string): unknown {
  const file = resolveWithinRoot(episode, "threads.yaml")
  if (!file) return null
  try {
    return load(fs.readFileSync(file, "utf8"), { schema: JSON_SCHEMA })
  } catch {
    return null
  }
}

export async function generateMetadata({ params }: { params: Promise<{ episode: string }> }): Promise<Metadata> {
  const episode = decodeURIComponent((await params).episode)
  if (await episodeHiddenFromReader(episode)) return {}
  const room = await getEpisodeRoom(episode, { episodeVoices: async () => [] })
  if (!room) return {}
  return { title: pageTitle(room.number !== undefined ? `E${String(room.number).padStart(3, "0")} Squares` : "Squares") }
}

export default async function EpisodeSquaresPage({ params, searchParams }: { params: Promise<{ episode: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const episode = decodeURIComponent((await params).episode)
  await openPageOfNumber(episode, ["squares"], searchParams)

  // The room's own door: an episode for the community asks a visitor to sign in (jgwill/Miadi#712).
  if (await episodeHiddenFromReader(episode)) {
    const door = await accessDoor("signed-in", "This episode is shared with the community; it is not public yet.")
    if (door) return door
  }

  const room = await getEpisodeRoom(episode, { episodeVoices: async () => [] })
  if (!room) notFound()

  const address = room.number !== undefined ? `miadi-chronicle:${room.number}` : undefined
  const record = readThreadRecord(forReader(readThreads(episode), await readerIsSignedIn()), address ? { episodeAddress: address } : {})
  const title = `E${room.number ?? ""} ${room.title ?? episode}`.trim()

  return (
    <main style={{ background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS, minHeight: "100vh" }}>
      <EpisodeSquares
        episode={episode}
        title={title}
        record={record}
        deskHref={room.number !== undefined ? `/ncp/desk/${room.number}` : null}
      />
    </main>
  )
}
