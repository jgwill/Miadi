import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import type { ReactNode } from "react"
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  BookMarked,
  Bot,
  ChevronRight,
  Library,
  CircleCheck,
  CircleDashed,
  CirclePause,
  CircleSlash,
  CircleX,
  Clapperboard,
  FileSearch,
  FileText,
  Film,
  Flag,
  FlaskConical,
  FileDiff,
  FilePen,
  Repeat2,
  HelpCircle,
  History,
  Info,
  Layers,
  ListOrdered,
  ListTodo,
  LoaderCircle,
  MessageSquareQuote,
  Mic,
  Forward,
  Hourglass,
  Quote,
  ScrollText,
  Scissors,
  Shapes,
  Users,
  Sparkles,
  TriangleAlert,
  Video,
} from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import { reviewToken } from "@miadi/connector/reviews"
import { reviewServiceBase } from "@/app/chronicle/lib/artefactRef"
import { readLedger } from "@/lib/research"
import { findRegistration, isRegistrant, landingMode, listRegistrations, readTranscriptText, registryRights, relationsInto } from "@/lib/screenwalk-registry"
import { portalActor } from "@/lib/screenwalk-portal"
import { ownTranscriptFacts, relatedReviews, reviewTranscriptOf, type DigestCheck, type ReviewTranscript } from "@/lib/screenwalk-transcript"
import {
  BLUE_STEPS,
  PURPOSE_LABEL,
  aspectsRepeatSegments,
  segmentMoment,
  approvedNames,
  openRound,
  registrationBrief,
  registrationCounts,
  purposeAnswered,
  standingNotices,
  uncheckedCount,
  type NamesProposal,
  type PurposeKind,
  type ProposalRound,
  type RegistrationDecision,
  type Testimony,
} from "@/packages/episodic-memory-schema/src/screenwalk-registration"
import { currentScreenwalkQuestions, type ScreenwalkQuestionText } from "@/packages/llmops/src/screenwalk-questions"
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
import { CopyText, RouteSegment, SeekButton, TranscriptForm, VerifyItem, VideoPlayer } from "./media"
import { FollowUpsSection } from "./followups"
import { LandingProvider } from "./landing"
import { AlsoAt, itemAnchor, Moments, NamesAsHeard, PromptStateGlyph, ReadFirst, Readings, Relations, RoutingGlyph, SegmentFields, Topics } from "./nonlinear"

export const metadata: Metadata = { title: pageTitle("Screenwalk registration") }
export const dynamic = "force-dynamic"

const FIELD_LABEL: Record<"safe_title" | "title" | "description", string> = { safe_title: "Safe title", title: "Title", description: "Description" }
/** Where each name ends up, said under the names (Iggy's walk, findings 1 and 6). */
const FIELD_GOES: Record<"safe_title" | "title" | "description", string> = {
  safe_title: "The file-safe name: the video file's name, what the factory searches and the name its records use. Approving writes it to the screenwalk's record in the episode.",
  title: "What viewers read on YouTube. Approving writes it to the screenwalk's record in the episode.",
  description: "What viewers read under the video on YouTube, exactly as shown here. It stays in this registration.",
}
const DECISION_WORDS: Record<RegistrationDecision["decision"], string> = { approve: "approved it", approve_with_changes: "approved it with changes", reject: "rejected it" }
/** The marks a platform puts on a video, in words. */
const BADGE_WORDS: Record<string, string> = { "made-with-ai": "YouTube shows “Made with AI”: the uploader declared that AI tools made or changed part of it" }
/** The name an actor gives, without what follows it in parentheses; the whole name stays in `title`. */
const shortName = (name: string) => name.replace(/\s*\(.*$/, "") || name

/** One icon per purpose, none of them used for anything else on this page. */
const PURPOSE_ICON: Record<PurposeKind, typeof Forward> = { "follow-up": Forward, "talking-circle": Users, "review-reference": Quote, "edit-cut": Scissors, unfinished: Hourglass, "stated-purpose": Flag, other: Shapes }
const DOMAIN_WORDS = { creative: "Creative", ceremony: "Ceremonial", eng: "Engineering" } as const
const ROUTE_WORDS = { delegated: "delegated to", circle: "opened in", "follow-up": "set as follow-up", review: "cited by", work: "taken up by" } as const
/** Where a route's address opens: a Miadi address through the chronicle's open door, `owner/repo#n` on GitHub, a URL as it is. */
function routeHref(ref: string): string | null {
  if (/^miadi-[a-z]+:/.test(ref)) return `/api/chronicle/open?uri=${encodeURIComponent(ref)}`
  const issue = /^([\w.-]+)\/([\w.-]+)#(\d+)$/.exec(ref)
  if (issue) return `https://github.com/${issue[1]}/${issue[2]}/issues/${issue[3]}`
  return /^https?:\/\//.test(ref) ? ref : null
}

/** A list whose rows read left to right: the state glyph, then the item. One row shape for every list on the page. */
const LIST = { display: "grid", gap: 6, gridTemplateColumns: "minmax(0, 1fr)", listStyle: "none", margin: 0, padding: 0 } as const
// A row: every cell starts at the top, each as tall as a 34 px control, so the state glyph, the time, the words'
// first line and the actions share one line, and words that wrap go down from it (critic U5).
const LINE = { alignItems: "flex-start", display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0 } as const
const TIME = { alignItems: "center", color: PALETTE.textDim, display: "inline-flex", flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12, minHeight: 34, minWidth: 88 } as const
const WORDS = { color: PALETTE.text, flex: "1 1 180px", fontSize: 14, lineHeight: 1.5, minWidth: 0, overflowWrap: "anywhere", paddingTop: 6 } as const
const GLYPH_CELL = { alignItems: "center", display: "inline-flex", flex: "0 0 auto", height: 34 } as const
/** A <details> summary drawn as a control: an icon that turns when open, the words in gold (critic U11). */
const SUMMARY = { alignItems: "center", color: PALETTE.accent, cursor: "pointer", display: "flex", fontSize: 14, gap: 6, listStyle: "none", minHeight: 34 } as const
const NOTE = { ...BODY, alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 13, gap: 6 } as const

function Sub({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <h3 style={{ alignItems: "center", color: PALETTE.textDim, display: "flex", fontSize: 14, gap: 6, margin: "16px 0 6px" }}>{icon}{children}</h3>
}

/** A short explanation under a heading: what the part is, in plain words. */
function Explain({ children }: { children: ReactNode }) {
  return (
    <p style={{ ...NOTE, margin: "0 0 10px" }}>
      <Info aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
      <span>{children}</span>
    </p>
  )
}

/** A labelled fact for a line of facts: the label faint, the value dim. */
function Fact({ label, children, title, wrap }: { label: string; children: ReactNode; title?: string; wrap?: boolean }) {
  return (
    <span title={title} style={wrap ? { minWidth: 0, overflowWrap: "anywhere" } : undefined}>
      {label} <span style={{ color: PALETTE.textDim }}>{children}</span>
    </span>
  )
}

/** A time as a line of facts reads it: the day and the minute, in UTC. */
const minute = (iso: string) => `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`
/** What made a transcript, in words: the review service names the connector by its package's short name. */
const MADE_BY: Record<string, string> = { "miadi-connector": "the Miadi connector" }

/** The review of the walk's video, in the factory: an outbound row, the address being the link. */
function ReviewRow({ id, words }: { id: string; words: string }) {
  return (
    <Link
      href={`/reviews/${id}`}
      className={`miadi-press ${ROW_CLASS}`}
      title={`Open miadi-review://${id} in the factory: its versions, where its transcript stands and who decided each change`}
      style={{ ...ROW, color: PALETTE.text, marginTop: 8, textDecoration: "none" }}
    >
      <FileSearch aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
      <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13, whiteSpace: "nowrap" }}>{words}</span>
      <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontFamily: FONT_MONO, fontSize: 13, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>miadi-review://{id.slice(0, 8)}</span>
      <span style={{ alignItems: "center", display: "inline-flex", height: 34, justifyContent: "center", width: 34 }}>
        <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
      </span>
    </Link>
  )
}

/**
 * How the text read now stands against the digest recorded when it was stored: a state glyph, then the verdict.
 * A match with this host's own record is the completed glyph. A text that differs is a warning. Where this host
 * holds no record, the glyph is the dashed ring of what is not known here. `holder` says whose text it is: the
 * review service's, read through, or the registration's own file.
 */
function DigestLine({ check, holder = "review" }: { check: DigestCheck; holder?: "review" | "registration" }) {
  const recorded = check.recorded ? check.recorded.slice(0, 8) : ""
  const here = check.against === "host_record"
  const own = holder === "registration"
  const [Icon, color, words] =
    check.verdict === "differs"
      ? ([
          TriangleAlert,
          SOUTH_INK,
          own
            ? `Differs from the digest recorded when it was stored (${recorded}): the stored file is no longer the text stored then.`
            : here
              ? `Differs from the digest this host recorded when it stored it (${recorded}): the text the review service holds is no longer the one stored then.`
              : `Differs from the review service's own digest (${recorded}).`,
        ] as const)
      : check.verdict === "matches" && (own || here)
        ? ([CircleCheck, PALETTE.textDim, own ? "Matches the digest recorded when it was stored." : "Matches the digest this host recorded when it stored it. Read from the review service now."] as const)
        : check.verdict === "matches"
          ? ([CircleDashed, PALETTE.faint, "This host holds no record of storing it. It matches the review service's own digest. Read from the review service now."] as const)
          : ([CircleDashed, PALETTE.faint, "No digest is recorded for it, here or at the review service, so the text is compared with nothing."] as const)
  return (
    <p role="note" style={{ ...NOTE, margin: "6px 0 0" }}>
      <Icon aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color, marginTop: 2 }} />
      <span style={check.verdict === "differs" ? { color: PALETTE.text } : undefined}>{words}</span>
    </p>
  )
}

/** The transcript the related review holds, with where it came from: the review, the source, what made it, when, its sha256. */
function ReviewTranscriptPart({ held }: { held: Extract<ReviewTranscript, { state: "stored" }> }) {
  const madeBy = held.made_by ? `${MADE_BY[held.made_by] ?? held.made_by}${held.record ? ", on this host" : ""}` : null
  return (
    <>
      <details style={{ ...CARD, padding: "8px 12px" }}>
        <summary className="miadi-press screenwalk-summary" style={SUMMARY}>
          <ChevronRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          Read the transcript
        </summary>
        <pre style={{ color: PALETTE.textDim, fontFamily: FONT_MONO, fontSize: 12, lineHeight: 1.5, margin: "8px 0 0", maxHeight: 420, overflow: "auto", whiteSpace: "pre-wrap" }}>{held.text}</pre>
      </details>
      <p className="miadi-facts" style={{ ...FACTS, margin: "6px 0 0" }}>
        <Fact label="source" wrap>{held.source}</Fact>
        {madeBy && <Fact label="made by">{madeBy}</Fact>}
        {held.stored_at && <Fact label="stored">{minute(held.stored_at)}</Fact>}
        {held.language && <Fact label="language">{held.language}</Fact>}
        {held.words !== null && <Fact label="words">{held.words}</Fact>}
        {held.covers && <Fact label="covers">{held.covers}</Fact>}
        <Fact label="sha256" title={held.check.read}>{held.check.read.slice(0, 8)}</Fact>
      </p>
      <DigestLine check={held.check} />
      <ReviewRow id={held.review_id} words="held by review" />
    </>
  )
}

/**
 * Why no transcript is shown, when the registration stores none. Each reason has its own glyph: nothing held
 * (warning), a job still acquiring (working), a source withheld (paused), a job or a reading that failed (failed).
 */
function NoTranscript({ captions, review }: { captions: string | undefined; review: ReviewTranscript | null }) {
  const record = review?.record ?? null
  const why = record?.reason ? ` ${record.reason}` : ""
  const [Icon, color, words, spin] = !review
    ? ([TriangleAlert, SOUTH_INK, `No transcript is stored for this video${captions === "none" ? ", and YouTube has no captions for it" : ""}.`, false] as const)
    : review.state === "unread"
      ? ([CircleX, SOUTH_INK, `The review of this video could not be read now: ${review.reason}. Its transcript is not shown.`, false] as const)
      : record?.state === "acquiring"
        ? ([LoaderCircle, PALETTE.textDim, `The review of this video holds no transcript yet: its transcript job is acquiring one.${why}`, true] as const)
        : record?.state === "held"
          ? ([CirclePause, PALETTE.accent, `The review of this video holds no transcript: its source is withheld, so its transcript is held.${why}`, false] as const)
          : record?.state === "failed"
            ? ([CircleX, SOUTH_INK, `The review of this video holds no transcript: its transcript job failed.${why}`, false] as const)
            : ([TriangleAlert, SOUTH_INK, "This registration stores no transcript, and the review of this video holds none.", false] as const)
  // What this host recorded stays readable when the review service does not answer.
  const kept = review?.state === "unread" && record?.state === "stored" && record.sha256 ? record : null
  return (
    <>
      <p role="note" title={review?.state === "unread" ? review.detail : undefined} style={{ ...BODY, alignItems: "flex-start", color: PALETTE.text, display: "flex", gap: 6 }}>
        <Icon aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color, marginTop: 2 }} className={spin ? "motion-safe:animate-spin" : undefined} />
        <span>{words} Every timeframe and attribution below was given by a model that watched it.</span>
      </p>
      {kept && (
        <p className="miadi-facts" style={{ ...FACTS, margin: "6px 0 0" }}>
          <span>this host recorded a transcript stored there</span>
          {kept.stored_at && <Fact label="stored">{minute(kept.stored_at)}</Fact>}
          {kept.words !== undefined && <Fact label="words">{kept.words}</Fact>}
          <Fact label="sha256" title={kept.sha256}>{kept.sha256?.slice(0, 8)}</Fact>
        </p>
      )}
    </>
  )
}

/** Where each name goes for a test record of the entry door: nowhere outside this registration. */
const TEST_GOES = "A test record: approving writes no screenwalk record to the episode, the name stays in this registration."

function Names({ names, changed, uploadedTitle, test = false }: { names: NamesProposal; changed?: NamesProposal; uploadedTitle: string; test?: boolean }) {
  return (
    <dl style={{ display: "grid", gap: 12, margin: 0 }}>
      {(["safe_title", "title", "description"] as const).map((f) => {
        const value = names[f]
        return (
          <div key={f}>
            <dt style={{ color: PALETTE.faint, fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase" }}>
              {FIELD_LABEL[f]}
              {changed?.[f] !== undefined ? <span style={{ color: PALETTE.textDim, fontWeight: 500, letterSpacing: 0, textTransform: "none" }}> · changed by the person who approved</span> : null}
            </dt>
            <dd style={{ color: value ? PALETTE.text : PALETTE.faint, fontFamily: f === "safe_title" ? FONT_MONO : undefined, fontSize: f === "safe_title" ? 13 : 14, lineHeight: 1.55, margin: "2px 0 0", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>
              {value ?? (f === "title" ? `None proposed. Approving as it is keeps the title the video was uploaded with, ${uploadedTitle}; give one with Approve with changes.` : "None proposed.")}
            </dd>
            <dd style={{ color: PALETTE.faint, fontSize: 12, lineHeight: 1.45, margin: "2px 0 0" }}>{test && f !== "description" ? TEST_GOES : FIELD_GOES[f]}</dd>
          </div>
        )
      })}
      {names.creative_title && (
        <div>
          <dt style={{ color: PALETTE.faint, fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase" }}>Creative title</dt>
          <dd style={{ color: PALETTE.text, fontSize: 14, lineHeight: 1.55, margin: "2px 0 0", overflowWrap: "anywhere" }}>{names.creative_title}</dd>
          <dd style={{ color: PALETTE.faint, fontSize: 12, lineHeight: 1.45, margin: "2px 0 0" }}>Kept as written, at any length. It is not the YouTube title: viewers read the title above.</dd>
        </div>
      )}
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
        <Fact label="round">{t.round}</Fact>
        <Fact label="kept">{day(t.at)}</Fact>
        {t.seconds !== undefined && (
          <Fact label="length">
            {Math.floor(t.seconds / 60)}:{String(t.seconds % 60).padStart(2, "0")}
          </Fact>
        )}
        <Fact label="sha256" title={t.sha256}>{t.sha256.slice(0, 8)}</Fact>
      </span>
      {t.kind === "video" ? <video controls preload="metadata" src={src} style={{ borderRadius: 8, maxHeight: 280, width: "100%" }} /> : <audio controls preload="metadata" src={src} style={{ width: "100%" }} />}
    </li>
  )
}

/** A round's state in its own words: a rejected round stays "Rejected" once the next round answers it. */
function RoundGlyph({ round }: { round: ProposalRound }) {
  const label = round.state === "open" ? ROUND_LABEL[round.submitted ? "open" : "draft"] : ROUND_LABEL[round.state]
  return <StatusGlyph status={round.state === "open" ? (round.submitted ? "needs_review" : "proposed") : round.state} label={label} />
}

/** The questions' words, from prompt management, or their built-in texts when it does not answer within a few seconds. */
async function questionTexts(): Promise<Map<string, ScreenwalkQuestionText>> {
  const timeout = new Promise<ScreenwalkQuestionText[]>((resolve) => setTimeout(() => resolve([]), 4000))
  const read = currentScreenwalkQuestions().catch(() => [] as ScreenwalkQuestionText[])
  const texts = await Promise.race([read, timeout])
  if (texts.length) return new Map(texts.map((t) => [t.type, t]))
  return new Map((await currentScreenwalkQuestions({ env: {} as NodeJS.ProcessEnv })).map((t) => [t.type, t]))
}

/** One screenwalk's registration: its names and where they stand, its rounds, what the video holds, and the acts a person may take. */
export default async function ScreenwalkRegistrationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref(`/screenwalks/${encodeURIComponent(id)}`))
  const found = findRegistration(id)
  if (!found) notFound()
  const rights = await registryRights(identity, found.episodeFolder)
  if (!rights.steward && !rights.reviewer) {
    // A person without the right is told why and how to get it, instead of a silent 404 (Iggy's walk, finding 21).
    return (
      <RegistryShell>
        <h1 style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 22, gap: 10, margin: "0 0 10px" }}>
          <CircleSlash aria-hidden size={22} strokeWidth={1.8} style={{ ...ICON, color: SOUTH_INK }} />
          Not open to you yet
        </h1>
        <p style={{ ...BODY, fontSize: 15 }}>
          A screenwalk&apos;s registration is seen by the people who decide on its names: those given &quot;Review screenwalk names&quot; or &quot;Steward screenwalk registrations&quot;, and the facilitators of a circle opened for its episode. {identity.person.name}, you hold none of these. An admin gives them on /admin, one person at a time.
        </p>
      </RegistryShell>
    )
  }
  const r = found.record
  const open = openRound(r)
  const approved = approvedNames(r)
  const last = r.rounds[r.rounds.length - 1]
  const shown = approved ?? open?.proposal ?? last?.proposal ?? {}
  const shownRound = approved?.round ?? last?.round
  const changed = approved?.decision.changes
  const k = r.knowledge
  const counts = registrationCounts(r)
  const unchecked = uncheckedCount(r)
  const inward = relationsInto(listRegistrations(), r)
  const aspectsAreSegments = aspectsRepeatSegments(r)
  const mine = r.testimonies.filter((t) => t.by.id === identity.person.id && t.round === (open?.round ?? -1))
  const checker = rights.person && (rights.reviewer || rights.steward)
  // A correction goes through the entry door, as the registration did: the registrant or a steward, signed in as a person.
  const mayCorrect = rights.person && (rights.steward || isRegistrant(identity, r))
  // Blue's follow-through step (jgwill/Miadi#1323): who may birth the walk's follow-ups from this page, and the capacity
  // the birth records. The portal's door checks the same rights again on the write.
  const registrant = isRegistrant(identity, r)
  const followUpCapacity = {
    capacity: registrant
      ? "Registrant of this walk, birthing the follow-ups its registration carries (Blue's follow-through step)"
      : `${rights.steward ? "Steward of screenwalk registrations" : "Reviewer of screenwalk names"}, birthing on ${shortName(r.registered.by.name)}'s record the follow-ups it carries (Blue's follow-through step)`,
    mandate_source: "jgwill/Miadi#1323",
  }
  // One press promotes a candidate (Guillaume's hybrid of 2026-12-21): the capacity that act records.
  const promoteCapacity = {
    capacity: registrant ? "Registrant of this walk, promoting a candidate to an open follow-up" : `${rights.steward ? "Steward of screenwalk registrations" : "Reviewer of screenwalk names"}, promoting a candidate on ${shortName(r.registered.by.name)}'s record to an open follow-up`,
    mandate_source: "jgwill/Miadi#1323",
  }
  const transcript = readTranscriptText(found)
  const ownTranscript = k.transcript.state === "stored" && transcript !== null
  const own = ownTranscript ? ownTranscriptFacts(k.transcript.source ?? "", transcript) : null
  // A registration that stores no transcript shows the one its related review holds, read through from the review
  // service and compared with the digest this host recorded when it stored it (jgwill/Miadi#1182).
  const fromReview = ownTranscript || !relatedReviews(r).length ? null : await reviewTranscriptOf(r, { baseUrl: reviewServiceBase(), token: reviewToken(), ledger: readLedger() })
  const transcriptStored = ownTranscript || fromReview?.state === "stored"
  const questions = k.prompts.length ? await questionTexts() : new Map<string, ScreenwalkQuestionText>()
  const brief = registrationBrief(r)
  // How the prompts were run, said once when every prompt was run the same way.
  const runs = new Set(k.prompts.map((p) => `${p.text_used}|${p.ran?.by ?? ""}|${p.ran?.model ?? ""}`))
  const runWords = (p: (typeof k.prompts)[number]) =>
    p.text_used === "described" ? `Run by ${p.ran?.by ?? "an agent"}${p.ran?.model ? ` with ${p.ran.model}` : ""}. The run's own words were not kept, only what each prompt asked; the words below are the prompt as it stands in prompt management.` : "The runs used the prompts' words verbatim."
  const verify = (part: "segments" | "aspects" | "sources" | "questions", index: number, what: string, verified: boolean) =>
    checker && !verified ? <VerifyItem id={r.screenwalk} revision={r.revision} target={{ part, index }} what={what} transcriptStored={transcriptStored} /> : null

  const landing = landingMode()
  return (
    <RegistryShell>
      <LandingProvider mode={landing}>
      {landing !== "push" && (
        <p role="note" style={{ ...BODY, alignItems: "flex-start", display: "flex", fontSize: 14, gap: 6, margin: "0 0 10px" }}>
          <Info aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, marginTop: 2 }} />
          {landing === "off" ? "This server does not land registry writes: what is done on this page is written here and not committed to the chronicle." : "This server commits registry writes without pushing them."}
        </p>
      )}
      <style>{"details[open] > summary.screenwalk-summary > svg:first-child { transform: rotate(90deg); } summary.screenwalk-summary::-webkit-details-marker { display: none; }"}</style>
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
        <Fact label="round">{last?.round ?? 0}</Fact>
        <Fact label="revision" title="Each change to this registration adds one; a decision names the revision it was made on.">{r.revision}</Fact>
        <Fact label="registered by" title={`${r.registered.by.name}${r.registered.by.seat ? `, ${r.registered.by.seat}` : ""}`}>
          {shortName(r.registered.by.name)} on {day(r.registered.at)}
        </Fact>
      </p>
      {r.test && (
        <p role="note" style={{ ...BODY, alignItems: "center", display: "flex", fontSize: 14, gap: 6, margin: "0 0 10px" }}>
          <FlaskConical aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
          A test record of the registry&apos;s entry door, not a walk. The door removes it when the test is done.
        </p>
      )}
      <ReadFirst record={r} />

      <Link href={episodeHref(found.episodeNumber ?? null, found.episodeFolder)} className={`miadi-press ${ROW_CLASS}`} title={found.episodeFolder} style={{ ...ROW, color: PALETTE.text, marginBottom: 8, textDecoration: "none" }}>
        <Library aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
        <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13, whiteSpace: "nowrap" }}>kept by episode</span>
        <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontFamily: FONT_MONO, fontSize: 13, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{episodeAddress(found.episodeNumber, found.episodeFolder)}</span>
        <span style={{ alignItems: "center", display: "inline-flex", height: 34, justifyContent: "center", width: 34 }}>
          <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
        </span>
      </Link>
      <Relations record={r} inward={inward} />
      <a href={r.video.url} target="_blank" rel="noreferrer" className={`miadi-press ${ROW_CLASS}`} title={`Open ${r.video.uploaded_title} on YouTube, in a new tab`} style={{ ...ROW, color: PALETTE.text, marginTop: 8, textDecoration: "none" }}>
        <Film aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
        <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13, whiteSpace: "nowrap" }}>on YouTube</span>
        <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontFamily: FONT_MONO, fontSize: 13, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.video.uploaded_title}</span>
        <span style={{ alignItems: "center", display: "inline-flex", height: 34, justifyContent: "center", width: 34 }}>
          <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
        </span>
      </a>
      <p className="miadi-facts" style={{ ...FACTS, margin: "6px 0 0" }}>
        {r.video.duration && <Fact label="length">{r.video.duration}</Fact>}
        {r.video.published_at && <Fact label="published">{r.video.published_at}</Fact>}
        {r.video.captions && <Fact label="captions on YouTube">{r.video.captions}</Fact>}
        {r.video.uploaded_description === null && <Fact label="description on upload">none</Fact>}
      </p>
      {mayCorrect && (
        <Link
          href={`/screenwalks/new?amend=${encodeURIComponent(r.screenwalk)}`}
          className={`miadi-press ${ROW_CLASS}`}
          title={`Open this record at the entry door, as its entry at revision ${r.revision}: the check names what differs, and the correction lands as revision ${r.revision + 1}`}
          style={{ ...ROW, color: PALETTE.text, marginTop: 8, textDecoration: "none" }}
        >
          <FilePen aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
          <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13, whiteSpace: "nowrap" }}>amend</span>
          <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 13, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>This record, through the entry door</span>
          <span style={{ alignItems: "center", display: "inline-flex", height: 34, justifyContent: "center", width: 34 }}>
            <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
          </span>
        </Link>
      )}
      {r.video.badges?.map((b) => (
        <p key={b} style={{ ...NOTE, marginTop: 6 }}>
          <Info aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
          <span>{BADGE_WORDS[b] ?? `YouTube marks it ${b}.`}</span>
        </p>
      ))}

      <section style={SECTION} aria-label="Names">
        <SectionTitle icon={<ScrollText aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>
          {approved ? `Names, approved in round ${approved.round}` : open ? `Names proposed in round ${open.round}` : `Names of round ${last?.round ?? 0}, rejected`}
        </SectionTitle>
        <Explain>
          A screenwalk has three names. The safe title names its file and its records, the title is what viewers read on YouTube, and the description is what they read under the video. This page writes nothing to YouTube: putting approved names on the video is a separate step, done in YouTube Studio.
        </Explain>
        <div style={CARD}>
          <Names names={shown} changed={changed} uploadedTitle={r.video.uploaded_title} test={!!r.test} />
          {open && (
            <p style={{ ...BODY, color: PALETTE.faint, fontSize: 13, marginTop: 10 }}>
              Proposed by {shortName(open.by.name)} on {day(open.at)}. {open.submitted ? "It waits for a person's decision." : "It is still being written and is not yet submitted for review."}
            </p>
          )}
        </div>
        {rights.reviewer && open?.submitted && (
          <DecisionPanel id={r.screenwalk} revision={r.revision} round={open.round} proposal={open.proposal} mine={mine.map((t) => ({ id: t.id, kind: t.kind, at: t.at }))} unchecked={unchecked} transcript={transcriptStored} test={!!r.test} />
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

      {(r.amendments?.length ?? 0) > 0 && (
        <section style={SECTION} aria-label="Amendments">
          <SectionTitle icon={<FileDiff aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>Amended through the entry door</SectionTitle>
          <Explain>Each amendment replaced parts of this record, each whole, and said why. What a person did on the record was kept as it stood.</Explain>
          <ol style={{ ...LIST, gap: 6 }}>
            {[...r.amendments!].reverse().map((a, i) => (
              <li key={i} style={{ ...CARD, display: "grid", gap: 4, minWidth: 0, padding: "8px 12px" }}>
                <span className="miadi-facts" style={FACTS}>
                  <Fact label="revision">{a.revision}</Fact>
                  <Fact label="by" title={a.by}>
                    {shortName(a.by)}
                  </Fact>
                  <Fact label="on">{day(a.at)}</Fact>
                  <Fact label="replaced">{a.parts.join(", ")}</Fact>
                </span>
                <span style={{ ...BODY, fontSize: 13, overflowWrap: "anywhere" }}>{a.note}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section style={SECTION} aria-label="Rounds">
        <SectionTitle icon={<History aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>Rounds and decisions</SectionTitle>
        <Explain>
          A round is one proposal of the names. A person&apos;s decision closes it. A rejection opens the next round on this same registration, and every earlier round stays here with its decision.
        </Explain>
        <ol style={{ ...LIST, gap: 8 }}>
          {[...r.rounds].reverse().map((round) => {
            const decisions = r.decisions.filter((d) => d.round === round.round)
            return (
              <li key={round.round} style={{ ...CARD, display: "grid", gap: 6, minWidth: 0, padding: "10px 12px" }}>
                <span className="miadi-facts" style={FACTS}>
                  <RoundGlyph round={round} />
                  <Fact label="round">{round.round}</Fact>
                  <Fact label="proposed by" title={round.by.name}>
                    {shortName(round.by.name)}
                  </Fact>
                  <Fact label="on">{day(round.at)}</Fact>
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
                              {FIELD_LABEL[f as keyof typeof FIELD_LABEL] ?? f}: <span style={{ color: PALETTE.text, overflowWrap: "anywhere" }}>{value}</span>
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
        <Explain>
          What an agent found in the video by questioning a model that watched it. Each item stays unverified until a person checks it, against the transcript or by watching the part here, and marks it verified with the shield beside it.
        </Explain>
        <VideoPlayer url={r.video.url} title={r.video.uploaded_title} />

        <Sub icon={<FileText aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Transcript</Sub>
        {own ? (
          <>
            <details style={{ ...CARD, padding: "8px 12px" }}>
              <summary className="miadi-press screenwalk-summary" style={SUMMARY}>
                <ChevronRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
                Read the transcript
              </summary>
              <pre style={{ color: PALETTE.textDim, fontFamily: FONT_MONO, fontSize: 12, lineHeight: 1.5, margin: "8px 0 0", maxHeight: 420, overflow: "auto", whiteSpace: "pre-wrap" }}>{transcript}</pre>
            </details>
            <p className="miadi-facts" style={{ ...FACTS, margin: "6px 0 0" }}>
              <Fact label="source" wrap>{own.source}</Fact>
              {k.transcript.by && <Fact label="stored by">{k.transcript.by}</Fact>}
              {k.transcript.at && <Fact label="stored">{minute(k.transcript.at)}</Fact>}
              <Fact label="sha256" title={own.check.read}>{own.check.read.slice(0, 8)}</Fact>
            </p>
            {own.check.verdict !== "unrecorded" && <DigestLine check={own.check} holder="registration" />}
          </>
        ) : fromReview?.state === "stored" ? (
          <ReviewTranscriptPart held={fromReview} />
        ) : (
          <>
            <NoTranscript captions={r.video.captions} review={fromReview} />
            {fromReview && <ReviewRow id={fromReview.review_id} words="the review" />}
            {checker && <TranscriptForm id={r.screenwalk} revision={r.revision} />}
          </>
        )}

        <p style={{ color: PALETTE.textDim, fontSize: 13, margin: "12px 0 2px" }}>Checked by a person so far</p>
        <p className="miadi-facts" style={{ ...FACTS, margin: 0 }}>
          <Fact label="segments">
            {counts.checked.segments.checked} of {counts.checked.segments.total}
          </Fact>
          {counts.checked.aspects && (
            <Fact label="aspects">
              {counts.checked.aspects.checked} of {counts.checked.aspects.total}
            </Fact>
          )}
          <Fact label="sources">
            {counts.checked.sources.checked} of {counts.checked.sources.total}
          </Fact>
          <Fact label="questions">
            {counts.checked.questions.checked} of {counts.checked.questions.total}
          </Fact>
          <Fact label="purpose items">
            {counts.checked.purpose_items.checked} of {counts.checked.purpose_items.total}
          </Fact>
        </p>
        {r.purposes.length > 0 && (
          <>
            <p style={{ color: PALETTE.textDim, fontSize: 13, margin: "8px 0 2px" }}>Routing of the purpose items</p>
            <p className="miadi-facts" style={{ ...FACTS, margin: 0 }}>
              <Fact label="awaiting a decision">{counts.routing.awaiting}</Fact>
              <Fact label="routed">{counts.routing.routed}</Fact>
              <Fact label="held">{counts.routing.held}</Fact>
              {counts.routing.repeats > 0 && <Fact label="repeat another item">{counts.routing.repeats}</Fact>}
            </p>
          </>
        )}

        {k.segments.length > 0 && (
          <>
            <Sub icon={<ListOrdered aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Segments, in order</Sub>
            <ul style={LIST}>
              {k.segments.map((s, i) => (
                <li key={`${s.start}-${s.label}`} id={itemAnchor(`segments/${i}`)} style={{ display: "grid", gap: 2, minWidth: 0, scrollMarginTop: 80 }}>
                  <span style={LINE}>
                    <span style={GLYPH_CELL}>
                      <VerificationGlyph verification={s.verification} by={s.verified?.by} />
                    </span>
                    <span style={{ alignItems: "center", color: PALETTE.faint, display: "inline-flex", flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12, height: 34, minWidth: 18 }}>{i + 1}</span>
                    <SeekButton at={s.start} end={s.end} />
                    <span style={WORDS}>{s.label}</span>
                    {verify("segments", i, `${s.start}–${s.end} ${s.label}`, s.verification === "verified")}
                  </span>
                  <AlsoAt placements={s.placements} video={r.video} />
                </li>
              ))}
            </ul>
          </>
        )}
        {(k.segmentations ?? []).map((g) => (
          <div key={g.id}>
            <Sub icon={<ListOrdered aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Segments, as {g.label} gave them</Sub>
            <p className="miadi-facts" style={{ ...FACTS, marginBottom: 4 }}>
              <Fact label="set">{g.set}</Fact>
              <Fact label="by">{shortName(g.by)}</Fact>
              <Fact label="on">{day(g.at)}</Fact>
            </p>
            {g.note && <p style={{ ...BODY, fontSize: 13, marginBottom: 4 }}>{g.note}</p>}
            <ul style={LIST}>
              {g.segments.map((s) => (
                <li key={`${s.start}-${s.label}`} style={LINE}>
                  <span style={GLYPH_CELL}>
                    <VerificationGlyph verification={s.verification} by={s.verified?.by} />
                  </span>
                  <SeekButton at={s.start} end={s.end} />
                  <span style={WORDS}>{s.label}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {k.aspects.length > 0 && aspectsAreSegments && (
          <p style={{ ...NOTE, marginTop: 8 }}>
            <Sparkles aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
            The {k.aspects.length} aspects recorded are these segments, one each, with the same timeframes, so they are counted once.
          </p>
        )}
        {k.aspects.length > 0 && !aspectsAreSegments && (
          <>
            <Sub icon={<Sparkles aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Aspects treated</Sub>
            <ul style={LIST}>
              {k.aspects.map((a, i) => (
                <li key={a.aspect} style={LINE}>
                  <span style={GLYPH_CELL}>
                    <VerificationGlyph verification={a.verification} by={a.verified?.by} />
                  </span>
                  {a.ranges[0] ? <SeekButton at={a.ranges[0].start} end={a.ranges[0].end} /> : <span style={TIME}>no time</span>}
                  <span style={WORDS}>{a.aspect}</span>
                  {verify("aspects", i, a.aspect, a.verification === "verified")}
                </li>
              ))}
            </ul>
          </>
        )}
        {k.sources.length > 0 && (
          <>
            <Sub icon={<BookMarked aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Sources cited or named</Sub>
            <ul style={LIST}>
              {k.sources.map((s, i) => (
                <li key={s.citation} id={itemAnchor(`sources/${i}`)} style={{ display: "grid", gap: 2, minWidth: 0, scrollMarginTop: 80 }}>
                  <span style={LINE}>
                    <span style={GLYPH_CELL}>
                      <VerificationGlyph verification={s.verification} by={s.verified?.by} />
                    </span>
                    <span style={{ alignItems: "center", color: PALETTE.faint, display: "inline-flex", flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12, height: 34, minWidth: 18 }}>{i + 1}</span>
                    <span style={WORDS}>{s.citation}</span>
                    {s.at && <SeekButton at={s.at} />}
                    {verify("sources", i, s.citation, s.verification === "verified")}
                  </span>
                  <AlsoAt placements={s.placements} video={r.video} />
                </li>
              ))}
            </ul>
          </>
        )}
        {k.questions.length > 0 && (
          <>
            <Sub icon={<HelpCircle aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Questions the video asks or leaves open</Sub>
            <ul style={LIST}>
              {k.questions.map((q, i) => (
                <li key={q.text} id={itemAnchor(`questions/${i}`)} style={{ display: "grid", gap: 2, minWidth: 0, scrollMarginTop: 80 }}>
                  <span style={LINE}>
                    <span style={GLYPH_CELL}>
                      <VerificationGlyph verification={q.verification} by={q.verified?.by} />
                    </span>
                    <span style={{ alignItems: "center", color: PALETTE.faint, display: "inline-flex", flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12, height: 34, minWidth: 18 }}>{i + 1}</span>
                    <span style={WORDS}>{q.text}</span>
                    {q.at && <SeekButton at={q.at} />}
                    {verify("questions", i, q.text, q.verification === "verified")}
                  </span>
                  <AlsoAt placements={q.placements} video={r.video} />
                </li>
              ))}
            </ul>
          </>
        )}
        <Readings record={r} />
        <NamesAsHeard record={r} canSettle={!!checker} />
        <Topics record={r} />
        <Moments record={r} />
        {k.prompts.length > 0 && (
          <>
            <Sub icon={<MessageSquareQuote aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Prompts the video was questioned with</Sub>
            {runs.size === 1 && <p style={{ ...BODY, color: PALETTE.faint, fontSize: 13, marginBottom: 6 }}>{runWords(k.prompts[0])}</p>}
            <ul style={LIST}>
              {k.prompts.map((p) => {
                const words = questions.get(p.type)
                return (
                  <li key={p.type} style={{ display: "grid", gap: 2, minWidth: 0 }}>
                    <details style={{ minWidth: 0 }}>
                      <summary className="miadi-press screenwalk-summary" style={SUMMARY}>
                        <ChevronRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
                        {p.asks}
                      </summary>
                      {words ? (
                        <pre style={{ color: PALETTE.textDim, fontFamily: FONT_MONO, fontSize: 12, lineHeight: 1.5, margin: "4px 0 6px", whiteSpace: "pre-wrap" }}>{words.text}</pre>
                      ) : (
                        <p style={{ ...BODY, color: PALETTE.faint, fontSize: 13 }}>Its words are not in prompt management.</p>
                      )}
                      {words && (
                        <p style={{ color: PALETTE.faint, fontSize: 12, margin: "0 0 6px" }}>
                          {words.source === "provider" ? `Prompt management, version ${words.version}, as it stands now.` : `The built-in text; prompt management did not answer (${words.note ?? "no reason given"}).`}
                        </p>
                      )}
                    </details>
                    <span style={{ alignItems: "center", display: "flex", fontFamily: FONT_MONO, fontSize: 12, gap: 8, minWidth: 0 }}>
                      <span style={{ color: PALETTE.faint, flex: "0 0 auto" }}>prompt</span>
                      <span
                        title={p.address ?? "not in prompt management"}
                        style={{ color: PALETTE.textDim, direction: "rtl", flex: "1 1 auto", minWidth: 0, overflow: "hidden", textAlign: "left", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                      >
                        {`\u200E${p.address ?? "not in prompt management"}\u200E`}
                      </span>
                      {p.address && <CopyAddress address={p.address} />}
                    </span>
                    {(p.state || p.set || p.covers) && (
                      <span style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0 }}>
                        {p.set && <span style={{ color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 12 }}>{p.set}</span>}
                        {p.state && <PromptStateGlyph state={p.state} attempts={p.attempts} />}
                        {p.covers && (
                          <span style={{ color: PALETTE.textDim, fontFamily: FONT_MONO, fontSize: 12 }}>
                            reaches {p.covers.start}–{p.covers.end}
                            {r.video.duration ? ` of ${r.video.duration}` : ""}
                          </span>
                        )}
                      </span>
                    )}
                    {p.note && <span style={{ color: PALETTE.textDim, fontSize: 13, overflowWrap: "anywhere" }}>{p.note}</span>}
                    {runs.size > 1 && <span style={{ color: PALETTE.faint, fontSize: 12 }}>{runWords(p)}</span>}
                  </li>
                )
              })}
            </ul>
          </>
        )}

        <Sub icon={<Bot aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>The brief a model reads</Sub>
        <details style={{ ...CARD, padding: "8px 12px" }}>
          <summary className="miadi-press screenwalk-summary" style={SUMMARY}>
            <ChevronRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
            Read the brief: everything above, as one text an agent is given to work on this video
          </summary>
          <pre style={{ color: PALETTE.textDim, fontFamily: FONT_MONO, fontSize: 12, lineHeight: 1.5, margin: "8px 0", maxHeight: 420, overflow: "auto", whiteSpace: "pre-wrap" }}>{brief}</pre>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <CopyText text={brief} label="Copy the brief" />
            <a
              href={`/api/screenwalks/registrations/${encodeURIComponent(r.screenwalk)}?format=brief`}
              target="_blank"
              rel="noreferrer"
              className="miadi-press"
              style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 8, color: PALETTE.text, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 40, padding: "6px 12px", textDecoration: "none" }}
            >
              <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              Open as plain text
            </a>
          </div>
        </details>
      </section>

      <section id="purposes" style={{ ...SECTION, scrollMarginTop: 80 }} aria-label="The video, cut for each purpose">
        <SectionTitle icon={<Shapes aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>The video, cut for each purpose</SectionTitle>
        <Explain>
          One video is questioned for several purposes, and each purpose gets its own list of timeframes, so the same stretch can be a follow-up in one list and a circle topic in another, and one item can sit at several times. A dashed circle marks an item awaiting a routing decision, a pause an item held on purpose, a signpost one routed. Each segment has its own address, the moment, and can be sent on its own: delegated to an agent, opened in a talking circle, set as a follow-up, or cited by a later review or work.
        </Explain>
        {r.purposes.length === 0 ? (
          <p style={BODY}>
            No purpose list yet. An agent adds one by questioning the video with a purpose&apos;s prompt (follow-ups, unfinished, circle-topics, review-references, edit-cuts, under miadi/screenwalk/question/ in prompt management) and giving the answer to the registry.
          </p>
        ) : (
          <ul style={{ ...LIST, gap: 12 }}>
            {r.purposes.map((l) => {
              const PIcon = PURPOSE_ICON[l.purpose]
              return (
                <li key={l.id} id={`purpose-${l.id}`} style={{ ...CARD, display: "grid", gap: 8, gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0, scrollMarginTop: 80 }}>
                  <h3 style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 15, gap: 8, margin: 0, overflowWrap: "anywhere" }}>
                    <PIcon aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
                    {l.label}
                  </h3>
                  <p className="miadi-facts" style={FACTS}>
                    <Fact label="purpose">{PURPOSE_LABEL[l.purpose]}</Fact>
                    {l.domain && <Fact label="domain">{DOMAIN_WORDS[l.domain]}</Fact>}
                    {l.perspective && <Fact label="perspective">{l.perspective}</Fact>}
                    <Fact label="by">{shortName(l.by)}</Fact>
                    <Fact label="on">{day(l.at)}</Fact>
                    <Fact label="segments">{l.segments.length}</Fact>
                  </p>
                  {l.question && (
                    <p style={{ ...NOTE, margin: 0 }}>
                      <MessageSquareQuote aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
                      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                        Questioned with: {l.question.asks}
                        {l.question.address && <span style={{ fontFamily: FONT_MONO, fontSize: 12 }}> ({l.question.address})</span>}
                      </span>
                    </p>
                  )}
                  {l.duplicate_of && (
                    <p role="note" style={{ ...BODY, alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6 }}>
                      <Repeat2 aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />
                      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                        {(() => {
                          const of = l.duplicate_of.of === "segments" ? "the segments" : (r.purposes.find((x) => x.id === l.duplicate_of!.of)?.label ?? l.duplicate_of.of)
                          return purposeAnswered(l)
                            ? `Part of this answer repeats ${of}: the items marked “the same as” repeat it, the others are its own.`
                            : `This answer repeats ${of} wholly: “${PURPOSE_LABEL[l.purpose]}” was not answered by its own question.`
                        })()}
                        {l.duplicate_of.note ? ` ${l.duplicate_of.note}` : ""}
                      </span>
                    </p>
                  )}
                  {standingNotices(r)
                    .filter((n) => n.list === l.id)
                    .map((n) => (
                      <p key={n.id} role="note" style={{ ...BODY, alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6 }}>
                        <TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />
                        <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{n.text}</span>
                      </p>
                    ))}
                  {l.note && (
                    <p role="note" style={{ ...BODY, alignItems: "flex-start", display: "flex", fontSize: 14, gap: 6 }}>
                      <Info aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, marginTop: 2 }} />
                      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{l.note}</span>
                    </p>
                  )}
                  <ul style={LIST}>
                    {l.segments.map((sg) => {
                      const moment = segmentMoment(r, sg)
                      return (
                        <li key={sg.id} id={itemAnchor(`${l.id}/${sg.id}`)} style={{ borderTop: `1px solid ${PALETTE.borderSubtle}`, display: "grid", gap: 4, minWidth: 0, paddingTop: 6, scrollMarginTop: 80 }}>
                          <span style={LINE}>
                            <span style={GLYPH_CELL}>
                              <VerificationGlyph verification={sg.verification} by={sg.verified?.by} />
                            </span>
                            <RoutingGlyph segment={sg} repeats={!purposeAnswered(l) || !!sg.same_as} />
                            <SeekButton at={sg.start} end={sg.end} />
                            <span style={WORDS}>{sg.label}</span>
                            {checker && sg.verification !== "verified" && (
                              <VerifyItem id={r.screenwalk} revision={r.revision} target={{ part: "purpose", list: l.id, segment: sg.id }} what={sg.label} transcriptStored={transcriptStored} />
                            )}
                            {(rights.steward || rights.reviewer) && <RouteSegment id={r.screenwalk} revision={r.revision} list={l.id} segment={sg.id} what={sg.label} moment={moment} />}
                          </span>
                          {sg.unfinished && l.purpose !== "unfinished" && (
                            <span style={{ ...NOTE }}>
                              <Hourglass aria-hidden size={14} strokeWidth={1.9} style={{ ...ICON, marginTop: 3 }} />
                              Started here and not finished.
                            </span>
                          )}
                          {sg.note && <span style={{ ...BODY, fontSize: 13 }}>{sg.note}</span>}
                          <SegmentFields segment={sg} purpose={l.purpose} record={r} />
                          <AlsoAt placements={sg.placements} video={r.video} indent={46} />
                          <span style={{ alignItems: "center", display: "flex", fontFamily: FONT_MONO, fontSize: 12, gap: 8, minWidth: 0 }}>
                            <span style={{ color: PALETTE.faint, flex: "0 0 auto" }}>{sg.id} · moment</span>
                            <span title={moment} style={{ color: PALETTE.textDim, direction: "rtl", flex: "1 1 auto", minWidth: 0, overflow: "hidden", textAlign: "left", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {`\u200E${moment}\u200E`}
                            </span>
                            <CopyAddress address={moment} />
                          </span>
                          {sg.routes.length > 0 && (
                            <ul style={{ ...BODY, display: "grid", fontSize: 13, gap: 2, margin: 0, paddingLeft: 18 }}>
                              {sg.routes.map((x, i) => (
                                <li key={i}>
                                  {ROUTE_WORDS[x.kind]}{" "}
                                  {routeHref(x.ref) ? (
                                    <a href={routeHref(x.ref)!} target="_blank" rel="noreferrer" className="miadi-press" style={{ color: PALETTE.accent, fontFamily: FONT_MONO, fontSize: 12, overflowWrap: "anywhere", textDecoration: "none" }}>
                                      {x.ref}
                                    </a>
                                  ) : (
                                    <span style={{ color: PALETTE.textDim, fontFamily: FONT_MONO, fontSize: 12, overflowWrap: "anywhere" }}>{x.ref}</span>
                                  )}
                                  , by {shortName(x.by)} on {day(x.at)}
                                  {x.note ? `: ${x.note}` : ""}
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                  <a
                    href={`/api/screenwalks/registrations/${encodeURIComponent(r.screenwalk)}?format=brief&purpose=${encodeURIComponent(l.id)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="miadi-press"
                    style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 13, gap: 6, minHeight: 34, textDecoration: "none" }}
                  >
                    <ArrowUpRight aria-hidden size={15} strokeWidth={1.9} style={ICON} />
                    The brief for this purpose only, for an agent who takes it on
                  </a>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <FollowUpsSection found={found} mayAct={rights.person && (rights.steward || rights.reviewer || registrant)} actor={identity.person.name} capacity={followUpCapacity} promoteCapacity={promoteCapacity} agent={portalActor(identity).kind === "agent"} />

      <section style={SECTION} aria-label="The Blue responsibility">
        <SectionTitle icon={<ListTodo aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>The six steps of the Blue responsibility</SectionTitle>
        <Explain>
          Blue is Iggy&apos;s responsibility for screenwalks: taking each one from its raw upload to published media and to the factory&apos;s follow-through. Iggy does all six steps; steps 1 and 2 are decided on this page, and steps 3 to 6 are recorded here as they happen but have no page of their own yet.
        </Explain>
        <ol style={LIST}>
          {r.stages.map((s) => (
            <li key={s.key} style={{ ...LINE, flexWrap: "nowrap" }}>
              <span style={GLYPH_CELL}>
                <StageGlyph state={s.state} />
              </span>
              <span style={{ color: PALETTE.faint, flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12 }}>{s.step}</span>
              <span style={{ ...WORDS, display: "grid", gap: 2 }}>
                <span>{BLUE_STEPS.find((b) => b.key === s.key)?.label}</span>
                {s.note && <span style={{ color: PALETTE.faint, fontSize: 12 }}>{s.note}</span>}
              </span>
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
        <Explain>
          Episode 120 (
          <Link href="/chronicle/120" className="miadi-press" style={{ color: PALETTE.accent, fontFamily: FONT_MONO, fontSize: 13, textDecoration: "none" }}>
            miadi-chronicle://120
          </Link>
          ) is the factory&apos;s film work: its media editor places parts of recordings on a timeline. Parts of this video the editor accepted or placed are listed here for it. Candidate cuts are a purpose list above, an &quot;edit-cut&quot; list; choosing among them on this page is not built yet.
        </Explain>
        {r.editing.cuts.length ? (
          <ul style={LIST}>
            {r.editing.cuts.map((c) => (
              <li key={`${c.start}-${c.end}`} style={LINE}>
                <span style={GLYPH_CELL}>
                  <CutGlyph state={c.state} />
                </span>
                <SeekButton at={c.start} end={c.end} />
                <span style={WORDS}>{c.purpose}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p style={BODY}>No part of this video is chosen yet.</p>
        )}
      </section>
      </LandingProvider>
    </RegistryShell>
  )
}
