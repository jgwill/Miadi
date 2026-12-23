import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowUpRight, ChevronRight, Clapperboard, Ear, FilePlus2, FlaskConical, Inbox, List, Megaphone, RotateCcw, Search } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import { takeUpStanding } from "@/lib/follow-up-take-up"
import { globalRights, listRegistrations, registrationSummary, rightsFor } from "@/lib/screenwalk-registry"
import { REGISTRATION_STATUS_LABEL, isRegistrationStatus, type RegistrationStatus } from "@/packages/episodic-memory-schema/src/screenwalk-registration"
import { BODY, day, episodeAddress, FACTS, ICON, registrationHref, RegistryShell, ROW, ROW_CLASS, SECTION, SectionTitle, StatusGlyph } from "./components"
import { TakeUpCounts } from "./[id]/followups-take-up"
import { CoverageGlyph } from "./[id]/nonlinear"

export const metadata: Metadata = { title: pageTitle("Screenwalks") }
export const dynamic = "force-dynamic"

/** The order the dashboard shows states in: what waits for a person first. */
const ORDER: RegistrationStatus[] = ["needs_review", "rejected", "proposed", "approved_with_changes", "approved"]
/** What each state means, said where a reviewer filters by it (Iggy's walk, finding 3). */
const STATE_MEANS: Record<RegistrationStatus, string> = {
  needs_review: "names proposed and waiting for a person's decision",
  rejected: "a person rejected the names; a new proposal is owed",
  proposed: "an agent is still writing the names",
  approved_with_changes: "a person approved the names after changing some",
  approved: "a person approved the names as proposed",
}

const PILL = (on: boolean) => ({
  alignItems: "center",
  border: `1px solid ${on ? PALETTE.accent : PALETTE.border}`,
  borderRadius: 999,
  color: PALETTE.text,
  display: "inline-flex",
  fontSize: 13,
  gap: 6,
  minHeight: 34,
  padding: "2px 12px",
  textDecoration: "none",
})

/** A labelled fact on a row: the label faint, the value dim. */
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span>
      {label} <span style={{ color: PALETTE.textDim }}>{children}</span>
    </span>
  )
}

/**
 * The screenwalk registry: every uploaded screenwalk registered in the chronicle, with the names proposed for it
 * and where they stand, for the people who approve them. jgwill/Miadi#1016.
 */
export default async function ScreenwalksPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; status?: string | string[] }> }) {
  const query = await searchParams
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 120) : ""
  const status = typeof query.status === "string" && isRegistrationStatus(query.status) ? query.status : null
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref("/screenwalks"))
  const rights = await globalRights(identity)
  const all = listRegistrations()
    .map((found) => ({ ...registrationSummary(found, rightsFor(rights, found.episodeFolder)), take_up: takeUpStanding(found) }))
    .filter((r) => r.rights.steward || r.rights.reviewer)
  const words = q.toLowerCase()
  const found = all.filter((r) => !words || [r.screenwalk, r.current.safe_title, r.current.title, r.video.uploaded_title, r.episode].some((x) => x?.toLowerCase().includes(words)))
  // Test records of the entry door are not walks: they are counted apart and listed last, under their own heading.
  const matching = found.filter((r) => !r.test)
  const tests = found.filter((r) => r.test)
  const rows = matching.filter((r) => !status || r.status === status)
  const groups: { status: RegistrationStatus | null; rows: typeof rows }[] = ORDER.map((s) => ({ status: s, rows: rows.filter((r) => r.status === s) })).filter((g) => g.rows.length)
  if (tests.length && !status) groups.push({ status: null, rows: tests })
  const href = (s: RegistrationStatus | null) => {
    const params = [s ? `status=${s}` : "", q ? `q=${encodeURIComponent(q)}` : ""].filter(Boolean).join("&")
    return `/screenwalks${params ? `?${params}` : ""}`
  }

  return (
    <RegistryShell>
      <h1 style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 24, gap: 10, margin: "0 0 6px" }}>
        <Clapperboard aria-hidden size={24} strokeWidth={1.8} style={ICON} />
        Screenwalks
      </h1>
      <p style={{ ...BODY, fontSize: 15, margin: "0 0 8px" }}>
        A screenwalk is uploaded to YouTube with only its stamp as a name. An agent registers it here with three proposed names and with what it found in the video, and a person decides on the names.
      </p>
      <style>{"details[open] > summary.screenwalk-summary > svg:first-child { transform: rotate(90deg); } summary.screenwalk-summary::-webkit-details-marker { display: none; }"}</style>
      <details style={{ margin: "0 0 14px" }}>
        <summary className="miadi-press screenwalk-summary" style={{ alignItems: "center", color: PALETTE.accent, cursor: "pointer", display: "flex", fontSize: 14, gap: 6, listStyle: "none", minHeight: 34 }}>
          <ChevronRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          The three names, and what approving writes
        </summary>
      <ul style={{ ...BODY, display: "grid", gap: 4, margin: "4px 0 8px", paddingLeft: 18 }}>
        <li>
          <span style={{ color: PALETTE.text }}>Safe title</span>: the file-safe name, used for the video file, for search and in the factory&apos;s records, for example{" "}
          <span style={{ fontFamily: FONT_MONO, fontSize: 13, overflowWrap: "anywhere" }}>screenwalk-2611200743-CanAIAlignWithIndigenousScience</span>.
        </li>
        <li>
          <span style={{ color: PALETTE.text }}>Title</span>: what viewers read on YouTube.
        </li>
        <li>
          <span style={{ color: PALETTE.text }}>Description</span>: what viewers read under the video.
        </li>
      </ul>
      <p style={{ ...BODY, fontSize: 13, margin: 0 }}>Approving writes the safe title and the title to the screenwalk&apos;s record in its episode. Nothing here writes to YouTube.</p>
      </details>

      {rights.steward && rights.person && (
        <Link href="/screenwalks/new" className={`miadi-press ${ROW_CLASS}`} style={{ ...ROW, color: PALETTE.text, margin: "0 0 8px", textDecoration: "none" }}>
          <FilePlus2 aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
          <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13 }}>entry</span>
          <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 13, minWidth: 0 }}>Register a screenwalk</span>
          <span style={{ alignItems: "center", display: "inline-flex", height: 34, justifyContent: "center", width: 34 }}>
            <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
          </span>
        </Link>
      )}
      <Link href="/screenwalks/names" className={`miadi-press ${ROW_CLASS}`} style={{ ...ROW, color: PALETTE.text, margin: "0 0 12px", textDecoration: "none" }}>
        <Ear aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
        <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13 }}>names as heard</span>
        <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 13, minWidth: 0 }}>
          {all.filter((r) => !r.test).reduce((n, r) => n + r.detail.names.unsettled, 0)} not settled, across the registrations of walks
        </span>
        <span style={{ alignItems: "center", display: "inline-flex", height: 34, justifyContent: "center", width: 34 }}>
          <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
        </span>
      </Link>

      <form action="/screenwalks" method="get" role="search" style={{ alignItems: "center", display: "flex", gap: 8, margin: "0 0 10px" }}>
        {status && <input type="hidden" name="status" value={status} />}
        <label style={{ flex: "1 1 auto", minWidth: 0 }}>
          <span className="sr-only">Search by name, stamp or episode</span>
          <input
            name="q"
            defaultValue={q}
            placeholder="Search by name, stamp or episode"
            style={{ backgroundColor: "transparent", border: `1px solid ${PALETTE.muted2}`, borderRadius: 8, boxSizing: "border-box", color: PALETTE.text, fontSize: 14, minHeight: 40, padding: "6px 10px", width: "100%" }}
          />
        </label>
        <button type="submit" className="miadi-press" style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 8, color: PALETTE.text, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 40, outlineColor: PALETTE.accent, padding: "6px 12px" }}>
          <Search aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          Search
        </button>
      </form>
      <nav aria-label="Show registrations by state" style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "0 0 6px" }}>
        <Link href={href(null)} className="miadi-press" aria-current={!status ? "page" : undefined} style={PILL(!status)}>
          <List aria-hidden size={14} strokeWidth={1.9} style={ICON} />
          Every state <span style={{ color: PALETTE.textDim, fontFamily: FONT_MONO }}>{matching.length}</span>
        </Link>
        {ORDER.map((s) => (
          <Link key={s} href={href(s)} className="miadi-press" aria-current={status === s ? "page" : undefined} title={STATE_MEANS[s]} style={PILL(status === s)}>
            <StatusGlyph status={s} size={14} words={false} muted={matching.every((r) => r.status !== s)} />
            {REGISTRATION_STATUS_LABEL[s]}
            <span style={{ color: PALETTE.textDim, fontFamily: FONT_MONO }}>{matching.filter((r) => r.status === s).length}</span>
          </Link>
        ))}
      </nav>
      {status ? <p style={{ ...BODY, fontSize: 13, margin: "0 0 18px" }}>{`${REGISTRATION_STATUS_LABEL[status]}: ${STATE_MEANS[status]}.`}</p> : <div style={{ height: 12 }} />}

      {!groups.length && (
        <p style={{ ...BODY, alignItems: "center", display: "flex", gap: 8 }}>
          <Inbox aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          {all.length
            ? "No registration matches."
            : rights.steward || rights.reviewer || rights.facilitates.size
              ? "No screenwalk is registered yet."
              : "Screenwalk registrations are seen by their stewards and reviewers, and by the facilitators of their episode's circles. An admin gives “Review screenwalk names” on /admin."}
        </p>
      )}

      {groups.map((g, i) => (
        <section key={g.status ?? "tests"} style={i === 0 ? undefined : SECTION} aria-label={g.status ? REGISTRATION_STATUS_LABEL[g.status] : "Test records"}>
          <SectionTitle icon={g.status ? <StatusGlyph status={g.status} size={14} words={false} /> : <FlaskConical aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>
            {g.status ? REGISTRATION_STATUS_LABEL[g.status] : "Test records of the entry door, not walks"}
          </SectionTitle>
          {/* minmax(0, 1fr): a grid track never grows to a long title, so the row stays on a phone's screen. */}
          <ul style={{ display: "grid", gap: 8, gridTemplateColumns: "minmax(0, 1fr)", listStyle: "none", margin: 0, padding: 0 }}>
            {g.rows.map((r) => {
              const name = `screenwalk-${r.screenwalk}`
              const names = r.approved ? (r.current.title ?? r.current.safe_title) : r.current.safe_title ?? r.current.title
              return (
                <li key={r.screenwalk} style={{ minWidth: 0 }}>
                  <Link
                    href={registrationHref(r.screenwalk)}
                    className={`miadi-press ${ROW_CLASS}`}
                    style={{ ...ROW, alignItems: "flex-start", color: PALETTE.text, flexDirection: "column", gap: 4, padding: "8px 10px", textDecoration: "none", width: "100%" }}
                  >
                    <span style={{ alignItems: "center", display: "flex", gap: 8, minWidth: 0, width: "100%" }}>
                      <span style={{ alignSelf: "flex-start", display: "inline-flex", paddingTop: 2 }}>
                        <StatusGlyph status={r.status} words={false} />
                      </span>
                      <span title={name} style={{ color: PALETTE.accent, flex: "1 1 auto", fontFamily: FONT_MONO, fontSize: 13, minWidth: 0, overflowWrap: "anywhere" }}>
                        {name}
                      </span>
                      <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
                    </span>
                    {names && (
                      <span style={{ color: PALETTE.textDim, fontSize: 13, minWidth: 0, overflowWrap: "anywhere" }}>
                        {r.approved ? "approved: " : "proposed: "}
                        {names}
                      </span>
                    )}
                    {r.test && (
                      <span style={{ alignItems: "center", color: PALETTE.textDim, display: "flex", fontSize: 13, gap: 6, minWidth: 0 }}>
                        <FlaskConical aria-hidden size={14} strokeWidth={1.9} style={ICON} />
                        A test record of the entry door, not a walk. Its names: {REGISTRATION_STATUS_LABEL[r.status]}.
                      </span>
                    )}
                    {(r.coverage || r.detail.notices > 0 || r.detail.resupply.open > 0) && (
                      <span style={{ alignItems: "center", display: "flex", flexWrap: "wrap", fontSize: 13, gap: 12, minWidth: 0 }}>

                        {r.coverage && <CoverageGlyph level={r.coverage} short />}
                        {r.detail.notices > 0 && (
                          <span title="Notices to read first, above its lists" style={{ alignItems: "center", color: PALETTE.textDim, display: "inline-flex", gap: 4 }}>
                            <Megaphone aria-hidden size={14} strokeWidth={1.9} style={ICON} />
                            {r.detail.notices} to read first
                          </span>
                        )}
                        {r.detail.resupply.open > 0 && (
                          <span title="Structured data asked again of the questioning" style={{ alignItems: "center", color: PALETTE.textDim, display: "inline-flex", gap: 4 }}>
                            <RotateCcw aria-hidden size={14} strokeWidth={1.9} style={ICON} />
                            {r.detail.resupply.open} asked again
                          </span>
                        )}
                      </span>
                    )}
                    {r.take_up && (
                      <span className="miadi-facts" title="What the take-up model answered on the follow-ups that wait for someone" style={FACTS}>
                        <span>follow-ups</span>
                        <TakeUpCounts counts={r.take_up} quiet />
                      </span>
                    )}
                    <span className="miadi-facts" style={FACTS}>
                      <Fact label="registered">{day(r.registered.at)}</Fact>
                      {r.round > 1 && <Fact label="round">{r.round}</Fact>}
                      <Fact label="kept by">{episodeAddress(r.episode_number, r.episode)}</Fact>
                      {r.video.duration && <Fact label="video length">{r.video.duration}</Fact>}
                      {r.transcript === "stored" && <Fact label="transcript">stored</Fact>}
                      <Fact label="unchecked">{r.counts.unverified}</Fact>
                      {r.detail.routing.awaiting + r.detail.routing.routed + r.detail.routing.held > 0 && <Fact label="awaiting routing">{r.detail.routing.awaiting}</Fact>}
                      {r.detail.routing.routed > 0 && <Fact label="routed">{r.detail.routing.routed}</Fact>}
                      {r.counts.testimonies > 0 && <Fact label="recordings">{r.counts.testimonies}</Fact>}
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
