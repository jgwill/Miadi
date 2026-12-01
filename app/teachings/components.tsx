// The pieces the teachings' pages share: a teaching as a row, the terms as chips, a request with its state.
// Server-safe: no hooks. The signature they follow: skills/miadi-ui-signature/SKILL.md.
// Episode 573, rispecs/teachings/teachings.rispec.md; REVIEW-261107.md E1, E2, E4.
import Link from "next/link"
import type { CSSProperties, ReactNode } from "react"
import { ArrowUpRight, AudioLines, CircleCheck, CircleDashed, ClipboardCheck, FilePenLine, FilePlus, FileText, MapPin, PenLine, Repeat2, Search, TriangleAlert } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { REQUEST_STAGES, REQUEST_STATE_LABEL, termSlug, type RequestWithState, type Teaching } from "@/packages/teachings/src/index"
import { SayInTheCircle } from "./request-box"
import { StewardPanel } from "./steward"

export const ICON = { flex: "0 0 auto" } as const
export const FACTS: CSSProperties = { alignItems: "center", color: PALETTE.faint, display: "flex", flexWrap: "wrap", fontFamily: FONT_MONO, fontSize: 12, gap: 8 }
const WARNING = "var(--mw-south-ink, #ff7b72)"

export const teachingHref = (t: Pick<Teaching, "episode" | "episodeNumber" | "slug">) => `/teachings/${t.episodeNumber ?? encodeURIComponent(t.episode)}/${t.slug}`
export const episodeHref = (episode: string | number) => `/chronicle/${encodeURIComponent(String(episode))}`
export const termHref = (term: string) => `/teachings/terms/${termSlug(term)}`
export const day = (iso: string) => iso.slice(0, 10)
export const episodeAddress = (number: number | undefined, folder: string) => (number !== undefined ? `miadi-chronicle://${number}` : folder)

/**
 * The ground every page of the section stands on. The pages are drawn in the dark palette, so they carry their own
 * dark ground as the Chronicle's episode page does, and read the same whichever theme the site is set to.
 */
export function TeachingsShell({ children }: { children: ReactNode }) {
  return (
    <div data-theme="dark" style={{ background: PALETTE.bg, color: PALETTE.text, colorScheme: "dark", minHeight: "100vh" }}>
      <main style={{ margin: "0 auto", maxWidth: 760, padding: "24px 16px 64px" }}>{children}</main>
    </div>
  )
}

export const ceremonyHref = (id: string) => `/ceremony/${encodeURIComponent(id)}`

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
            style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 999, color: PALETTE.text, display: "inline-flex", fontSize: 13, lineHeight: 1.4, minHeight: 34, padding: "6px 11px", textDecoration: "none" }}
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
  const dim = { ...ICON, color: PALETTE.textDim }
  // One glyph for each stage, so two stages are never told apart by colour alone. Gold is kept for what a person acts on.
  switch (state) {
    case "owed":
      return <TriangleAlert aria-hidden size={size} strokeWidth={1.9} style={{ ...ICON, color: WARNING }} />
    case "heard":
      return <CircleDashed aria-hidden size={size} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.faint }} />
    case "evaluating":
      return <Search aria-hidden size={size} strokeWidth={1.9} style={dim} />
    case "host-found":
      return <MapPin aria-hidden size={size} strokeWidth={1.9} style={dim} />
    case "episode-proposed":
      return <FilePlus aria-hidden size={size} strokeWidth={1.9} style={dim} />
    case "drafting":
      return <PenLine aria-hidden size={size} strokeWidth={1.9} style={dim} />
    case "in-review":
      return <ClipboardCheck aria-hidden size={size} strokeWidth={1.9} style={dim} />
    case "revising":
      return <Repeat2 aria-hidden size={size} strokeWidth={1.9} style={dim} />
    case "written":
      return <FileText aria-hidden size={size} strokeWidth={1.9} style={dim} />
    case "spoken":
      return <AudioLines aria-hidden size={size} strokeWidth={1.9} style={dim} />
    case "answered":
      return <CircleCheck aria-hidden size={size} strokeWidth={1.9} style={dim} />
  }
}

/**
 * A request for a teaching, as the person wrote it, with who asked and when, where it stands, and what it led
 * to: the teaching that answers it, or the episode that will host it. The person who asked an unheard request
 * may say it again in the circle from here.
 */
export function RequestRow({
  r,
  mine,
  hostTitle,
  rights,
  heldName,
}: {
  r: RequestWithState
  mine: boolean
  hostTitle?: string | null
  /** What the viewer may do with a request: a steward moves it anywhere, a reviewer writes notes and reviews. */
  rights?: { steward: boolean; reviewer: boolean }
  /** The name of the circle the request is held in, when a steward chose one. */
  heldName?: string | null
}) {
  return (
    <li style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 10, display: "grid", gap: 8, padding: "12px 12px" }}>
      <p style={{ color: PALETTE.text, fontSize: 15, lineHeight: 1.55, margin: 0, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{r.question}</p>
      <span className="miadi-facts" style={FACTS}>
        <span>{r.person.name}</span>
        <span>{r.how === "relayed" ? `kept on ${day(r.at)}` : day(r.at)}</span>
        {r.how === "dictated" && <span>dictated</span>}
        {r.how === "relayed" && r.relayed && <span>relayed by {r.relayed.by.name}</span>}
        {r.how === "relayed" && r.relayed && <span style={{ overflowWrap: "anywhere" }}>asked at {r.relayed.from}</span>}
        {r.about.length > 0 && <span>about {r.about.join(", ")}</span>}
      </span>
      <div style={{ display: "grid", gap: 2 }}>
        <p style={{ alignItems: "center", color: PALETTE.textDim, display: "flex", flexWrap: "wrap", fontSize: 14, gap: 6, margin: 0 }}>
          <RequestStateGlyph state={r.state} />
          <span>{REQUEST_STATE_LABEL[r.state]}</span>
        </p>
        {r.state === "owed" && r.circle?.state === "owed" && <p style={{ color: PALETTE.faint, fontSize: 13, lineHeight: 1.5, margin: "0 0 0 22px" }}>Why: {r.circle.reason}</p>}
      </div>
      {r.teaching && (
        <Link href={teachingHref(r.teaching)} className="miadi-press miadi-row" style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 10, color: PALETTE.text, display: "flex", gap: 8, minHeight: 40, padding: "3px 3px 3px 10px", textDecoration: "none" }}>
          <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13 }}>teaching</span>
          <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 14, fontWeight: 650, overflowWrap: "anywhere" }}>{r.teaching.title}</span>
          <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, margin: "0 9px" }} />
        </Link>
      )}
      {r.revises && (r.revising ? (
        <Link href={teachingHref(r.revising)} className="miadi-press miadi-row" style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 10, color: PALETTE.text, display: "flex", gap: 8, minHeight: 40, padding: "3px 3px 3px 10px", textDecoration: "none" }}>
          <FilePenLine aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
          <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13 }}>asks to revise</span>
          <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 14, fontWeight: 650, overflowWrap: "anywhere" }}>{r.revising.title}</span>
          <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, margin: "0 9px" }} />
        </Link>
      ) : (
        <span className="miadi-facts" style={FACTS}>
          <span>asks to revise {r.revises}, which the section does not hold</span>
        </span>
      ))}
      {!r.teaching && r.host && (
        <Link href={episodeHref(r.host)} className="miadi-press miadi-row" style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 10, color: PALETTE.text, display: "flex", gap: 8, minHeight: 40, padding: "3px 3px 3px 10px", textDecoration: "none" }}>
          <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13 }}>{r.state === "episode-proposed" ? "proposed episode" : "host episode"}</span>
          <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 14, fontWeight: 650, overflowWrap: "anywhere" }}>{hostTitle ?? r.host}</span>
          <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, margin: "0 9px" }} />
        </Link>
      )}
      {r.held?.ceremony && (
        <Link href={ceremonyHref(r.held.ceremony)} className="miadi-press miadi-row" style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 10, color: PALETTE.text, display: "flex", gap: 8, minHeight: 40, padding: "3px 3px 3px 10px", textDecoration: "none" }}>
          <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13 }}>talked about in</span>
          <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 14, fontWeight: 650, overflowWrap: "anywhere" }}>{heldName ?? r.held.ceremony.slice(0, 8)}</span>
          <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, margin: "0 9px" }} />
        </Link>
      )}
      {r.notes && r.notes.length > 0 && (
        <ul aria-label="Notes on this request" style={{ display: "grid", gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
          {r.notes.map((n, i) => (
            <li key={`${n.at}-${i}`} style={{ borderLeft: `2px solid ${PALETTE.border}`, display: "grid", gap: 2, paddingLeft: 10 }}>
              <span className="miadi-facts" style={FACTS}>
                {n.by && <span>{n.by.name}</span>}
                <span>{day(n.at)}</span>
                {/* Once a teaching answers the request, "not yet in the section" would be false: the stage is named plainly. */}
                {n.stage && <span>{r.state === "answered" && (n.stage === "written" || n.stage === "spoken") ? n.stage : REQUEST_STATE_LABEL[n.stage]}</span>}
              </span>
              <span style={{ color: PALETTE.textDim, fontSize: 14, lineHeight: 1.5, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{n.note}</span>
            </li>
          ))}
        </ul>
      )}
      {mine && r.state === "owed" && <SayInTheCircle at={r.at} />}
      {rights && (rights.steward || rights.reviewer) && (
        <StewardPanel at={r.at} asker={r.person.name} question={r.question} owed={r.state === "owed"} steward={rights.steward} hasHome={!!r.held?.ceremony} stages={REQUEST_STAGES.map((value) => ({ value, label: REQUEST_STATE_LABEL[value] }))} />
      )}
    </li>
  )
}
