import type { ReactNode } from "react"
import { notFound } from "next/navigation"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { accessDoor } from "@/components/community/access-door"
import { readEpisodeAudience } from "@miadi/episode-vessel"
import { episodeHiddenFromReader, getVisibleManifest } from "@/lib/chronicle-audience"
import { currentMayWrite } from "@/lib/session"
import { AudienceToggle } from "../components/AudienceToggle"
import { chronicleRoot } from "../lib/getManifest"
import { enrichManifest, enrichEntry } from "../lib/inference"
import { getEpisodeRoom, getVoicedEpisodes, type EpisodeRoom } from "../lib/episodeRoom"
import { hasReferences, prepareReferences } from "../lib/references"
import { episodeImageComponent } from "../lib/episodeImage"
import { readEpisodeAttention } from "../lib/attention"
import { readEpisodeCompositions } from "../lib/compositions"
import { EpisodeRoomView } from "../components/EpisodeRoom"
import { PALETTE, FONT_SANS, PROSE_VARS } from "../lib/theme"
import type { ChronicleEntryView } from "../lib/types"
import type { EpisodeManifestEntry } from "@miadi/episodic-memory-schema"

export const dynamic = "force-dynamic"

const ISSUE_RE = /^([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)#(\d+)$/

/**
 * Scripts, chapters, narration and revision notes that hold chronicle,
 * ceremony or circle references are rendered here, on the server, where the
 * reader's identity and the wheel are (app/chronicle/lib/references.tsx,
 * jgwill/Miadi#680). The room shows them as they come; texts without a
 * reference stay with the room's own reader. Keyed `<panel>:<part>`, the
 * same heading-id prefixes the room uses.
 */
async function referencedDocuments(room: EpisodeRoom, title?: string): Promise<Record<string, ReactNode>> {
  const texts: { key: string; idPrefix: string; md: string }[] = []
  const add = (panel: string, part: "script" | "narration" | "revision", md?: string) => {
    if (md && hasReferences(md)) texts.push({ key: `${panel}:${part}`, idPrefix: `${panel}-${part}-`, md })
  }
  add("script", "script", room.scriptMd)
  if (room.narrationIsMarkdown) add("narration", "narration", room.narrationText)
  for (const s of room.segments) {
    add(s.id, "script", s.scriptMd)
    if (s.narrationIsMarkdown) add(s.id, "narration", s.narrationText)
    add(s.id, "revision", s.revisionMd)
  }
  add("revision", "revision", room.revisionMd)
  if (texts.length === 0) return {}

  const references = await prepareReferences(texts.map((t) => t.md), { episodePath: room.name, externalLinksInNewTab: true })
  const img = episodeImageComponent(room.name)
  return Object.fromEntries(
    texts.map((t) => [
      t.key,
      <MarkdownDocument
        key={t.key}
        pageTitle={title}
        idPrefix={t.idPrefix}
        style={PROSE_VARS}
        urlTransform={references.urlTransform}
        components={{ a: references.a, img }}
      >
        {references.transform(t.md)}
      </MarkdownDocument>,
    ]),
  )
}

function issueLinks(refs: string[]) {
  return refs.map((ref) => {
    const m = ISSUE_RE.exec(ref.trim())
    if (!m) return { ref, url: null as string | null }
    return { ref, url: `https://github.com/${m[1]}/issues/${m[2]}` }
  })
}

export default async function EpisodeRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ episode: string }>
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}) {
  const { episode: raw } = await params
  const episode = decodeURIComponent(raw)
  // A chronicle-board link names the question it is about, so the room opens
  // on it instead of on the list holding it.
  const focusParam = (await searchParams)?.attention
  const focusAttentionId = Array.isArray(focusParam) ? focusParam[0] : focusParam

  // An episode marked for the community asks a visitor to sign in (jgwill/Miadi#712).
  if (await episodeHiddenFromReader(episode)) {
    const door = await accessDoor("signed-in", "This episode is shared with the community; it is not public yet.")
    if (door) return door
  }

  const room = await getEpisodeRoom(episode)
  if (!room) notFound()

  // What needs a human in THIS episode — read beside the room, shown first.
  const attention = await readEpisodeAttention(episode)

  // Where this episode came from: the studio compositions it records.
  const compositions = await readEpisodeCompositions(episode)

  const manifest = await getVisibleManifest()
  const enriched = enrichManifest(manifest, await getVoicedEpisodes())
  let entry: ChronicleEntryView | undefined = enriched.find((e) => e.name === episode)

  // Some folders on disk are not catalogued (no parseable number). Still render
  // a room, deriving direction/theme/arc from a synthetic entry.
  if (!entry) {
    const synthetic: EpisodeManifestEntry = {
      name: episode,
      nodeId: `chronicle:${episode}`,
      relativePath: `${episode}/episode.yaml`,
      number: room.number,
      slug: undefined,
      date: room.date,
      title: room.title,
      status: room.status,
      type: room.type,
      relations: [],
      structured: Boolean(room.title),
    }
    entry = enrichEntry(synthetic, new Map(), new Map(), new Map())
  }

  const documents = await referencedDocuments(room, entry.title)
  const admin = await currentMayWrite()

  return (
    <main style={{ background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS, minHeight: "100vh" }}>
      {admin ? <AudienceToggle episode={episode} audience={readEpisodeAudience(episode, { root: chronicleRoot() })} /> : null}
      <EpisodeRoomView
        entry={entry}
        room={room}
        issues={issueLinks(room.issueRefs)}
        attention={attention?.items}
        attentionError={attention?.parseError}
        focusAttentionId={focusAttentionId}
        compositions={compositions}
        documents={documents}
        catalog={enriched.map((e) => ({ name: e.name, number: e.number, title: e.title, date: e.date }))}
      />
    </main>
  )
}
