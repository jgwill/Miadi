"use client"

/**
 * What the room says about a chapter around its text (jgwill/Miadi#1347): above
 * it, its name with the control that hands over its addresses, whether it is open,
 * since when and by whom, and what it answers in the episode's goal; below it, what
 * it relates to and the files kept beside it. An interlude or a part has no record,
 * so it shows its name, its addresses and its files. Reference build: the rows of
 * `Reference.tsx`.
 */

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowUpRight, ChevronDown, ChevronUp, CircleCheck, CircleDashed, CircleDot, FileText, Globe, Link2, type LucideIcon } from "lucide-react"
import type { RoomSegmentView } from "../lib/episodeRoom"
import { alreadySays, relationHref, segmentName } from "../lib/segments"
import { PALETTE, FONT_MONO } from "../lib/theme"
import { addressOf, ICON_BUTTON, kindOf, Reference, ROW, ROW_CLASS } from "./Reference"

/** The reader's own day: a chapter opened at 23:41 here is the next day in UTC. */
function dayOf(iso: string): string {
  const at = new Date(iso)
  return Number.isNaN(at.getTime()) ? iso.slice(0, 10) : at.toLocaleDateString("en-CA")
}

/** A session by its account, host and name; `an agent's session` where the reader may not have its address. */
function Opener({ who }: { who: string }) {
  const href = relationHref(who)
  const words = addressOf(who).replace(/^miadi-tmux:\/\//i, "")
  return (
    <span style={{ overflowWrap: "anywhere" }}>
      by {href ? (
        <a href={href} className="miadi-press" title={`Open ${addressOf(who)}`} style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, margin: "-8px 0", verticalAlign: "middle", borderRadius: 8, color: PALETTE.accent, textDecoration: "none" }}>
          {words}
          <ArrowUpRight size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
        </a>
      ) : words}
    </span>
  )
}

/** An open chapter is not a draft: its ring is full. The dashed ring is what nobody recorded. */
const STATE: Record<"open" | "closed" | "unrecorded", LucideIcon> = { open: CircleDot, closed: CircleCheck, unrecorded: CircleDashed }

/** Where the chapter is found, and the passage chosen in it: on the web, and as Miadi writes it. */
export interface SegmentPlaces {
  /** Asked for when the rows open: a web address starts as the page the reader is on. */
  web: (heading?: string) => string
  miadi: (heading?: string) => string
  /** The heading an address opened, or the one just copied. */
  passage: { heading: string; words: string } | null
}

function PlaceRows({ places, heading }: { places: SegmentPlaces; heading?: string }) {
  return (
    <>
      <Reference address={places.web(heading)} kind="web" icon={Globe} copies="address" />
      <Reference address={places.miadi(heading)} kind="miadi" copies="address" />
    </>
  )
}

export function SegmentFacts({ segment, places }: { segment: RoomSegmentView; places: SegmentPlaces | null }) {
  const { record } = segment
  const [placesOpen, setPlacesOpen] = useState(false)
  const placesLabel = placesOpen ? "Close the addresses" : `Show the addresses of this ${segment.kind}, to copy`
  const Chevron = placesOpen ? ChevronUp : ChevronDown
  const state = record?.state ?? "unrecorded"
  const State = STATE[state]
  const opened = record?.opened_at && (
    <time dateTime={record.opened_at} title={record.opened_at} suppressHydrationWarning>{state === "open" ? "since" : "opened"} {dayOf(record.opened_at)}</time>
  )
  return (
    <header style={{ marginBottom: 24, display: "grid", gap: 10 }}>
      {/* The document reader leaves a heading out when the page says it, and is told this title. */}
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <h2 style={{ flex: 1, minWidth: 0, margin: 0, fontSize: 27, fontWeight: 800, lineHeight: 1.3, letterSpacing: "-0.01em", color: PALETTE.text, overflowWrap: "anywhere" }}>{segmentName(segment)}</h2>
        {places && (
          <button type="button" onClick={() => setPlacesOpen(!placesOpen)} className="miadi-press" aria-expanded={placesOpen} aria-controls="room-places" title={placesLabel} aria-label={placesLabel}
            style={{ ...ICON_BUTTON, width: "auto", gap: 4, padding: "0 7px", ...(placesOpen ? { borderColor: PALETTE.accent } : {}) }}>
            <Link2 size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
            <Chevron size={15} strokeWidth={1.9} aria-hidden color={PALETTE.accent} style={{ flex: "0 0 auto" }} />
          </button>
        )}
      </div>
      {places && (
        <div id="room-places" hidden={!placesOpen} style={placesOpen ? { display: "grid", gap: 6 } : undefined}>
          {placesOpen && <PlaceRows places={places} />}
          {placesOpen && places.passage && (
            <>
              <span style={{ marginTop: 4, fontSize: 12.5, color: PALETTE.textDim, overflowWrap: "anywhere" }}>The passage “{places.passage.words}”</span>
              <PlaceRows places={places} heading={places.passage.heading} />
            </>
          )}
        </div>
      )}
      {segment.kind === "chapter" && (
        <div style={{ display: "flex", gap: 8, alignItems: "flex-start", fontFamily: FONT_MONO, fontSize: 12, lineHeight: 1.5, color: PALETTE.faint }}>
          <State size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", marginTop: 1.5, color: state === "open" ? PALETTE.textDim : PALETTE.faint }} />
          <span className="miadi-facts" style={{ minWidth: 0 }}>
            <span>{state !== "unrecorded" ? state : record ? "state not recorded" : "no record of its opening"}</span>
            {opened}
            {record?.opened_by && <Opener who={record.opened_by} />}
          </span>
        </div>
      )}
      {record?.answers && !alreadySays(segment.scriptMd, record.answers) && (
        <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.6, color: PALETTE.textDim, overflowWrap: "anywhere" }}>
          <span style={{ color: PALETTE.faint }}>In the episode’s goal, it answers: </span>
          {record.answers}
        </p>
      )}
    </header>
  )
}

/** One thing kept with a chapter: its kind, its address cut at the start, the arrow. The whole row is the link. */
function KeptRow({ icon: Icon, kind, target, href, label }: { icon: LucideIcon; kind: string; target: string; href: string | null; label: string }) {
  const LRM = String.fromCharCode(0x200e)
  const inner = (
    <>
      <Icon size={14} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto" }} />
      <span style={{ flex: "0 0 auto", color: PALETTE.faint }}>{kind}</span>
      <span style={{ flex: 1, minWidth: 0, color: href ? PALETTE.accent : PALETTE.textDim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left" }}>{LRM + target + LRM}</span>
      <span style={{ flex: "0 0 auto", width: 34, height: 34, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
        {href && <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden color={PALETTE.accent} />}
      </span>
    </>
  )
  const style = { ...ROW, fontFamily: FONT_MONO, fontSize: 11, textDecoration: "none" }
  if (!href) return <div className={ROW_CLASS} title={label} style={style}>{inner}</div>
  const press = { className: `miadi-press ${ROW_CLASS}`, title: label, "aria-label": label, style }
  return href.startsWith("http") ? <a href={href} target="_blank" rel="noreferrer" {...press}>{inner}</a> : <Link href={href} {...press}>{inner}</Link>
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <h3 style={{ margin: "0 0 4px", fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: PALETTE.faint }}>{label}</h3>
      {children}
    </div>
  )
}

export function SegmentKept({ episode, segment }: { episode: string; segment: RoomSegmentView }) {
  const { record, files } = segment
  const relations = record?.relates_to ?? []
  if (relations.length === 0 && files.length === 0) return null
  return (
    <section aria-label={`Kept with ${segment.label}`} style={{ display: "grid", gap: 20, marginTop: 28, paddingTop: 20, borderTop: `1px solid ${PALETTE.borderSubtle}` }}>
      {relations.length > 0 && (
        <Group label="Relates to">
          {relations.map((relation) => (
            <div key={`${relation.relation} ${relation.ref}`} style={{ display: "grid", gap: 5, marginBottom: 8 }}>
              {relation.relation && <span style={{ fontSize: 13.5, lineHeight: 1.5, color: PALETTE.textDim, overflowWrap: "anywhere" }}>{relation.relation}</span>}
              <KeptRow icon={Link2} kind={/^[\w.-]+\/[\w.-]+#\d+$/.test(relation.ref) ? "issue" : kindOf(addressOf(relation.ref), false)} target={addressOf(relation.ref)} href={relationHref(relation.ref)} label={`${relation.relation ?? "Relates to"}: ${addressOf(relation.ref)}`} />
            </div>
          ))}
        </Group>
      )}
      {files.length > 0 && (
        <Group label="Files beside it">
          {files.map((file) => (
            <KeptRow key={file} icon={FileText} kind="file" target={file.slice(file.lastIndexOf("/") + 1)} href={`/chronicle/${encodeURIComponent(episode)}?segment=${encodeURIComponent(segment.id)}&file=${encodeURIComponent(file)}`} label={`Open ${file}`} />
          ))}
        </Group>
      )}
    </section>
  )
}
