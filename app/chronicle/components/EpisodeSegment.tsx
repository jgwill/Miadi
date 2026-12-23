"use client"

/**
 * What the room says about a chapter around its text (jgwill/Miadi#1347): above
 * it, whether it is open, since when, and what it answers in the episode's goal;
 * below it, its address, who opened it, what it relates to, and the files kept
 * beside it. An interlude or a part has no record, so it shows its address and
 * its files. Reference build: the rows of `Reference.tsx`.
 */

import Link from "next/link"
import { ArrowRightFromLine, ArrowUpRight, CircleCheck, CircleDashed, FileText, GitCompareArrows, SquareTerminal, UserRound, type LucideIcon } from "lucide-react"
import type { RoomSegmentView } from "../lib/episodeRoom"
import { relationHref, segmentName } from "../lib/segments"
import { PALETTE, FONT_MONO } from "../lib/theme"
import { addressOf, Reference, ROW, ROW_CLASS } from "./Reference"

/** The reader's own day: a chapter opened at 23:41 here is the next day in UTC. */
function dayOf(iso: string): string {
  const at = new Date(iso)
  return Number.isNaN(at.getTime()) ? iso.slice(0, 10) : at.toLocaleDateString("en-CA")
}

export function SegmentFacts({ segment }: { segment: RoomSegmentView }) {
  const { record } = segment
  const State = record?.state === "closed" ? CircleCheck : CircleDashed
  return (
    <header style={{ marginBottom: 20, display: "grid", gap: 8 }}>
      {/* The document reader leaves out a heading like "Chapter 3. ASGO", and is told this title so it never says it twice. */}
      <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, lineHeight: 1.35, color: PALETTE.text, overflowWrap: "anywhere" }}>{segmentName(segment)}</h2>
      {record && (record.state || record.opened_at) && (
        <div className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", rowGap: 4, fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint }}>
          {record.state && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <State size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
              {record.state}
            </span>
          )}
          {record.opened_at && <time dateTime={record.opened_at} title={record.opened_at} suppressHydrationWarning>opened {dayOf(record.opened_at)}</time>}
        </div>
      )}
      {record?.answers && (
        <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.6, color: PALETTE.textDim, overflowWrap: "anywhere" }}>
          <span style={{ color: PALETTE.faint }}>Answers: </span>
          {record.answers}
        </p>
      )}
    </header>
  )
}

function KeptRow({ icon: Icon, words, target, href, label }: { icon: LucideIcon; words: string; target: string; href: string | null; label: string }) {
  const inner = (
    <>
      <Icon size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: PALETTE.textDim }} />
      <span style={{ flex: "0 1 auto", minWidth: 0, maxWidth: "45%", color: PALETTE.textDim, fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{words}</span>
      <span style={{ flex: "1 1 0", minWidth: 0, color: href ? PALETTE.accent : PALETTE.textDim, fontFamily: FONT_MONO, fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{target}</span>
      <span style={{ flex: "0 0 auto", width: 34, height: 34, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
        {href && <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden color={PALETTE.accent} />}
      </span>
    </>
  )
  const style = { ...ROW, color: PALETTE.text, textDecoration: "none" }
  if (!href) return <div className={ROW_CLASS} title={label} style={style}>{inner}</div>
  const press = { className: `miadi-press ${ROW_CLASS}`, title: label, "aria-label": label, style }
  return href.startsWith("http") ? <a href={href} target="_blank" rel="noreferrer" {...press}>{inner}</a> : <Link href={href} {...press}>{inner}</Link>
}

export function SegmentKept({ episode, segment, address }: { episode: string; segment: RoomSegmentView; address: string | null }) {
  const { record, files } = segment
  const relations = record?.relates_to ?? []
  if (!address && !record?.opened_by && relations.length === 0 && files.length === 0) return null
  const opener = record?.opened_by
  return (
    <section aria-label={`Kept with ${segment.label}`} style={{ display: "grid", gap: 8, marginTop: 28, paddingTop: 18, borderTop: `1px solid ${PALETTE.borderSubtle}` }}>
      {address && <Reference address={address} />}
      {opener && (
        <KeptRow icon={/^miadi-tmux:/i.test(opener) ? SquareTerminal : UserRound} words="opened by" target={addressOf(opener).replace(/^miadi-tmux:\/\//i, "")} href={relationHref(opener)} label={`Opened by ${opener}`} />
      )}
      {relations.map((relation) => {
        const words = relation.relation ?? "relates to"
        return (
          <KeptRow
            key={`${words} ${relation.ref}`}
            icon={/^opened from\b/i.test(words) ? ArrowRightFromLine : GitCompareArrows}
            words={words}
            target={addressOf(relation.ref)}
            href={relationHref(relation.ref)}
            label={`${words} ${relation.ref}`}
          />
        )
      })}
      {files.map((file) => (
        <KeptRow key={file} icon={FileText} words="file" target={file.slice(file.lastIndexOf("/") + 1)} href={`/chronicle/${encodeURIComponent(episode)}?segment=${encodeURIComponent(segment.id)}&file=${encodeURIComponent(file)}`} label={`Open ${file}`} />
      ))}
    </section>
  )
}
