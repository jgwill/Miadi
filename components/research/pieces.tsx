"use client"

/**
 * The small pieces `/research` and `/reviews/<id>` draw with, as skills/miadi-ui-signature shapes them: every action
 * an icon, every state a glyph, a reference gold only when it opens, a consequential act unfolded before it runs.
 * Moved from app/research/page.tsx so both pages use one of each. jgwill/Miadi#879, jgwill/Miadi#961.
 */

import { useState } from "react"
import type React from "react"
import Link from "next/link"
import { ArrowUpRight, Ban, BookOpen, CalendarDays, Check, CircleCheck, CircleDashed, CircleX, Undo2, ChevronDown, ChevronRight, ClipboardList, Compass, Eye, FileText, Film, Inbox, Link2, LoaderCircle, LogOut, MessageCircleQuestion, Plus, ScrollText, Send, ShieldAlert, SquareTerminal, Target, Video, Waves, Waypoints, X, type LucideIcon } from "lucide-react"
import type { RequestProjection } from "@/lib/research"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"

export const FAILED = "var(--mw-south-ink, #ff7b72)"
export const glyph = (Icon: LucideIcon, color: string = PALETTE.faint, size = 16) => <Icon size={size} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color }} />
export function Glyph({ icon, color, size }: { icon: LucideIcon; color?: string; size?: number }) {
  return glyph(icon, color, size)
}

export const KIND: Record<string, { label: string; icon: LucideIcon }> = {
  inquiry: { label: "Inquiry", icon: MessageCircleQuestion },
  "inquiry-artefact": { label: "Saved report", icon: FileText },
  research_artifact: { label: "Report delivered", icon: FileText },
  inquiry_episode_request: { label: "Inquiry to episode", icon: Waypoints },
  episode_request: { label: "Episode", icon: Waypoints },
  media_delivery_request: { label: "Media into an episode", icon: Film },
  handoff: { label: "Handoff", icon: Send },
  observation: { label: "Observation", icon: Eye },
  link: { label: "Link", icon: Link2 },
  source_intent: { label: "Source", icon: Inbox },
  session: { label: "Session", icon: SquareTerminal },
  work_proposal: { label: "Proposal", icon: ClipboardList },
  run_request: { label: "Run request", icon: Target },
  review_operation_request: { label: "Review request", icon: ScrollText },
  deep_diver_request: { label: "Deep Diver", icon: Waves },
  review_episode_link_request: { label: "Review to episode", icon: Waypoints },
  session_completion_proposal: { label: "Session ending", icon: LogOut },
  session_steer_request: { label: "Steer", icon: Compass },
  calendar_event_draft: { label: "Calendar draft", icon: CalendarDays },
}
export const kindOf = (k: string) => KIND[k] ?? { label: k.replace(/_/g, " "), icon: FileText }

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
export const when = (at?: string) => {
  if (!at) return ""
  const d = new Date(at)
  // Held together, so a wrapped line never starts with the dot.
  return Number.isNaN(d.getTime()) ? at : `${d.getUTCDate()}\u00a0${MONTHS[d.getUTCMonth()]}\u00a0·\u00a0${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}\u00a0UTC`
}
export const anchor = (ref: string) => `r-${ref.replace(/[^\w-]/g, "-")}`
export const dayOnly = (at?: string) => {
  if (!at) return ""
  const d = new Date(at)
  return Number.isNaN(d.getTime()) ? at : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
}
export const dateOnly = (at?: string) => {
  if (!at) return ""
  const d = new Date(at)
  return Number.isNaN(d.getTime()) ? at : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}


export const numberWord = (n: number) => n.toLocaleString("en-US")
export const short = (s: string, n = 8) => s.slice(0, n)
export const UUID = /([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
/** Ids read as their first 8 characters in running text. */
export const shortIds = (s: string) => s.replace(UUID, "$1")
export const plural = (n: number, word: string) => `${numberWord(n)} ${word}${n === 1 ? "" : "s"}`
export const smooth = (): ScrollBehavior => (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth")
export const SPIN = "animate-spin motion-reduce:animate-none"
export const REVIEW_BASE = "https://miadi-review-service.vercel.app"
export const spinner = (size = 15) => <LoaderCircle size={size} strokeWidth={1.9} aria-hidden className={SPIN} style={{ flex: "0 0 auto" }} />

export function KindWord({ kind }: { kind: string }) {
  const k = kindOf(kind)
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: PALETTE.textDim, whiteSpace: "nowrap" }}>
      {glyph(k.icon, PALETTE.textDim, 15)}
      {k.label}
    </span>
  )
}

/** A 34 px icon action (skills/miadi-ui-signature). The word lives in `title` and `aria-label`. */
export function IconAction({ icon, label, onClick, expanded, pressed, disabled, href, primary, quiet }: { icon: LucideIcon; label: string; onClick?: () => void; expanded?: boolean; pressed?: boolean; disabled?: boolean; href?: string; primary?: boolean; quiet?: boolean }) {
  // One accent: gold is the card's main act, or what is open. The rest stay quiet until pressed, and
  // `quiet` keeps a pressed choice that declines something out of the gold.
  const on = (primary || expanded || pressed) && !quiet
  const color = on ? PALETTE.accent : quiet && pressed ? PALETTE.text : PALETTE.textDim
  const style: React.CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, flex: "0 0 auto", borderRadius: 8, border: `1px solid ${on ? PALETTE.accent : quiet && pressed ? PALETTE.textDim : PALETTE.borderMid}`, color, boxSizing: "border-box" }
  if (href) {
    return (
      <a className="miadi-press" href={href} target={href.startsWith("/") ? undefined : "_blank"} rel="noreferrer" title={label} aria-label={label} style={style}>
        {glyph(icon, color)}
      </a>
    )
  }
  return (
    <button type="button" className="miadi-press" title={label} aria-label={label} aria-expanded={expanded} aria-pressed={pressed} disabled={disabled} onClick={onClick} style={style}>
      <Glyph icon={icon} color={color} />
    </button>
  )
}

/** A word and an icon, for an action whose word is the point (a filter, "Show all"). */
export function WordAction({ icon, children, onClick, pressed, disabled, label, busy }: { icon: LucideIcon; children: React.ReactNode; onClick: () => void; pressed?: boolean; disabled?: boolean; label?: string; busy?: boolean }) {
  return (
    <button type="button" className="miadi-press" aria-pressed={pressed} disabled={disabled || busy} aria-label={label} onClick={onClick} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, fontSize: 13.5, padding: "6px 11px", minHeight: 38, borderRadius: 10, color: pressed ? PALETTE.accent : PALETTE.textDim, border: `1px solid ${pressed ? PALETTE.accent : PALETTE.borderMid}` }}>
      {busy ? spinner() : <Glyph icon={icon} color={pressed ? PALETTE.accent : PALETTE.textDim} size={15} />}
      {children}
    </button>
  )
}

/** A consequential act unfolds what it will do; only then does the filled confirm appear (skills/miadi-ui-signature). */
export function ConfirmUnfold({ plan, lines, verb, icon, onConfirm, onCancel, busy, autoFocus, disabled, bare }: { plan?: React.ReactNode; lines?: Array<{ icon: LucideIcon; text: React.ReactNode; warn?: boolean }>; verb: string; icon: LucideIcon; onConfirm: () => void; onCancel: () => void; busy: boolean; autoFocus?: boolean; disabled?: boolean; bare?: boolean }) {
  const Icon = icon
  return (
    // `bare`: it opens inside a card whose border already turned gold.
    <div style={bare ? { padding: "4px 12px 12px" } : { marginTop: 8, padding: "10px 12px", borderRadius: 10, border: `1px solid ${PALETTE.accent}` }}>
      {/* One fact per line, each with its icon, when the plan has more than one thing to say. */}
      {lines ? (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
          {lines.map((l, i) => <li key={i} style={{ fontSize: 13.5, lineHeight: 1.45, color: l.warn ? FAILED : PALETTE.textDim, display: "flex", gap: 8, alignItems: "flex-start" }}>{glyph(l.icon, l.warn ? FAILED : PALETTE.textDim, 15)}<span style={{ minWidth: 0 }}>{l.text}</span></li>)}
        </ul>
      ) : (
        <div style={{ fontSize: 13.5, color: PALETTE.textDim, display: "flex", gap: 8, alignItems: "flex-start" }}>{glyph(ShieldAlert, PALETTE.textDim, 15)}<span>{plan}</span></div>
      )}
      <div style={{ display: "flex", gap: 6, marginTop: 8, alignItems: "center" }}>
        {/* The control that opened the plan may leave with it, so the confirm takes the focus when asked. */}
        <button type="button" className="miadi-press miadi-filled" disabled={busy || disabled} onClick={onConfirm} aria-label={verb} autoFocus={autoFocus} style={confirmStyle(busy, disabled)}>{busy ? spinner(16) : <Icon size={16} strokeWidth={2.2} aria-hidden />}{verb}</button>
        <IconAction icon={X} label="Cancel" onClick={onCancel} />
      </div>
    </div>
  )
}

/** A reference as something to click: an issue, a video, a DOI, a review, an episode, or another record on this page. Gold only when it opens. */
export function RefChip({ value, known, onGo }: { value: string; known: Set<string>; onGo: (ref: string) => void }) {
  const base: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontFamily: FONT_MONO, minHeight: 34, padding: "0 9px", borderRadius: 8, background: PALETTE.cardAlt, border: `1px solid ${PALETTE.borderMid}`, textDecoration: "none", whiteSpace: "nowrap", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", boxSizing: "border-box" }
  const link: React.CSSProperties = { ...base, color: PALETTE.accent }
  const inert: React.CSSProperties = { ...base, color: PALETTE.textDim }
  const gh = /^([\w.-]+)\/([\w.-]+)#(\d+)$/.exec(value)
  if (gh) return <a className="miadi-press" href={`https://github.com/${gh[1]}/${gh[2]}/issues/${gh[3]}`} target="_blank" rel="noreferrer" style={link}>{glyph(ArrowUpRight, PALETTE.textDim, 13)}{gh[1] === "jgwill" ? `${gh[2]}#${gh[3]}` : value}</a>
  const yt = /(?:youtu\.be\/|youtube\.com\/watch\?v=)([\w-]{6,})/.exec(value)
  if (yt) return <a className="miadi-press" href={value} target="_blank" rel="noreferrer" style={link}>{glyph(Video, PALETTE.textDim, 13)}{yt[1]}</a>
  if (/^https?:\/\/(dx\.)?doi\.org\//.test(value)) return <a className="miadi-press" href={value} target="_blank" rel="noreferrer" style={link}>{glyph(ArrowUpRight, PALETTE.textDim, 13)}DOI {value.replace(/^https?:\/\/(dx\.)?doi\.org\//, "")}</a>
  const ep = /^miadi-chronicle:(?:\/\/)?(\d+)$/.exec(value)
  if (ep) return <Link className="miadi-press" href={`/chronicle/${ep[1]}`} style={link}>{glyph(BookOpen, PALETTE.textDim, 13)}{`miadi-chronicle://${ep[1]}`}</Link>
  const review = /^miadi-review:(?:\/\/)?([0-9a-f-]{36})$/i.exec(value)
  if (review) return <a className="miadi-press" href={`${REVIEW_BASE}/review/${review[1]}`} target="_blank" rel="noreferrer" title={value} style={link}>{glyph(ScrollText, PALETTE.textDim, 13)}{short(review[1])}</a>
  if (/^https?:\/\//.test(value)) return <a className="miadi-press" href={value} target="_blank" rel="noreferrer" title={value} style={link}>{glyph(ArrowUpRight, PALETTE.textDim, 13)}{value.replace(/^https?:\/\/(www\.)?/, "").slice(0, 40)}</a>
  const rec = /^([a-z_]+|inquiry-artefact):(.+)$/.exec(value)
  if (rec) {
    const k = kindOf(rec[1])
    const words = rec[2].slice(0, rec[1] === "inquiry-artefact" ? 28 : 8)
    return known.has(value) ? <button type="button" className="miadi-press" onClick={() => onGo(value)} title={`Go to ${value}`} aria-label={`Go to ${k.label} ${rec[2].slice(0, 8)}`} style={link}><Glyph icon={k.icon} color={PALETTE.textDim} size={13} />{words}</button> : <span style={inert} title={value}><Glyph icon={k.icon} color={PALETTE.textDim} size={13} />{words}</span>
  }
  return <span style={inert} title={value}>{shortIds(value)}</span>
}

export function RefRow({ refs, known, onGo, limit = 12 }: { refs: string[]; known: Set<string>; onGo: (ref: string) => void; limit?: number }) {
  const [all, setAll] = useState(false)
  if (!refs.length) return null
  const shown = all ? refs : refs.slice(0, limit)
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 8 }}>
      {shown.map((r) => <RefChip key={r} value={r} known={known} onGo={onGo} />)}
      {refs.length > limit && !all && <IconAction icon={Plus} label={`Show ${refs.length - limit} more`} onClick={() => setAll(true)} />}
    </div>
  )
}

/** Text as written, in paragraphs, links live, clamped with "Show all" when long. */
export function RichText({ text, clamp = 520 }: { text: string; clamp?: number }) {
  const [open, setOpen] = useState(false)
  const long = text.length > clamp
  const shown = open || !long ? text : `${text.slice(0, clamp).replace(/\s+\S*$/, "")}…`
  const parts = shown.split(/(https?:\/\/[^\s)]+)/g)
  return (
    <div>
      <p style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 14.5, lineHeight: 1.6, color: PALETTE.textDim }}>
        {parts.map((p, i) =>
          /^https?:\/\//.test(p) ? (
            <a key={i} href={p} target="_blank" rel="noreferrer" style={{ color: PALETTE.accent }}>{p.replace(/^https?:\/\/(www\.)?/, "")}</a>
          ) : (
            <span key={i}>{p}</span>
          ),
        )}
      </p>
      {long && <div style={{ marginTop: 6 }}><WordAction icon={ChevronDown} onClick={() => setOpen(!open)}>{open ? "Show less" : "Show all"}</WordAction></div>}
    </div>
  )
}

/** A line as written, with its web addresses live, its times readable and its ids short. */
export function LiveText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s)]+)/g)
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noreferrer" title={p} style={{ color: PALETTE.accent }}>{shortIds(p.replace(/^https?:\/\/(www\.)?/, ""))}</a>
        ) : (
          <span key={i}>{shortIds(p.replace(/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z\b/g, (t) => when(t)))}</span>
        ),
      )}
    </>
  )
}

/** Where a request stands, as one glyph: refused, sent back, failed, still being recorded, or done. */
export function stageGlyph(stage: RequestProjection["stage"], size = 15) {
  if (stage === "declined") return glyph(Ban, PALETTE.textDim, size)
  if (stage === "sent_back") return glyph(Undo2, PALETTE.textDim, size)
  if (stage === "failed") return glyph(CircleX, FAILED, size)
  if (stage === "completed") return glyph(CircleCheck, PALETTE.textDim, size)
  if (stage === "dispatching") return glyph(Check, PALETTE.textDim, size)
  return glyph(CircleDashed, PALETTE.faint, size)
}

/** Render the connector's full read model, including outstanding work and the real receipt link. */
export function RequestOutcome({ projection, labelShown }: { projection: RequestProjection; labelShown?: boolean }) {
  return (
    <section aria-label="Request outcome" style={{ marginTop: 6, fontSize: 13.5, color: PALETTE.textDim, overflowWrap: "anywhere" }}>
      {labelShown ? null : <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 650, color: projection.stage === "failed" ? FAILED : PALETTE.text }}>{stageGlyph(projection.stage)}{projection.label}</div>}
      <ul style={{ margin: "4px 0", paddingLeft: 18 }}>
        {projection.lines.map((line, index) => <li key={index} style={{ whiteSpace: "pre-wrap" }}><LiveText text={line} /></li>)}
      </ul>
      {projection.receipt_url ? <a href={projection.receipt_url} target="_blank" rel="noopener noreferrer" style={{ color: PALETTE.accent, display: "inline-flex", alignItems: "center", gap: 5 }}>Open review receipt {glyph(ArrowUpRight, PALETTE.accent, 14)}</a> : null}
    </section>
  )
}

/** One row that opens what it holds, in place: the border turns gold, no modal. */
export function UnfoldRow({ open, onToggle, lead, title, facts, label, children, oneLine }: { open: boolean; onToggle: () => void; lead: React.ReactNode; title: string; facts: React.ReactNode; label: string; children?: React.ReactNode; oneLine?: boolean }) {
  return (
    <div style={{ border: `1px solid ${open ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10, background: PALETTE.card, minWidth: 0 }}>
      <button type="button" className="miadi-press" aria-expanded={open} aria-label={`${open ? "Close" : "Open"}: ${label}`} onClick={onToggle} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", minHeight: 52, padding: "8px 10px 8px 12px", textAlign: "left", border: "none", borderRadius: 10, color: "inherit", boxSizing: "border-box" }}>
        {lead}
        <span style={{ flex: "1 1 auto", minWidth: 0 }}>
          <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 14.5, lineHeight: 1.35, color: PALETTE.text, overflowWrap: "anywhere" }}>{title}</span>
          <span className="miadi-facts" style={{ display: "flex", flexWrap: oneLine ? "nowrap" : "wrap", overflow: oneLine ? "hidden" : undefined, whiteSpace: oneLine ? "nowrap" : undefined, marginTop: 2, fontSize: 12, fontFamily: FONT_MONO, color: open ? PALETTE.textDim : PALETTE.faint }}>{facts}</span>
        </span>
        <Glyph icon={open ? ChevronDown : ChevronRight} color={open ? PALETTE.accent : PALETTE.textDim} />
      </button>
      {open && children ? <div style={{ padding: "2px 14px 14px", borderTop: `1px solid ${PALETTE.borderSubtle}` }}>{children}</div> : null}
    </div>
  )
}

export const FIELD: React.CSSProperties = { display: "block", width: "100%", background: PALETTE.panel, color: PALETTE.text, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 10, fontSize: 15, boxSizing: "border-box" }
export const CONFIRM: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14.5, padding: "9px 16px", minHeight: 42, borderRadius: 10, background: PALETTE.accent, color: "#151515", border: `1px solid ${PALETTE.accent}`, fontWeight: 700, cursor: "pointer" }
/** The filled confirm. One that cannot run yet takes muted tokens, never opacity, so its words still read. */
export const confirmStyle = (busy: boolean, disabled = false): React.CSSProperties => ({ ...CONFIRM, ...(disabled && !busy ? { background: PALETTE.cardAlt, color: PALETTE.faint, border: `1px solid ${PALETTE.borderMid}` } : {}), cursor: busy ? "wait" : disabled ? "not-allowed" : "pointer", opacity: 1 })
