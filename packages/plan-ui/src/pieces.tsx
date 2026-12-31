"use client"

/** The small pieces the views draw with: every action an icon, every state a glyph, a consequential act unfolded before it runs. */

import type { CSSProperties, ReactNode } from "react"
import { CircleCheck, CircleDashed, LoaderCircle, PencilLine, ThumbsUp, TriangleAlert, X, type LucideIcon } from "lucide-react"
import type { PlanRoom, Recommendation } from "@miadi/plan-insight/reading"
import { useHost } from "./host.js"
import { FAILED, FONT_MONO, PALETTE } from "./tokens.js"

export const SPIN = "plan-ui-spin"
export const glyph = (Icon: LucideIcon, color: string = PALETTE.faint, size = 16) => <Icon size={size} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color }} />
export function Glyph({ icon, color, size }: { icon: LucideIcon; color?: string; size?: number }) {
  return glyph(icon, color, size)
}
export const spinner = (size = 15) => <LoaderCircle size={size} strokeWidth={1.9} aria-hidden className={SPIN} style={{ flex: "0 0 auto" }} />
export const plural = (n: number, word: string) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`
export const listed = (codes: string[]) => (codes.length < 2 ? codes.join("") : `${codes.slice(0, -1).join(", ")} and ${codes[codes.length - 1]}`)
export const smooth = (): ScrollBehavior => (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth")

/** Which version of the plan a line was about, when there were several. */
export const versionOf = (plan: PlanRoom["plan"], file: string | null) => { const at = plan && plan.versions > 1 && file ? plan.files.indexOf(file) : -1; return at < 0 ? null : `version ${at + 1}` }

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
/** A date as one fact, held together when a line wraps. */
export const stamp = (at?: string | null) => {
  if (!at) return ""
  const d = new Date(at)
  return Number.isNaN(d.getTime()) ? at : `${d.getUTCDate()}\u00a0${MONTHS[d.getUTCMonth()]}\u00a0${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}\u00a0UTC`
}

export const FIELD: CSSProperties = { display: "block", width: "100%", background: PALETTE.panel, color: PALETTE.text, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 10, fontSize: 15, fontFamily: "inherit", boxSizing: "border-box" }
const CONFIRM: CSSProperties = { display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14.5, padding: "9px 16px", minHeight: 42, borderRadius: 10, background: PALETTE.accent, color: PALETTE.onAccent, border: `1px solid ${PALETTE.accent}`, fontWeight: 700, cursor: "pointer" }
/** The filled confirm. One that cannot run yet takes muted tokens, never opacity, so its words still read. */
export const confirmStyle = (busy: boolean, disabled = false): CSSProperties => ({ ...CONFIRM, ...(disabled && !busy ? { background: PALETTE.row, color: PALETTE.faint, border: `1px solid ${PALETTE.borderMid}` } : {}), cursor: busy ? "wait" : disabled ? "not-allowed" : "pointer", opacity: 1 })

/** A 34 px icon action. The word lives in `title` and `aria-label`. */
export function IconAction({ icon, label, onClick, expanded, pressed, disabled, href, primary, quiet }: { icon: LucideIcon; label: string; onClick?: () => void; expanded?: boolean; pressed?: boolean; disabled?: boolean; href?: string; primary?: boolean; quiet?: boolean }) {
  // One accent: gold is the card's main act, or what is open. The rest stay quiet until pressed, and
  // `quiet` keeps a pressed choice that declines something out of the gold.
  const on = (primary || expanded || pressed) && !quiet
  const color = on ? PALETTE.accent : quiet && pressed ? PALETTE.text : PALETTE.textDim
  const style: CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, flex: "0 0 auto", borderRadius: 8, border: `1px solid ${on ? PALETTE.accent : quiet && pressed ? PALETTE.textDim : PALETTE.borderMid}`, color, boxSizing: "border-box" }
  if (href) {
    return (
      <a className="plan-ui-press" href={href} target={href.startsWith("/") ? undefined : "_blank"} rel="noreferrer" title={label} aria-label={label} style={style}>
        {glyph(icon, color)}
      </a>
    )
  }
  return (
    <button type="button" className="plan-ui-press" title={label} aria-label={label} aria-expanded={expanded} aria-pressed={pressed} disabled={disabled} onClick={onClick} style={style}>
      <Glyph icon={icon} color={color} />
    </button>
  )
}

/** A word and an icon, for an action whose word is the point (a filter, "Show all"). `primary` is the one the page is about now. */
export function WordAction({ icon, children, onClick, pressed, primary, disabled, label, busy, href }: { icon: LucideIcon; children: ReactNode; onClick?: () => void; pressed?: boolean; primary?: boolean; disabled?: boolean; label?: string; busy?: boolean; href?: string }) {
  const style: CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, fontSize: 13.5, padding: "6px 11px", minHeight: 38, boxSizing: "border-box", borderRadius: 10, textDecoration: "none", color: pressed || primary ? PALETTE.accent : PALETTE.textDim, border: `1px solid ${pressed || primary ? PALETTE.accent : PALETTE.borderMid}` }
  if (href) return <HostLink href={href} className="plan-ui-press" label={label} style={style}>{glyph(icon, primary ? PALETTE.accent : PALETTE.textDim, 15)}{children}</HostLink>
  return (
    <button type="button" className="plan-ui-press" aria-pressed={pressed} disabled={disabled || busy} aria-label={label} onClick={onClick} style={style}>
      {busy ? spinner() : <Glyph icon={icon} color={pressed || primary ? PALETTE.accent : PALETTE.textDim} size={15} />}
      {children}
    </button>
  )
}

/** A consequential act unfolds what it will do; only then does the filled confirm appear. */
export function ConfirmUnfold({ lines, verb, icon, onConfirm, onCancel, busy, autoFocus, disabled, bare }: { lines: Array<{ icon: LucideIcon; text: ReactNode; warn?: boolean }>; verb: string; icon: LucideIcon; onConfirm: () => void; onCancel: () => void; busy: boolean; autoFocus?: boolean; disabled?: boolean; bare?: boolean }) {
  const Icon = icon
  return (
    // `bare`: it opens inside a card whose border already turned gold.
    <div style={bare ? { padding: "10px 12px 12px" } : { marginTop: 8, padding: "10px 12px", borderRadius: 10, border: `1px solid ${PALETTE.accent}` }}>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
        {lines.map((l, i) => <li key={i} style={{ fontSize: 13.5, lineHeight: 1.45, color: l.warn ? FAILED : PALETTE.textDim, display: "flex", gap: 8, alignItems: "flex-start" }}>{glyph(l.icon, l.warn ? FAILED : PALETTE.textDim, 15)}<span style={{ minWidth: 0 }}>{l.text}</span></li>)}
      </ul>
      <div style={{ display: "flex", gap: 6, marginTop: 8, alignItems: "center" }}>
        {/* The control that opened the plan may leave with it, so the confirm takes the focus when asked. */}
        <button type="button" className="plan-ui-press plan-ui-filled" disabled={busy || disabled} onClick={onConfirm} aria-label={verb} autoFocus={autoFocus} style={confirmStyle(busy, disabled)}>{busy ? spinner(16) : <Icon size={16} strokeWidth={2.2} aria-hidden />}{verb}</button>
        <IconAction icon={X} label="Cancel" onClick={onCancel} />
      </div>
    </div>
  )
}

/** One line that says where the page is: it reads, it has nothing left to show, nothing came yet, or it could not read. */
export function StateLine({ state, children }: { state: "reading" | "none" | "quiet" | "failed"; children: ReactNode }) {
  const color = state === "failed" ? FAILED : PALETTE.textDim
  return (
    <p role={state === "failed" ? "alert" : "status"} style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, fontSize: 14, lineHeight: 1.45, color }}>
      {state === "reading" ? spinner(16) : glyph(state === "failed" ? TriangleAlert : state === "quiet" ? CircleDashed : CircleCheck, color)}
      <span style={{ minWidth: 0 }}>{children}</span>
    </p>
  )
}

/** Facts in one line. Each carries its dot before it and the line's own start is clipped, so a wrapped line begins with its words. */
export function Facts({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <span className="plan-ui-facts" style={{ fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.faint, ...style }}>{children}</span>
}

export function Note({ icon, children, warn }: { icon: LucideIcon; children: ReactNode; warn?: boolean }) {
  return <p style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "0 0 10px", fontSize: 14, lineHeight: 1.45, color: warn ? FAILED : PALETTE.textDim }}><span style={{ marginTop: 2 }}>{glyph(icon, warn ? FAILED : PALETTE.textDim, 15)}</span><span style={{ minWidth: 0 }}>{children}</span></p>
}

export const CARD: CSSProperties = { border: `1px solid ${PALETTE.border}`, borderRadius: 10, background: PALETTE.card, padding: 14, minWidth: 0 }

export function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} style={CARD}>
      <div style={{ display: "flex", alignItems: "center", gap: 9, minHeight: 34, marginBottom: 8 }}>
        {icon}
        <h2 style={{ margin: 0, flex: 1, minWidth: 0, fontSize: 16, fontWeight: 700, color: PALETTE.text }}>{title}</h2>
      </div>
      {children}
    </section>
  )
}

export const recommendationWords = (r: Recommendation | null) => (r === "accept" ? "Miette says accept" : r === "revise" ? "Miette says revise" : "Miette read it")

/** What Miette made of a plan, as the glyph that leads its row and its page. */
export function ReadingGlyph({ recommendation, reading, size = 18 }: { recommendation: Recommendation | null; reading?: boolean; size?: number }) {
  if (reading) return <span style={{ display: "inline-flex", color: PALETTE.textDim }}>{spinner(size)}</span>
  return glyph(recommendation === "revise" ? PencilLine : recommendation === "accept" ? ThumbsUp : CircleDashed, PALETTE.textDim, size)
}

/** Text as the host renders its Markdown, or as written with its line breaks. */
export function Markdown({ children, idPrefix, small }: { children: string; idPrefix: string; small?: boolean }) {
  const { renderMarkdown } = useHost()
  return renderMarkdown ? <>{renderMarkdown(children, { idPrefix, small })}</> : <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: small ? 14.5 : 15.5, lineHeight: 1.6, color: PALETTE.textDim }}>{children}</div>
}

export function HostLink({ href, className, style, title, label, children }: { href: string; className?: string; style?: CSSProperties; title?: string; label?: string; children: ReactNode }) {
  const { renderLink } = useHost()
  return renderLink ? <>{renderLink({ href, className, style, title, label, children })}</> : <a href={href} className={className} style={style} title={title} aria-label={label}>{children}</a>
}
