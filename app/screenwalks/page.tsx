import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowUpRight, Clapperboard, Inbox } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import { globalRights, listRegistrations, registrationSummary, rightsFor } from "@/lib/screenwalk-registry"
import { REGISTRATION_STATUS_LABEL, type RegistrationStatus } from "@/packages/episodic-memory-schema/src/screenwalk-registration"
import { BODY, episodeAddress, FACTS, ICON, registrationHref, RegistryShell, ROW, ROW_CLASS, SECTION, SectionTitle, StatusGlyph } from "./components"

export const metadata: Metadata = { title: pageTitle("Screenwalks") }
export const dynamic = "force-dynamic"

/** The order the dashboard shows states in: what waits for a person first. */
const ORDER: RegistrationStatus[] = ["needs_review", "rejected", "proposed", "approved_with_changes", "approved"]

/**
 * The screenwalk registry: every uploaded screenwalk registered in the chronicle, with the names proposed for it
 * and where they stand, for the people who approve them. jgwill/Miadi#1016.
 */
export default async function ScreenwalksPage() {
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref("/screenwalks"))
  const rights = await globalRights(identity)
  const rows = listRegistrations()
    .map((found) => registrationSummary(found, rightsFor(rights, found.episodeFolder)))
    .filter((r) => r.rights.steward || r.rights.reviewer)
  const groups = ORDER.map((status) => ({ status, rows: rows.filter((r) => r.status === status) })).filter((g) => g.rows.length)

  return (
    <RegistryShell>
      <h1 style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 24, gap: 10, margin: "0 0 6px" }}>
        <Clapperboard aria-hidden size={24} strokeWidth={1.8} style={ICON} />
        Screenwalks
      </h1>
      <p style={{ ...BODY, fontSize: 15, margin: "0 0 12px" }}>
        A screenwalk is uploaded with only its stamp as a title. An agent registers it here with a proposed safe title, title and description, and what it found in the video. A person approves them, approves them with changes, or rejects them so they are proposed again.
      </p>
      <p className="miadi-facts" style={{ ...FACTS, margin: "0 0 20px" }}>
        <span>{rows.length === 1 ? "1 registration" : `${rows.length} registrations`}</span>
        <span>{rights.reviewer ? "you may decide on every one" : rights.facilitates.size ? "you decide on those of the episodes you facilitate" : rights.steward ? "you register and propose" : "you may read"}</span>
      </p>

      {!rows.length && (
        <p style={{ ...BODY, alignItems: "center", display: "flex", gap: 8 }}>
          <Inbox aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          {rights.steward || rights.reviewer || rights.facilitates.size
            ? "No screenwalk is registered yet."
            : "Screenwalk registrations are seen by their stewards and reviewers, and by the facilitators of their episode's circles."}
        </p>
      )}

      {groups.map((g, i) => (
        <section key={g.status} style={i === 0 ? undefined : SECTION} aria-label={REGISTRATION_STATUS_LABEL[g.status]}>
          <SectionTitle icon={<StatusGlyph status={g.status} size={14} words={false} />}>{REGISTRATION_STATUS_LABEL[g.status]}</SectionTitle>
          {/* minmax(0, 1fr): a grid track never grows to a long title, so the row stays on a phone's screen. */}
          <ul style={{ display: "grid", gap: 8, gridTemplateColumns: "minmax(0, 1fr)", listStyle: "none", margin: 0, padding: 0 }}>
            {g.rows.map((r) => {
              const name = (r.approved ? r.current.title : undefined) ?? r.current.safe_title ?? r.current.title ?? r.video.uploaded_title
              return (
                <li key={r.screenwalk} style={{ minWidth: 0 }}>
                  <Link
                    href={registrationHref(r.screenwalk)}
                    className={`miadi-press ${ROW_CLASS}`}
                    style={{ ...ROW, alignItems: "flex-start", color: PALETTE.text, flexDirection: "column", gap: 4, padding: "8px 10px", textDecoration: "none", width: "100%" }}
                  >
                    <span style={{ alignItems: "center", display: "flex", gap: 8, minWidth: 0, width: "100%" }}>
                      <span style={{ alignSelf: "flex-start", display: "inline-flex", paddingTop: 2 }}><StatusGlyph status={r.status} words={false} /></span>
                      <span title={name} style={{ color: PALETTE.accent, flex: "1 1 auto", fontFamily: FONT_MONO, fontSize: 13, minWidth: 0, overflowWrap: "anywhere" }}>
                        {name}
                      </span>
                      <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
                    </span>
                    <span className="miadi-facts" style={FACTS}>
                      <span>{r.screenwalk}</span>
                      <span>round {r.round}</span>
                      <span>{episodeAddress(r.episode_number, r.episode)}</span>
                      {r.video.duration && <span>{r.video.duration}</span>}
                      <span>transcript {r.transcript}</span>
                      {r.counts.unverified > 0 && <span>{r.counts.unverified} unverified</span>}
                      {r.counts.testimonies > 0 && <span>{r.counts.testimonies === 1 ? "1 recording" : `${r.counts.testimonies} recordings`}</span>}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </RegistryShell>
  )
}
