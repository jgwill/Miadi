import fs from "node:fs"
import Link from "next/link"
import type { ReactNode } from "react"
import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { pageTitle } from "@/lib/page-title"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { accessDoor } from "@/components/community/access-door"
import { readEpisodeAudience, readEpisodeSummary } from "@miadi/episode-vessel"
import { episodeHiddenFromReader, getVisibleManifest, readerIsSignedIn } from "@/lib/chronicle-audience"
import { FROM_THE_START, readerExchangeFrom, readFrom, readingVoices } from "@/lib/private-exchange"
import { readerMayOpenCompanion, readerStartsHere } from "@/lib/companion-place"
import { currentMayWrite } from "@/lib/session"
import { AudienceToggle } from "../components/AudienceToggle"
import { chronicleRoot } from "../lib/getManifest"
import { enrichManifest, enrichEntry } from "../lib/inference"
import { episodeNumberRoute } from "../lib/resolveRef"
import { reviewToLink } from "../lib/linkReview"
import { segmentForVisitor, segmentStem } from "../lib/segments"
import { segmentFocus } from "../lib/segmentFocus"
import { EPISODE_SEGMENT_PARAM, parseMiadiChronicleUri } from "../lib/dsl"
import { toLineageWeb } from "../lib/lineageWeb"
import { getEpisodeRoom, getVoicedEpisodes, resolveWithinRoot, type EpisodeRoom } from "../lib/episodeRoom"
import { hasReferences, prepareReferences } from "../lib/references"
import { episodeFileUrl, episodeImageComponent } from "../lib/episodeImage"
import { readEpisodeAttention } from "../lib/attention"
import { readEpisodeCompositions } from "../lib/compositions"
import { readEpisodeMedia } from "../lib/episodeMedia"
import { companionLinks, readEpisodeCompanion } from "../lib/episodeCompanion"
import { COMPANION_SEATS } from "@miadi/companion-ui/seat"
import { companionRepliesDir, readCompanionReplies, readRootCeremony } from "@miadi/companion-ui/node"
import { readEpisodeDrawings } from "../lib/drawings"
import { teachingsOf } from "@/packages/teachings/src/index"
import { companionStateDir, readCompanionPresence } from "../lib/companionPresence"
import { EpisodeRoomView } from "../components/EpisodeRoom"
import { crossingBeltsOf } from "../lib/belts"
import { roomThreads } from "../lib/threads"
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
  const texts: { key: string; idPrefix: string; md: string; shown?: string }[] = []
  // `shown`: the title the room already says above the text, so the document does not say it twice.
  const add = (panel: string, part: "script" | "narration" | "revision", md?: string, shown = title) => {
    if (md && hasReferences(md)) texts.push({ key: `${panel}:${part}`, idPrefix: `${panel}-${part}-`, md, shown })
  }
  add("script", "script", room.scriptMd)
  if (room.narrationIsMarkdown) add("narration", "narration", room.narrationText)
  for (const s of room.segments) {
    add(s.id, "script", s.scriptMd, s.title)
    if (s.narrationIsMarkdown) add(s.id, "narration", s.narrationText)
    add(s.id, "revision", s.revisionMd)
  }
  add("revision", "revision", room.revisionMd)
  if (texts.length === 0) return {}
  // A chapter that an address can name hands over the address of each of its headings (jgwill/Miadi#1347).
  const addressed = room.segments.filter((s) => segmentStem(s, room.segments) !== null).map((s) => `${s.id}-`)

  const references = await prepareReferences(texts.map((t) => t.md), { episodePath: room.name, externalLinksInNewTab: true })
  const img = episodeImageComponent(room.name)
  return Object.fromEntries(
    texts.map((t) => [
      t.key,
      <MarkdownDocument
        key={t.key}
        pageTitle={t.shown}
        idPrefix={t.idPrefix}
        style={PROSE_VARS}
        urlTransform={references.urlTransform}
        components={{ a: references.a, img }}
        copiesPassages={addressed.some((prefix) => t.idPrefix.startsWith(prefix))}
      >
        {references.transform(t.md)}
      </MarkdownDocument>,
    ]),
  )
}

/**
 * A public episode's link preview carries its cover (D4 of the episode images
 * proposal, Guillaume 2026-10-07: "yes"). An episode for the community keeps
 * its cover inside the room, and so does one with no cover. jgwill/Miadi#743.
 */
export async function generateMetadata({ params }: { params: Promise<{ episode: string }> }): Promise<Metadata> {
  const episode = decodeURIComponent((await params).episode)
  let summary: ReturnType<typeof readEpisodeSummary>
  try {
    summary = readEpisodeSummary(episode, { root: chronicleRoot() })
  } catch {
    return {}
  }
  // The tab names the episode by its number; the link preview carries its title.
  const tab: Metadata = { title: pageTitle(`E${summary.numberLabel}`) }
  const title = `E${summary.numberLabel} ${summary.title} — Miadi Chronicle`
  if (summary.audience !== "public" || !summary.cover || /(^|\/)\.\.(\/|$)/.test(summary.cover)) return tab
  const head = await headers()
  // A proxy may send a list ("a, b"); the first is the one the reader used. A
  // value that is not a host leaves the preview without a base, never a 500.
  const first = (value: string | null) => value?.split(",")[0]?.trim() || null
  const host = first(head.get("x-forwarded-host")) ?? first(head.get("host"))
  const forwarded = first(head.get("x-forwarded-proto"))
  const proto = forwarded === "http" || forwarded === "https" ? forwarded : host?.startsWith("localhost") || host?.startsWith("127.") ? "http" : "https"
  let base: URL | null = null
  try {
    base = host && /^[A-Za-z0-9.-]+(?::\d+)?$/.test(host) ? new URL(`${proto}://${host}`) : null
  } catch {
    base = null
  }
  const image = episodeFileUrl(episode, summary.cover)
  return {
    ...tab,
    ...(base ? { metadataBase: base } : {}),
    openGraph: { title, ...(summary.goal ? { description: summary.goal } : {}), images: [{ url: image }] },
    twitter: { card: "summary_large_image", title, images: [image] },
  }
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
  // A number opens its episode's room. It is looked up in the catalog this reader
  // may see, so a community episode's folder name never reaches a visitor, who
  // falls through to the door below.
  if (/^\d+$/.test(episode)) {
    const route = episodeNumberRoute(episode, enrichManifest(await getVisibleManifest()))
    if (route) {
      const query = new URLSearchParams()
      for (const [key, value] of Object.entries((await searchParams) ?? {})) {
        for (const one of [value].flat()) if (one !== undefined) query.append(key, one)
      }
      // `/chronicle/598/2` goes to the folder's page on that chapter, which the bar then names.
      const chapter = parseMiadiChronicleUri(`miadi-chronicle:${episode}/${query.get(EPISODE_SEGMENT_PARAM)}`)?.episodeSegment
      if (chapter) query.delete(EPISODE_SEGMENT_PARAM)
      const place = chapter ? `${route}/${chapter}` : route
      redirect(query.size > 0 ? `${place}?${query}` : place)
    }
  }
  // A chronicle-board link names the question it is about, so the room opens
  // on it instead of on the list holding it.
  const focusParam = (await searchParams)?.attention
  const focusAttentionId = Array.isArray(focusParam) ? focusParam[0] : focusParam
  // A link that brings a review (`?review=<review>`) opens the Reviews card with
  // the add-review form open and the review filled in (app/chronicle/lib/linkReview.ts).
  const linkReview = reviewToLink((await searchParams)?.review)

  // An episode marked for the community asks a visitor to sign in (jgwill/Miadi#712).
  if (await episodeHiddenFromReader(episode)) {
    const door = await accessDoor("signed-in", "This episode is shared with the community; it is not public yet.")
    if (door) return door
  }

  const room = await getEpisodeRoom(episode)
  if (!room) notFound()

  // A chapter's address opens the room on it: `?segment=chapter-03`, or its whole stem (DSL SPEC §15).
  const segmentParam = (await searchParams)?.[EPISODE_SEGMENT_PARAM]
  const segment = segmentFocus(Array.isArray(segmentParam) ? segmentParam[0] : segmentParam, room.segments)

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
  const media = await readEpisodeMedia(episode)
  const admin = await currentMayWrite()
  // What a companion and a person say to each other, on the page, by voice or on a drawing,
  // is for the people its conversation opens to, from the moment it does (jgwill/Miadi#1367, #1427).
  const from = await readerExchangeFrom(episode)
  const readsExchange = from !== null
  const signedIn = from === FROM_THE_START || (await readerIsSignedIn())
  // The conversation with the companion seat, not its voices one by one (jgwill/Miadi#781).
  // The card carries the latest exchange; the conversation page carries the rest.
  const { thread } = readEpisodeCompanion(episode, room.companionVoices, { mayWrite: admin, voicesRead: !room.ledgerUnread, from: from ?? undefined })
  const presence = readCompanionPresence(companionStateDir(), room.name)
  // A person given the permission to start a companion finds the opener where their seat opens the episode (jgwill/Miadi#1427).
  const startable = admin ? COMPANION_SEATS : readsExchange ? await readerStartsHere(room.name) : []
  const companion =
    readsExchange && (thread.turns.length > 0 || startable.length > 0)
      ? {
          thread: { ...thread, turns: thread.turns.slice(-2) },
          mayWrite: admin,
          startable,
          // The phone page asks nobody to sign in: its address is for a person who may open a companion.
          links: admin && (await readerMayOpenCompanion()) ? await companionLinks(episode, room.number, thread) : [],
          seats: COMPANION_SEATS,
          voicesRead: !room.ledgerUnread,
        }
      : undefined
  // The episode's drawings, and where the loom's hub and canvas answer for a browser
  // (jgwill/smcraft Specs 83–84). Without a hub the board still draws and takes marks.
  const allDrawings = readEpisodeDrawings(episode)
  const drawings =
    allDrawings && { ...allDrawings, drawings: allDrawings.drawings.map((d) => ({ ...d, marks: d.marks.filter((mark) => readFrom(from, mark.at)) })) }
  // A visitor cannot reach the loom, and is not told where it or this host's folders are.
  const mayReachLoom = signedIn
  // A drawing's path, a mark's and a walk step's stay readable as `<episode>/diagrams/<file>`.
  const forThisReader = <T,>(value: T): T =>
    mayReachLoom || value === undefined ? value : (JSON.parse(JSON.stringify(value).split(`${chronicleRoot()}/`).join("")) as T)
  const rootDir = resolveWithinRoot(episode, ".")
  const root = admin && rootDir ? readRootCeremony(rootDir) : null
  const walkParam = (await searchParams)?.walk
  const walkId = Array.isArray(walkParam) ? walkParam[0] : walkParam
  const replies = readCompanionReplies(companionRepliesDir(), episode).filter((reply) => readFrom(from, reply.at))
  const walk = walkId ? replies.find((reply) => reply.id === walkId && reply.steps?.length) : undefined
  const visibleMarked = new Set(thread.turns.flatMap((turn) => turn.kind === "mark" ? turn.voiced : []))
  const markedWalks = replies.flatMap((reply) =>
    visibleMarked.has(reply.id) && reply.mark && reply.steps?.length
      ? [{ id: reply.id, at: reply.at, text: reply.text, mark: reply.mark, steps: reply.steps }]
      : [],
  )
  // A mark opened from the conversation page (`?mark=<id>`): its drawing opens on its thread.
  const markParam = (await searchParams)?.mark
  const markId = Array.isArray(markParam) ? markParam[0] : markParam
  const markOn = markId ? drawings?.drawings.find((d) => d.marks.some((m) => m.id === markId)) : undefined
  // A drawing opened full screen (`?diagram=<file>`, `diagrams/` optional): a companion card about a
  // diagram opens it here, where the reply plays and the person answers on it (jgwill/Miadi#1213).
  const diagramParam = (await searchParams)?.diagram
  const diagramFile = (Array.isArray(diagramParam) ? diagramParam[0] : diagramParam)?.replace(/^(\.\/)?(diagrams\/)?/, "")
  const fullOn = diagramFile ? drawings?.drawings.find((d) => d.file === diagramFile) : undefined
  const diagrams = drawings && drawings.drawings.length > 0
    ? {
        drawings: drawings.drawings,
        systems: drawings.systems,
        places: {
          bridgeUrl: mayReachLoom ? process.env.STATELOOM_BROWSER_BRIDGE_URL?.trim() || null : null,
          canvasUrl: mayReachLoom ? process.env.STATELOOM_CANVAS_URL?.trim() || null : null,
          stage: process.env.STATELOOM_STAGE?.trim() || "default",
        },
        // Whether a Mia seat listens here, so a mark says whether it will be heard; the
        // board asks again while it is open (/api/chronicle/companion/presence).
        presence,
        // The Talk dock reads and records in the root ceremony once its companion keeps the exchange there (jgwill/Miadi#1197).
        ...(admin && root?.exchange ? { ceremony: root.id } : {}),
        ...(walk?.steps ? { walk: { id: walk.id, at: walk.at, steps: walk.steps } } : {}),
        markedWalks,
        ...(markOn && markId ? { mark: { file: markOn.file, id: markId } } : {}),
        ...(fullOn ? { full: fullOn.file } : diagramFile ? { missing: diagramFile } : {}),
      }
    : undefined

  // The room is sent to the browser whole. Its companion voices name the operator's tmux
  // sessions and are shown through `companion` only.
  const readings = signedIn ? null : readingVoices(episode)
  const audioTracks = readings ? room.audioTracks.filter((track) => track.corpus !== "ledger" || readings.has(track.id)) : room.audioTracks
  // The media door refuses a visitor, so a public episode names none of its films and music to one.
  const pieces = (await readerIsSignedIn()) ? room.pieces : []
  const roomView = { ...room, audioTracks, pieces, companionVoices: [], ...(admin ? {} : { segments: room.segments.map(segmentForVisitor) }) }
  // An episode that keeps plot threads can be walked as squares (/chronicle/<episode>/squares).
  const threadsFile = resolveWithinRoot(episode, "threads.yaml")
  const hasThreads = !!threadsFile && fs.existsSync(threadsFile)

  return (
    // data-theme: the room is always dark, so @miadi/reference-ui chips take their dark inks (#968, critic U3).
    <main data-theme="dark" style={{ background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS, minHeight: "100vh" }}>
      {admin ? <AudienceToggle episode={episode} audience={readEpisodeAudience(episode, { root: chronicleRoot() })} /> : null}
      {hasThreads ? (
        <nav style={{ maxWidth: 1400, margin: "0 auto", padding: "12px 16px 0", fontSize: 13 }}>
          <Link href={`/chronicle/${encodeURIComponent(episode)}/squares`} style={{ color: PALETTE.accent }}>
            Walk this episode’s threads as squares →
          </Link>
        </nav>
      ) : null}
      <EpisodeRoomView
        entry={entry}
        room={roomView}
        issues={issueLinks(room.issueRefs)}
        attention={attention?.items}
        attentionError={attention?.parseError}
        focusAttentionId={focusAttentionId}
        focusSegment={segment.id}
        segmentNotice={segment.notice}
        segmentOthers={segment.others}
        linkReview={linkReview}
        compositions={compositions}
        documents={documents}
        catalog={enriched.map((e) => ({ name: e.name, number: e.number, title: e.title, date: e.date }))}
        lineage={toLineageWeb(enriched)}
        media={media}
        companion={forThisReader(companion)}
        diagrams={forThisReader(diagrams)}
        belts={crossingBeltsOf(episode)}
        threads={roomThreads(episode)}
        teachings={teachingsOf(chronicleRoot(), episode).map((t) => ({
          slug: t.slug,
          title: t.title,
          teacher: t.teacher,
          ...(t.answers ? { answers: t.answers } : {}),
          spoken: !!t.voice,
          href: `/teachings/${t.episodeNumber ?? encodeURIComponent(t.episode)}/${t.slug}`,
        }))}
      />
    </main>
  )
}
