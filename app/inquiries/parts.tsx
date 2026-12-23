"use client"

/**
 * The pieces /inquiries and /inquiries/<id> share: the vocabulary of skills/miadi-ui-signature
 * (every action an icon, every state a glyph) as My Research draws it, and where a reference opens.
 * jgwill/Miadi#876.
 */

import type React from "react"
import Link from "next/link"
import {
  Circle, CircleCheck, CircleDashed, CircleX, ClipboardList, Compass, Eye, FileText, Film, FolderOpen, GitPullRequest, Globe, Inbox, Link2, LoaderCircle,
  LogOut, MessageCircleQuestion, ScrollText, Send, SquareTerminal, Target, Video, Waves, Waypoints, CalendarDays, type LucideIcon,
} from "lucide-react"
import type { CitingRecord, InquiryEntry, InquiryStanding } from "@/lib/inquiries"
import { PALETTE } from "@/app/chronicle/lib/theme"

export type { CitingRecord, InquiryEntry }

export const FAILED = "var(--mw-south-ink, #ff7b72)"
export const glyph = (Icon: LucideIcon, color: string = PALETTE.faint, size = 16) => <Icon size={size} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color }} />
/** The glyph as a component, so a control's icon is a tag a reader (and the UI gate) can see. */
export function Glyph({ icon, color, size }: { icon: LucideIcon; color?: string; size?: number }) {
  return glyph(icon, color, size)
}
export const spinner = (size = 15) => <LoaderCircle size={size} strokeWidth={1.9} aria-hidden className="animate-spin motion-reduce:animate-none" style={{ flex: "0 0 auto" }} />

export const STANDING: Record<InquiryStanding, { label: string; color: string; icon: LucideIcon }> = {
  waiting: { label: "waiting", color: PALETTE.faint, icon: CircleDashed },
  open: { label: "open", color: PALETTE.textDim, icon: Circle },
  done: { label: "done", color: PALETTE.textDim, icon: CircleCheck },
  stopped: { label: "stopped", color: FAILED, icon: CircleX },
}

const KIND: Record<string, { label: string; icon: LucideIcon }> = {
  inquiry: { label: "Inquiry", icon: MessageCircleQuestion },
  "inquiry-artefact": { label: "Folder", icon: FolderOpen },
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
export const entryKind = (e: Pick<InquiryEntry, "source">) => kindOf(e.source === "record" ? "inquiry" : "inquiry-artefact")

/** How the reader is admitted, in words. */
export const ACCESS_WORDS: Record<InquiryEntry["access"], string> = {
  author: "you asked it",
  owner: "your folder",
  shared: "shared with you",
  read_tier: "read with your API tier",
  write_tier: "read with your API tier",
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
export const dayOnly = (at?: string) => {
  if (!at) return ""
  const d = new Date(at)
  return Number.isNaN(d.getTime()) ? at : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}
export const when = (at?: string) => {
  if (!at) return ""
  const d = new Date(at)
  return Number.isNaN(d.getTime()) ? at : `${dayOnly(at)} · ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`
}
export const short = (s: string, n = 8) => s.slice(0, n)
export const plural = (n: number, word: string) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`
export const inquiryHref = (id: string) => `/inquiries/${encodeURIComponent(id)}`

/** Where a reference opens: an inquiry or folder here, an episode in the chronicle, an issue on GitHub, a record on the connector. */
export function refTarget(ref: string, recordPageBase?: string): { kind: string; icon: LucideIcon; href?: string; external?: boolean } {
  if (ref.startsWith("inquiry-artefact:")) return { kind: "folder", icon: FolderOpen, href: inquiryHref(ref.slice("inquiry-artefact:".length)) }
  if (ref.startsWith("inquiry:")) return { kind: "inquiry", icon: MessageCircleQuestion, href: inquiryHref(ref.slice("inquiry:".length)) }
  const episode = /^miadi-chronicle:(?:\/\/)?(\d+)$/.exec(ref)
  if (episode) return { kind: "episode", icon: ScrollText, href: `/chronicle/${episode[1]}` }
  const review = /^miadi-review:(?:\/\/)?([0-9a-f-]{36})$/.exec(ref)
  if (review) return { kind: "review", icon: Video, href: `https://miadi-review-service.vercel.app/review/${review[1]}`, external: true }
  const gh = /^([\w.-]+\/[\w.-]+)#(\d+)$/.exec(ref)
  if (gh) return { kind: "issue", icon: GitPullRequest, href: `https://github.com/${gh[1]}/issues/${gh[2]}`, external: true }
  if (/^https?:\/\//.test(ref)) return { kind: "web", icon: Globe, href: ref, external: true }
  const record = /^([a-z_]+):[0-9a-f-]{8,}$/.exec(ref)
  if (record && recordPageBase) return { kind: record[1]!.replace(/_/g, " "), icon: kindOf(record[1]!).icon, href: `${recordPageBase}/${encodeURIComponent(ref)}`, external: true }
  return { kind: "reference", icon: Link2 }
}

/** An icon action, 34 px: a link when it has an address, a button otherwise. */
export function IconAction({ icon, label, onClick, href, primary, external, expanded }: { icon: LucideIcon; label: string; onClick?: () => void; href?: string; primary?: boolean; external?: boolean; expanded?: boolean }) {
  const on = primary || expanded
  const color = on ? PALETTE.accent : PALETTE.textDim
  const style: React.CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, flex: "0 0 auto", borderRadius: 8, border: `1px solid ${on ? PALETTE.accent : PALETTE.borderMid}`, color, boxSizing: "border-box" }
  if (href && !external) {
    return (
      <Link className="miadi-press" href={href} title={label} aria-label={label} style={style}>
        <Glyph icon={icon} color={color} />
      </Link>
    )
  }
  if (href) {
    return (
      <a className="miadi-press" href={href} target="_blank" rel="noreferrer" title={label} aria-label={label} style={style}>
        <Glyph icon={icon} color={color} />
      </a>
    )
  }
  return (
    <button type="button" className="miadi-press" title={label} aria-label={label} aria-expanded={expanded} onClick={onClick} style={style}>
      <Glyph icon={icon} color={color} />
    </button>
  )
}

/** A word and an icon, for an action whose word is the point (a filter). */
export function WordAction({ icon, children, onClick, pressed, label }: { icon: LucideIcon; children: React.ReactNode; onClick: () => void; pressed?: boolean; label?: string }) {
  return (
    <button type="button" className="miadi-press" aria-pressed={pressed} aria-label={label} onClick={onClick} style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 13.5, padding: "6px 11px", minHeight: 38, borderRadius: 10, color: pressed ? PALETTE.accent : PALETTE.textDim, border: `1px solid ${pressed ? PALETTE.accent : PALETTE.borderMid}` }}>
      <Glyph icon={icon} color={pressed ? PALETTE.accent : PALETTE.textDim} size={15} />
      {children}
    </button>
  )
}
