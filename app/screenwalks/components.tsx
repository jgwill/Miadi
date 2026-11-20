// The pieces the screenwalk registry's pages share: the dark ground, a section title, a registration's state as a
// glyph, an item's verification as a glyph, and a line of facts. Server-safe: no hooks.
// The signature they follow: skills/miadi-ui-signature/SKILL.md. jgwill/Miadi#1016.
import type { CSSProperties, ReactNode } from "react"
import { Ban, Circle, CircleCheck, CircleDashed, CircleEllipsis, CirclePause, CircleSlash, ShieldCheck, ShieldQuestion } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import type { RegistrationStatus, RoundState, StageState, Verification } from "@/packages/episodic-memory-schema/src/screenwalk-registration"
import { REGISTRATION_STATUS_LABEL } from "@/packages/episodic-memory-schema/src/screenwalk-registration"

export const ICON = { flex: "0 0 auto" } as const
// No column gap: `.miadi-facts` (app/globals.css) puts the middle dot between facts with its own margins.
export const FACTS: CSSProperties = { alignItems: "center", color: PALETTE.faint, columnGap: 0, display: "flex", flexWrap: "wrap", fontFamily: FONT_MONO, fontSize: 12, margin: 0, rowGap: 2 }
export const SOUTH_INK = "var(--mw-south-ink, #ff7b72)"
export const SECTION: CSSProperties = { borderTop: `1px solid ${PALETTE.border}`, marginTop: 26, paddingTop: 16 }
export const CARD: CSSProperties = { background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: "12px 14px" }
/** The row of skills/miadi-ui-signature, as `ROW` and `ROW_CLASS` in app/chronicle/components/Reference.tsx, which is a client
 *  module: a server page that imports its values receives client references, so the shape is repeated here. */
export const ROW: CSSProperties = {
  display: "flex", alignItems: "center", gap: 8, minWidth: 0, minHeight: 40, boxSizing: "border-box",
  padding: "3px 3px 3px 10px", border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10,
}
export const ROW_CLASS = "miadi-row"
export const BODY: CSSProperties = { color: PALETTE.textDim, fontSize: 14, lineHeight: 1.55, margin: 0 }

export const registrationHref = (id: string) => `/screenwalks/${encodeURIComponent(id)}`
export const episodeHref = (n: number | null, folder: string) => `/chronicle/${encodeURIComponent(String(n ?? folder))}`
export const episodeAddress = (n: number | null | undefined, folder: string) => (n !== null && n !== undefined ? `miadi-chronicle://${n}` : folder)
export const day = (iso: string) => iso.slice(0, 10)

export function RegistryShell({ children }: { children: ReactNode }) {
  return (
    <div data-theme="dark" style={{ background: PALETTE.bg, color: PALETTE.text, colorScheme: "dark", minHeight: "100vh" }}>
      <main style={{ margin: "0 auto", maxWidth: 820, padding: "24px 16px 64px" }}>{children}</main>
    </div>
  )
}

export function SectionTitle({ icon, id, children }: { icon: ReactNode; id?: string; children: ReactNode }) {
  return (
    <h2 id={id} style={{ alignItems: "center", color: PALETTE.faint, display: "flex", fontSize: 12, fontWeight: 800, gap: 7, letterSpacing: "0.06em", margin: "0 0 10px", scrollMarginTop: 80, textTransform: "uppercase" }}>
      {icon}
      {children}
    </h2>
  )
}

/** What a round is, in its own words: a round's state is not the registration's (a rejected round may already be answered). */
export const ROUND_LABEL: Record<RoundState | "draft", string> = {
  draft: "Being written",
  open: "Needs human review",
  approved: "Approved",
  approved_with_changes: "Approved with changes",
  rejected: "Rejected",
}

/** A registration's state, or a round's when `label` names it: a glyph, always, and its words beside it. */
export function StatusGlyph({ status, size = 15, words = true, label: named, muted = false }: { status: RegistrationStatus; size?: number; words?: boolean; label?: string; muted?: boolean }) {
  const label = named ?? REGISTRATION_STATUS_LABEL[status]
  const props = { "aria-hidden": true, size, strokeWidth: 1.9, style: ICON }
  const glyph =
    status === "approved" || status === "approved_with_changes" ? (
      <CircleCheck {...props} color={PALETTE.textDim} />
    ) : status === "rejected" ? (
      <CircleSlash {...props} color={muted ? PALETTE.faint : SOUTH_INK} />
    ) : (
      <CircleDashed {...props} color={PALETTE.faint} />
    )
  return (
    <span title={label} style={{ alignItems: "center", color: status === "rejected" ? SOUTH_INK : PALETTE.textDim, display: "inline-flex", gap: 5 }}>
      {glyph}
      {words ? <span>{label}</span> : <span className="sr-only">{label}</span>}
    </span>
  )
}

/** Whether a person checked an item against a transcript. */
export function VerificationGlyph({ verification, by }: { verification: Verification; by?: string }) {
  const verified = verification === "verified"
  const label = verified ? `Verified${by ? ` by ${by}` : ""}` : "Unverified: no person checked it against a transcript"
  const Icon = verified ? ShieldCheck : ShieldQuestion
  return (
    <span title={label} style={{ alignItems: "center", color: verified ? PALETTE.textDim : PALETTE.faint, display: "inline-flex", flex: "0 0 auto" }}>
      <Icon aria-hidden size={15} strokeWidth={1.9} style={ICON} />
      <span className="sr-only">{verified ? "verified" : "unverified"}</span>
    </span>
  )
}

const STAGE_WORDS: Record<StageState, string> = { not_started: "not started", in_progress: "in progress", done: "done", held: "held" }

/** A step's state: a glyph, its words for a reader of the screen in `title`. Held is paused, in gold as the signature has it. */
export function StageGlyph({ state }: { state: StageState }) {
  const props = { "aria-hidden": true as const, size: 15, strokeWidth: 1.9, style: ICON }
  const glyph =
    state === "done" ? <CircleCheck {...props} color={PALETTE.textDim} /> : state === "in_progress" ? <CircleEllipsis {...props} color={PALETTE.textDim} /> : state === "held" ? <CirclePause {...props} color={PALETTE.accent} /> : <Circle {...props} color={PALETTE.faint} />
  return (
    <span title={STAGE_WORDS[state]} style={{ alignItems: "center", display: "inline-flex", flex: "0 0 auto" }}>
      {glyph}
      <span className="sr-only">{STAGE_WORDS[state]}</span>
    </span>
  )
}

/** A cut's state for the editor: proposed, accepted, placed on the timeline, dropped. */
export function CutGlyph({ state }: { state: "proposed" | "accepted" | "placed" | "dropped" }) {
  const props = { "aria-hidden": true as const, size: 15, strokeWidth: 1.9, style: ICON }
  const glyph = state === "proposed" ? <CircleDashed {...props} color={PALETTE.faint} /> : state === "dropped" ? <Ban {...props} color={PALETTE.faint} /> : <CircleCheck {...props} color={PALETTE.textDim} />
  return (
    <span title={state} style={{ alignItems: "center", display: "inline-flex", flex: "0 0 auto" }}>
      {glyph}
      <span className="sr-only">{state}</span>
    </span>
  )
}
