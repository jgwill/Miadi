"use client"

import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { ArrowDownToLine, BookOpenText, FileStack, Info, Layers, Mic, Milestone, PenLine, ScrollText, type LucideIcon } from "lucide-react"
import type { ChronicleEntryView, EpisodeBooksView } from "../lib/types"
import type { BeltData } from "@miadi/wampum-ui"
import type { RoomThreads } from "../lib/threads"
import { EpisodeBelts } from "./EpisodeBelts"
import type { AudioTrackView, EpisodeRoom, RoomSegmentView } from "../lib/episodeRoom"
import { addressWhileReading, episodeInAddress, fragmentOf, headingIds, headingInAddress, segmentAddress, segmentName, segmentStem, segmentWebAddress } from "../lib/segments"
import { SegmentFacts, SegmentKept } from "./EpisodeSegment"
import { EpisodeTexts } from "./EpisodeTexts"
import type { AttentionItem } from "../lib/attention"
import type { EpisodeCompositions } from "../lib/compositions"
import { PALETTE, FONT_MONO, DIRECTIONS, THEMES, PROSE_VARS } from "../lib/theme"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { EpisodeAttention } from "./EpisodeAttention"
import { EpisodeFiles } from "./EpisodeFiles"
import { episodeImageComponent } from "../lib/episodeImage"
import { EpisodeWheel } from "@/components/ceremony/episode-wheel"
import { EpisodeReviews } from "./EpisodeReviews"
import { EpisodeInquiries } from "./EpisodeInquiries"
import { InquiryReader, type InquiryToRead } from "./InquiryReader"
import { EpisodeFoundations } from "./EpisodeFoundations"
import { EpisodePrototypes } from "./EpisodePrototypes"
import { EpisodeStories } from "./EpisodeStories"
import { EpisodePdes } from "./EpisodePdes"
import { EpisodeTracing } from "./EpisodeTracing"
import { EpisodeRispecs } from "./EpisodeRispecs"
import { EpisodeCapabilities } from "./EpisodeCapabilities"
import { EpisodeSessions } from "./EpisodeSessions"
import { EpisodeMissions } from "./EpisodeMissions"
import { EpisodeComments } from "./EpisodeComments"
import { EpisodeMembers } from "./EpisodeMembers"
import { Card } from "./Card"
import { EpisodeScreenwalks } from "./EpisodeScreenwalks"
import { EpisodeRelations } from "./EpisodeRelations"
import { CoverBanner, ImagesCard, NotebooksCard } from "./EpisodeMedia"
import type { EpisodeMediaView } from "../lib/episodeMedia"
import { EpisodeLineage, type LineageCatalogEntry } from "./EpisodeLineage"
import { EpisodeCompanionCard, EpisodeCompanionOpener, type EpisodeCompanionProps } from "./EpisodeCompanion"
import { EpisodeDiagrams, type EpisodeDiagramsProps } from "./EpisodeDiagrams"
import { EpisodeTeachings, type EpisodeTeachingView } from "./EpisodeTeachings"
import type { ChronicleLineage } from "../lib/lineageWeb"

/** The reading column's tab for an open artefact; no episode panel uses this id. */
const INQUIRY_TAB = "inquiry:open"

interface Panel {
  id: string
  label: string
  scriptMd?: string
  narrationText?: string
  narrationIsMarkdown?: boolean
  revisionMd?: string
  icon?: LucideIcon
  /** The whole name, when the label is a short one. */
  name?: string
  segment?: RoomSegmentView
}

const SEGMENT_ICON: Record<RoomSegmentView["kind"], LucideIcon> = { chapter: BookOpenText, interlude: Milestone, part: Layers }

/** Keeps `element` in view while the cards above it fill, until the page rests or the person moves. Returns its undo. */
function holdInView(element: HTMLElement): () => void {
  const watch = new ResizeObserver(() => element.scrollIntoView())
  const stop = () => watch.disconnect()
  const moves = ["wheel", "touchmove", "keydown", "pointerdown"] as const
  watch.observe(document.body)
  moves.forEach((m) => window.addEventListener(m, stop, { once: true, passive: true }))
  const rest = setTimeout(stop, 8000)
  return () => { stop(); clearTimeout(rest); moves.forEach((m) => window.removeEventListener(m, stop)) }
}

export function EpisodeRoomView({
  entry,
  room,
  issues,
  attention = [],
  attentionError,
  focusAttentionId,
  focusSegment,
  segmentNotice,
  segmentOthers = [],
  linkReview,
  compositions,
  documents = {},
  catalog = [],
  lineage,
  media,
  companion,
  diagrams,
  belts = [],
  threads = null,
  teachings = [],
}: {
  entry: ChronicleEntryView
  room: EpisodeRoom
  issues: Array<{ ref: string; url: string | null }>
  attention?: AttentionItem[]
  attentionError?: string
  focusAttentionId?: string
  /** The chapter, interlude or part a `?segment=` link opens on, by its stem (jgwill/Miadi#1347). */
  focusSegment?: string
  /** What the page says when that link names none, or more than one. */
  segmentNotice?: string
  /** The other segments that address names; the notice offers them. */
  segmentOthers?: string[]
  /** The review a `?review=` link brings: the Reviews card opens its form with it filled in. */
  linkReview?: string
  compositions?: EpisodeCompositions | null
  /** Documents the server rendered because they hold references, keyed `<panel>:<part>`. */
  documents?: Record<string, ReactNode>
  /** Every catalogued episode, for choosing the other end of a new relation (jgwill/Miadi#702). */
  catalog?: LineageCatalogEntry[]
  /** The chronicle's lineage web, drawn around this episode in its Lineage card. */
  lineage?: ChronicleLineage
  /** The cover, images with their records, and cited notebooks (jgwill/Miadi#743). */
  media?: EpisodeMediaView
  /** The latest exchange with the companion seat, and for a writer the seat itself (jgwill/Miadi#781). */
  companion?: Omit<EpisodeCompanionProps, "episode">
  /** The episode's drawings, drawn with the loom's canvases (jgwill/Miadi#593). */
  diagrams?: Omit<EpisodeDiagramsProps, "episode" | "opener">
  /** The belts the episode's crossings hold, for reading (jgwill/Miadi#780). */
  belts?: BeltData[]
  /** The episode's plot threads and the groups proposed from them to a desk (jgwill/Miadi#780). */
  threads?: RoomThreads | null
  /** The teachings this episode produced, `teachings/<slug>.md` (Episode 573, S6). */
  teachings?: EpisodeTeachingView[]
}) {
  const dm = DIRECTIONS[entry.direction]
  const tm = THEMES[entry.theme] ?? THEMES.chronicle

  const panels = useMemo<Panel[]>(() => {
    const out: Panel[] = []
    if (room.scriptMd) out.push({ id: "script", label: "Script", icon: ScrollText, scriptMd: room.scriptMd })
    if (room.narrationText)
      out.push({ id: "narration", label: "Narration", icon: Mic, narrationText: room.narrationText, narrationIsMarkdown: room.narrationIsMarkdown })
    for (const s of room.segments) {
      out.push({
        id: s.id,
        label: s.label,
        name: segmentName(s),
        icon: SEGMENT_ICON[s.kind],
        segment: s,
        scriptMd: s.scriptMd,
        narrationText: s.narrationText,
        narrationIsMarkdown: s.narrationIsMarkdown,
        revisionMd: s.revisionMd,
      })
    }
    if (room.revisionMd) out.push({ id: "revision", label: "Revision notes", icon: PenLine, revisionMd: room.revisionMd })
    return out
  }, [room])

  const [tab, setTab] = useState(focusSegment ?? panels[0]?.id ?? "")
  // Opened by a chapter's address, the room starts with that text and keeps the list folded.
  const [textsOpen, setTextsOpen] = useState(!focusSegment)
  const sameNumber = focusSegment ? [focusSegment, ...segmentOthers] : []
  const readingColumn = useRef<HTMLDivElement>(null)
  // A companion's door sends a person to the Medicine Wheel card, the last one of the room.
  useEffect(() => {
    const card = window.location.hash === "#medicine-wheel" ? document.getElementById("medicine-wheel") : null
    return card ? holdInView(card) : undefined
  }, [])
  /** The heading of the chapter that the address names, as an address writes it. */
  const [passage, setPassage] = useState<string | null>(null)
  const [passageWords, setPassageWords] = useState("")
  /** A fragment that names no heading of the chapter it came with. */
  const [unknownPassage, setUnknownPassage] = useState<string | null>(null)
  /** Each time an address brings the reader here, and whether it named a chapter this episode has. */
  const [arrival, setArrival] = useState({ count: 0, named: false })
  // The address this room last put in the bar. A refresh answers for that address, and moves nobody.
  const put = useRef<string | null>(null)
  const pathname = usePathname()
  const asked = `${pathname}?${useSearchParams().get("segment") ?? ""}`
  const nameInBar = (stem: string | null, heading?: string | null) => {
    const url = new URL(addressWhileReading(window.location.href, stem, heading))
    put.current = `${url.pathname}?`
    if (url.href !== window.location.href) window.history.replaceState(null, "", url)
  }
  const stemOf = (id: string) => {
    const segment = room.segments.find((s) => s.id === id)
    return segment ? segmentStem(segment, room.segments) : null
  }
  // A link to a chapter shows it, then the next effect goes to it once its text is on the page.
  useEffect(() => {
    if ((!focusSegment && !segmentNotice) || put.current === asked) return
    if (focusSegment) setTab(focusSegment)
    setArrival(({ count }) => ({ count: count + 1, named: Boolean(focusSegment) }))
  }, [asked, focusSegment, segmentNotice])
  // A chapter's address opens the reading column on it, or on the heading its fragment names.
  const holding = useRef<(() => void) | null>(null)
  useEffect(() => () => holding.current?.(), [])
  useEffect(() => {
    if (arrival.count === 0) return
    const fragment = fragmentOf(window.location.hash)
    const found = fragment ? headingIds(tab, fragment).map((id) => document.getElementById(id)).find((element) => element !== null) : undefined
    const heading = found ? headingInAddress(tab, found.id) : null
    setPassage(heading)
    // `scene=river` is a hint for another reader (DSL SPEC §1), not a heading that is missing.
    setUnknownPassage(fragment && !found && !fragment.includes("=") ? fragment : null)
    // An address that names no chapter stays in the bar as it was asked, beside what the room says of it.
    const stem = arrival.named ? stemOf(tab) : null
    if (stem) nameInBar(stem, heading ?? (fragment || null))
    // A file opened from the chapter is what the link is about: the Files card brings itself into view.
    if (new URLSearchParams(window.location.search).has("file")) return
    holding.current?.()
    const target = found ?? readingColumn.current
    holding.current = target ? holdInView(target) : null
    // The next Tab starts from the passage, as it does after a chapter is chosen.
    if (found && heading) {
      found.tabIndex = -1
      found.focus({ preventScroll: true })
    }
    // Only an arrival moves the page: `tab` is read as it stands when one happens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrival])
  // A fragment typed or followed while a chapter is read goes to its heading.
  const readingChapter = room.segments.some((s) => s.id === tab)
  useEffect(() => {
    if (!readingChapter) return
    const go = () => setArrival(({ count }) => ({ count: count + 1, named: true }))
    window.addEventListener("hashchange", go)
    return () => window.removeEventListener("hashchange", go)
  }, [readingChapter])
  // A woven artefact opened from the Inquiries card is read here, as one more
  // tab of the reading column (jgwill/Miadi#722).
  const [inquiry, setInquiry] = useState<InquiryToRead | null>(null)
  const readingInquiry = inquiry !== null && tab === INQUIRY_TAB
  const active = readingInquiry ? undefined : (panels.find((p) => p.id === tab) ?? panels[0])
  // A line of the list goes away once pressed: focus goes to the text, and its name into view. A tab stays.
  const readText = (id: string) => {
    setTab(id)
    setTextsOpen(false)
    setPassage(null)
    setUnknownPassage(null)
    holding.current?.()
    nameInBar(stemOf(id))
    if (!panels.some((p) => p.name)) return
    requestAnimationFrame(() => {
      readingColumn.current?.scrollIntoView({ block: "start" })
      document.getElementById("room-reading")?.focus({ preventScroll: true })
    })
  }
  const readInquiry = (next: InquiryToRead) => {
    setInquiry(next)
    setTab(INQUIRY_TAB)
    nameInBar(null)
    // On a narrow screen the rail sits below the reading column.
    readingColumn.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }
  const closeInquiry = () => {
    setInquiry(null)
    setTab(panels[0]?.id ?? "")
  }
  // The chapter being read and the passage chosen in it, each as its two addresses.
  const episodeName = episodeInAddress(room, catalog)
  const stem = active?.segment ? segmentStem(active.segment, room.segments) : null
  const places = stem
    ? { web: (heading?: string) => segmentWebAddress(window.location.href, episodeName, stem, heading), miadi: (heading?: string) => segmentAddress(episodeName, stem, heading), passage: passage ? { heading: passage, words: passageWords } : null }
    : null
  const [said, setSaid] = useState("")
  // The heading of that passage is marked in the text, and its words name it.
  useEffect(() => {
    if (!passage) return
    const heading = headingIds(tab, passage).map((id) => document.getElementById(id)).find((element) => element !== null)
    heading?.setAttribute("data-passage", "")
    setPassageWords(heading?.textContent?.trim() || passage)
    return () => heading?.removeAttribute("data-passage")
  }, [passage, tab])
  // The mark beside a heading of a chapter puts the passage's address in the bar and on the clipboard.
  const choosePassage = (event: MouseEvent<HTMLDivElement>) => {
    const mark = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a.md-passage") : null
    const heading = mark && active?.segment && stem ? headingInAddress(active.id, fragmentOf(mark.hash)) : null
    if (!mark || !heading || !stem || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setPassage(heading)
    setUnknownPassage(null)
    nameInBar(stem, heading)
    const tell = (copied: "yes" | "no") => {
      mark.dataset.copied = copied
      setSaid(copied === "yes" ? "The address of this passage is copied." : "The address of this passage is in the address bar.")
      setTimeout(() => { delete mark.dataset.copied; setSaid("") }, 1800)
    }
    // No clipboard on an insecure origin: the bar holds the address.
    const written = navigator.clipboard?.writeText(segmentWebAddress(window.location.href, episodeName, stem, heading))
    if (written) written.then(() => tell("yes"), () => tell("no"))
    else tell("no")
  }
  const tabs: Panel[] = inquiry ? [...panels, { id: INQUIRY_TAB, label: "Artefact", icon: FileStack }] : panels

  const audioRef = useRef<HTMLAudioElement>(null)
  // Unplayable entries are shown (with their reason) but never auto-selected.
  const playable = room.audioTracks.filter((t) => !t.unplayableReason)
  const primary = playable.find((t) => t.primary) ?? playable[0]
  // A ledger track arrives with its address (`src`); a folder track keeps the
  // chronicle audio route built here, as before (jgwill/Miadi#604).
  const trackSrc = (t: AudioTrackView) =>
    t.src ?? `/chronicle/${encodeURIComponent(room.name)}/audio/${encodeURIComponent(t.file)}`
  // Selection keys on `id`, never `file`: a ledger record's audio_file may be
  // null, and two such records must not collapse into one entry.
  const [track, setTrack] = useState(primary?.id ?? "")

  const play = (t: AudioTrackView) => {
    setTrack(t.id)
    const a = audioRef.current
    if (a) {
      a.src = trackSrc(t)
      a.play().catch(() => {})
    }
  }

  return (
    <div style={{ maxWidth: 1440, margin: "0 auto", padding: "22px 22px 60px" }}>
      {/* breadcrumb + header */}
      <Link href="/chronicle" style={{ fontSize: 12, color: PALETTE.muted }}>
        ‹ The Chronicle
      </Link>
      <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginTop: 10, flexWrap: "wrap" }}>
        <span style={{ fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600, color: dm.color, border: `1px solid ${dm.color}`, padding: "2px 8px", borderRadius: 5 }}>
          {entry.numStr}
        </span>
        <h1 style={{ margin: 0, fontSize: 27, fontWeight: 900, letterSpacing: "-0.01em" }}>{entry.title}</h1>
        <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.muted }}>{entry.date}</span>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 11 }}>
        <Chip bg={`${dm.color}22`} border={`${dm.color}66`}>{`${dm.label} · ${dm.oj}`}</Chip>
        <Chip bg={`${tm.color}22`} border={`${tm.color}66`}>{tm.label}</Chip>
        <Chip bg={PALETTE.card} border={PALETTE.border}>{entry.arc}</Chip>
        {entry.type && <Chip bg={PALETTE.card} border={PALETTE.border}>{entry.type}</Chip>}
        {entry.status && <Chip bg={PALETTE.card} border={PALETTE.border}>{entry.status}</Chip>}
      </div>

      {/* The episode's face: the cover episode.yaml names, with its credit at the bottom. jgwill/Miadi#743. */}
      {media?.cover && <CoverBanner episode={room.name} cover={media.cover} />}

      {/* The human half of ATTENTION: review context, answer explicitly, and
          keep both file and wheel truth visible. Ref: jgwill/Miadi#631. */}
      <EpisodeAttention
        episode={room.name}
        items={attention}
        parseError={attentionError}
        focusId={focusAttentionId}
      />

      {/* Where this episode came from. A composition is the recording session;
          the episode is the room it is read in. An `unresolved` badge means the
          recorded provenance names a place this host cannot reach — usually a
          link woven on the Android device, before the studio had a name. Shown,
          never hidden: a provenance the reader cannot follow is a fact. */}
      {compositions && compositions.links.length > 0 && (
        <section
          aria-label="Compositions"
          style={{
            marginTop: 18,
            border: `1px solid ${PALETTE.muted}44`,
            borderLeft: `4px solid ${PALETTE.muted}`,
            borderRadius: 10,
            padding: "12px 16px",
          }}
        >
          <div style={{ fontSize: 14, fontWeight: 800, color: PALETTE.text, marginBottom: 8 }}>
            Compositions
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, fontWeight: 400, color: PALETTE.muted, marginLeft: 8 }}>
              {compositions.links.length} recorded
              {compositions.unresolved > 0 && ` · ${compositions.unresolved} unresolved`}
            </span>
          </div>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
            {compositions.links.map((link, index) => (
              <li key={`${link.ref}-${index}`} style={{ opacity: link.resolvable ? 1 : 0.65 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600, color: PALETTE.text }}>
                    {link.ref}
                  </span>
                  {link.classification && (
                    <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted }}>
                      {link.classification}
                    </span>
                  )}
                  {!link.resolvable && (
                    <span
                      title={`Recorded at ${link.recordedPath ?? "an unstated path"} — not present under ${compositions.studio} on this host`}
                      style={{ fontFamily: FONT_MONO, fontSize: 10, color: PALETTE.accent, border: `1px solid ${PALETTE.accent}66`, padding: "0 5px", borderRadius: 4 }}
                    >
                      unresolved
                    </span>
                  )}
                </div>
                {!link.resolvable && link.recordedPath && (
                  <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.muted, marginTop: 1, wordBreak: "break-all" }}>
                    recorded at {link.recordedPath}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* The episode's drawings, wide enough to read, with the marks and the stage on them.
          Mia's replies that walk the diagram play here (the companion card asks). */}
      {diagrams && diagrams.drawings.length > 0 && (
        <EpisodeDiagrams
          episode={room.name}
          {...diagrams}
          opener={companion?.startable.length ? (onOpened) => <EpisodeCompanionOpener episode={room.name} seats={companion.startable} onOpened={onOpened} /> : undefined}
        />
      )}

      <div style={{ display: "flex", gap: 16, marginTop: 20, alignItems: "flex-start", flexWrap: "wrap" }}>
        {/* main reading column */}
        <div
          ref={readingColumn}
          style={{
            flex: "1 1 560px",
            minWidth: 320,
            border: `1px solid ${PALETTE.borderSubtle}`,
            borderRadius: 12,
            background: PALETTE.panel,
            display: "flex",
            flexDirection: "column",
            minHeight: 400,
          }}
        >
          <EpisodeTexts
            texts={tabs.map((p) => ({ id: p.id, label: p.label, name: p.name, icon: p.icon ?? FileStack }))}
            reading={readingInquiry ? INQUIRY_TAB : active?.id}
            open={textsOpen}
            onOpen={setTextsOpen}
            onRead={readText}
          />

          <div id="room-reading" tabIndex={-1} onClick={choosePassage} style={{ padding: "24px 32px", overflow: "auto", outline: "none" }}>
            <span role="status" className="sr-only">{said}</span>
            {readingInquiry && inquiry && <InquiryReader episode={room.name} inquiry={inquiry} onClose={closeInquiry} />}
            {segmentNotice && !readingInquiry && (!focusSegment || sameNumber.includes(tab)) && (
              <div role="status" style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "0 0 18px", fontSize: 13.5, lineHeight: 1.5, color: PALETTE.textDim }}>
                <Info size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", marginTop: 2 }} />
                <div style={{ minWidth: 0 }}>
                  {segmentNotice}
                  {panels.filter((p) => p.id !== tab && sameNumber.includes(p.id)).map((p) => (
                    <button key={p.id} type="button" onClick={() => readText(p.id)} className="miadi-press" title={`Read ${p.name ?? p.label}`}
                      style={{ display: "flex", alignItems: "center", gap: 7, minHeight: 34, marginTop: 4, padding: "4px 8px 4px 0", border: "none", borderRadius: 8, color: PALETTE.accent, font: "inherit", fontWeight: 700, textAlign: "left", cursor: "pointer" }}>
                      <ArrowDownToLine size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                      {p.segment?.title ?? p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {unknownPassage && active?.segment && (
              <div role="status" style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "0 0 18px", fontSize: 13.5, lineHeight: 1.5, color: PALETTE.textDim }}>
                <Info size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", marginTop: 2 }} />
                <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>This {active.segment.kind} has no heading “{unknownPassage}”. It opens at its start.</span>
              </div>
            )}
            {active?.segment && <SegmentFacts key={active.id} segment={active.segment} places={places} />}
            {!active && !readingInquiry && <div style={{ color: PALETTE.muted2, fontStyle: "italic" }}>No script or narration files in this episode folder yet.</div>}
            {active?.scriptMd && (
              <Section label={!active.segment ? "Episode script" : active.narrationText || active.revisionMd ? "Script" : undefined}>
                {documents[`${active.id}:script`] ?? <Markdown episode={room.name} title={active.segment?.title ?? entry.title} idPrefix={`${active.id}-script-`} copiesPassages={stem !== null}>{active.scriptMd}</Markdown>}
              </Section>
            )}
            {active?.narrationText && (
              <Section label="Narration · spoken transcript">
                {active.narrationIsMarkdown ? (
                  (documents[`${active.id}:narration`] ?? <Markdown episode={room.name} title={entry.title} idPrefix={`${active.id}-narration-`} copiesPassages={stem !== null}>{active.narrationText}</Markdown>)
                ) : (
                  <PlainText>{active.narrationText}</PlainText>
                )}
              </Section>
            )}
            {active?.revisionMd && (
              <Section label="Revision notes">
                {documents[`${active.id}:revision`] ?? <Markdown episode={room.name} title={entry.title} idPrefix={`${active.id}-revision-`} copiesPassages={stem !== null}>{active.revisionMd}</Markdown>}
              </Section>
            )}
            {active?.segment && <SegmentKept episode={room.name} segment={active.segment} />}
          </div>
        </div>

        {/* right rail */}
        <div style={{ flex: "1 1 320px", minWidth: 280, maxWidth: 420, display: "flex", flexDirection: "column", gap: 14 }}>
          {/* the book — rendered only when this episode has a published story form */}
          {entry.books && <BookCard books={entry.books} />}

          {/* The conversation with the companion seat: its replies are not in the Voice
              card below, which keeps the episode's other recordings. jgwill/Miadi#781. */}
          {companion && (
            <EpisodeCompanionCard
              episode={room.name}
              {...companion}
              walkable={!!diagrams?.drawings.length}
              drawingFiles={diagrams?.drawings.map((d) => d.file)}
            />
          )}

          {/* films the episode holds under media:, played through the media door (jgwill/Miadi#1218) */}
          {((room.films?.length ?? 0) > 0 || (room.videos?.length ?? 0) > 0) && (
            <Card title="Film" id="film">
              {(room.films ?? []).map((f) => (
                <div key={f.name} style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{f.title}</div>
                  {f.href && (
                    <a href={f.href} style={{ fontSize: 12, wordBreak: "break-all" }}>{f.href.replace(/^https?:\/\//, "")}</a>
                  )}
                  {f.versions.map((v) => (
                    <figure key={v.version} style={{ margin: "8px 0 0" }}>
                      <figcaption style={{ fontSize: 12, marginBottom: 4 }}>
                        {v.version}{v.inForce ? " · in force" : ""}{v.seconds ? ` · ${Math.round(v.seconds)} s` : ""}{v.src ? "" : " · not stored"}
                      </figcaption>
                      {v.src && <video src={v.src} controls playsInline preload="metadata" style={{ width: "100%", borderRadius: 6, background: "#000" }} />}
                    </figure>
                  ))}
                </div>
              ))}
              {(room.videos ?? []).map((v) => (
                <figure key={v.id} style={{ margin: "0 0 12px" }}>
                  <video src={v.src} controls playsInline preload="metadata" style={{ width: "100%", borderRadius: 6, background: "#000" }} />
                  <figcaption style={{ fontSize: 13, marginTop: 6 }}>{v.label}</figcaption>
                  <div style={{ fontSize: 11, opacity: 0.6, fontFamily: "monospace", wordBreak: "break-all" }}>media · {v.id}</div>
                </figure>
              ))}
            </Card>
          )}

          {/* voice */}
          {room.audioTracks.length > 0 && (
            <Card title="Voice">
              <audio ref={audioRef} src={primary ? trackSrc(primary) : undefined} controls preload="none" style={{ width: "100%", height: 36 }} />
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 12 }}>
                {room.audioTracks.map((t) => {
                  // Each entry says which corpus it came from (spec § The
                  // two-corpus resolution); ledger entries show their message
                  // id — the ledger key — and media entries their miadi-media address, rather than a raw filename.
                  const provenance = `${t.corpus} · ${t.corpus === "folder" ? t.file : t.id}`
                  if (t.unplayableReason) {
                    // Found but not servable: rendered with its reason, never
                    // dropped (spec:315-341).
                    return (
                      <div
                        key={t.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 11,
                          textAlign: "left",
                          padding: "9px 11px",
                          borderRadius: 8,
                          border: `1px dashed ${PALETTE.borderMid}`,
                          color: PALETTE.muted,
                        }}
                      >
                        <span style={{ width: 24, height: 24, flex: "none", borderRadius: 999, border: `1px solid ${PALETTE.muted}`, color: PALETTE.muted, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>✕</span>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12.5, fontWeight: 700, lineHeight: 1.25 }}>{t.label}</div>
                          <div style={{ fontSize: 10.5, fontFamily: FONT_MONO, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{provenance}</div>
                          <div style={{ fontSize: 10.5, fontStyle: "italic", marginTop: 2 }}>{t.unplayableReason}</div>
                        </span>
                      </div>
                    )
                  }
                  const on = t.id === track
                  return (
                    <button
                      key={t.id}
                      onClick={() => play(t)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 11,
                        textAlign: "left",
                        padding: "9px 11px",
                        borderRadius: 8,
                        cursor: "pointer",
                        fontFamily: "inherit",
                        background: on ? PALETTE.card : "transparent",
                        border: `1px solid ${on ? `${PALETTE.accent}88` : PALETTE.borderMid}`,
                        color: PALETTE.text,
                      }}
                    >
                      <span style={{ width: 24, height: 24, flex: "none", borderRadius: 999, background: t.primary ? PALETTE.accent : PALETTE.muted, color: PALETTE.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>▶</span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12.5, fontWeight: 700, lineHeight: 1.25 }}>{t.label}</div>
                        <div style={{ fontSize: 10.5, color: PALETTE.muted, fontFamily: FONT_MONO, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{provenance}</div>
                      </span>
                    </button>
                  )
                })}
              </div>
            </Card>
          )}

          {/* What people published on this episode through the connector, each at its moment of a
              media file, for a signed-in reader; and who sits in the episode's Root Circle, for a
              reader the circle answers to. Both show nothing otherwise. jgwill/Miadi#1093. */}
          <EpisodeComments episode={room.name} />
          <EpisodeMembers episode={room.name} />
          <EpisodeStories episode={room.name} />

          {/* lineage */}
          <Card title="Lineage">
            <EpisodeLineage episode={room.name} relations={entry.relations} catalog={catalog} lineage={lineage} />
          </Card>

          {/* Every picture in the room by what it is for, and the notebooks the
              episode cites with the media they made. jgwill/Miadi#743. */}
          {media && <ImagesCard episode={room.name} images={media.images} coverPath={media.cover?.path} />}
          {media && <NotebooksCard episode={room.name} notebooks={media.notebooks} />}

          {/* The screenwalks this episode holds, newest first; nothing when it
              holds none. jgwill/Miadi#707. Stills are the frames kept as images. */}
          <EpisodeScreenwalks episode={room.name} stills={media?.images.filter((image) => image.role === "still")} />

          {/* What those walks relate to this episode, read from their registrations as
              they stand (the SharedSpark possibilities of Episode 257). jgwill/Miadi#1102. */}
          <EpisodeRelations episode={room.name} />

          {/* The prototypes made from this episode: the published address for every
              reader, the editing address for people who may edit. jgwill/Miadi#769. */}
          <Card title="Prototypes" id="prototypes">
            <EpisodePrototypes episode={room.name} />
          </Card>

          {/* The decompositions this episode holds: every PDE in its own .pde/, and
              the ones kept in a repository it names. jgwill/Miadi#778. */}
          <Card title="Decompositions" id="pdes">
            <EpisodePdes episode={room.name} />
          </Card>

          {/* The traces, prompts, sessions, datasets and score configs this episode
              holds, by domain; the provider's pages for people who may edit. jgwill/Miadi#769. */}
          <Card title="Traces and prompts" id="tracing">
            <EpisodeTracing episode={room.name} />
          </Card>

          {/* The missions that belong to this episode, from miadi-run and SwarmClaw, with every
              session that did their work. For a viewer who may write. jgwill/Miadi#868. */}
          <EpisodeMissions episode={room.name} />

          {/* The reviews this episode holds and the talking circle each opened.
              jgwill/Miadi#682. */}
          <Card title="Reviews" id="reviews">
            <EpisodeReviews episode={room.name} link={linkReview} />
          </Card>

          {/* The inquiries this episode holds, and for a writer the shelf of
              artefacts to weave one in from. jgwill/Miadi#722. */}
          <Card title="Inquiries">
            <EpisodeInquiries episode={room.name} reading={readingInquiry ? inquiry?.artefact : null} onRead={readInquiry} />
          </Card>

          {/* The foundation packets this episode stands on, distributed or its
              own (foundations/<topic>/). jgwill/Miadi#713. */}
          <Card title="Foundations">
            <EpisodeFoundations episode={room.name} />
          </Card>

          {/* The teachings this episode produced: what Miette explains from its work. Shown only when there is one. Episode 573, S6. */}
          {teachings.length > 0 && (
            <Card title="Teachings" id="teachings">
              <EpisodeTeachings teachings={teachings} />
            </Card>
          )}

          {/* The RISE specifications this episode holds, rise://<owner>/<repo>/<path>. jgwill/Miadi#769. */}
          <Card title="Specifications" id="rispecs">
            <EpisodeRispecs episode={room.name} />
          </Card>

          {/* What this episode used, revised or brought into being, by capability address and version. Episode 568. */}
          <Card title="Capabilities" id="capabilities">
            <EpisodeCapabilities episode={room.name} />
          </Card>
          <EpisodeSessions episode={room.name} />

          {/* issues */}
          {issues.length > 0 && (
            <Card title="Source issues">
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {issues.map(({ ref, url }) =>
                  url ? (
                    <a key={ref} href={url} target="_blank" rel="noreferrer" style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.accent, border: `1px solid ${PALETTE.border}`, padding: "3px 8px", borderRadius: 6 }}>
                      {ref}
                    </a>
                  ) : (
                    <span key={ref} style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.muted, border: `1px solid ${PALETTE.border}`, padding: "3px 8px", borderRadius: 6 }}>
                      {ref}
                    </span>
                  ),
                )}
              </div>
            </Card>
          )}

          {/* The episode's plot threads, each opening in the thread viewer, and the groups proposed
              from them to a desk with the author's decision. Nothing shows when there are none.
              jgwill/Miadi#780 (Episode 560, desk-plot-threads-for-every-episode-261026.md, P2). */}
          {threads && threads.threads.length > 0 && (
            <Card title="Plot threads" id="threads">
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
                {threads.threads.map((t) => (
                  <li key={t.code} style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 8 }}>
                    <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.muted }}>{t.code}</span>
                    <Link href={t.href} style={{ color: PALETTE.text, fontWeight: 600, textDecoration: "none" }}>
                      {t.name}
                    </Link>
                    {t.state && (
                      <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.muted, border: `1px solid ${PALETTE.border}`, padding: "1px 7px", borderRadius: 6 }}>{t.state}</span>
                    )}
                    <span style={{ fontSize: 12, color: PALETTE.muted }}>
                      {t.beats} {t.beats === 1 ? "beat" : "beats"}
                      {t.lastAt ? `, last ${t.lastAt}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
              {threads.proposals.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <div style={{ fontSize: 12, color: PALETTE.muted, marginBottom: 6 }}>Proposed for a desk</div>
                  <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 4 }}>
                    {threads.proposals.map((p) => (
                      <li key={`${p.file}#${p.group}`} style={{ fontSize: 13, color: PALETTE.text }}>
                        {p.name}{" "}
                        <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.muted }}>
                          {p.decision}
                          {p.for ? ` · ${p.for}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div style={{ marginTop: 10, fontSize: 12, color: PALETTE.muted }}>
                Kept by {threads.keeper ?? "no keeper named"} · <Link href={`/chronicle/${encodeURIComponent(room.name)}/threads`} style={{ color: PALETTE.muted }}>all threads</Link>
              </div>
            </Card>
          )}

          {/* The belts the bridge made from this episode's records: as drawn, and
              by thread as a reading view. Read here, never woven (jgwill/Miadi#780). */}
          {belts.length > 0 && (
            <Card title="Belt" id="belt">
              <EpisodeBelts belts={belts} />
            </Card>
          )}

          {/* Everything in the folder, openable. This was a list of names the
              reader could do nothing with, and it showed only .md/.txt — the
              room dropped every other file, including ep349's three .html
              proposals. jgwill/Miadi#653 (child of #583). */}
          <EpisodeFiles episode={room.name} />

          {/* The episode on the wheel: registration, its ceremonies and circles,
              and the doors that open a new ceremony or circle bound to it.
              These were three fixed links to the generic pages.
              jgwill/medicine-wheel#141, jgwill/Miadi#647. */}
          <Card title="Medicine Wheel" id="medicine-wheel">
            <EpisodeWheel episode={room.name} tone="night" />
          </Card>
        </div>
      </div>
    </div>
  )
}

/**
 * The door to this episode's interactive book.
 *
 * Multiplicity is already resolved upstream (`lib/storyShelf.ts` →
 * `selectBookForms`): this renders one entrance, lists the other spellings as
 * alternates rather than hiding them, and names the companion folders that are
 * not pages. The links are plain anchors, not `next/link` — the target is a
 * route handler streaming raw HTML, so the client router must not intercept it.
 */
function BookCard({ books }: { books: EpisodeBooksView }) {
  return (
    <Card title="The Book">
      {books.primary ? (
        <a
          href={books.primary.href}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "11px 14px",
            borderRadius: 8,
            background: PALETTE.accent,
            color: PALETTE.bg,
            fontWeight: 800,
            fontSize: 13.5,
          }}
        >
          <span style={{ fontSize: 15 }}>▤</span>
          <span style={{ flex: 1, minWidth: 0 }}>Enter the book →</span>
        </a>
      ) : (
        <div style={{ fontSize: 12.5, color: PALETTE.muted2, fontStyle: "italic" }}>
          A companion folder is on the shelf, but no page has been built yet.
        </div>
      )}

      {books.primary && (
        <div style={{ marginTop: 9, fontSize: 12, color: PALETTE.textDim3, lineHeight: 1.45 }}>
          {books.primary.title}
        </div>
      )}

      {books.alternates.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: PALETTE.muted2, marginBottom: 7 }}>
            Other spellings
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {books.alternates.map((b) => (
              <a
                key={b.storyId}
                href={b.href}
                style={{
                  fontSize: 12,
                  color: PALETTE.textDim,
                  border: `1px solid ${PALETTE.borderMid}`,
                  borderRadius: 7,
                  padding: "7px 10px",
                }}
              >
                {b.title}
              </a>
            ))}
          </div>
        </div>
      )}

      {books.companions.length > 0 && (
        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 4 }}>
          {books.companions.map((b) => (
            <div key={b.storyId} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: PALETTE.muted2 }}>
              <span>▪</span>
              <span style={{ fontFamily: FONT_MONO, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.name}</span>
            </div>
          ))}
        </div>
      )}

      <Link href="/chronicle/books" style={{ display: "inline-block", marginTop: 12, fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.muted, border: `1px solid ${PALETTE.borderSubtle}`, padding: "4px 9px", borderRadius: 999 }}>
        The whole shelf →
      </Link>
    </Card>
  )
}

function Chip({ children, bg, border }: { children: React.ReactNode; bg: string; border: string }) {
  return (
    <span
      style={{
        fontSize: 11.5,
        fontWeight: 700,
        padding: "3px 10px",
        borderRadius: 999,
        background: bg,
        color: PALETTE.text,
        border: `1px solid ${border}`,
      }}
    >
      {children}
    </span>
  )
}

function Section({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 22 }}>
      {label && <div style={{ fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: PALETTE.muted, marginBottom: 12 }}>{label}</div>}
      {children}
    </div>
  )
}

function PlainText({ children }: { children: string }) {
  return (
    <div style={{ maxWidth: 660 }}>
      {children.split(/\n{2,}/).map((para, i) => (
        <p key={i} style={{ fontSize: 15.5, lineHeight: 1.8, color: PALETTE.textStrong, whiteSpace: "pre-wrap", margin: "0 0 14px" }}>
          {para.trim()}
        </p>
      ))}
    </div>
  )
}

/** Scripts, chapters and notes read through the shared document reader, in
 *  this surface's palette; the room header already carries the episode title. */
function Markdown({ children, title, idPrefix, episode, copiesPassages }: { children: string; title: string; idPrefix: string; episode: string; copiesPassages?: boolean }) {
  const components = useMemo(() => ({ img: episodeImageComponent(episode) }), [episode])
  return (
    <MarkdownDocument pageTitle={title} idPrefix={idPrefix} style={PROSE_VARS} components={components} copiesPassages={copiesPassages}>
      {children}
    </MarkdownDocument>
  )
}
