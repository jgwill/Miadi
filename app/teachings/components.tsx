// The pieces the teachings' pages share: a teaching as a row, the terms as chips, a request with its state.
// Server-safe: no hooks. The signature they follow: skills/miadi-ui-signature/SKILL.md.
// Episode 573, rispecs/teachings/teachings.rispec.md; REVIEW-261107.md E1, E2, E4.
import Link from "next/link"
import type { CSSProperties, ReactNode } from "react"
import { ArrowUpRight, AudioLines, CircleCheck, CircleDashed, CircleDot, TriangleAlert } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { REQUEST_STATE_LABEL, termSlug, type RequestWithState, type Teaching } from "@/packages/teachings/src/index"
import { SayInTheCircle } from "./request-box"

export const ICON = { flex: "0 0 auto" } as const
export const FACTS: CSSProperties = { alignItems: "center", color: PALETTE.faint, display: "flex", flexWrap: "wrap", fontFamily: FONT_MONO, fontSize: 12, gap: 8 }
const WARNING = "var(--mw-south-ink, #ff7b72)"

export const teachingHref = (t: Pick<Teaching, "episode" | "episodeNumber" | "slug">) => `/teachings/${t.episodeNumber ?? encodeURIComponent(t.episode)}/${t.slug}`
export const episodeHref = (episode: string | number) => `/chronicle/${encodeURIComponent(String(episode))}`
export const termHref = (term: string) => `/teachings#term-${termSlug(term)}`
export const day = (iso: string) => iso.slice(0, 10)
export const episodeAddress = (number: number | undefined, folder: string) => (number !== undefined ? `miadi-chronicle://${number}` : folder)

/** A section's title: an icon and the words, in the faint small capitals the Chronicle's cards use. */
export function SectionTitle({ icon, id, children }: { icon: ReactNode; id?: string; children: ReactNode }) {
  return (
    <h2 id={id} style={{ alignItems: "center", color: PALETTE.faint, display: "flex", fontSize: 12, fontWeight: 800, gap: 7, letterSpacing: "0.06em", margin: "0 0 10px", scrollMarginTop: 80, textTransform: "uppercase" }}>
      {icon}
      {children}
    </h2>
  )
}

/** One teaching as a row that opens it: its title, the question it answers, and its facts. */
export function TeachingRow({ t, withEpisode = false }: { t: Teaching; withEpisode?: boolean }) {
  return (
    <Link href={teachingHref(t)} className="miadi-press miadi-row" style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 10, color: PALETTE.text, display: "block", padding: "12px 12px", textDecoration: "none" }}>
      <span style={{ display: "block", fontSize: 16, fontWeight: 650, lineHeight: 1.35, overflowWrap: "anywhere" }}>{t.title}</span>
      {t.answers && <span style={{ color: PALETTE.textDim, display: "block", fontSize: 14, lineHeight: 1.5, marginTop: 4, overflowWrap: "anywhere" }}>{t.answers}</span>}
      <span className="miadi-facts" style={{ ...FACTS, marginTop: 8 }}>
        <span>taught by {t.teacher}</span>
        {t.voice && (
          <span style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
            <AudioLines aria-hidden size={13} strokeWidth={1.9} style={ICON} />
            can be heard
          </span>
        )}
        {t.asked_by && <span>asked by {t.asked_by}{t.asked_on ? ` on ${t.asked_on}` : ""}</span>}
        {withEpisode && <span>{episodeAddress(t.episodeNumber, t.episode)}</span>}
        {t.explains.length > 0 && <span>{t.explains.length === 1 ? "explains 1 thing" : `explains ${t.explains.length} things`}</span>}
      </span>
    </Link>
  )
}

/** The terms a teaching explains, each a chip that opens the term in the section's index. */
export function TermChips({ terms }: { terms: string[] }) {
  return (
    <ul style={{ display: "flex", flexWrap: "wrap", gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
      {terms.map((term) => (
        <li key={term}>
          <Link
            href={termHref(term)}
            title={`Where "${term}" is explained`}
            className="miadi-press"
            style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 999, color: PALETTE.text, display: "inline-block", fontSize: 13, lineHeight: 1.4, minHeight: 34, padding: "6px 11px", textDecoration: "none" }}
          >
            {term}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** The glyph of a request's state. The word always sits beside it (RequestRow). */
export function RequestStateGlyph({ state }: { state: RequestWithState["state"] }) {
  const size = 16
  switch (state) {
    case "owed":
      return <TriangleAlert aria-hidden size={size} strokeWidth={1.9} style={{ ...ICON, color: WARNING }} />
    case "heard":
      return <CircleDashed aria-hidden size={size} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.faint }} />
    case "evaluating":
    case "host-found":
    case "episode-proposed":
      return <CircleDot aria-hidden size={size} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
    case "written":
    case "spoken":
    case "answered":
      return <CircleCheck aria-hidden size={size} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
  }
}

/**
 * A request for a teaching, as the person wrote it, with who asked and when, where it stands, and what it led
 * to: the teaching that answers it, or the episode that will host it. The person who asked an unheard request
 * may say it again in the circle from here.
 */
export function RequestRow({ r, mine, hostTitle }: { r: RequestWithState; mine: boolean; hostTitle?: string | null }) {
  return (
    <li style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 10, display: "grid", gap: 8, padding: "12px 12px" }}>
      <p style={{ color: PALETTE.text, fontSize: 15, lineHeight: 1.55, margin: 0, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{r.question}</p>
      <span className="miadi-facts" style={FACTS}>
        <span>{r.person.name}</span>
        <span>{day(r.at)}</span>
        {r.how === "dictated" && <span>dictated</span>}
        {r.about.length > 0 && <span>about {r.about.join(", ")}</span>}
      </span>
      <p style={{ alignItems: "center", color: PALETTE.textDim, display: "flex", flexWrap: "wrap", fontSize: 14, gap: 6, margin: 0 }}>
        <RequestStateGlyph state={r.state} />
        <span>{REQUEST_STATE_LABEL[r.state]}</span>
        {r.state === "owed" && r.circle?.state === "owed" && <span style={{ color: PALETTE.faint }}>({r.circle.reason})</span>}
      </p>
      {r.teaching && (
        <Link href={teachingHref(r.teaching)} className="miadi-press miadi-row" style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 10, color: PALETTE.text, display: "flex", gap: 8, minHeight: 40, padding: "3px 3px 3px 10px", textDecoration: "none" }}>
          <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13 }}>teaching</span>
          <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 14, fontWeight: 650, overflowWrap: "anywhere" }}>{r.teaching.title}</span>
          <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, margin: "0 9px" }} />
        </Link>
      )}
      {!r.teaching && r.host && (
        <Link href={episodeHref(r.host)} className="miadi-press miadi-row" style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 10, color: PALETTE.text, display: "flex", gap: 8, minHeight: 40, padding: "3px 3px 3px 10px", textDecoration: "none" }}>
          <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13 }}>{r.state === "episode-proposed" ? "proposed episode" : "host episode"}</span>
          <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 14, fontWeight: 650, overflowWrap: "anywhere" }}>{hostTitle ?? r.host}</span>
          <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, margin: "0 9px" }} />
        </Link>
      )}
      {mine && r.state === "owed" && <SayInTheCircle at={r.at} />}
    </li>
  )
}
