import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { accessDoor, ClosedDoor } from "@/components/community/access-door"
import { episodeHiddenFromReader } from "@/lib/chronicle-audience"
import { pageTitle } from "@/lib/page-title"
import { readerExchangeFrom } from "@/lib/private-exchange"
import { readerMayOpenCompanion, readerStartsHere } from "@/lib/companion-place"
import { currentMayWrite } from "@/lib/session"
import { COMPANION_SEATS } from "@miadi/companion-ui/seat"
import { getEpisodeRoom } from "../../lib/episodeRoom"
import { readEpisodeDrawings } from "../../lib/drawings"
import { companionLinks, readEpisodeCompanion } from "../../lib/episodeCompanion"
import { openPageOfNumber } from "../../lib/numberDoor"
import { EpisodeConversation } from "../../components/EpisodeCompanion"
import { PALETTE, FONT_SANS } from "../../lib/theme"

export const dynamic = "force-dynamic"

/**
 * The whole conversation an episode held with its companion seat: the person's takes
 * and the seat's replies in order, each with its playback, the seat, and the forks it
 * drove. The room's Companion card links here (jgwill/Miadi#781).
 */

export async function generateMetadata({ params }: { params: Promise<{ episode: string }> }): Promise<Metadata> {
  const episode = decodeURIComponent((await params).episode)
  // An episode for the community keeps its name from a visitor, as its room does (jgwill/Miadi#712).
  if (await episodeHiddenFromReader(episode)) return {}
  const room = await getEpisodeRoom(episode, { episodeVoices: async () => [] })
  if (!room) return {}
  return { title: pageTitle(room.number !== undefined ? `E${String(room.number).padStart(3, "0")} Talk` : "Conversation") }
}

export default async function EpisodeConversationPage({ params, searchParams }: { params: Promise<{ episode: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const episode = decodeURIComponent((await params).episode)
  await openPageOfNumber(episode, ["companion"], searchParams)

  // The room's own door: an episode for the community asks a visitor to sign in (jgwill/Miadi#712).
  if (await episodeHiddenFromReader(episode)) {
    const door = await accessDoor("signed-in", "This episode is shared with the community; it is not public yet.")
    if (door) return door
  }

  const room = await getEpisodeRoom(episode)
  if (!room) notFound()

  // A public episode shows a visitor its texts, never this conversation (jgwill/Miadi#1367).
  const conversationDoor = await accessDoor("signed-in", "What a companion and a person say to each other is read by people signed in.", false)
  if (conversationDoor) return conversationDoor
  // Signing in opens the room. The conversation opens by a seat, from one moment on (jgwill/Miadi#1427).
  const from = await readerExchangeFrom(room.name)
  if (from === null) return <ClosedDoor title="This conversation is private" message="It opens to the people seated in the episode's Root Circle. Whoever facilitates it can give a seat." />

  const mayWrite = await currentMayWrite()
  const voicesRead = !room.ledgerUnread
  const { thread, forks, takesWithheld } = readEpisodeCompanion(episode, room.companionVoices, { mayWrite, voicesRead, from })
  // The phone page asks nobody to sign in: its address is for a person who may open a companion.
  const links = mayWrite && (await readerMayOpenCompanion()) ? await companionLinks(episode, room.number, thread) : []
  const startable = mayWrite ? COMPANION_SEATS : await readerStartsHere(room.name)
  const title = `E${room.number ?? ""} ${room.title ?? episode}`.trim()
  // The drawings the room's board draws: a mark on one of them opens there.
  const drawingFiles = thread.marks > 0 ? (readEpisodeDrawings(episode)?.drawings.map((d) => d.file) ?? []) : []

  return (
    <main style={{ background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS, minHeight: "100vh" }}>
      <EpisodeConversation
        episode={episode}
        thread={thread}
        mayWrite={mayWrite}
        startable={startable}
        links={links}
        seats={COMPANION_SEATS}
        forks={forks}
        takesWithheld={takesWithheld}
        voicesRead={voicesRead}
        title={title}
        drawingFiles={drawingFiles}
      />
    </main>
  )
}
