import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import type { ReactNode } from "react"
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  BookMarked,
  Clapperboard,
  FileText,
  Film,
  HelpCircle,
  History,
  Layers,
  ListOrdered,
  ListTodo,
  MessageSquareQuote,
  Mic,
  ScrollText,
  Scissors,
  Sparkles,
  TriangleAlert,
  Video,
} from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import { findRegistration, registryRights } from "@/lib/screenwalk-registry"
import {
  BLUE_STEPS,
  approvedNames,
  openRound,
  verificationSummary,
  type NamesProposal,
  type ProposalRound,
  type RegistrationDecision,
  type Testimony,
} from "@/packages/episodic-memory-schema/src/screenwalk-registration"
import {
  BODY,
  CARD,
  CutGlyph,
  day,
  episodeAddress,
  episodeHref,
  FACTS,
  ICON,
  RegistryShell,
  ROUND_LABEL,
  ROW,
  ROW_CLASS,
  SECTION,
  SectionTitle,
  SOUTH_INK,
  StageGlyph,
  StatusGlyph,
  VerificationGlyph,
} from "../components"
import { CopyAddress, DecisionPanel, ProposeAgain } from "./act"

export const metadata: Metadata = { title: pageTitle("Screenwalk registration") }
export const dynamic = "force-dynamic"

const FIELD_LABEL: Record<keyof NamesProposal, string> = { safe_title: "Safe title", title: "Title", description: "Description" }
const DECISION_WORDS: Record<RegistrationDecision["decision"], string> = { approve: "approved it", approve_with_changes: "approved it with changes", reject: "rejected it" }
/** The name an actor gives, without what follows it in parentheses; the whole name stays in `title`. */
const shortName = (name: string) => name.replace(/\s*\(.*$/, "") || name

/** A list whose rows read left to right: the state glyph, then the item. One row shape for every list on the page. */
const LIST = { display: "grid", gap: 6, gridTemplateColumns: "minmax(0, 1fr)", listStyle: "none", margin: 0, padding: 0 } as const
const LINE = { alignItems: "baseline", display: "flex", gap: 8, minWidth: 0 } as const
const TIME = { color: PALETTE.textDim, flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12, minWidth: 88 } as const
const WORDS = { color: PALETTE.text, flex: "1 1 auto", fontSize: 14, minWidth: 0, overflowWrap: "anywhere" } as const
const GLYPH_CELL = { alignSelf: "flex-start", display: "inline-flex", flex: "0 0 auto", paddingTop: 2 } as const

function Sub({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <h3 style={{ alignItems: "center", color: PALETTE.textDim, display: "flex", fontSize: 14, gap: 6, margin: "14px 0 6px" }}>{icon}{children}</h3>
}

function Names({ names, changed }: { names: NamesProposal; changed?: NamesProposal }) {
  return (
    <dl style={{ display: "grid", gap: 10, margin: 0 }}>
      {(["safe_title", "title", "description"] as const).map((f) => {
        const value = names[f]
        return (
          <div key={f}>
            <dt style={{ color: PALETTE.faint, fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase" }}>
              {FIELD_LABEL[f]}
              {changed?.[f] !== undefined ? <span style={{ color: PALETTE.textDim, fontWeight: 500, letterSpacing: 0, textTransform: "none" }}> · changed by the person who approved</span> : null}
            </dt>
            <dd style={{ color: value ? PALETTE.text : PALETTE.faint, fontFamily: f === "safe_title" ? FONT_MONO : undefined, fontSize: f === "safe_title" ? 13 : 14, lineHeight: 1.55, margin: "2px 0 0", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>
              {value ?? "Not proposed"}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

function TestimonyPlayer({ id, t }: { id: string; t: Testimony }) {
  const src = `/api/screenwalks/registrations/${encodeURIComponent(id)}/testimony/${t.id}`
  return (
    <li id={`recording-${t.id}`} style={{ ...CARD, display: "grid", gap: 6, padding: "8px 10px", scrollMarginTop: 80 }}>
      <span className="miadi-facts" style={FACTS}>
        <span style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
          {t.kind === "video" ? <Video aria-hidden size={13} strokeWidth={1.9} style={ICON} /> : <Mic aria-hidden size={13} strokeWidth={1.9} style={ICON} />}
          {t.by.name}
        </span>
        <span>round {t.round}</span>
        <span>{day(t.at)}</span>
        {t.seconds !== undefined && <span>{Math.floor(t.seconds / 60)}:{String(t.seconds % 60).padStart(2, "0")}</span>}
        <span title={t.sha256}>sha256 {t.sha256.slice(0, 8)}</span>
      </span>
      {t.kind === "video" ? (
        <video controls preload="metadata" src={src} style={{ borderRadius: 8, maxHeight: 280, width: "100%" }} />
      ) : (
        <audio controls preload="metadata" src={src} style={{ width: "100%" }} />
      )}
    </li>
  )
}

/** A round's state in its own words: a rejected round stays "Rejected" once the next round answers it. */
function RoundGlyph({ round }: { round: ProposalRound }) {
  const label = round.state === "open" ? ROUND_LABEL[round.submitted ? "open" : "draft"] : ROUND_LABEL[round.state]
  return <StatusGlyph status={round.state === "open" ? (round.submitted ? "needs_review" : "proposed") : round.state} label={label} />
}

/** One screenwalk's registration: its names and where they stand, its rounds, what the video holds, and the acts a person may take. */
export default async function ScreenwalkRegistrationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref(`/screenwalks/${encodeURIComponent(id)}`))
  const found = findRegistration(id)
  if (!found) notFound()
  const rights = await registryRights(identity, found.episodeFolder)
  if (!rights.steward && !rights.reviewer) notFound()
  const r = found.record
  const open = openRound(r)
  const approved = approvedNames(r)
  const last = r.rounds[r.rounds.length - 1]
  const shown = approved ?? open?.proposal ?? last?.proposal ?? {}
  const shownRound = approved?.round ?? last?.round
  const changed = approved?.decision.changes
  const k = r.knowledge
  const v = verificationSummary(r)
  // Aspects that are the segments word for word, with the same ranges, are said once (critic U5, 2026-11-20).
  const aspectsAreSegments =
    k.aspects.length === k.segments.length &&
    k.aspects.every((a) => a.ranges.length === 1 && k.segments.some((s) => s.label === a.aspect && s.start === a.ranges[0].start && s.end === a.ranges[0].end))
  const mine = r.testimonies.filter((t) => t.by.id === identity.person.id && t.round === (open?.round ?? -1))
  // How the prompts were run, said once when every prompt was run the same way.
  const runs = new Set(k.prompts.map((p) => `${p.text_used}|${p.ran?.by ?? ""}|${p.ran?.model ?? ""}`))
  const runWords = (p: (typeof k.prompts)[number]) =>
    p.text_used === "described" ? `Run by ${p.ran?.by ?? "an agent"}${p.ran?.model ? ` with ${p.ran.model}` : ""}. The run's own words were not kept, only what each prompt asked.` : "The runs used the prompts' words verbatim."

  return (
    <RegistryShell>
      <p style={{ margin: "0 0 12px" }}>
        <Link href="/screenwalks" className="miadi-press" aria-label="Back to every screenwalk" style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" }}>
          <ArrowLeft aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          Screenwalks
        </Link>
      </p>
      <h1 style={{ alignItems: "center", color: PALETTE.text, display: "flex", flexWrap: "wrap", fontSize: 22, gap: 10, margin: "0 0 6px" }}>
        <Clapperboard aria-hidden size={22} strokeWidth={1.8} style={ICON} />
        <span style={{ fontFamily: FONT_MONO, overflowWrap: "anywhere" }}>screenwalk-{r.screenwalk}</span>
      </h1>
      <p className="miadi-facts" style={{ ...FACTS, margin: "0 0 14px" }}>
        <StatusGlyph status={r.status} />
        <span>round {last?.round ?? 0}</span>
        <span>revision {r.revision}</span>
        <span title={`${r.registered.by.name}${r.registered.by.seat ? `, ${r.registered.by.seat}` : ""}`}>
          registered by {shortName(r.registered.by.name)} on {day(r.registered.at)}
        </span>
      </p>

      <Link href={episodeHref(found.episodeNumber ?? null, found.episodeFolder)} className={`miadi-press ${ROW_CLASS}`} title={found.episodeFolder} style={{ ...ROW, color: PALETTE.text, marginBottom: 8, textDecoration: "none" }}>
        <Clapperboard aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
        <span style={{ color: PALETTE.textDim, fontSize: 13 }}>episode</span>
        <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontFamily: FONT_MONO, fontSize: 13, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{episodeAddress(found.episodeNumber, found.episodeFolder)}</span>
        <span style={{ alignItems: "center", display: "inline-flex", height: 34, justifyContent: "center", width: 34 }}>
          <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
        </span>
      </Link>
      <a href={r.video.url} target="_blank" rel="noreferrer" className={`miadi-press ${ROW_CLASS}`} title={`${r.video.uploaded_title} on YouTube`} style={{ ...ROW, color: PALETTE.text, textDecoration: "none" }}>
        <Film aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
        <span style={{ color: PALETTE.textDim, fontSize: 13 }}>video</span>
        <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontFamily: FONT_MONO, fontSize: 13, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.video.uploaded_title}</span>
        <span style={{ alignItems: "center", display: "inline-flex", height: 34, justifyContent: "center", width: 34 }}>
          <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
        </span>
      </a>
      <p className="miadi-facts" style={{ ...FACTS, margin: "6px 0 0" }}>
        {r.video.duration && <span>{r.video.duration}</span>}
        {r.video.published_at && <span>published {r.video.published_at}</span>}
        {r.video.badges?.map((b) => <span key={b}>{b}</span>)}
        {r.video.captions && <span>captions {r.video.captions}</span>}
        {r.video.uploaded_description === null && <span>no description on upload</span>}
      </p>

      <section style={SECTION} aria-label="Names">
        <SectionTitle icon={<ScrollText aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>
          {approved ? `Names, approved in round ${approved.round}` : open ? `Names proposed in round ${open.round}` : `Names of round ${last?.round ?? 0}, rejected`}
        </SectionTitle>
        <div style={CARD}>
          <Names names={shown} changed={changed} />
          {open && (
            <p style={{ ...BODY, color: PALETTE.faint, fontSize: 13, marginTop: 10 }}>
              Proposed by {shortName(open.by.name)} on {day(open.at)}. {open.submitted ? "It waits for a person's decision." : "It is still being written and is not yet submitted for review."}
            </p>
          )}
        </div>
        {rights.reviewer && open?.submitted && (
          <DecisionPanel id={r.screenwalk} revision={r.revision} round={open.round} proposal={open.proposal} mine={mine.map((t) => ({ id: t.id, kind: t.kind, at: t.at }))} />
        )}
        {rights.steward && !open && <ProposeAgain id={r.screenwalk} revision={r.revision} last={last?.proposal ?? {}} rejected={last?.state === "rejected"} />}
        {!rights.reviewer && open?.submitted && (
          <p style={{ ...BODY, fontSize: 13, marginTop: 10 }}>A person with the right to review screenwalk names, or a facilitator of a circle of this episode, decides on it.</p>
        )}
      </section>

      {r.testimonies.length > 0 && (
        <section id="recordings" style={{ ...SECTION, scrollMarginTop: 80 }} aria-label="Recordings">
          <SectionTitle icon={<Mic aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>Recordings kept with this registration</SectionTitle>
          <ul style={{ ...LIST, gap: 8 }}>
            {r.testimonies.map((t) => (
              <TestimonyPlayer key={t.id} id={r.screenwalk} t={t} />
            ))}
          </ul>
        </section>
      )}

      <section style={SECTION} aria-label="Rounds">
        <SectionTitle icon={<History aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>Rounds and decisions</SectionTitle>
        <ol style={{ ...LIST, gap: 8 }}>
          {[...r.rounds].reverse().map((round) => {
            const decisions = r.decisions.filter((d) => d.round === round.round)
            return (
              <li key={round.round} style={{ ...CARD, display: "grid", gap: 6, minWidth: 0, padding: "10px 12px" }}>
                <span className="miadi-facts" style={FACTS}>
                  <RoundGlyph round={round} />
                  <span>round {round.round}</span>
                  <span title={round.by.name}>{shortName(round.by.name)}</span>
                  <span>{day(round.at)}</span>
                </span>
                {round.basis && <p style={{ ...BODY, fontSize: 13 }}>{round.basis}</p>}
                {round.round !== shownRound && round.proposal.safe_title && round.proposal.safe_title !== shown.safe_title && (
                  <p style={{ color: PALETTE.textDim, fontFamily: FONT_MONO, fontSize: 12, margin: 0, overflowWrap: "anywhere" }}>{round.proposal.safe_title}</p>
                )}
                {decisions.map((d) => (
                  <div key={d.id} style={{ borderTop: `1px solid ${PALETTE.borderSubtle}`, display: "grid", gap: 4, paddingTop: 6 }}>
                    <span style={{ color: PALETTE.text, fontSize: 14 }}>
                      {d.by.name} {DECISION_WORDS[d.decision]} on {day(d.at)}
                    </span>
                    {d.changes && (
                      <ul style={{ ...BODY, display: "grid", fontSize: 13, gap: 4, margin: 0, paddingLeft: 18 }}>
                        {Object.entries(d.changes).map(([f, value]) => {
                          const was = round.proposal[f as keyof NamesProposal]
                          return (
                            <li key={f}>
                              {FIELD_LABEL[f as keyof NamesProposal]}: <span style={{ color: PALETTE.text, overflowWrap: "anywhere" }}>{value}</span>
                              <br />
                              <span style={{ color: PALETTE.faint, overflowWrap: "anywhere" }}>proposed: {was ?? "nothing"}</span>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                    {d.note && <p style={{ ...BODY, fontSize: 13, whiteSpace: "pre-wrap" }}>“{d.note}”</p>}
                    {d.testimonies?.map((tid, i) => (
                      <a
                        key={tid}
                        href={`#recording-${tid}`}
                        className="miadi-press"
                        aria-label={`Go to the recording${d.testimonies!.length > 1 ? ` ${i + 1}` : ""} that goes with this decision`}
                        style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 13, gap: 6, minHeight: 34, textDecoration: "none" }}
                      >
                        <ArrowDownToLine aria-hidden size={15} strokeWidth={1.9} style={ICON} />
                        The recording that goes with it{d.testimonies!.length > 1 ? ` (${i + 1})` : ""}
                      </a>
                    ))}
                  </div>
                ))}
              </li>
            )
          })}
        </ol>
      </section>

      <section style={SECTION} aria-label="What the video holds">
        <SectionTitle icon={<Layers aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>What the video holds</SectionTitle>
        {k.transcript.state !== "stored" && (
          <p role="note" style={{ ...BODY, alignItems: "flex-start", color: PALETTE.text, display: "flex", gap: 6, marginBottom: 10 }}>
            <TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />
            <span>No transcript is stored for this video. Every timeframe and attribution below was given by a model that watched it, and stays unverified until a steward checks it against a transcript, once one is stored, and marks it verified through the registry.</span>
          </p>
        )}
        <p className="miadi-facts" style={{ ...FACTS, marginBottom: 10 }}>
          <span>segments {v.segments.verified}/{v.segments.total} verified</span>
          <span>aspects {v.aspects.verified}/{v.aspects.total}</span>
          <span>sources {v.sources.verified}/{v.sources.total}</span>
          <span>questions {v.questions.verified}/{v.questions.total}</span>
        </p>
        <a
          href={`/api/screenwalks/registrations/${encodeURIComponent(r.screenwalk)}?format=brief`}
          target="_blank"
          rel="noreferrer"
          className={`miadi-press ${ROW_CLASS}`}
          style={{ ...ROW, color: PALETTE.text, textDecoration: "none" }}
        >
          <FileText aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
          <span style={{ color: PALETTE.textDim, fontSize: 13 }}>brief</span>
          <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 14, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>What a model reads to work on this video</span>
          <span style={{ alignItems: "center", display: "inline-flex", height: 34, justifyContent: "center", width: 34 }}>
            <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
          </span>
        </a>

        {k.segments.length > 0 && (
          <>
            <Sub icon={<ListOrdered aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Segments</Sub>
            <ul style={LIST}>
              {k.segments.map((s) => (
                <li key={`${s.start}-${s.label}`} style={LINE}>
                  <span style={GLYPH_CELL}><VerificationGlyph verification={s.verification} by={s.verified?.by} /></span>
                  <span style={TIME}>{s.start}–{s.end}</span>
                  <span style={WORDS}>{s.label}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {k.aspects.length > 0 && aspectsAreSegments && (
          <p style={{ ...BODY, alignItems: "center", display: "flex", fontSize: 13, gap: 6, marginTop: 8 }}>
            <Sparkles aria-hidden size={15} strokeWidth={1.9} style={ICON} />
            The {k.aspects.length} aspects recorded are these segments, one each, with the same timeframes.
          </p>
        )}
        {k.aspects.length > 0 && !aspectsAreSegments && (
          <>
            <Sub icon={<Sparkles aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Aspects treated</Sub>
            <ul style={LIST}>
              {k.aspects.map((a) => (
                <li key={a.aspect} style={LINE}>
                  <span style={GLYPH_CELL}><VerificationGlyph verification={a.verification} by={a.verified?.by} /></span>
                  <span style={TIME}>{a.ranges.map((x) => `${x.start}–${x.end}`).join(", ") || "no time"}</span>
                  <span style={WORDS}>{a.aspect}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {k.sources.length > 0 && (
          <>
            <Sub icon={<BookMarked aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Sources</Sub>
            <ul style={LIST}>
              {k.sources.map((s) => (
                <li key={s.citation} style={LINE}>
                  <span style={GLYPH_CELL}><VerificationGlyph verification={s.verification} by={s.verified?.by} /></span>
                  <span style={WORDS}>{s.citation}</span>
                  {s.at && <span style={{ ...TIME, minWidth: 0 }}>{s.at}</span>}
                </li>
              ))}
            </ul>
          </>
        )}
        {k.questions.length > 0 && (
          <>
            <Sub icon={<HelpCircle aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Questions carried</Sub>
            <ul style={LIST}>
              {k.questions.map((q) => (
                <li key={q.text} style={LINE}>
                  <span style={GLYPH_CELL}><VerificationGlyph verification={q.verification} by={q.verified?.by} /></span>
                  <span style={WORDS}>{q.text}</span>
                  {q.at && <span style={{ ...TIME, minWidth: 0 }}>{q.at}</span>}
                </li>
              ))}
            </ul>
          </>
        )}
        {k.prompts.length > 0 && (
          <>
            <Sub icon={<MessageSquareQuote aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Prompts the video was questioned with</Sub>
            {runs.size === 1 && <p style={{ ...BODY, color: PALETTE.faint, fontSize: 13, marginBottom: 6 }}>{runWords(k.prompts[0])}</p>}
            <ul style={LIST}>
              {k.prompts.map((p) => (
                <li key={p.type} style={{ display: "grid", gap: 2, minWidth: 0 }}>
                  <span style={{ color: PALETTE.text, fontSize: 14 }}>{p.asks}</span>
                  <span style={{ alignItems: "baseline", display: "flex", fontFamily: FONT_MONO, fontSize: 12, gap: 8, minWidth: 0 }}>
                    <span style={{ color: PALETTE.faint, flex: "0 0 auto" }}>prompt</span>
                    <span
                      title={p.address ?? "not in prompt management"}
                      style={{ color: PALETTE.textDim, direction: "rtl", flex: "1 1 auto", minWidth: 0, overflow: "hidden", textAlign: "left", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                    >
                      {`\u200E${p.address ?? "not in prompt management"}\u200E`}
                    </span>
                    {p.address && <CopyAddress address={p.address} />}
                  </span>
                  {runs.size > 1 && <span style={{ color: PALETTE.faint, fontSize: 12 }}>{runWords(p)}</span>}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section style={SECTION} aria-label="The Blue responsibility">
        <SectionTitle icon={<ListTodo aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>The six steps of the Blue responsibility</SectionTitle>
        <ol style={LIST}>
          {r.stages.map((s) => (
            <li key={s.key} style={LINE}>
              <span style={GLYPH_CELL}><StageGlyph state={s.state} /></span>
              <span style={{ color: PALETTE.faint, flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12 }}>{s.step}</span>
              <span style={WORDS}>{BLUE_STEPS.find((b) => b.key === s.key)?.label}</span>
            </li>
          ))}
        </ol>
        <p className="miadi-facts" style={{ ...FACTS, marginTop: 8 }}>
          <span>credits</span>
          {r.responsibility.credits.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </p>
      </section>

      <section style={SECTION} aria-label="For the editor">
        <SectionTitle icon={<Scissors aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>Parts chosen for the editor</SectionTitle>
        {r.editing.cuts.length ? (
          <ul style={LIST}>
            {r.editing.cuts.map((c) => (
              <li key={`${c.start}-${c.end}`} style={LINE}>
                <span style={GLYPH_CELL}><CutGlyph state={c.state} /></span>
                <span style={TIME}>{c.start}–{c.end}</span>
                <span style={WORDS}>{c.purpose}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p style={BODY}>
            No part of the video is chosen for the timeline yet. Cuts are proposed from the segments above, and the media editor of Episode 120 (
            <Link href="/chronicle/120" className="miadi-press" style={{ color: PALETTE.accent, fontFamily: FONT_MONO, fontSize: 13, textDecoration: "none" }}>miadi-chronicle://120</Link>
            ) places them.
          </p>
        )}
      </section>
    </RegistryShell>
  )
}
