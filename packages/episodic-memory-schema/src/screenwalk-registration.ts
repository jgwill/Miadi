/**
 * The REGISTRATION of a screenwalk: what an agent proposes for an uploaded screenwalk (its safe title, title
 * and description), what a person decides about it, and what the video is known to hold, so an agent can work
 * on its parts.
 *
 * A screenwalk is uploaded with only `screenwalk-<stamp>` as its title. The "Blue" responsibility (Iggy, in
 * the brief of 2026-11-20 for seat t8-screenwalk-registration-2611200830) takes it from that upload to
 * distributed media and factory follow-through, in six steps (`BLUE_STEPS`). Registration is the first act of
 * that work: the video is recorded with a proposal flagged for a person's review.
 *
 * A person approves the proposal, approves it with changes (the changes are recorded), or rejects it. A
 * rejection closes the round and opens the next one: the agent proposes again, as a new round of the same
 * registration, and every earlier round stays. A person who wants changes may record themselves, audio or
 * video, and the recording is kept with the registration (`testimonies`).
 *
 * The knowledge part holds what a model needs to become aware of the video and to work on its aspects:
 * transcript parts, segments with their timeframes, aspects with the timeframes that treat them, sources,
 * questions and the prompts the video was questioned with. Each item carries whether a person checked it
 * against a transcript (`verification`). What a model said about a video it watched without a transcript is
 * `unverified`.
 *
 * Two parts are extension points, declared so later steps add to the record instead of beside it: `stages`
 * (the six steps of the Blue responsibility, each with its state and its references) and `editing` (cuts
 * chosen from the segments, for the media editor's timeline, Episode 120's film work).
 *
 * File: `captures/screenwalk-<id>/registration.json` in the episode vessel, beside `screenwalk.json`. The
 * vessel's `captures/` is outside the room, so a visitor never reads a proposal under review or a person's
 * recording. Recordings: `captures/screenwalk-<id>/testimony/`.
 *
 * Version 2 (Guillaume's ruling of 2026-11-21: screenwalk work is non-linear) keeps every placement. An item may carry
 * several timeframes (`placements`), each with the question set whose answer gave it; a topic that different answers
 * place at different times keeps all of them (`topics`); a video may hold several complete segmentations
 * (`segmentations`); and `momentIndex` shows the items that share one timeframe. Around the lists, a registration
 * holds what concerns the whole record (`notices`), its typed links to other records (`relations`, with `subject`
 * apart from the keeper episode), names as heard with the likely name (`names`), which question sets ran and how
 * far they reach (`coverage`, each prompt's `state`), what a list or a segment repeats (`duplicate_of`, `same_as`),
 * who a segment belongs to and what it leaves open (`owner`, `left_open`), whether it awaits a routing decision
 * (`routingState`), and what is asked again of the questioning (`resupply`). A version 1 file reads as version 2
 * with those parts empty; `migrateRegistration` fills them once, by a plan, and records it in `schema_history`.
 *
 * Pure: no fs, no fetch, no clock and no random source. The caller passes `at` and ids. Self-contained (no
 * relative import), so a host can read this file from source. Ref: jgwill/Miadi#1016.
 */

export const SCREENWALK_REGISTRATION_SCHEMA = "miadi.screenwalk-registration/2"
/** The first version, read as version 2 with its new parts empty. */
export const SCREENWALK_REGISTRATION_SCHEMA_V1 = "miadi.screenwalk-registration/1"
export const SCREENWALK_REGISTRATION_FILE = "registration.json"
export const SCREENWALK_TESTIMONY_FOLDER = "testimony"

/** The same id rule as `screenwalk.ts`: six to ten digits, then optional `-word` parts, lower case. */
const ID = /^[0-9]{6,10}(?:-[0-9a-z]+)*$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SAFE_TITLE = /^screenwalk-[0-9]{6,10}-[A-Za-z0-9-]+$/

export const REGISTRATION_STATUSES = ["proposed", "needs_review", "approved", "approved_with_changes", "rejected"] as const
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number]

export const REGISTRATION_STATUS_LABEL: Record<RegistrationStatus, string> = {
  proposed: "Proposed",
  needs_review: "Needs human review",
  approved: "Approved",
  approved_with_changes: "Approved with changes",
  rejected: "Rejected, waiting for a new proposal",
}

export const REGISTRATION_DECISIONS = ["approve", "approve_with_changes", "reject"] as const
export type RegistrationDecisionKind = (typeof REGISTRATION_DECISIONS)[number]

export const ROUND_STATES = ["open", "approved", "approved_with_changes", "rejected"] as const
export type RoundState = (typeof ROUND_STATES)[number]

export const VERIFICATION_STATES = ["unverified", "verified"] as const
export type Verification = (typeof VERIFICATION_STATES)[number]

/** The six steps of the Blue responsibility, as the brief of 2026-11-20 names them. */
export const BLUE_STEPS = [
  { step: 1, key: "safe_title", label: "Safe title" },
  { step: 2, key: "description", label: "Description, built by questioning the video with different prompt types" },
  { step: 3, key: "implementation", label: "Factory implementation sessions where the video names work" },
  { step: 4, key: "reports", label: "Reports to whoever we are accountable to" },
  { step: 5, key: "research", label: "Research questions and follow-ups extracted" },
  { step: 6, key: "routing", label: "What cannot be followed up today, routed into a goal, a new goal or a subgoal" },
] as const
export type BlueStepKey = (typeof BLUE_STEPS)[number]["key"]

export const STAGE_STATES = ["not_started", "in_progress", "done", "held"] as const
export type StageState = (typeof STAGE_STATES)[number]

/** The credits of the Blue responsibility, as the brief names them. */
export const BLUE_CREDITS = ["Screenwalk Logger", "Archive Researcher", "Production Coordinator"] as const

/** Who acted: a person on the wheel, or an agent (its name, and its session or seat when known). */
export interface RegistrationActor {
  kind: "person" | "agent"
  name: string
  /** The person's wheel id, `node:…`. */
  id?: string
  /** The agent's session id. */
  session?: string
  /** The agent's seat, `miadi-tmux://<account>@<host>:<session>`. */
  seat?: string
}

/** The names a round proposes. Each part is optional: a round may propose only the description. */
export interface NamesProposal {
  safe_title?: string
  /** What a viewer reads on YouTube: 100 characters at most. */
  title?: string
  description?: string
  /**
   * The creative title as written, any length, when it is not the YouTube title (Guillaume's brief and the factory's
   * feedback of 2026-11-26). Kept with the names; not one of the three a person decides on.
   */
  creative_title?: string
}

export const NAME_FIELDS = ["safe_title", "title", "description"] as const
export type NameField = (typeof NAME_FIELDS)[number]

export interface ProposalRound {
  round: number
  at: string
  by: RegistrationActor
  proposal: NamesProposal
  /** Why this round exists: the first proposal, or what the rejection of the previous round asked. */
  basis?: string
  /** False while the agent is still working on it; a person reviews a round once it is submitted. */
  submitted: boolean
  state: RoundState
}

export interface RegistrationDecision {
  /** A uuid the caller mints. */
  id: string
  at: string
  round: number
  by: RegistrationActor
  decision: RegistrationDecisionKind
  /** For approve_with_changes: each field the person changed, with its new value. */
  changes?: NamesProposal
  /** The person's words: why, or what to change. */
  note?: string
  /** The recordings the person made for this decision, by id. */
  testimonies?: string[]
}

export interface Testimony {
  /** A uuid the caller mints. */
  id: string
  at: string
  by: RegistrationActor
  round: number
  kind: "audio" | "video"
  /** Path relative to the episode vessel: `captures/screenwalk-<id>/testimony/<file>`. */
  file: string
  mime: string
  bytes: number
  sha256: string
  seconds?: number
  /** What the person said, when a transcript was made, and how. */
  transcript?: { text: string; by: string; at: string }
}

/** A stretch of the video, `m:ss` or `h:mm:ss` at each end. */
export interface TimeRange {
  start: string
  end: string
}

/** Who stated an item of knowledge: the model that watched the video, a transcript, a person. */
export interface Provenance {
  verification: Verification
  /** e.g. `gemini (prompt miadi/screenwalk/question/segments)`, or a person's name. */
  by?: string
  /** For a verified item: who verified it against what, and when. */
  verified?: { by: string; at: string; against: string }
}

export interface Segment extends TimeRange, Provenance {
  label: string
  /** Other timeframes given for it, each by the answer that gave it. */
  placements?: Placement[]
}

export interface Aspect extends Provenance {
  aspect: string
  ranges: TimeRange[]
}

export interface SourceCited extends Provenance {
  citation: string
  /** Where in the video it is named, when known. */
  at?: string
  placements?: Placement[]
}

export interface QuestionCarried extends Provenance {
  text: string
  at?: string
  placements?: Placement[]
}

/** Anything else read from the video, as a plain line with its provenance. */
export interface Observation extends Provenance {
  kind: string
  text: string
  at?: string
  placements?: Placement[]
}

/**
 * One timeframe an answer gave for something. Its `set` is the question set whose answer gave it (`Set D`, `Set F
 * Q1`, `naming pass`), so two answers that place one topic at two times are both kept. `start` and `end` are absent
 * when the answer gave a time this video cannot have; `as_given` then keeps the answer's words (`118:29–120:42`).
 */
export interface Placement {
  start?: string
  end?: string
  /** The time as the answer wrote it, when it differs from start–end. */
  as_given?: string
  set: string
  /** The item of this registration it was read from: `follow-ups/fu-8`, `observations/3`, `segments/7`. */
  ref?: string
  note?: string
}

/** A topic that answers place at one or several timeframes. Every placement is kept; none is chosen over the others. */
export interface Topic {
  /** Unique in the registration: lowercase letters, digits, hyphens. */
  id: string
  label: string
  placements: Placement[]
  note?: string
  by: string
  at: string
}

/** A complete segmentation of the video beside the registration's own `segments`, given by another question set or run. */
export interface Segmentation {
  id: string
  label: string
  set: string
  by: string
  at: string
  note?: string
  segments: Segment[]
}

export interface TranscriptPart extends TimeRange, Provenance {
  text: string
}

/**
 * What came of asking one question set. `answered`; `failed` (no answer); `re-asked` (answered after a failed
 * attempt, `attempts` says how many); `truncated` (the answer stops mid-way); `repeats` (the answer repeats another
 * answer, `note` says which); `not-asked`.
 */
export const PROMPT_STATES = ["answered", "failed", "re-asked", "truncated", "repeats", "not-asked"] as const
export type PromptState = (typeof PROMPT_STATES)[number]

/** One prompt the video was questioned with: its type, its address in prompt management, and the run. */
export interface PromptUse {
  /** The prompt type, the last part of its name: `segments`, `sources`, `indigenous-values`, … */
  type: string
  /** `miadi-prompt:ceremony/miadi/screenwalk/question/<type>@<version>`, or the question in words when no prompt holds it yet. */
  address?: string
  /** What the prompt asks, in one line. */
  asks: string
  /** How the question reached the model in this run. `described`: the run's words were not kept, only what was asked. */
  text_used: "verbatim" | "described"
  /** The run that used it: who, which model, which proposal round. */
  ran?: { by?: string; model?: string; at?: string; round?: number }
  /** The question set's name in the run, as placements name it: `Set A`, `Set F Q1`. */
  set?: string
  /** What came of it. Absent: not recorded. */
  state?: PromptState
  attempts?: number
  /** The stretch its answer reaches, when it stops before the end of the video. */
  covers?: TimeRange
  note?: string
}

export interface RegistrationTranscript {
  state: "absent" | "acquiring" | "stored"
  /** Where the text comes from: YouTube captions, a model's transcription, typed by a person. */
  source?: string
  /** The whole text, a file in the screenwalk's folder: `captures/screenwalk-<id>/transcript-<stamp>.txt`. */
  file?: string
  /** Who stored it, and when. */
  by?: string
  at?: string
  parts: TranscriptPart[]
}

export interface RegistrationKnowledge {
  transcript: RegistrationTranscript
  segments: Segment[]
  aspects: Aspect[]
  sources: SourceCited[]
  questions: QuestionCarried[]
  prompts: PromptUse[]
  /** Anything else read from the video, as plain lines, each with its provenance. */
  observations?: Observation[]
  /** Other complete segmentations of the video, beside `segments`. */
  segmentations?: Segmentation[]
}

export interface RegistrationStage {
  step: number
  key: BlueStepKey
  state: StageState
  note?: string
  /** What the step produced or touched: addresses (`owner/repo#n`, `miadi-chronicle://n`, `miadi-prompt:…`). */
  refs?: string[]
}

/** A part of the video chosen for the editor's timeline. Proposed here, placed by a person in the editor. */
export interface EditingCut extends TimeRange {
  /** The segment it comes from, by its label. */
  segment?: string
  purpose: string
  state: "proposed" | "accepted" | "placed" | "dropped"
}

export interface RegistrationEditing {
  cuts: EditingCut[]
  /** Where the cuts are placed, once an editing workspace exists (Episode 120, film room). */
  timeline?: { episode?: string; workspace?: string; project?: string }
}

/**
 * A purpose a video is questioned for (Guillaume, 2026-11-20): one video is cut differently for different purposes,
 * so each purpose gets its own list of timeframes. `follow-up`: work to set as a follow-up or delegate to an agent;
 * `talking-circle`: a topic to open in a talking circle; `review-reference`: a passage a future review or future work
 * cites; `edit-cut`: a part for the editor's timeline; `unfinished`: a stretch where the speaker talks at length and
 * starts preparing something without finishing it; `stated-purpose`: a purpose the speaker states in his own words, the
 * thing purpose-anchored questioning captures (version 2); `other`: a purpose the list names in its label.
 */
export const PURPOSE_KINDS = ["follow-up", "talking-circle", "review-reference", "edit-cut", "unfinished", "stated-purpose", "other"] as const
export type PurposeKind = (typeof PURPOSE_KINDS)[number]

export const PURPOSE_LABEL: Record<PurposeKind, string> = {
  "follow-up": "Follow-up to set or delegate",
  "talking-circle": "Topic for a talking circle",
  "review-reference": "Reference for a future review or future work",
  "edit-cut": "Cut for the editor",
  unfinished: "Started and not finished",
  "stated-purpose": "The speaker's own stated purpose",
  other: "Other purpose",
}

/** The factory's three domains (Creative, Ceremonial, Engineering), as the tracing projects name them. */
export const PURPOSE_DOMAINS = ["creative", "ceremony", "eng"] as const
export type PurposeDomain = (typeof PURPOSE_DOMAINS)[number]

/** Where a segment was sent: delegated to an agent, opened in a circle, set as a follow-up, cited by a review or other work. */
export const ROUTE_KINDS = ["delegated", "circle", "follow-up", "review", "work"] as const
export type RouteKind = (typeof ROUTE_KINDS)[number]

export interface SegmentRoute {
  kind: RouteKind
  /** The address of what took it: a run request, a session, `miadi-ceremony://…`, `owner/repo#n`, `miadi-review://…`. */
  ref: string
  by: string
  at: string
  note?: string
}

/** One stretch of the video for one purpose. Its `id` is stable inside its list, so it can be addressed and sent on its own. */
export interface PurposeSegment extends TimeRange, Provenance {
  id: string
  label: string
  /** What happens in it, in more words than the label: what was started, what was asked, what is owed. */
  note?: string
  /** The speaker starts something here and does not finish it. */
  unfinished?: boolean
  /** Who it belongs to, as the answer or a person names them; `ref` is their address when known. */
  owner?: { name: string; by?: string; ref?: string }
  /** For something started and not finished: what is left open. */
  left_open?: string
  /** The item this one repeats, by its ref (`review-references/rr-1`, `segments/0`). */
  same_as?: string
  /** A person or agent decided not to route it now. Routing it later supersedes the hold. */
  hold?: { by: string; at: string; note?: string }
  /** Other timeframes given for it, each by the answer that gave it. */
  placements?: Placement[]
  routes: SegmentRoute[]
}

/** Where a purpose segment stands in routing: sent somewhere, held on purpose, or awaiting a decision. */
export type RoutingState = "routed" | "held" | "awaiting"

/** One purpose's list of timeframes, tagged with the domain or perspective it fits, and the question that produced it. */
export interface PurposeList {
  /** Unique in the registration: `follow-ups`, `circle-topics`, … */
  id: string
  purpose: PurposeKind
  label: string
  domain?: PurposeDomain
  /** Whose eyes the list is cut with, in words: "Guillaume's follow-up owed to Jerry", "the Story circle". */
  perspective?: string
  /** The question that produced it: its address in prompt management, or what it asked in words. */
  question?: { address?: string; asks: string }
  /** What a reader must know before using the list: a caution about how it was produced, its limits. */
  note?: string
  /**
   * The answer repeats another: `of` is a list id, or `segments` for the registration's segments. `identical`: the
   * purpose was not answered at all; `partial`: some items repeat (each marked `same_as`), the others are its own.
   */
  duplicate_of?: { of: string; extent: "identical" | "partial"; by: string; at: string; note?: string }
  by: string
  at: string
  segments: PurposeSegment[]
}

export interface RegistrationVideo {
  url: string
  /** The title the video was uploaded with. */
  uploaded_title: string
  duration?: string
  published_at?: string
  channel?: string
  /** Marks the platform shows on the video, e.g. `made-with-ai`. */
  badges?: string[]
  /** The description on the video at registration; null when it had none. */
  uploaded_description?: string | null
  /** Captions the platform has: none, automatic, or provided. */
  captions?: "none" | "automatic" | "provided"
}

/**
 * What concerns the whole record, shown above its lists: a correction to how the record was framed, a caution over a
 * whole list (`list` names it), the state of a round, the scope the speaker set, or a limit of the questioning.
 */
export const NOTICE_KINDS = ["correction", "caution", "round", "scope", "coverage"] as const
export type NoticeKind = (typeof NOTICE_KINDS)[number]

export interface RegistrationNotice {
  id: string
  kind: NoticeKind
  text: string
  by: string
  at: string
  /** A purpose list's id when the notice concerns that list; absent for the whole record. */
  list?: string
  withdrawn?: { by: string; at: string; note?: string }
}

/**
 * A typed link from this registration to another record. `reviews`: this walk reviews another walk; `continues`:
 * it continues another walk's shoot; `correlates`: an external record that points at the same work (a Perplexity
 * handle); `subject`: an episode, issue or work the walk is about, apart from the episode that keeps it.
 */
export const RELATION_KINDS = ["reviews", "continues", "correlates", "subject"] as const
export type RelationKind = (typeof RELATION_KINDS)[number]
export const RELATION_WORDS: Record<RelationKind, { out: string; in: string }> = {
  reviews: { out: "reviews", in: "reviewed by" },
  continues: { out: "continues the shoot of", in: "continued by" },
  correlates: { out: "correlates with", in: "correlates with" },
  subject: { out: "is about", in: "is the subject of" },
}

export interface RegistrationRelation {
  id: string
  kind: RelationKind
  /** An address: `miadi-screenwalk:<id>`, `miadi-chronicle://<n>`, `owner/repo#n`, or the record's own handle. */
  target: string
  label?: string
  note?: string
  by: string
  at: string
}

/**
 * A name as the questioning heard it, with the name it most likely is. `unconfirmed` until a person says: `confirmed`
 * (the likely name is right), `corrected` (another name is right) or `as-heard` (the name heard is right).
 */
export const NAME_STATES = ["unconfirmed", "confirmed", "corrected", "as-heard"] as const
export type NameState = (typeof NAME_STATES)[number]

export interface HeardName {
  id: string
  heard: string
  likely?: string
  /** Who read the likely name: Iggy's sheet, an agent, a person. */
  likely_by?: string
  /** Where it is heard: item refs (`follow-ups/fu-3`), or the parts it runs through. */
  where?: string[]
  note?: string
  by: string
  at: string
  state: NameState
  /** The name a person settled, with who and when. */
  confirmed?: { by: string; at: string; name: string }
}

/**
 * How far the questioning reaches. `thin`: the full question pack was not asked (a naming pass only); `partial`: the
 * pack was asked and some answers failed, stop before the end or repeat another; `complete`: every set answered,
 * across the whole video.
 */
export const COVERAGE_LEVELS = ["thin", "partial", "complete"] as const
export type CoverageLevel = (typeof COVERAGE_LEVELS)[number]
export const COVERAGE_LABEL: Record<CoverageLevel, string> = {
  thin: "Thin: the full question pack was not asked",
  partial: "Partial: some answers failed, stop early or repeat another",
  complete: "Complete: every question set answered, across the whole video",
}

export interface RegistrationCoverage {
  level: CoverageLevel
  note?: string
  by: string
  at: string
}

/** Structured data asked again of the questioning: what to ask, which sets, what it concerns, and whether it came. */
export interface ResupplyRequest {
  id: string
  ask: string
  sets?: string[]
  /** What it concerns: topic ids, item refs, list ids. */
  refs?: string[]
  /** Who is asked: Iggy, by default. */
  from?: string
  by: string
  at: string
  supplied?: { by: string; at: string; note?: string }
}

export interface ScreenwalkRegistration {
  schema: typeof SCREENWALK_REGISTRATION_SCHEMA
  /** The screenwalk id, as in `screenwalk.json`. */
  screenwalk: string
  /** `miadi-screenwalk:<id>`. */
  reference: string
  /** The episode folder that holds it. */
  episode: string
  /** Raised by one on every change; a writer names the revision it read. */
  revision: number
  /** Derived from the rounds; kept in the file so a reader without this module sees it. */
  status: RegistrationStatus
  registered: { at: string; by: RegistrationActor }
  video: RegistrationVideo
  responsibility: { name: "blue"; credits: string[] }
  stages: RegistrationStage[]
  rounds: ProposalRound[]
  decisions: RegistrationDecision[]
  testimonies: Testimony[]
  knowledge: RegistrationKnowledge
  /** The video cut for several purposes: one list of timeframes per purpose. */
  purposes: PurposeList[]
  /** What concerns the whole record, above its lists. */
  notices: RegistrationNotice[]
  relations: RegistrationRelation[]
  names: HeardName[]
  topics: Topic[]
  coverage?: RegistrationCoverage
  resupply: ResupplyRequest[]
  /** Each change of schema version, by whom and with what plan. */
  schema_history?: { from: string; to: string; at: string; by: string; note?: string }[]
  /** Each amendment through the entry door: who, when, why, and the parts it replaced. */
  amendments?: RegistrationAmendment[]
  /** A test record: shown as one, and the only kind the entry door removes. */
  test?: true
  editing: RegistrationEditing
  /** Later steps keep their parts here, under their own key, until the schema names them. */
  extensions?: Record<string, unknown>
}

/** One field of an entry the door refuses: where it is (`purposes[2].segments[0].start`) and what is wrong with it. */
export interface EntryProblem {
  path: string
  problem: string
}

export class RegistrationError extends Error {
  constructor(
    readonly code: "invalid" | "conflict" | "not_open" | "no_round",
    message: string,
    /** For a refused entry: every failing field, by its path. */
    readonly problems?: EntryProblem[],
  ) {
    super(message)
    this.name = "RegistrationError"
  }
}

// ── small readers ────────────────────────────────────────────────────────────────────────────────

function text(value: unknown, max = 20000): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined
}
function obj(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined
}
function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}
function oneOf<T extends string>(values: readonly T[], value: unknown, fallback: T): T {
  return (values as readonly string[]).includes(value as string) ? (value as T) : fallback
}

export function isRegistrationStatus(value: unknown): value is RegistrationStatus {
  return (REGISTRATION_STATUSES as readonly string[]).includes(value as string)
}
export function isRegistrationDecision(value: unknown): value is RegistrationDecisionKind {
  return (REGISTRATION_DECISIONS as readonly string[]).includes(value as string)
}
export function isRegistrationId(value: unknown): value is string {
  return typeof value === "string" && ID.test(value)
}

/** `m:ss` or `h:mm:ss` as seconds; null for anything else. */
export function clockSeconds(value: string): number | null {
  const m = /^(?:(\d+):)?([0-5]?\d):([0-5]\d)$/.exec(value.trim())
  if (!m) return null
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])
}

/** A range whose ends read as clocks and whose end is not before its start. */
export function isTimeRange(value: unknown): value is TimeRange {
  const r = obj(value)
  const start = r && text(r.start)
  const end = r && text(r.end)
  if (!start || !end) return false
  const a = clockSeconds(start)
  const b = clockSeconds(end)
  return a !== null && b !== null && b >= a
}

/** Problems with a safe title, in words; empty when it follows `screenwalk-<stamp>-<words>`. */
export function safeTitleProblems(value: string, screenwalk?: string): string[] {
  if (!SAFE_TITLE.test(value)) return ["A safe title is screenwalk-<stamp>-<words>, in ASCII letters, digits and hyphens, with something after the stamp."]
  const stamp = screenwalk ? /^([0-9]{6,10})/.exec(screenwalk)?.[1] : undefined
  if (stamp && !value.startsWith(`screenwalk-${stamp}-`)) return [`A safe title starts with the screenwalk's stamp: screenwalk-${stamp}-…`]
  return []
}

/** YouTube's limit on a video's title. The field that becomes the YouTube title is the safe title. */
export const YOUTUBE_TITLE_MAX = 100

/**
 * Problems with a proposal, in words: empty when it can be reviewed. The title is what a viewer reads on YouTube, so it
 * is 100 characters at most. A longer creative title goes in `creative_title`, kept as written; `proposalNotes` says
 * so as information (the factory's feedback of 2026-11-26).
 */
export function proposalProblems(proposal: NamesProposal, screenwalk?: string): string[] {
  const problems: string[] = []
  if (!NAME_FIELDS.some((f) => text(proposal[f]))) problems.push("A proposal names at least one of: safe title, title, description.")
  if (proposal.safe_title) problems.push(...safeTitleProblems(proposal.safe_title, screenwalk))
  if (proposal.title && proposal.title.length > YOUTUBE_TITLE_MAX) problems.push(`A YouTube title is ${YOUTUBE_TITLE_MAX} characters at most; this one has ${proposal.title.length}. A longer creative title goes in creative_title, kept as written.`)
  if (proposal.description && proposal.description.length > 5000) problems.push(`A YouTube description is 5000 characters at most; this one has ${proposal.description.length}.`)
  return problems
}

/** What a check says about a proposal without refusing it: a creative title longer than a YouTube title, kept as written. */
export function proposalNotes(proposal: NamesProposal): string[] {
  const notes: string[] = []
  if (proposal.creative_title && proposal.creative_title.length > YOUTUBE_TITLE_MAX) {
    notes.push(`The creative title has ${proposal.creative_title.length} characters, more than a YouTube title's ${YOUTUBE_TITLE_MAX}. It is kept as written in creative_title; YouTube reads the title${proposal.title ? ` (${proposal.title.length} characters)` : ""}.`)
  }
  return notes
}

function toNames(raw: unknown): NamesProposal {
  const r = obj(raw) ?? {}
  const out: NamesProposal = {}
  for (const f of NAME_FIELDS) {
    const v = text(r[f], f === "description" ? 5000 : 300)
    if (v) out[f] = v
  }
  const creative = text(r.creative_title, 2000)
  if (creative) out.creative_title = creative
  return out
}

function toActor(raw: unknown): RegistrationActor | null {
  const r = obj(raw)
  const name = r && text(r.name, 200)
  if (!r || !name) return null
  const actor: RegistrationActor = { kind: r.kind === "agent" ? "agent" : "person", name }
  for (const k of ["id", "session", "seat"] as const) {
    const v = text(r[k], 300)
    if (v) actor[k] = v
  }
  return actor
}

function toProvenance(r: Record<string, unknown>): Provenance {
  const p: Provenance = { verification: oneOf(VERIFICATION_STATES, r.verification, "unverified") }
  const by = text(r.by, 300)
  if (by) p.by = by
  const v = obj(r.verified)
  if (p.verification === "verified" && v && text(v.by) && text(v.at) && text(v.against)) p.verified = { by: text(v.by)!, at: text(v.at)!, against: text(v.against)! }
  return p
}

function toRange(raw: unknown): TimeRange | null {
  return isTimeRange(raw) ? { start: text((raw as TimeRange).start)!, end: text((raw as TimeRange).end)! } : null
}

/** A placement: a playable range, or the answer's words when its time cannot be one, always with its set. */
export function toPlacement(raw: unknown): Placement | null {
  const o = obj(raw)
  const set = o && text(o.set, 120)
  if (!o || !set) return null
  const range = toRange(o)
  const asGiven = text(o.as_given, 200)
  if (!range && !asGiven) return null
  const p: Placement = { ...(range ?? {}), set }
  if (asGiven) p.as_given = asGiven
  const ref = text(o.ref, 160)
  if (ref) p.ref = ref
  const note = text(o.note, 1000)
  if (note) p.note = note
  return p
}

function toPlacements(raw: unknown): Placement[] {
  return list(raw).map(toPlacement).filter((x): x is Placement => x !== null)
}

/** Copies `placements` onto an item when there are any. */
function withPlacements<T extends object>(item: T, raw: Record<string, unknown>): T & { placements?: Placement[] } {
  const placements = toPlacements(raw.placements)
  return placements.length ? { ...item, placements } : item
}

function toSegments(raw: unknown): Segment[] {
  const segments: Segment[] = []
  for (const s of list(raw)) {
    const o = obj(s)
    const range = toRange(o)
    const label = o && text(o.label, 500)
    if (o && range && label) segments.push(withPlacements({ ...range, label, ...toProvenance(o) }, o))
  }
  return segments
}

function toKnowledge(raw: unknown): RegistrationKnowledge {
  const r = obj(raw) ?? {}
  const t = obj(r.transcript) ?? {}
  const parts: TranscriptPart[] = []
  for (const p of list(t.parts)) {
    const o = obj(p)
    const range = toRange(o)
    const words = o && text(o.text)
    if (o && range && words) parts.push({ ...range, text: words, ...toProvenance(o) })
  }
  const segments = toSegments(r.segments)
  const aspects: Aspect[] = []
  for (const a of list(r.aspects)) {
    const o = obj(a)
    const aspect = o && text(o.aspect, 500)
    if (!o || !aspect) continue
    aspects.push({ aspect, ranges: list(o.ranges).map(toRange).filter((x): x is TimeRange => x !== null), ...toProvenance(o) })
  }
  const sources: SourceCited[] = []
  for (const s of list(r.sources)) {
    const o = obj(s)
    const citation = o && text(o.citation, 1000)
    if (!o || !citation) continue
    const at = text(o.at, 20)
    sources.push(withPlacements({ citation, ...(at ? { at } : {}), ...toProvenance(o) }, o))
  }
  const questions: QuestionCarried[] = []
  for (const q of list(r.questions)) {
    const o = obj(q)
    const words = o && text(o.text, 1000)
    if (!o || !words) continue
    const at = text(o.at, 20)
    questions.push(withPlacements({ text: words, ...(at ? { at } : {}), ...toProvenance(o) }, o))
  }
  const prompts: PromptUse[] = []
  for (const p of list(r.prompts)) {
    const o = obj(p)
    const type = o && text(o.type, 80)
    const asks = o && text(o.asks, 1000)
    if (!o || !type || !asks) continue
    const use: PromptUse = { type, asks, text_used: o.text_used === "verbatim" ? "verbatim" : "described" }
    const address = text(o.address, 300)
    if (address) use.address = address
    const ran = obj(o.ran)
    if (ran) {
      const r2: NonNullable<PromptUse["ran"]> = {}
      for (const k of ["by", "model", "at"] as const) {
        const v = text(ran[k], 200)
        if (v) r2[k] = v
      }
      if (typeof ran.round === "number" && Number.isSafeInteger(ran.round)) r2.round = ran.round
      use.ran = r2
    }
    const set = text(o.set, 120)
    if (set) use.set = set
    if ((PROMPT_STATES as readonly string[]).includes(o.state as string)) use.state = o.state as PromptState
    if (typeof o.attempts === "number" && Number.isSafeInteger(o.attempts) && o.attempts >= 1) use.attempts = o.attempts
    const covers = toRange(o.covers)
    if (covers) use.covers = covers
    const pnote = text(o.note, 2000)
    if (pnote) use.note = pnote
    prompts.push(use)
  }
  const observations: Observation[] = []
  for (const x of list(r.observations)) {
    const o = obj(x)
    const kind = o && text(o.kind, 80)
    const words = o && text(o.text, 2000)
    if (!o || !kind || !words) continue
    const at = text(o.at, 20)
    observations.push(withPlacements({ kind, text: words, ...(at ? { at } : {}), ...toProvenance(o) }, o))
  }
  const segmentations: Segmentation[] = []
  for (const x of list(r.segmentations)) {
    const seg = toSegmentation(x)
    if (seg && !segmentations.some((g) => g.id === seg.id)) segmentations.push(seg)
  }
  const transcript: RegistrationTranscript = { state: oneOf(["absent", "acquiring", "stored"] as const, t.state, parts.length ? "stored" : "absent"), parts }
  for (const k of ["source", "file", "by", "at"] as const) {
    const v = text(t[k], 500)
    if (v) transcript[k] = v
  }
  const knowledge: RegistrationKnowledge = {
    transcript,
    segments,
    aspects,
    sources,
    questions,
    prompts,
  }
  if (observations.length) knowledge.observations = observations
  if (segmentations.length) knowledge.segmentations = segmentations
  return knowledge
}

function toSegmentation(raw: unknown): Segmentation | null {
  const o = obj(raw)
  const id = o && text(o.id, 61)
  const label = o && text(o.label, 300)
  const set = o && text(o.set, 120)
  const by = o && text(o.by, 200)
  const at = o && text(o.at, 40)
  if (!o || !id || !SLUG.test(id) || !label || !set || !by || !at) return null
  const segments = toSegments(o.segments)
  if (!segments.length) return null
  const g: Segmentation = { id, label, set, by, at, segments }
  const note = text(o.note, 2000)
  if (note) g.note = note
  return g
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,60}$/
/** The knowledge parts an item ref may name (`segments/3`); a purpose list may not take one of these as its id. */
export const KNOWLEDGE_PARTS = ["segments", "aspects", "sources", "questions", "observations", "segmentations"] as const

function toRoute(raw: unknown): SegmentRoute | null {
  const o = obj(raw)
  const ref = o && text(o.ref, 300)
  const by = o && text(o.by, 200)
  const at = o && text(o.at, 40)
  if (!o || !ref || !by || !at || !(ROUTE_KINDS as readonly string[]).includes(o.kind as string)) return null
  const note = text(o.note, 1000)
  return { kind: o.kind as RouteKind, ref, by, at, ...(note ? { note } : {}) }
}

function toPurposeSegment(raw: unknown): PurposeSegment | null {
  const o = obj(raw)
  const range = toRange(o)
  const id = o && text(o.id, 61)
  const label = o && text(o.label, 500)
  if (!o || !range || !id || !SLUG.test(id) || !label) return null
  const seg: PurposeSegment = { id, ...range, label, ...toProvenance(o), routes: list(o.routes).map(toRoute).filter((x): x is SegmentRoute => x !== null) }
  const note = text(o.note, 2000)
  if (note) seg.note = note
  if (o.unfinished === true) seg.unfinished = true
  const owner = obj(o.owner)
  const ownerName = owner && text(owner.name, 300)
  if (owner && ownerName) {
    seg.owner = { name: ownerName }
    const ob = text(owner.by, 200)
    if (ob) seg.owner.by = ob
    const or = text(owner.ref, 300)
    if (or) seg.owner.ref = or
  }
  const leftOpen = text(o.left_open, 2000)
  if (leftOpen) seg.left_open = leftOpen
  const sameAs = text(o.same_as, 160)
  if (sameAs) seg.same_as = sameAs
  const hold = obj(o.hold)
  if (hold && text(hold.by, 200) && text(hold.at, 40)) seg.hold = { by: text(hold.by, 200)!, at: text(hold.at, 40)!, ...(text(hold.note, 1000) ? { note: text(hold.note, 1000) } : {}) }
  const placements = toPlacements(o.placements)
  if (placements.length) seg.placements = placements
  return seg
}

function toPurposes(raw: unknown): PurposeList[] {
  const out: PurposeList[] = []
  for (const x of list(raw)) {
    const o = obj(x)
    const id = o && text(o.id, 61)
    const label = o && text(o.label, 200)
    const by = o && text(o.by, 200)
    const at = o && text(o.at, 40)
    if (!o || !id || !SLUG.test(id) || (KNOWLEDGE_PARTS as readonly string[]).includes(id) || !label || !by || !at || out.some((l) => l.id === id)) continue
    const purposeList: PurposeList = { id, purpose: oneOf(PURPOSE_KINDS, o.purpose, "other"), label, by, at, segments: [] }
    if ((PURPOSE_DOMAINS as readonly string[]).includes(o.domain as string)) purposeList.domain = o.domain as PurposeDomain
    const perspective = text(o.perspective, 300)
    if (perspective) purposeList.perspective = perspective
    const listNote = text(o.note, 4000)
    if (listNote) purposeList.note = listNote
    const q = obj(o.question)
    const asks = q && text(q.asks, 1000)
    if (q && asks) purposeList.question = { asks, ...(text(q.address, 300) ? { address: text(q.address, 300) } : {}) }
    const dup = obj(o.duplicate_of)
    if (dup && text(dup.of, 61) && text(dup.by, 200) && text(dup.at, 40)) {
      purposeList.duplicate_of = { of: text(dup.of, 61)!, extent: dup.extent === "identical" ? "identical" : "partial", by: text(dup.by, 200)!, at: text(dup.at, 40)! }
      const dn = text(dup.note, 1000)
      if (dn) purposeList.duplicate_of.note = dn
    }
    for (const s of list(o.segments)) {
      const seg = toPurposeSegment(s)
      if (seg && !purposeList.segments.some((x) => x.id === seg.id)) purposeList.segments.push(seg)
    }
    out.push(purposeList)
  }
  return out
}

function emptyStages(): RegistrationStage[] {
  return BLUE_STEPS.map((s) => ({ step: s.step, key: s.key, state: "not_started" as StageState }))
}

function toStages(raw: unknown): RegistrationStage[] {
  const given = new Map<string, Record<string, unknown>>()
  for (const s of list(raw)) {
    const o = obj(s)
    if (o && typeof o.key === "string") given.set(o.key, o)
  }
  return BLUE_STEPS.map((s) => {
    const o = given.get(s.key)
    const stage: RegistrationStage = { step: s.step, key: s.key, state: oneOf(STAGE_STATES, o?.state, "not_started") }
    const note = o && text(o.note, 2000)
    if (note) stage.note = note
    const refs = o ? list(o.refs).map((x) => text(x, 300)).filter((x): x is string => !!x) : []
    if (refs.length) stage.refs = refs
    return stage
  })
}

function toEditing(raw: unknown): RegistrationEditing {
  const r = obj(raw) ?? {}
  const cuts: EditingCut[] = []
  for (const c of list(r.cuts)) {
    const o = obj(c)
    const range = toRange(o)
    const purpose = o && text(o.purpose, 500)
    if (!o || !range || !purpose) continue
    const segment = text(o.segment, 500)
    cuts.push({ ...range, purpose, state: oneOf(["proposed", "accepted", "placed", "dropped"] as const, o.state, "proposed"), ...(segment ? { segment } : {}) })
  }
  const editing: RegistrationEditing = { cuts }
  const tl = obj(r.timeline)
  if (tl) {
    const timeline: NonNullable<RegistrationEditing["timeline"]> = {}
    for (const k of ["episode", "workspace", "project"] as const) {
      const v = text(tl[k], 300)
      if (v) timeline[k] = v
    }
    if (Object.keys(timeline).length) editing.timeline = timeline
  }
  return editing
}

function toNotice(raw: unknown): RegistrationNotice | null {
  const o = obj(raw)
  const id = o && text(o.id, 61)
  const words = o && text(o.text, 4000)
  const by = o && text(o.by, 200)
  const at = o && text(o.at, 40)
  if (!o || !id || !SLUG.test(id) || !words || !by || !at || !(NOTICE_KINDS as readonly string[]).includes(o.kind as string)) return null
  const n: RegistrationNotice = { id, kind: o.kind as NoticeKind, text: words, by, at }
  const forList = text(o.list, 61)
  if (forList) n.list = forList
  const w = obj(o.withdrawn)
  if (w && text(w.by, 200) && text(w.at, 40)) n.withdrawn = { by: text(w.by, 200)!, at: text(w.at, 40)!, ...(text(w.note, 1000) ? { note: text(w.note, 1000) } : {}) }
  return n
}

function toRelation(raw: unknown): RegistrationRelation | null {
  const o = obj(raw)
  const id = o && text(o.id, 61)
  const target = o && text(o.target, 300)
  const by = o && text(o.by, 200)
  const at = o && text(o.at, 40)
  if (!o || !id || !SLUG.test(id) || !target || !by || !at || !(RELATION_KINDS as readonly string[]).includes(o.kind as string)) return null
  const r: RegistrationRelation = { id, kind: o.kind as RelationKind, target, by, at }
  const label = text(o.label, 300)
  if (label) r.label = label
  const note = text(o.note, 1000)
  if (note) r.note = note
  return r
}

function toHeardName(raw: unknown): HeardName | null {
  const o = obj(raw)
  const id = o && text(o.id, 61)
  const heard = o && text(o.heard, 200)
  const by = o && text(o.by, 200)
  const at = o && text(o.at, 40)
  if (!o || !id || !SLUG.test(id) || !heard || !by || !at) return null
  const n: HeardName = { id, heard, by, at, state: oneOf(NAME_STATES, o.state, "unconfirmed") }
  const likely = text(o.likely, 200)
  if (likely) n.likely = likely
  const likelyBy = text(o.likely_by, 200)
  if (likelyBy) n.likely_by = likelyBy
  const where = list(o.where).map((w) => text(w, 160)).filter((w): w is string => !!w)
  if (where.length) n.where = where
  const note = text(o.note, 1000)
  if (note) n.note = note
  const c = obj(o.confirmed)
  if (n.state !== "unconfirmed" && c && text(c.by, 200) && text(c.at, 40) && text(c.name, 200)) n.confirmed = { by: text(c.by, 200)!, at: text(c.at, 40)!, name: text(c.name, 200)! }
  else n.state = "unconfirmed"
  return n
}

function toTopic(raw: unknown): Topic | null {
  const o = obj(raw)
  const id = o && text(o.id, 61)
  const label = o && text(o.label, 300)
  const by = o && text(o.by, 200)
  const at = o && text(o.at, 40)
  if (!o || !id || !SLUG.test(id) || !label || !by || !at) return null
  const t: Topic = { id, label, placements: toPlacements(o.placements), by, at }
  const note = text(o.note, 2000)
  if (note) t.note = note
  return t
}

function toResupply(raw: unknown): ResupplyRequest | null {
  const o = obj(raw)
  const id = o && text(o.id, 61)
  const ask = o && text(o.ask, 2000)
  const by = o && text(o.by, 200)
  const at = o && text(o.at, 40)
  if (!o || !id || !SLUG.test(id) || !ask || !by || !at) return null
  const q: ResupplyRequest = { id, ask, by, at }
  const sets = list(o.sets).map((x) => text(x, 120)).filter((x): x is string => !!x)
  if (sets.length) q.sets = sets
  const refs = list(o.refs).map((x) => text(x, 160)).filter((x): x is string => !!x)
  if (refs.length) q.refs = refs
  const from = text(o.from, 200)
  if (from) q.from = from
  const sp = obj(o.supplied)
  if (sp && text(sp.by, 200) && text(sp.at, 40)) q.supplied = { by: text(sp.by, 200)!, at: text(sp.at, 40)!, ...(text(sp.note, 1000) ? { note: text(sp.note, 1000) } : {}) }
  return q
}

function toCoverage(raw: unknown): RegistrationCoverage | undefined {
  const o = obj(raw)
  const by = o && text(o.by, 200)
  const at = o && text(o.at, 40)
  if (!o || !by || !at || !(COVERAGE_LEVELS as readonly string[]).includes(o.level as string)) return undefined
  const c: RegistrationCoverage = { level: o.level as CoverageLevel, by, at }
  const note = text(o.note, 2000)
  if (note) c.note = note
  return c
}

/** Items of one kind with unique ids, in order; a repeated id keeps the first. */
function unique<T extends { id: string }>(raw: unknown, read: (x: unknown) => T | null): T[] {
  const out: T[] = []
  for (const x of list(raw)) {
    const item = read(x)
    if (item && !out.some((y) => y.id === item.id)) out.push(item)
  }
  return out
}

/** The status the rounds give: the latest round's state, or proposed / needs review while it is open. */
export function registrationStatus(rounds: readonly ProposalRound[]): RegistrationStatus {
  const last = rounds[rounds.length - 1]
  if (!last) return "proposed"
  if (last.state === "open") return last.submitted ? "needs_review" : "proposed"
  return last.state
}

/**
 * Tolerant reader for a `registration.json`, version 1 or 2; it always returns version 2 (a version 1 file has its
 * new parts empty). Null when it names no screenwalk, no episode, no video URL or no registering actor. Unknown parts
 * are dropped; `extensions` is kept as it is.
 */
export function toScreenwalkRegistration(raw: unknown): ScreenwalkRegistration | null {
  const r = obj(raw)
  if (!r) return null
  const id = text(r.screenwalk, 80)?.toLowerCase()
  const episode = text(r.episode, 300)
  const video = obj(r.video)
  const url = video && text(video.url, 500)
  const registered = obj(r.registered)
  const by = registered && toActor(registered.by)
  const at = registered && text(registered.at, 40)
  if (!id || !isRegistrationId(id) || !episode || !video || !url || !by || !at) return null

  const rounds: ProposalRound[] = []
  for (const x of list(r.rounds)) {
    const o = obj(x)
    const actor = o && toActor(o.by)
    const when = o && text(o.at, 40)
    if (!o || !actor || !when || typeof o.round !== "number") continue
    const round: ProposalRound = { round: o.round, at: when, by: actor, proposal: toNames(o.proposal), submitted: o.submitted === true, state: oneOf(ROUND_STATES, o.state, "open") }
    const basis = text(o.basis, 4000)
    if (basis) round.basis = basis
    rounds.push(round)
  }
  rounds.sort((a, b) => a.round - b.round)

  const decisions: RegistrationDecision[] = []
  for (const x of list(r.decisions)) {
    const o = obj(x)
    const actor = o && toActor(o.by)
    const when = o && text(o.at, 40)
    const did = o && text(o.id, 80)
    if (!o || !actor || !when || !did || typeof o.round !== "number" || !isRegistrationDecision(o.decision)) continue
    const d: RegistrationDecision = { id: did, at: when, round: o.round, by: actor, decision: o.decision }
    const changes = toNames(o.changes)
    if (Object.keys(changes).length) d.changes = changes
    const note = text(o.note, 20000)
    if (note) d.note = note
    const ts = list(o.testimonies).map((t) => text(t, 80)).filter((t): t is string => !!t)
    if (ts.length) d.testimonies = ts
    decisions.push(d)
  }

  const testimonies: Testimony[] = []
  for (const x of list(r.testimonies)) {
    const o = obj(x)
    const actor = o && toActor(o.by)
    const tid = o && text(o.id, 80)
    const file = o && text(o.file, 500)
    const when = o && text(o.at, 40)
    const mime = o && text(o.mime, 100)
    const sha = o && text(o.sha256, 80)
    if (!o || !actor || !tid || !file || !when || !mime || !sha || typeof o.bytes !== "number" || typeof o.round !== "number") continue
    const t: Testimony = { id: tid, at: when, by: actor, round: o.round, kind: o.kind === "video" ? "video" : "audio", file, mime, bytes: o.bytes, sha256: sha }
    if (typeof o.seconds === "number" && o.seconds >= 0) t.seconds = o.seconds
    const tr = obj(o.transcript)
    if (tr && text(tr.text) && text(tr.by) && text(tr.at)) t.transcript = { text: text(tr.text)!, by: text(tr.by)!, at: text(tr.at)! }
    testimonies.push(t)
  }

  const v: RegistrationVideo = { url, uploaded_title: text(video.uploaded_title, 300) ?? `screenwalk-${id}` }
  for (const k of ["duration", "published_at", "channel"] as const) {
    const val = text(video[k], 200)
    if (val) v[k] = val
  }
  const badges = list(video.badges).map((b) => text(b, 80)).filter((b): b is string => !!b)
  if (badges.length) v.badges = badges
  if (video.uploaded_description === null) v.uploaded_description = null
  else if (text(video.uploaded_description)) v.uploaded_description = text(video.uploaded_description, 5000)
  if (video.captions !== undefined) v.captions = oneOf(["none", "automatic", "provided"] as const, video.captions, "none")

  const responsibility = obj(r.responsibility)
  const credits = responsibility ? list(responsibility.credits).map((c) => text(c, 120)).filter((c): c is string => !!c) : []
  const record: ScreenwalkRegistration = {
    schema: SCREENWALK_REGISTRATION_SCHEMA,
    screenwalk: id,
    reference: `miadi-screenwalk:${id}`,
    episode,
    revision: typeof r.revision === "number" && Number.isSafeInteger(r.revision) && r.revision >= 1 ? r.revision : 1,
    status: registrationStatus(rounds),
    registered: { at, by },
    video: v,
    responsibility: { name: "blue", credits: credits.length ? credits : [...BLUE_CREDITS] },
    stages: toStages(r.stages),
    rounds,
    decisions,
    testimonies,
    knowledge: toKnowledge(r.knowledge),
    purposes: toPurposes(r.purposes),
    notices: unique(r.notices, toNotice),
    relations: unique(r.relations, toRelation),
    names: unique(r.names, toHeardName),
    topics: unique(r.topics, toTopic),
    resupply: unique(r.resupply, toResupply),
    editing: toEditing(r.editing),
  }
  const coverage = toCoverage(r.coverage)
  if (coverage) record.coverage = coverage
  const history = list(r.schema_history)
    .map((x) => obj(x))
    .filter((x): x is Record<string, unknown> => !!x && !!text(x.from) && !!text(x.to) && !!text(x.at) && !!text(x.by))
    .map((x) => ({ from: text(x.from, 80)!, to: text(x.to, 80)!, at: text(x.at, 40)!, by: text(x.by, 200)!, ...(text(x.note, 4000) ? { note: text(x.note, 4000) } : {}) }))
  if (history.length) record.schema_history = history
  const amendments = list(r.amendments)
    .map((x) => obj(x))
    .filter((x): x is Record<string, unknown> => !!x && !!text(x.at) && !!text(x.by) && !!text(x.note))
    .map((x) => ({ at: text(x.at, 40)!, by: text(x.by, 200)!, note: text(x.note, 4000)!, revision: typeof x.revision === "number" ? x.revision : 0, parts: list(x.parts).map((p) => text(p, 40)).filter((p): p is string => !!p) }))
  if (amendments.length) record.amendments = amendments
  if (r.test === true) record.test = true
  const ext = obj(r.extensions)
  if (ext && Object.keys(ext).length) record.extensions = ext
  return record
}

// ── acts ─────────────────────────────────────────────────────────────────────────────────────────

export interface RegisterInput {
  screenwalk: string
  episode: string
  at: string
  by: RegistrationActor
  /** Who wrote the first proposal, when it is not the one registering (an agent's run registered by another seat). */
  proposedBy?: RegistrationActor
  video: RegistrationVideo
  proposal: NamesProposal
  /** True when the proposal is ready for a person's review. Default true: registration flags it for review. */
  submit?: boolean
  basis?: string
  knowledge?: Partial<RegistrationKnowledge>
  purposes?: PurposeList[]
  stages?: Partial<Record<BlueStepKey, { state: StageState; note?: string; refs?: string[] }>>
  editing?: RegistrationEditing
}

/** A new registration with its first round. Throws `RegistrationError` when the input cannot be registered. */
export function registerScreenwalk(input: RegisterInput): ScreenwalkRegistration {
  const id = input.screenwalk.trim().toLowerCase()
  if (!isRegistrationId(id)) throw new RegistrationError("invalid", `"${input.screenwalk}" is not a screenwalk id (yymmddHHMM, then optional -parts).`)
  const problems = proposalProblems(input.proposal, id)
  if (problems.length) throw new RegistrationError("invalid", problems.join(" "))
  const raw = {
    schema: SCREENWALK_REGISTRATION_SCHEMA,
    screenwalk: id,
    episode: input.episode,
    revision: 1,
    registered: { at: input.at, by: input.by },
    video: input.video,
    responsibility: { name: "blue", credits: [...BLUE_CREDITS] },
    stages: BLUE_STEPS.map((s) => ({ key: s.key, ...(input.stages?.[s.key] ?? { state: "not_started" }) })),
    rounds: [{ round: 1, at: input.at, by: input.proposedBy ?? input.by, proposal: input.proposal, submitted: input.submit !== false, state: "open", ...(input.basis ? { basis: input.basis } : {}) }],
    decisions: [],
    testimonies: [],
    knowledge: input.knowledge ?? {},
    purposes: input.purposes ?? [],
    editing: input.editing ?? { cuts: [] },
  }
  const record = toScreenwalkRegistration(raw)
  if (!record) throw new RegistrationError("invalid", "The registration needs an episode, the video's URL and who registers it.")
  return record
}

function guard(record: ScreenwalkRegistration, expectedRevision: number | undefined): void {
  if (expectedRevision !== undefined && expectedRevision !== record.revision) {
    throw new RegistrationError("conflict", `The registration changed since it was read: revision ${record.revision}, not ${expectedRevision}. Read it again.`)
  }
}

function next(record: ScreenwalkRegistration, change: Partial<ScreenwalkRegistration>): ScreenwalkRegistration {
  const rounds = change.rounds ?? record.rounds
  return { ...record, ...change, revision: record.revision + 1, status: registrationStatus(rounds) }
}

/** The open round, or null. */
export function openRound(record: ScreenwalkRegistration): ProposalRound | null {
  const last = record.rounds[record.rounds.length - 1]
  return last && last.state === "open" ? last : null
}

export interface DecideInput {
  id: string
  at: string
  by: RegistrationActor
  decision: RegistrationDecisionKind
  /** The round the person read. Default: the open one. */
  round?: number
  changes?: NamesProposal
  note?: string
  testimonies?: string[]
  expectedRevision?: number
}

/**
 * A person's decision on the open round. Approve closes it as approved. Approve with changes needs at least one
 * changed field, and records each change. Reject needs words or a recording saying what to change, closes the
 * round as rejected and leaves the registration waiting for a new proposal (`proposeAgain`).
 */
export function decideRegistration(record: ScreenwalkRegistration, input: DecideInput): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  if (input.by.kind !== "person") throw new RegistrationError("invalid", "A decision on a registration is a person's.")
  const open = openRound(record)
  if (!open) throw new RegistrationError("not_open", "No proposal waits for a decision: the last round is already decided.")
  if (input.round !== undefined && input.round !== open.round) throw new RegistrationError("conflict", `Round ${input.round} is not the open one; round ${open.round} is.`)
  if (!open.submitted) throw new RegistrationError("not_open", "This proposal is still being written; it is decided once it is submitted for review.")
  const known = new Set(record.testimonies.map((t) => t.id))
  const testimonies = (input.testimonies ?? []).filter((t) => known.has(t))
  if ((input.testimonies ?? []).length !== testimonies.length) throw new RegistrationError("invalid", "A recording named with the decision is not kept with this registration.")
  const note = text(input.note, 20000)

  const decision: RegistrationDecision = { id: input.id, at: input.at, round: open.round, by: input.by, decision: input.decision }
  if (input.decision === "approve_with_changes") {
    const proposed = open.proposal
    const changes: NamesProposal = {}
    const given = toNames(input.changes)
    for (const f of NAME_FIELDS) if (given[f] !== undefined && given[f] !== proposed[f]) changes[f] = given[f]
    if (!Object.keys(changes).length) throw new RegistrationError("invalid", "Approving with changes needs at least one changed field. Approve it as it is otherwise.")
    const problems = proposalProblems({ ...proposed, ...changes }, record.screenwalk)
    if (problems.length) throw new RegistrationError("invalid", problems.join(" "))
    decision.changes = changes
  }
  if (input.decision === "reject" && !note && !testimonies.length) {
    throw new RegistrationError("invalid", "Say what to change, in words or in a recording, so the next proposal can answer it.")
  }
  if (note) decision.note = note
  if (testimonies.length) decision.testimonies = testimonies

  const state: RoundState = input.decision === "approve" ? "approved" : input.decision === "approve_with_changes" ? "approved_with_changes" : "rejected"
  const rounds = record.rounds.map((r) => (r.round === open.round ? { ...r, state } : r))
  const stages = record.stages.map((s) =>
    (s.key === "safe_title" || s.key === "description") && state !== "rejected" ? { ...s, state: "done" as StageState } : s,
  )
  return next(record, { rounds, decisions: [...record.decisions, decision], stages })
}

export interface ProposeInput {
  at: string
  by: RegistrationActor
  proposal: NamesProposal
  /** What this round answers: the rejection's words, or why it revises an approved one. */
  basis?: string
  submit?: boolean
  expectedRevision?: number
}

/**
 * A new round on the same registration: after a rejection (the re-proposal loop), or to revise names already
 * approved. Refused while a round is open: the open one is decided first, or revised in place (`reviseOpenRound`).
 */
export function proposeAgain(record: ScreenwalkRegistration, input: ProposeInput): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  if (openRound(record)) throw new RegistrationError("conflict", "A proposal is already open. Decide it, or revise it in place, before proposing again.")
  const proposal = toNames(input.proposal)
  const problems = proposalProblems(proposal, record.screenwalk)
  if (problems.length) throw new RegistrationError("invalid", problems.join(" "))
  const last = record.rounds[record.rounds.length - 1]
  const basis = text(input.basis, 4000) ?? (last?.state === "rejected" ? `Answers the rejection of round ${last.round}.` : undefined)
  const round: ProposalRound = { round: (last?.round ?? 0) + 1, at: input.at, by: input.by, proposal, submitted: input.submit !== false, state: "open", ...(basis ? { basis } : {}) }
  return next(record, { rounds: [...record.rounds, round] })
}

/** Change the open round before anyone decided it, or submit it for review. Its round number stays. */
export function reviseOpenRound(record: ScreenwalkRegistration, input: { proposal?: NamesProposal; submit?: boolean; expectedRevision?: number }): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  const open = openRound(record)
  if (!open) throw new RegistrationError("not_open", "No round is open.")
  const proposal = input.proposal ? toNames(input.proposal) : open.proposal
  const problems = proposalProblems(proposal, record.screenwalk)
  if (problems.length) throw new RegistrationError("invalid", problems.join(" "))
  const rounds = record.rounds.map((r) => (r.round === open.round ? { ...r, proposal, submitted: input.submit ?? r.submitted } : r))
  return next(record, { rounds })
}

/** Keep a recording with the registration. The caller stored the bytes and measured them. */
export function addTestimony(record: ScreenwalkRegistration, testimony: Testimony, expectedRevision?: number): ScreenwalkRegistration {
  guard(record, expectedRevision)
  if (testimony.by.kind !== "person") throw new RegistrationError("invalid", "A recording is a person's testimony.")
  if (!UUID.test(testimony.id)) throw new RegistrationError("invalid", "A recording's id is a uuid.")
  if (!testimony.file.startsWith(`captures/screenwalk-${record.screenwalk}/${SCREENWALK_TESTIMONY_FOLDER}/`)) {
    throw new RegistrationError("invalid", "A recording is kept in the screenwalk's testimony folder.")
  }
  if (record.testimonies.some((t) => t.id === testimony.id)) throw new RegistrationError("conflict", "That recording is already kept.")
  return next(record, { testimonies: [...record.testimonies, testimony] })
}

/** Record a transcript a person stored in the screenwalk's folder. A later one replaces the earlier as the current text; the file of the earlier stays. */
export function storeTranscript(
  record: ScreenwalkRegistration,
  input: { file: string; source: string; by: string; at: string; expectedRevision?: number },
): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  if (!input.file.startsWith(`captures/screenwalk-${record.screenwalk}/transcript-`)) throw new RegistrationError("invalid", "A transcript is kept in the screenwalk's folder as transcript-<stamp>.txt.")
  const source = text(input.source, 300)
  if (!source) throw new RegistrationError("invalid", "Say where the transcript comes from: YouTube captions, a model's transcription, typed by a person.")
  const transcript: RegistrationTranscript = { ...record.knowledge.transcript, state: "stored", source, file: input.file, by: input.by, at: input.at }
  return next(record, { knowledge: { ...record.knowledge, transcript } })
}

/** True when the aspects are the segments word for word, with the same ranges: they say the same thing twice. */
export function aspectsRepeatSegments(record: Pick<ScreenwalkRegistration, "knowledge">): boolean {
  const { aspects, segments } = record.knowledge
  return (
    aspects.length > 0 &&
    aspects.length === segments.length &&
    aspects.every((a) => a.ranges.length === 1 && segments.some((s) => s.label === a.aspect && s.start === a.ranges[0].start && s.end === a.ranges[0].end))
  )
}

/** The moment a purpose segment names, as the screenwalk conversation spec proposes it (jgwill/Miadi#1066): `miadi-screenwalk:<id>@<start>-<end>`. */
export function segmentMoment(record: Pick<ScreenwalkRegistration, "screenwalk">, segment: TimeRange): string {
  return `miadi-screenwalk:${record.screenwalk}@${segment.start}-${segment.end}`
}

/** A purpose segment's place in the registration, stable across edits: `<list id>/<segment id>`. */
export function segmentRef(listId: string, segmentId: string): string {
  return `${listId}/${segmentId}`
}

/** Add one purpose's list of timeframes. A list's id is unique in the registration; adding it again is refused. */
export function addPurposeList(record: ScreenwalkRegistration, raw: unknown, expectedRevision?: number): ScreenwalkRegistration {
  guard(record, expectedRevision)
  const [parsed] = toPurposes([raw])
  if (!parsed) throw new RegistrationError("invalid", "A purpose list needs an id (lowercase letters, digits, hyphens), a purpose, a label, who made it and when, and segments with an id, a start, an end and a label.")
  if (record.purposes.some((l) => l.id === parsed.id)) throw new RegistrationError("conflict", `A purpose list "${parsed.id}" is already held; add segments to it instead.`)
  return next(record, { purposes: [...record.purposes, parsed] })
}

/** Add one segment to a purpose's list. */
export function addPurposeSegment(record: ScreenwalkRegistration, listId: string, raw: unknown, expectedRevision?: number): ScreenwalkRegistration {
  guard(record, expectedRevision)
  const target = record.purposes.find((l) => l.id === listId)
  if (!target) throw new RegistrationError("invalid", `No purpose list "${listId}".`)
  const seg = toPurposeSegment(raw)
  if (!seg) throw new RegistrationError("invalid", "A segment needs an id (lowercase letters, digits, hyphens), a start, an end and a label.")
  if (target.segments.some((x) => x.id === seg.id)) throw new RegistrationError("conflict", `Segment "${seg.id}" is already in "${listId}".`)
  return next(record, { purposes: record.purposes.map((l) => (l.id === listId ? { ...l, segments: [...l.segments, seg] } : l)) })
}

/** Record where a segment was sent: delegated, opened in a circle, set as a follow-up, cited by a review or other work. */
export function routePurposeSegment(
  record: ScreenwalkRegistration,
  input: { list: string; segment: string; route: SegmentRoute; expectedRevision?: number },
): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  const route = toRoute(input.route)
  if (!route) throw new RegistrationError("invalid", `A route has a kind (${ROUTE_KINDS.join(", ")}), the address of what took the segment, who and when.`)
  let found = false
  const purposes = record.purposes.map((l) =>
    l.id !== input.list
      ? l
      : {
          ...l,
          segments: l.segments.map((s) => {
            if (s.id !== input.segment) return s
            found = true
            return { ...s, routes: [...s.routes, route] }
          }),
        },
  )
  if (!found) throw new RegistrationError("invalid", `No segment ${segmentRef(input.list, input.segment)}.`)
  return next(record, { purposes })
}

/** Mark one purpose segment as checked by a person. */
export function verifyPurposeSegment(
  record: ScreenwalkRegistration,
  input: { list: string; segment: string; by: string; at: string; against: string; expectedRevision?: number },
): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  let found = false
  const purposes = record.purposes.map((l) =>
    l.id !== input.list
      ? l
      : {
          ...l,
          segments: l.segments.map((s) => {
            if (s.id !== input.segment) return s
            found = true
            return { ...s, verification: "verified" as Verification, verified: { by: input.by, at: input.at, against: input.against } }
          }),
        },
  )
  if (!found) throw new RegistrationError("invalid", `No segment ${segmentRef(input.list, input.segment)}.`)
  return next(record, { purposes })
}

/** Mark one item of knowledge as checked by a person against a transcript. */
export function verifyKnowledge(
  record: ScreenwalkRegistration,
  input: { part: "segments" | "aspects" | "sources" | "questions"; index: number; by: string; at: string; against: string; expectedRevision?: number },
): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  const items = record.knowledge[input.part] as Provenance[]
  if (!Number.isInteger(input.index) || input.index < 0 || input.index >= items.length) throw new RegistrationError("invalid", `No item ${input.index} in ${input.part}.`)
  const updated = items.map((item, i) => (i === input.index ? { ...item, verification: "verified" as Verification, verified: { by: input.by, at: input.at, against: input.against } } : item))
  return next(record, { knowledge: { ...record.knowledge, [input.part]: updated } })
}

// ── version 2 acts: placements, topics, notices, relations, names, coverage, duplicates, routing ─────────────────

/** What an item ref names: a knowledge item (`segments/3`, `sources/0`, `segmentations/<id>/2`) or a purpose segment (`<list>/<segment>`). */
export type ItemRef =
  | { part: "segments" | "aspects" | "sources" | "questions" | "observations"; index: number }
  | { part: "segmentations"; segmentation: string; index: number }
  | { part: "purpose"; list: string; segment: string }

export function parseItemRef(ref: string): ItemRef | null {
  const parts = ref.trim().split("/")
  if (parts[0] === "segmentations" && parts.length === 3 && /^\d+$/.test(parts[2])) return { part: "segmentations", segmentation: parts[1], index: Number(parts[2]) }
  if (parts.length !== 2) return null
  if (["segments", "aspects", "sources", "questions", "observations"].includes(parts[0])) {
    return /^\d+$/.test(parts[1]) ? { part: parts[0] as "segments", index: Number(parts[1]) } : null
  }
  return SLUG.test(parts[0]) && SLUG.test(parts[1]) ? { part: "purpose", list: parts[0], segment: parts[1] } : null
}

/** The item a ref names, with words for it, or null when the registration holds none. */
export function itemAt(record: ScreenwalkRegistration, ref: string): { ref: string; words: string; item: Provenance & { placements?: Placement[] } } | null {
  const r = parseItemRef(ref)
  if (!r) return null
  const k = record.knowledge
  if (r.part === "purpose") {
    const seg = record.purposes.find((l) => l.id === r.list)?.segments.find((x) => x.id === r.segment)
    return seg ? { ref, words: seg.label, item: seg } : null
  }
  if (r.part === "segmentations") {
    const seg = k.segmentations?.find((g) => g.id === r.segmentation)?.segments[r.index]
    return seg ? { ref, words: seg.label, item: seg } : null
  }
  const items = (r.part === "observations" ? k.observations ?? [] : k[r.part]) as unknown as (Provenance & Record<string, unknown>)[]
  const item = items[r.index]
  if (!item) return null
  const words = String(item.label ?? item.aspect ?? item.citation ?? item.text ?? "")
  return { ref, words, item: item as Provenance & { placements?: Placement[] } }
}

/** Replace the item a ref names with what `change` makes of it. Throws when the ref names nothing. */
function changeItem(record: ScreenwalkRegistration, ref: string, change: (item: Record<string, unknown>) => Record<string, unknown>): Partial<ScreenwalkRegistration> {
  const r = parseItemRef(ref)
  if (!r || !itemAt(record, ref)) throw new RegistrationError("invalid", `No item ${ref} in this registration.`)
  const k = record.knowledge
  if (r.part === "purpose") {
    return { purposes: record.purposes.map((l) => (l.id !== r.list ? l : { ...l, segments: l.segments.map((x) => (x.id === r.segment ? (change(x as never) as never) : x)) })) }
  }
  if (r.part === "segmentations") {
    return { knowledge: { ...k, segmentations: k.segmentations!.map((g) => (g.id !== r.segmentation ? g : { ...g, segments: g.segments.map((x, i) => (i === r.index ? (change(x as never) as never) : x)) })) } }
  }
  const key = r.part
  const items = (key === "observations" ? k.observations ?? [] : k[key]) as unknown[]
  return { knowledge: { ...k, [key]: items.map((x, i) => (i === r.index ? change(x as Record<string, unknown>) : x)) } }
}

function placementOrThrow(raw: unknown): Placement {
  const p = toPlacement(raw)
  if (!p) throw new RegistrationError("invalid", "A placement names its question set (`set`) and a start and end, or the answer's words for a time this video cannot have (`as_given`).")
  return p
}

/** Another timeframe for an item, given by the answer of one question set. The item's own timeframe stays. */
export function addPlacement(record: ScreenwalkRegistration, input: { ref: string; placement: unknown; expectedRevision?: number }): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  const placement = placementOrThrow(input.placement)
  return next(record, changeItem(record, input.ref, (item) => ({ ...item, placements: [...((item.placements as Placement[] | undefined) ?? []), placement] })))
}

function slugOrThrow(id: unknown, what: string): string {
  const v = text(id, 61)
  if (!v || !SLUG.test(v)) throw new RegistrationError("invalid", `${what} needs an id: lowercase letters, digits and hyphens.`)
  return v
}

/** A topic with every placement the answers gave it. Its id is unique in the registration. */
export function addTopic(record: ScreenwalkRegistration, raw: unknown, expectedRevision?: number): ScreenwalkRegistration {
  guard(record, expectedRevision)
  const topic = toTopic(raw)
  if (!topic || !topic.placements.length) throw new RegistrationError("invalid", "A topic needs an id, a label, who and when, and at least one placement with its question set.")
  if (record.topics.some((t) => t.id === topic.id)) throw new RegistrationError("conflict", `A topic "${topic.id}" is already held; add a placement to it instead.`)
  for (const p of topic.placements) if (p.ref && !itemAt(record, p.ref)) throw new RegistrationError("invalid", `Topic placement names ${p.ref}, which this registration does not hold.`)
  return next(record, { topics: [...record.topics, topic] })
}

/** One more placement for a topic. */
export function addTopicPlacement(record: ScreenwalkRegistration, input: { topic: string; placement: unknown; expectedRevision?: number }): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  if (!record.topics.some((t) => t.id === input.topic)) throw new RegistrationError("invalid", `No topic "${input.topic}".`)
  const placement = placementOrThrow(input.placement)
  if (placement.ref && !itemAt(record, placement.ref)) throw new RegistrationError("invalid", `The placement names ${placement.ref}, which this registration does not hold.`)
  return next(record, { topics: record.topics.map((t) => (t.id === input.topic ? { ...t, placements: [...t.placements, placement] } : t)) })
}

/** Another complete segmentation of the video, beside the registration's own segments. */
export function addSegmentation(record: ScreenwalkRegistration, raw: unknown, expectedRevision?: number): ScreenwalkRegistration {
  guard(record, expectedRevision)
  const seg = toSegmentation(raw)
  if (!seg) throw new RegistrationError("invalid", "A segmentation needs an id, a label, its question set, who and when, and segments with a start, an end and a label.")
  if (record.knowledge.segmentations?.some((g) => g.id === seg.id)) throw new RegistrationError("conflict", `A segmentation "${seg.id}" is already held.`)
  return next(record, { knowledge: { ...record.knowledge, segmentations: [...(record.knowledge.segmentations ?? []), seg] } })
}

/** A notice above the whole record, or above one list (`list`). */
export function addNotice(record: ScreenwalkRegistration, raw: unknown, expectedRevision?: number): ScreenwalkRegistration {
  guard(record, expectedRevision)
  const notice = toNotice(raw)
  if (!notice) throw new RegistrationError("invalid", `A notice needs an id, a kind (${NOTICE_KINDS.join(", ")}), its words, who and when.`)
  if (record.notices.some((n) => n.id === notice.id)) throw new RegistrationError("conflict", `A notice "${notice.id}" is already held.`)
  if (notice.list && !record.purposes.some((l) => l.id === notice.list)) throw new RegistrationError("invalid", `No purpose list "${notice.list}".`)
  return next(record, { notices: [...record.notices, notice] })
}

/** Withdraw a notice: it stays in the record, marked withdrawn, and leaves the area above the lists. */
export function withdrawNotice(record: ScreenwalkRegistration, input: { id: string; by: string; at: string; note?: string; expectedRevision?: number }): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  const n = record.notices.find((x) => x.id === input.id)
  if (!n) throw new RegistrationError("invalid", `No notice "${input.id}".`)
  if (n.withdrawn) throw new RegistrationError("conflict", `Notice "${input.id}" is already withdrawn.`)
  const note = text(input.note, 1000)
  return next(record, { notices: record.notices.map((x) => (x.id === input.id ? { ...x, withdrawn: { by: input.by, at: input.at, ...(note ? { note } : {}) } } : x)) })
}

/** A typed link to another record. One relation of a kind per target. */
export function addRelation(record: ScreenwalkRegistration, raw: unknown, expectedRevision?: number): ScreenwalkRegistration {
  guard(record, expectedRevision)
  const rel = toRelation(raw)
  if (!rel) throw new RegistrationError("invalid", `A relation needs an id, a kind (${RELATION_KINDS.join(", ")}), a target address, who and when.`)
  if (rel.target === record.reference) throw new RegistrationError("invalid", "A registration does not relate to itself.")
  if (record.relations.some((x) => x.id === rel.id || (x.kind === rel.kind && x.target === rel.target))) throw new RegistrationError("conflict", "That relation is already held.")
  return next(record, { relations: [...record.relations, rel] })
}

/** A name as heard, with its likely name when someone reads one. */
export function addHeardName(record: ScreenwalkRegistration, raw: unknown, expectedRevision?: number): ScreenwalkRegistration {
  guard(record, expectedRevision)
  const o = obj(raw)
  const name = toHeardName(o ? { ...o, state: "unconfirmed" } : raw)
  if (!name) throw new RegistrationError("invalid", "A name as heard needs an id, the name heard, who and when.")
  if (record.names.some((n) => n.id === name.id)) throw new RegistrationError("conflict", `A name "${name.id}" is already held.`)
  return next(record, { names: [...record.names, name] })
}

/** A person settles a name: the likely name is right, another name is, or the name as heard is. */
export function settleHeardName(
  record: ScreenwalkRegistration,
  input: { id: string; state: Exclude<NameState, "unconfirmed">; name?: string; by: RegistrationActor; at: string; expectedRevision?: number },
): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  if (input.by.kind !== "person") throw new RegistrationError("invalid", "Settling a name is a person's.")
  const n = record.names.find((x) => x.id === input.id)
  if (!n) throw new RegistrationError("invalid", `No name "${input.id}".`)
  const settled = input.state === "confirmed" ? n.likely : input.state === "as-heard" ? n.heard : text(input.name, 200)
  if (!settled) throw new RegistrationError("invalid", input.state === "confirmed" ? "This name has no likely name to confirm; correct it with the right name." : "Give the right name.")
  return next(record, { names: record.names.map((x) => (x.id === input.id ? { ...x, state: input.state, confirmed: { by: input.by.name, at: input.at, name: settled } } : x)) })
}

/** Mark a list as repeating another answer: wholly (`identical`) or in part, with the segments that repeat. */
export function markDuplicate(
  record: ScreenwalkRegistration,
  input: { list: string; of: string; extent: "identical" | "partial"; by: string; at: string; note?: string; same?: { segment: string; as: string }[]; expectedRevision?: number },
): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  const target = record.purposes.find((l) => l.id === input.list)
  if (!target) throw new RegistrationError("invalid", `No purpose list "${input.list}".`)
  if (input.of !== "segments" && (input.of === input.list || !record.purposes.some((l) => l.id === input.of))) throw new RegistrationError("invalid", `"${input.of}" is not another list of this registration, nor its segments.`)
  for (const s of input.same ?? []) {
    if (!target.segments.some((x) => x.id === s.segment)) throw new RegistrationError("invalid", `No segment ${segmentRef(input.list, s.segment)}.`)
    if (!itemAt(record, s.as)) throw new RegistrationError("invalid", `No item ${s.as} to be the same as.`)
  }
  const note = text(input.note, 1000)
  const same = new Map((input.same ?? []).map((s) => [s.segment, s.as]))
  const purposes = record.purposes.map((l) =>
    l.id !== input.list
      ? l
      : {
          ...l,
          duplicate_of: { of: input.of, extent: input.extent, by: input.by, at: input.at, ...(note ? { note } : {}) },
          segments: l.segments.map((x) => (same.has(x.id) ? { ...x, same_as: same.get(x.id)! } : x)),
        },
  )
  return next(record, { purposes })
}

/** Record what came of asking one question set: its state, attempts, the stretch it reaches. */
export function setPromptState(
  record: ScreenwalkRegistration,
  input: { type: string; state?: PromptState; set?: string; attempts?: number; covers?: TimeRange; note?: string; expectedRevision?: number },
): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  if (!record.knowledge.prompts.some((p) => p.type === input.type)) throw new RegistrationError("invalid", `No prompt of type "${input.type}" was recorded for this video.`)
  if (input.state && !(PROMPT_STATES as readonly string[]).includes(input.state)) throw new RegistrationError("invalid", `A prompt's state is one of ${PROMPT_STATES.join(", ")}.`)
  if (input.covers && !isTimeRange(input.covers)) throw new RegistrationError("invalid", "covers is a start and an end.")
  const prompts = record.knowledge.prompts.map((p) => {
    if (p.type !== input.type) return p
    const out: PromptUse = { ...p }
    if (input.state) out.state = input.state
    if (text(input.set, 120)) out.set = text(input.set, 120)
    if (input.attempts !== undefined && Number.isSafeInteger(input.attempts) && input.attempts >= 1) out.attempts = input.attempts
    if (input.covers) out.covers = { start: input.covers.start, end: input.covers.end }
    if (text(input.note, 2000)) out.note = text(input.note, 2000)
    return out
  })
  return next(record, { knowledge: { ...record.knowledge, prompts } })
}

/** How far the questioning reaches, as someone who read it judges. */
export function setCoverage(record: ScreenwalkRegistration, input: { level: CoverageLevel; note?: string; by: string; at: string; expectedRevision?: number }): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  const coverage = toCoverage(input)
  if (!coverage) throw new RegistrationError("invalid", `Coverage is ${COVERAGE_LEVELS.join(", ")}, with who and when.`)
  return next(record, { coverage })
}

/** Who a purpose segment belongs to, and what it leaves open. */
export function setSegmentFields(
  record: ScreenwalkRegistration,
  input: { list: string; segment: string; owner?: { name: string; by?: string; ref?: string }; left_open?: string; expectedRevision?: number },
): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  const ownerName = input.owner && text(input.owner.name, 300)
  const leftOpen = text(input.left_open, 2000)
  if (!ownerName && !leftOpen) throw new RegistrationError("invalid", "Give the owner's name, what is left open, or both.")
  return next(
    record,
    changeItem(record, segmentRef(input.list, input.segment), (item) => ({
      ...item,
      ...(ownerName ? { owner: { name: ownerName, ...(text(input.owner!.by, 200) ? { by: text(input.owner!.by, 200) } : {}), ...(text(input.owner!.ref, 300) ? { ref: text(input.owner!.ref, 300) } : {}) } } : {}),
      ...(leftOpen ? { left_open: leftOpen } : {}),
    })),
  )
}

/** Decide not to route a purpose segment now. It reads `held` until it is routed. */
export function holdPurposeSegment(record: ScreenwalkRegistration, input: { list: string; segment: string; by: string; at: string; note?: string; expectedRevision?: number }): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  const note = text(input.note, 1000)
  return next(record, changeItem(record, segmentRef(input.list, input.segment), (item) => ({ ...item, hold: { by: input.by, at: input.at, ...(note ? { note } : {}) } })))
}

/** Ask the questioning again for structured data. */
export function requestResupply(record: ScreenwalkRegistration, raw: unknown, expectedRevision?: number): ScreenwalkRegistration {
  guard(record, expectedRevision)
  const q = toResupply(raw)
  if (!q || q.supplied) throw new RegistrationError("invalid", "A re-supply request needs an id, what to ask, who and when.")
  if (record.resupply.some((x) => x.id === q.id)) throw new RegistrationError("conflict", `A re-supply request "${q.id}" is already held.`)
  return next(record, { resupply: [...record.resupply, q] })
}

/** Mark a re-supply request as supplied. */
export function markSupplied(record: ScreenwalkRegistration, input: { id: string; by: string; at: string; note?: string; expectedRevision?: number }): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  const q = record.resupply.find((x) => x.id === input.id)
  if (!q) throw new RegistrationError("invalid", `No re-supply request "${input.id}".`)
  if (q.supplied) throw new RegistrationError("conflict", `"${input.id}" is already supplied.`)
  const note = text(input.note, 1000)
  return next(record, { resupply: record.resupply.map((x) => (x.id === input.id ? { ...x, supplied: { by: input.by, at: input.at, ...(note ? { note } : {}) } } : x)) })
}

/**
 * The plan that carries a version 1 record into version 2. Every part is optional. `segments[].strip` removes exact
 * words from a segment's note once they are held as a field (an owner, what is left open, a second time); a word not
 * found refuses the whole plan. `drop_observations` removes observations moved to `notices`, by index.
 */
export interface MigrationPlan {
  note: string
  /** A notice with `from_list_note: true` and a `list` takes that list's note as its words, and the list's note moves into it. */
  notices?: unknown[]
  relations?: unknown[]
  names?: unknown[]
  topics?: unknown[]
  segmentations?: unknown[]
  resupply?: unknown[]
  coverage?: { level: CoverageLevel; note?: string }
  prompts?: { type: string; state?: PromptState; set?: string; attempts?: number; covers?: TimeRange; note?: string }[]
  placements?: { ref: string; placement: unknown }[]
  /** `from_list_note: true` makes the list's note the duplicate mark's words, moving it out of the note. */
  duplicates?: { list: string; of: string; extent: "identical" | "partial"; note?: string; from_list_note?: boolean; same?: { segment: string; as: string }[] }[]
  lists?: { list: string; purpose: PurposeKind }[]
  segments?: { list: string; segment: string; owner?: { name: string; by?: string }; left_open?: string; strip?: string[] }[]
  drop_observations?: number[]
}

/**
 * Carry a record into version 2 by a plan, as one change: one revision, one entry in `schema_history`. Refused once
 * the record was migrated. Each part goes through the act that adds it, so a plan cannot write what an act refuses.
 */
export function migrateRegistration(record: ScreenwalkRegistration, plan: MigrationPlan, input: { by: string; at: string; expectedRevision?: number }): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  if (record.schema_history?.some((h) => h.to === SCREENWALK_REGISTRATION_SCHEMA)) throw new RegistrationError("conflict", `Screenwalk ${record.screenwalk} is already migrated to ${SCREENWALK_REGISTRATION_SCHEMA}.`)
  const note = text(plan.note, 4000)
  if (!note) throw new RegistrationError("invalid", "A migration plan says what it does (`note`).")
  const { by, at } = input
  const stamp = (x: unknown) => ({ by, at, ...(obj(x) ?? {}) })
  let r = record
  // Segment fields first: they edit notes the other parts do not touch.
  for (const s of plan.segments ?? []) {
    const ref = segmentRef(s.list, s.segment)
    if (!itemAt(r, ref)) throw new RegistrationError("invalid", `The plan names ${ref}, which this registration does not hold.`)
    r = { ...r, ...changeItem(r, ref, (item) => {
      let words = typeof item.note === "string" ? item.note : ""
      for (const piece of s.strip ?? []) {
        if (!words.includes(piece)) throw new RegistrationError("invalid", `The plan strips "${piece.slice(0, 60)}" from ${ref}, whose note does not hold it.`)
        words = words.replace(piece, " ").replace(/\s{2,}/g, " ").trim()
      }
      const out: Record<string, unknown> = { ...item }
      if (words) out.note = words
      else delete out.note
      if (s.owner && text(s.owner.name, 300)) out.owner = { name: text(s.owner.name, 300), ...(text(s.owner.by, 200) ? { by: text(s.owner.by, 200) } : {}) }
      if (text(s.left_open, 2000)) out.left_open = text(s.left_open, 2000)
      return out
    }) }
  }
  for (const l of plan.lists ?? []) {
    if (!r.purposes.some((x) => x.id === l.list) || !(PURPOSE_KINDS as readonly string[]).includes(l.purpose)) throw new RegistrationError("invalid", `The plan gives list "${l.list}" the purpose "${l.purpose}".`)
    r = { ...r, purposes: r.purposes.map((x) => (x.id === l.list ? { ...x, purpose: l.purpose } : x)) }
  }
  const drop = new Set(plan.drop_observations ?? [])
  if (drop.size) {
    const obs = r.knowledge.observations ?? []
    for (const i of drop) if (!obs[i]) throw new RegistrationError("invalid", `The plan drops observation ${i}, which does not exist.`)
    // Placements and refs to observations are added after the drop, against the new indexes.
    r = { ...r, knowledge: { ...r.knowledge, observations: obs.filter((_, i) => !drop.has(i)) } }
  }
  for (const x of plan.segmentations ?? []) r = addSegmentation(r, stamp(x))
  for (const x of plan.placements ?? []) r = addPlacement(r, x)
  for (const x of plan.topics ?? []) r = addTopic(r, stamp(x))
  for (const x of plan.notices ?? []) {
    const o = obj(x) ?? {}
    if (o.from_list_note !== true) {
      r = addNotice(r, stamp(x))
      continue
    }
    // A caution over a whole list moves from the list's note into a notice that names the list, word for word.
    const source = r.purposes.find((l) => l.id === o.list)
    if (!source?.note) throw new RegistrationError("invalid", `The plan moves the note of list "${String(o.list)}" into a notice; that list has no note.`)
    r = addNotice(r, stamp({ ...o, text: source.note }))
    r = { ...r, purposes: r.purposes.map((l) => (l.id === source.id ? (({ note: _moved, ...rest }) => rest)(l) : l)) }
  }
  for (const x of plan.relations ?? []) r = addRelation(r, stamp(x))
  for (const x of plan.names ?? []) r = addHeardName(r, stamp(x))
  for (const x of plan.resupply ?? []) r = requestResupply(r, stamp(x))
  for (const x of plan.prompts ?? []) r = setPromptState(r, x)
  for (const x of plan.duplicates ?? []) {
    if (!x.from_list_note) {
      r = markDuplicate(r, { ...x, by, at })
      continue
    }
    // The list's note says it repeats another answer: it becomes the duplicate mark's words and leaves the note.
    const source = r.purposes.find((l) => l.id === x.list)
    if (!source?.note) throw new RegistrationError("invalid", `The plan moves the note of list "${x.list}" into its duplicate mark; that list has no note.`)
    r = markDuplicate(r, { ...x, note: source.note, by, at })
    r = { ...r, purposes: r.purposes.map((l) => (l.id === source.id ? (({ note: _moved, ...rest }) => rest)(l) : l)) }
  }
  if (plan.coverage) r = setCoverage(r, { ...plan.coverage, by, at })
  const history = [...(record.schema_history ?? []), { from: SCREENWALK_REGISTRATION_SCHEMA_V1, to: SCREENWALK_REGISTRATION_SCHEMA, at, by, note }]
  return { ...r, schema_history: history, revision: record.revision + 1, status: registrationStatus(r.rounds) }
}

// ── reading ──────────────────────────────────────────────────────────────────────────────────────

/** The names as a person approved them (with their changes applied), or null while none is approved. */
export function approvedNames(record: ScreenwalkRegistration): (NamesProposal & { round: number; decision: RegistrationDecision }) | null {
  for (let i = record.rounds.length - 1; i >= 0; i--) {
    const round = record.rounds[i]
    if (round.state !== "approved" && round.state !== "approved_with_changes") continue
    const decision = [...record.decisions].reverse().find((d) => d.round === round.round && d.decision !== "reject")
    if (!decision) continue
    return { ...round.proposal, ...(decision.changes ?? {}), round: round.round, decision }
  }
  return null
}

/** How much of the knowledge a person checked: per part, verified out of all. */
/** How many items a person has not checked yet: aspects that repeat the segments are counted once, as segments. */
export function uncheckedCount(record: ScreenwalkRegistration): number {
  const k = record.knowledge
  const items: Provenance[] = [...k.segments, ...(aspectsRepeatSegments(record) ? [] : k.aspects), ...k.sources, ...k.questions, ...record.purposes.flatMap((l) => l.segments)]
  return items.filter((i) => i.verification !== "verified").length
}

export function verificationSummary(record: ScreenwalkRegistration): Record<"segments" | "aspects" | "sources" | "questions", { verified: number; total: number }> {
  const count = (items: Provenance[]) => ({ verified: items.filter((i) => i.verification === "verified").length, total: items.length })
  const k = record.knowledge
  return { segments: count(k.segments), aspects: count(k.aspects), sources: count(k.sources), questions: count(k.questions) }
}

/** Where a purpose segment stands in routing. A route recorded makes it routed, whatever was held before. */
export function routingState(segment: Pick<PurposeSegment, "routes" | "hold">): RoutingState {
  return segment.routes.length ? "routed" : segment.hold ? "held" : "awaiting"
}

/** True when the list is an answer of its own: not marked as repeating another answer wholly. */
export function purposeAnswered(list: Pick<PurposeList, "duplicate_of">): boolean {
  return list.duplicate_of?.extent !== "identical"
}

/** The question set that produced a list, as its prompt names it (`Set B Q1`), or the list's label. */
export function listSet(record: Pick<ScreenwalkRegistration, "knowledge">, list: Pick<PurposeList, "id" | "label" | "question">): string {
  return record.knowledge.prompts.find((p) => p.type === list.id)?.set ?? list.question?.asks.split(":")[0]?.trim().slice(0, 60) ?? list.label
}

/** The set whose answer gave the registration's own segments. */
export function segmentsSet(record: Pick<ScreenwalkRegistration, "knowledge">): string {
  return record.knowledge.prompts.find((p) => p.type === "segments")?.set ?? "segments"
}

/** Every timeframe an item carries: its own, under the set that gave it, then the other placements. */
export function placementsOf(item: { start?: string; end?: string; at?: string; placements?: Placement[] }, set: string, ref?: string): Placement[] {
  const own: Placement[] = []
  if (item.start && item.end) own.push({ start: item.start, end: item.end, set, ...(ref ? { ref } : {}) })
  else if (item.at && clockSeconds(item.at) !== null) own.push({ start: item.at, end: item.at, set, ...(ref ? { ref } : {}) })
  return [...own, ...(item.placements ?? [])]
}

/** True when a placement's start lies past the end of the video. */
export function beyondVideo(video: Pick<RegistrationVideo, "duration">, placement: Pick<Placement, "start">): boolean {
  const length = video.duration ? clockSeconds(video.duration) : null
  const start = placement.start ? clockSeconds(placement.start) : null
  return length !== null && start !== null && start > length
}

/** The topics whose placements do not all share one timeframe: where answers disagree, every one kept. */
export function topicsPlacedApart(record: Pick<ScreenwalkRegistration, "topics">): Topic[] {
  return record.topics.filter((t) => new Set(t.placements.map((p) => (p.start ? `${clockSeconds(p.start)}-${clockSeconds(p.end ?? p.start)}` : p.as_given))).size > 1)
}

export interface MomentEntry {
  ref?: string
  words: string
  set: string
  /** What the entry is: a segment, a purpose list's item, a topic, a source, a question, a reading. */
  kind: "segment" | "purpose" | "topic" | "source" | "question" | "observation"
  /** For a purpose item: its list's label. */
  list?: string
}

export interface Moment {
  start: string
  end: string
  entries: MomentEntry[]
}

/**
 * Every timeframe the registration holds, one row per distinct timeframe, in the order of the video, with every item
 * that sits there. Many parts share one timeframe; one item may sit at several. A placement without a playable time
 * (an answer's impossible time) is left out; `topics` keeps it.
 */
export function momentIndex(record: ScreenwalkRegistration): Moment[] {
  const k = record.knowledge
  const rows = new Map<string, Moment & { a: number; b: number }>()
  const seen = new Set<string>()
  const put = (p: Placement, entry: MomentEntry) => {
    if (!p.start) return
    const a = clockSeconds(p.start)
    const b = clockSeconds(p.end ?? p.start)
    if (a === null || b === null) return
    const key = `${a}-${b}`
    const dedupe = `${key}|${entry.ref ?? entry.words}|${p.set}`
    if (seen.has(dedupe)) return
    seen.add(dedupe)
    const row = rows.get(key) ?? { start: p.start, end: p.end ?? p.start, entries: [], a, b }
    row.entries.push({ ...entry, set: p.set })
    rows.set(key, row)
  }
  const ownSet = segmentsSet(record)
  k.segments.forEach((s, i) => placementsOf(s, ownSet, `segments/${i}`).forEach((p) => put(p, { ref: `segments/${i}`, words: s.label, set: p.set, kind: "segment" })))
  for (const g of k.segmentations ?? []) g.segments.forEach((s, i) => placementsOf(s, g.set).forEach((p) => put(p, { ref: `segmentations/${g.id}/${i}`, words: s.label, set: p.set, kind: "segment" })))
  for (const l of record.purposes) {
    const set = listSet(record, l)
    for (const s of l.segments) placementsOf(s, set).forEach((p) => put(p, { ref: segmentRef(l.id, s.id), words: s.label, set: p.set, kind: "purpose", list: l.label }))
  }
  k.sources.forEach((s, i) => placementsOf(s, "sources").forEach((p) => put(p, { ref: `sources/${i}`, words: s.citation, set: p.set, kind: "source" })))
  k.questions.forEach((q, i) => placementsOf(q, "questions").forEach((p) => put(p, { ref: `questions/${i}`, words: q.text, set: p.set, kind: "question" })))
  ;(k.observations ?? []).forEach((o, i) => placementsOf(o, o.kind).forEach((p) => put(p, { ref: `observations/${i}`, words: o.text, set: p.set, kind: "observation" })))
  for (const t of record.topics) for (const p of t.placements) if (!p.ref) put(p, { words: t.label, set: p.set, kind: "topic" })
  return [...rows.values()].sort((x, y) => x.a - y.a || x.b - y.b).map(({ start, end, entries }) => ({ start, end, entries }))
}

/** The notices still standing, the whole record's first. */
export function standingNotices(record: Pick<ScreenwalkRegistration, "notices">): RegistrationNotice[] {
  return record.notices.filter((n) => !n.withdrawn).sort((a, b) => Number(!!a.list) - Number(!!b.list))
}

/** What a registration counts, each part apart: what a person checked, where routing stands, what is still asked. */
export function registrationCounts(record: ScreenwalkRegistration) {
  const k = record.knowledge
  const part = (items: Provenance[]) => ({ checked: items.filter((i) => i.verification === "verified").length, total: items.length })
  const routing = { awaiting: 0, routed: 0, held: 0, repeats: 0 }
  for (const l of record.purposes) {
    for (const s of l.segments) {
      if (!purposeAnswered(l) || s.same_as) routing.repeats++
      else routing[routingState(s)]++
    }
  }
  return {
    checked: {
      segments: part([...k.segments, ...(k.segmentations ?? []).flatMap((g) => g.segments)]),
      ...(aspectsRepeatSegments(record) ? {} : { aspects: part(k.aspects) }),
      sources: part(k.sources),
      questions: part(k.questions),
      purpose_items: part(record.purposes.flatMap((l) => l.segments)),
    },
    routing,
    names: { unsettled: record.names.filter((n) => n.state === "unconfirmed").length, total: record.names.length },
    resupply: { open: record.resupply.filter((q) => !q.supplied).length, total: record.resupply.length },
    notices: standingNotices(record).length,
    topics_placed_apart: topicsPlacedApart(record).length,
  }
}

/** True when a name, heard or likely or settled, matches the words (case and accents ignored). */
export function nameMatches(name: Pick<HeardName, "heard" | "likely" | "confirmed">, words: string): boolean {
  const fold = (v: string) => v.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
  const q = fold(words.trim())
  return !!q && [name.heard, name.likely, name.confirmed?.name].some((v) => v && fold(v).includes(q))
}

const placementWords = (p: Placement) => `${p.start ? (p.end && p.end !== p.start ? `${p.start}–${p.end}` : p.start) : `“${p.as_given}” (no playable time)`}${p.as_given && p.start ? ` (given as “${p.as_given}”)` : ""} by ${p.set}${p.ref ? ` [${p.ref}]` : ""}${p.note ? `: ${p.note}` : ""}`

const mark = (p: Provenance) => (p.verification === "verified" ? "verified" : "unverified")

/**
 * What a model reads to become aware of the video and work on its aspects: the video, where its names stand,
 * its segments and aspects with their timeframes, sources, questions, transcript state and the prompts it was
 * questioned with, each item marked verified or unverified. Plain Markdown.
 */
export function registrationBrief(record: ScreenwalkRegistration, options: { purpose?: string } = {}): string {
  const k = record.knowledge
  const approved = approvedNames(record)
  const open = openRound(record)
  const current = approved ?? open?.proposal ?? record.rounds[record.rounds.length - 1]?.proposal ?? {}
  const lines: string[] = [
    `# Screenwalk ${record.screenwalk} (${record.reference})`,
    "",
    `- Video: ${record.video.url}, uploaded as "${record.video.uploaded_title}"${record.video.duration ? `, ${record.video.duration}` : ""}${record.video.published_at ? `, published ${record.video.published_at}` : ""}.`,
    `- Kept by episode folder: ${record.episode}.`,
    `- Names: ${REGISTRATION_STATUS_LABEL[record.status]}${approved ? ` (round ${approved.round})` : open ? ` (round ${open.round})` : ""}. Use them as ${approved ? "approved" : "a proposal a person has not approved"}.`,
  ]
  if (record.coverage) lines.push(`- Questioning: ${COVERAGE_LABEL[record.coverage.level]}${record.coverage.note ? `. ${record.coverage.note}` : ""}`)
  if (current.safe_title) lines.push(`- Safe title: ${current.safe_title}`)
  if (current.title) lines.push(`- Title: ${current.title}`)
  if (current.creative_title) lines.push(`- Creative title: ${current.creative_title}`)
  lines.push(`- Transcript: ${k.transcript.state}${k.transcript.source ? ` (${k.transcript.source})` : ""}${k.transcript.file ? `, in ${k.transcript.file}` : ""}. Items marked unverified come from a model that watched the video; check them against a transcript before quoting.`)
  const notices = standingNotices(record)
  const asked = record.resupply.filter((q) => !q.supplied)
  if (notices.length || asked.length) {
    lines.push("", "## Read first")
    for (const n of notices) lines.push(`- ${n.kind}${n.list ? ` (list ${n.list})` : ""}: ${n.text} (${n.by}, ${n.at.slice(0, 10)})`)
    for (const q of asked) lines.push(`- asked again of the questioning${q.sets?.length ? ` (${q.sets.join(", ")})` : ""}: ${q.ask}`)
  }
  if (record.relations.length) {
    lines.push("", "## Relations")
    for (const x of record.relations) lines.push(`- ${RELATION_WORDS[x.kind].out} ${x.target}${x.label ? ` (${x.label})` : ""}${x.note ? `: ${x.note}` : ""}`)
  }
  if (record.names.length) {
    lines.push("", "## Names as heard")
    for (const n of record.names) lines.push(`- “${n.heard}”${n.likely ? ` is likely ${n.likely}` : ", likely name unknown"} (${n.state === "unconfirmed" ? "not confirmed" : `${n.state}: ${n.confirmed?.name}`})${n.where?.length ? `, in ${n.where.join(", ")}` : ""}`)
  }
  if (current.description) lines.push("", "## Description", "", current.description)
  if (k.segments.length) {
    lines.push("", "## Segments")
    for (const s of k.segments) lines.push(`- ${s.start}–${s.end} ${s.label} (${mark(s)})${s.placements?.length ? `; also ${s.placements.map(placementWords).join("; ")}` : ""}`)
  }
  for (const g of k.segmentations ?? []) {
    lines.push("", `## Segments, as ${g.label} gave them (${g.set})`)
    if (g.note) lines.push(`Read first: ${g.note}`)
    for (const s of g.segments) lines.push(`- ${s.start}–${s.end} ${s.label} (${mark(s)})`)
  }
  if (record.topics.length) {
    lines.push("", "## Topics, every place the answers put them")
    for (const t of record.topics) {
      lines.push(`- ${t.label}${t.note ? ` (${t.note})` : ""}:`)
      for (const p of t.placements) lines.push(`  - ${placementWords(p)}`)
    }
  }
  if (k.aspects.length && aspectsRepeatSegments(record)) lines.push("", "The aspects treated are the segments above, one each.")
  else if (k.aspects.length) {
    lines.push("", "## Aspects treated")
    for (const a of k.aspects) lines.push(`- ${a.aspect}: ${a.ranges.map((r) => `${r.start}–${r.end}`).join(", ") || "no timeframe"} (${mark(a)})`)
  }
  if (k.sources.length) {
    lines.push("", "## Sources")
    for (const s of k.sources) lines.push(`- ${s.citation}${s.at ? ` at ${s.at}` : ""} (${mark(s)})`)
  }
  if (k.questions.length) {
    lines.push("", "## Questions carried")
    for (const q of k.questions) lines.push(`- ${q.text}${q.at ? ` at ${q.at}` : ""} (${mark(q)})`)
  }
  if (k.transcript.parts.length) {
    lines.push("", "## Transcript parts")
    for (const p of k.transcript.parts) lines.push(`- ${p.start}–${p.end} (${mark(p)}): ${p.text}`)
  }
  if (k.observations?.length) {
    lines.push("", "## Other readings")
    for (const o of k.observations) lines.push(`- ${o.kind}${o.at ? ` at ${o.at}` : ""}: ${o.text} (${mark(o)})`)
  }
  if (k.prompts.length) {
    lines.push("", "## Prompts the video was questioned with")
    for (const p of k.prompts) lines.push(`- ${p.set ? `${p.set}, ` : ""}${p.type}: ${p.asks}${p.address ? ` (${p.address})` : ""}${p.text_used === "described" ? "; the run's own words were not kept" : ""}${p.state ? `. ${p.state}${p.attempts ? ` after ${p.attempts} attempts` : ""}` : ""}${p.covers ? `, reaching ${p.covers.start}–${p.covers.end}` : ""}${p.note ? `: ${p.note}` : ""}`)
  }
  const lists = options.purpose ? record.purposes.filter((l) => l.id === options.purpose) : record.purposes
  for (const l of lists) {
    lines.push("", `## For a purpose: ${l.label} (${PURPOSE_LABEL[l.purpose]}${l.domain ? `, ${l.domain} domain` : ""}${l.perspective ? `, ${l.perspective}` : ""})`)
    if (l.question) lines.push(`Questioned with: ${l.question.asks}${l.question.address ? ` (${l.question.address})` : ""}`)
    if (l.duplicate_of) lines.push(`Repeats ${l.duplicate_of.of === "segments" ? "the segments" : `the list ${l.duplicate_of.of}`}${l.duplicate_of.extent === "identical" ? ", wholly: this purpose was not answered" : ", in part"}${l.duplicate_of.note ? `. ${l.duplicate_of.note}` : ""}`)
    for (const n of standingNotices(record).filter((x) => x.list === l.id)) lines.push(`Read first: ${n.text}`)
    if (l.note) lines.push(`Read first: ${l.note}`)
    for (const sgm of l.segments) {
      const routes = sgm.routes.map((x) => `${x.kind} ${x.ref}`).join("; ")
      const state = routingState(sgm)
      const fields = [
        sgm.owner ? `owner: ${sgm.owner.name}${sgm.owner.by ? ` (per ${sgm.owner.by})` : ""}` : "",
        sgm.left_open ? `left open: ${sgm.left_open}` : "",
        sgm.same_as ? `same as ${sgm.same_as}` : "",
        sgm.placements?.length ? `also ${sgm.placements.map(placementWords).join("; ")}` : "",
      ].filter(Boolean)
      lines.push(`- ${sgm.start}–${sgm.end} ${sgm.label} [${segmentRef(l.id, sgm.id)}, ${segmentMoment(record, sgm)}] (${mark(sgm)}, ${state === "awaiting" ? "awaiting a routing decision" : state}${sgm.unfinished ? ", started and not finished" : ""})${sgm.note ? `: ${sgm.note}` : ""}${fields.length ? ` ${fields.join("; ")}.` : ""}${routes ? ` Sent: ${routes}.` : ""}`)
    }
  }
  if (record.editing.cuts.length) {
    lines.push("", "## Cuts proposed for the editor")
    for (const c of record.editing.cuts) lines.push(`- ${c.start}–${c.end} ${c.purpose} (${c.state})`)
  }
  return lines.join("\n") + "\n"
}

// ── the entry door: a whole registration as data, validated before anything is written ───────────────────────────

/** One amendment through the entry door. `revision` is the record's revision after it. */
export interface RegistrationAmendment {
  at: string
  by: string
  note: string
  revision: number
  parts: string[]
}

type FieldType = "string" | "boolean" | "number" | "object" | "array" | "text-or-null"

/** A field an entry may hold: its type, whether it is required, its allowed values, the spec of its items. */
export interface EntryField {
  type: FieldType
  required?: boolean
  /** For an object, or for an array's items: the spec they follow. `string` for an array of strings. */
  of?: string
  values?: readonly string[]
  /** A person's act, kept on the record: refused on create, and on amend kept exactly as it stands. */
  act?: true
  note?: string
}

const S = (note?: string, required = false): EntryField => ({ type: "string", ...(required ? { required } : {}), ...(note ? { note } : {}) })
const R = (note?: string): EntryField => S(note, true)
const E = (values: readonly string[], required = false, note?: string): EntryField => ({ type: "string", values, ...(required ? { required } : {}), ...(note ? { note } : {}) })
const O = (of: string, required = false, note?: string): EntryField => ({ type: "object", of, ...(required ? { required } : {}), ...(note ? { note } : {}) })
const A = (of: string, required = false, note?: string): EntryField => ({ type: "array", of, ...(required ? { required } : {}), ...(note ? { note } : {}) })
const B = (note?: string): EntryField => ({ type: "boolean", ...(note ? { note } : {}) })
const N = (note?: string): EntryField => ({ type: "number", ...(note ? { note } : {}) })
const ACT = (f: EntryField): EntryField => ({ ...f, act: true })
const TIME = "m:ss or h:mm:ss"
const VERIFY = E(["unverified", "verified"], false, "unverified on a new entry; a person marks an item verified on the page, and an amendment keeps it as it stands")
const BY = S("who stated it: the model and question, a sheet, a person")

/**
 * The entry a caller sends to the door, field by field. The validator reads it, and so does the door's description
 * (`?format=entry`), so what an agent reads is what the door checks. `entry` is the top level.
 */
export const ENTRY_SPEC: Record<string, Record<string, EntryField>> = {
  entry: {
    screenwalk: R("the screenwalk id: yymmddHHMM, then optional -parts, lower case"),
    episode: R("the episode that keeps it: miadi-chronicle://<n>, its number, or its folder"),
    video: O("video", true),
    proposal: O("proposal", true, "the names proposed: at least one of safe_title, title, description"),
    basis: S("why this registration exists: where its data comes from"),
    submit: B("false keeps the proposal as a draft; default true, it waits for a person's review"),
    agent: O("actor", false, "the agent registering, when the token is the factory's writer token"),
    proposed_by: O("actor", false, "who wrote the proposal, when it is not the registering agent"),
    stages: O("stages"),
    knowledge: O("knowledge"),
    purposes: A("purpose_list"),
    notices: A("notice"),
    relations: A("relation"),
    names: A("heard_name"),
    topics: A("topic"),
    coverage: O("coverage"),
    resupply: A("resupply"),
    editing: O("editing"),
    test: B("a test record: shown as one, and removable through the door"),
    dry_run: B("check and preview only: nothing is written"),
  },
  actor: { name: R(), session: S(), seat: S("miadi-tmux://<account>@<host>:<session>") },
  video: {
    url: R("the watch page"),
    uploaded_title: S("the title the video was uploaded with; default screenwalk-<id>"),
    duration: S(TIME),
    published_at: S("yyyy-mm-dd"),
    channel: S(),
    badges: A("string"),
    uploaded_description: { type: "text-or-null", note: "the description at upload; null when it had none" },
    captions: E(["none", "automatic", "provided"]),
  },
  proposal: { safe_title: S("screenwalk-<stamp>-<Words>: the file-safe name"), title: S("what a viewer reads on YouTube: 100 characters at most"), creative_title: S("the creative title as written, any length, when it is not the YouTube title; longer than 100 characters it is noted, not refused"), description: S("5000 characters at most") },
  stages: Object.fromEntries(BLUE_STEPS.map((b) => [b.key, O("stage", false, b.label)])),
  stage: { state: E(STAGE_STATES, true), note: S(), refs: A("string") },
  knowledge: {
    transcript: O("transcript", false, "only { state: absent }: a transcript is stored on the page"),
    segments: A("segment"),
    aspects: A("aspect"),
    sources: A("source"),
    questions: A("question"),
    prompts: A("prompt"),
    observations: A("observation"),
    segmentations: A("segmentation"),
  },
  transcript: { state: E(["absent"], true), parts: A("none") },
  range: { start: R(TIME), end: R(TIME) },
  placement: { set: R("the question set whose answer gave it: Set D, Set F Q1"), start: S(TIME), end: S(TIME), as_given: S("the answer's words for a time the video cannot have"), ref: S("the item it was read from: follow-ups/fu-1, sources/0"), note: S() },
  segment: { start: R(TIME), end: R(TIME), label: R(), verification: VERIFY, by: BY, placements: A("placement"), verified: ACT(O("verified")) },
  aspect: { aspect: R(), ranges: A("range", true), verification: VERIFY, by: BY, verified: ACT(O("verified")) },
  source: { citation: R(), at: S(TIME), verification: VERIFY, by: BY, placements: A("placement"), verified: ACT(O("verified")) },
  question: { text: R(), at: S(TIME), verification: VERIFY, by: BY, placements: A("placement"), verified: ACT(O("verified")) },
  observation: { kind: R("concepts, values, factory-sessions, self-evolution, summary, …"), text: R(), at: S(TIME), verification: VERIFY, by: BY, placements: A("placement"), verified: ACT(O("verified")) },
  verified: { by: R(), at: R(), against: R() },
  prompt: {
    type: R("segments, follow-ups, unfinished, circle-topics, review-references, edit-cuts, concepts, factory-sessions, indigenous-values, …"),
    asks: R(),
    address: S("miadi-prompt:ceremony/miadi/screenwalk/question/<type>@<version>"),
    text_used: E(["verbatim", "described"]),
    ran: O("ran"),
    set: S("Set A, Set B Q1, …"),
    state: E(PROMPT_STATES),
    attempts: N(),
    covers: O("range", false, "the stretch its answer reaches, when it stops before the end"),
    note: S(),
  },
  ran: { by: S(), model: S(), at: S(), round: N() },
  segmentation: { id: R("lowercase letters, digits, hyphens"), label: R(), set: R(), segments: A("segment", true), by: S(), at: S(), note: S() },
  purpose_list: {
    id: R("follow-ups, unfinished, circle-topics, review-references, edit-cuts, …: lowercase letters, digits, hyphens"),
    purpose: E(PURPOSE_KINDS, true),
    label: R(),
    segments: A("purpose_segment", true),
    domain: E(PURPOSE_DOMAINS),
    perspective: S(),
    question: O("list_question"),
    note: S(),
    duplicate_of: O("duplicate"),
    by: S(),
    at: S(),
  },
  list_question: { asks: R(), address: S() },
  duplicate: { of: R("another list's id, or segments"), extent: E(["identical", "partial"], true), note: S(), by: S(), at: S() },
  purpose_segment: {
    id: R("fu-1, un-2, …: unique in its list"),
    start: R(TIME),
    end: R(TIME),
    label: R(),
    note: S(),
    unfinished: B(),
    owner: O("owner"),
    left_open: S(),
    same_as: S("the item it repeats: review-references/rr-1, segments/0"),
    placements: A("placement"),
    verification: VERIFY,
    by: BY,
    verified: ACT(O("verified")),
    routes: ACT(A("route")),
    hold: ACT(O("hold")),
  },
  owner: { name: R(), by: S(), ref: S() },
  route: { kind: E(ROUTE_KINDS, true), ref: R(), by: R(), at: R(), note: S() },
  hold: { by: R(), at: R(), note: S() },
  notice: { id: R(), kind: E(NOTICE_KINDS, true), text: R(), list: S("a purpose list's id, when it concerns one list"), by: S(), at: S(), withdrawn: ACT(O("hold")) },
  relation: { id: R(), kind: E(RELATION_KINDS, true), target: R("miadi-screenwalk:<id>, miadi-chronicle://<n>, owner/repo#n, a handle"), label: S(), note: S(), by: S(), at: S() },
  heard_name: { id: R(), heard: R(), likely: S(), likely_by: S(), where: A("string"), note: S(), by: S(), at: S(), state: ACT(E(NAME_STATES)), confirmed: ACT(O("confirmed")) },
  confirmed: { by: R(), at: R(), name: R() },
  topic: { id: R(), label: R(), placements: A("placement", true), note: S(), by: S(), at: S() },
  coverage: { level: E(COVERAGE_LEVELS, true), note: S(), by: S(), at: S() },
  resupply: { id: R(), ask: R(), sets: A("string"), refs: A("string"), from: S(), by: S(), at: S(), supplied: ACT(O("hold")) },
  editing: { cuts: A("cut"), timeline: O("timeline") },
  cut: { start: R(TIME), end: R(TIME), purpose: R(), segment: S(), state: E(["proposed", "accepted", "placed", "dropped"]) },
  timeline: { episode: S(), workspace: S(), project: S() },
}

/** The parts an amendment may replace, each whole. */
export const AMEND_PARTS = ["basis", "proposal", "video", "stages", "knowledge", "purposes", "notices", "relations", "names", "topics", "coverage", "resupply", "editing", "test"] as const
export type AmendPart = (typeof AMEND_PARTS)[number]

function typeOf(value: unknown): FieldType | "null" | "undefined" {
  if (value === undefined) return "undefined"
  if (value === null) return "null"
  if (Array.isArray(value)) return "array"
  return typeof value === "object" ? "object" : (typeof value as FieldType)
}

/** Every shape problem of `value` under spec `name`: unknown keys, missing required ones, wrong types, values outside a list. */
function shapeProblems(value: unknown, name: string, path: string, mode: "create" | "amend", out: EntryProblem[]): void {
  const spec = ENTRY_SPEC[name]
  const o = obj(value)
  if (!o) {
    out.push({ path: path || "(the body)", problem: "must be an object" })
    return
  }
  for (const key of Object.keys(o)) {
    if (!(key in spec)) out.push({ path: path ? `${path}.${key}` : key, problem: `is not a field here; the fields are: ${Object.keys(spec).join(", ")}` })
  }
  for (const [key, field] of Object.entries(spec)) {
    const at = path ? `${path}.${key}` : key
    const v = o[key]
    if (v === undefined) {
      if (field.required) out.push({ path: at, problem: `is required${field.note ? ` (${field.note})` : ""}` })
      continue
    }
    // An act's empty form (no routes yet, a name not settled) is what a record reads back with, and carries no act.
    const empty = (Array.isArray(v) && v.length === 0) || v === "unconfirmed"
    if (field.act && mode === "create" && !empty) {
      out.push({ path: at, problem: "is a person's act on the page (verifying, routing, holding, settling, supplying, withdrawing), never part of a new entry" })
      continue
    }
    const t = typeOf(v)
    if (field.type === "text-or-null" ? !(t === "string" || t === "null") : t !== field.type) {
      const article = /^[aeiou]/.test(field.type) ? "an" : "a"
      out.push({ path: at, problem: `must be ${field.type === "text-or-null" ? "a string or null" : `${article} ${field.type}`}` })
      continue
    }
    if (field.type === "string" && typeof v === "string") {
      if (!v.trim() && field.required) out.push({ path: at, problem: "is empty" })
      if (field.values && !field.values.includes(v)) out.push({ path: at, problem: `must be one of: ${field.values.join(", ")}` })
      else if (key === "verification" && v === "verified" && mode === "create") out.push({ path: at, problem: "a new entry holds unverified items: a person marks an item verified on the page" })
    }
    if (field.type === "object" && field.of) shapeProblems(v, field.of, at, mode, out)
    if (field.type === "array" && field.of) {
      ;(v as unknown[]).forEach((item, i) => {
        const ip = `${at}[${i}]`
        if (field.of === "none") out.push({ path: ip, problem: "a new entry holds no transcript parts" })
        else if (field.of === "string") {
          if (typeof item !== "string" || !item.trim()) out.push({ path: ip, problem: "must be a non-empty string" })
        } else shapeProblems(item, field.of!, ip, mode, out)
      })
    }
  }
}

const clockOk = (v: unknown) => typeof v === "string" && clockSeconds(v) !== null
function rangeProblems(o: Record<string, unknown>, path: string, out: EntryProblem[], key = ""): void {
  const start = o.start
  const end = o.end
  if (start !== undefined && !clockOk(start)) out.push({ path: `${path}.start`, problem: `is not a time (${TIME}): "${String(start)}"` })
  if (end !== undefined && !clockOk(end)) out.push({ path: `${path}.end`, problem: `is not a time (${TIME}): "${String(end)}"` })
  if (clockOk(start) && clockOk(end) && clockSeconds(end as string)! < clockSeconds(start as string)!) out.push({ path: `${path}${key}`, problem: `ends (${String(end)}) before it starts (${String(start)})` })
}

/** Problems a shape check cannot see: times, ids and their uniqueness, references between parts. */
function meaningProblems(entry: Record<string, unknown>, out: EntryProblem[]): void {
  const k = obj(entry.knowledge) ?? {}
  const purposes = list(entry.purposes).map((x) => obj(x) ?? {})
  const slug = (v: unknown, path: string) => {
    if (typeof v === "string" && !SLUG.test(v)) out.push({ path, problem: "must be lowercase letters, digits and hyphens, starting with a letter or digit" })
  }
  const unique = (items: Record<string, unknown>[], path: string) => {
    const seen = new Set<string>()
    items.forEach((x, i) => {
      if (typeof x.id !== "string") return
      slug(x.id, `${path}[${i}].id`)
      if (seen.has(x.id)) out.push({ path: `${path}[${i}].id`, problem: `"${x.id}" is used twice in ${path}` })
      seen.add(x.id)
    })
  }
  const placements = (items: unknown, path: string) =>
    list(items).forEach((p, i) => {
      const o = obj(p)
      if (!o) return
      const pp = `${path}[${i}]`
      if (o.start !== undefined || o.end !== undefined) {
        if (o.start === undefined || o.end === undefined) out.push({ path: pp, problem: "has a start or an end alone: give both, or as_given alone" })
        rangeProblems(o, pp, out)
      } else if (o.as_given === undefined) out.push({ path: pp, problem: "needs a start and an end, or as_given for a time the video cannot have" })
    })
  if (typeof entry.screenwalk === "string" && !isRegistrationId(entry.screenwalk.trim().toLowerCase())) out.push({ path: "screenwalk", problem: `"${entry.screenwalk}" is not a screenwalk id (yymmddHHMM, then optional -parts)` })
  const video = obj(entry.video)
  if (video && typeof video.url === "string" && !/^https?:\/\/\S+$/.test(video.url.trim())) out.push({ path: "video.url", problem: "must be an http or https URL" })
  if (video && video.duration !== undefined && !clockOk(video.duration)) out.push({ path: "video.duration", problem: `is not a time (${TIME})` })
  const proposal = obj(entry.proposal)
  if (proposal) for (const p of proposalProblems(toNames(proposal), typeof entry.screenwalk === "string" ? entry.screenwalk.trim().toLowerCase() : undefined)) out.push({ path: "proposal", problem: p })
  const parts = [["segments", "segment"], ["sources", "source"], ["questions", "question"], ["observations", "observation"]] as const
  for (const [part] of parts) {
    list(k[part]).forEach((x, i) => {
      const o = obj(x)
      if (!o) return
      const path = `knowledge.${part}[${i}]`
      if (part === "segments") rangeProblems(o, path, out)
      if (o.at !== undefined && !clockOk(o.at)) out.push({ path: `${path}.at`, problem: `is not a time (${TIME})` })
      placements(o.placements, `${path}.placements`)
    })
  }
  list(k.aspects).forEach((x, i) => list(obj(x)?.ranges).forEach((r, j) => obj(r) && rangeProblems(obj(r)!, `knowledge.aspects[${i}].ranges[${j}]`, out)))
  list(k.prompts).forEach((x, i) => obj(obj(x)?.covers) && rangeProblems(obj(obj(x)!.covers)!, `knowledge.prompts[${i}].covers`, out))
  const segmentations = list(k.segmentations).map((x) => obj(x) ?? {})
  unique(segmentations, "knowledge.segmentations")
  segmentations.forEach((g, i) => list(g.segments).forEach((s, j) => obj(s) && rangeProblems(obj(s)!, `knowledge.segmentations[${i}].segments[${j}]`, out)))
  unique(purposes, "purposes")
  purposes.forEach((l, i) => {
    if (typeof l.id === "string" && (KNOWLEDGE_PARTS as readonly string[]).includes(l.id)) out.push({ path: `purposes[${i}].id`, problem: `"${l.id}" names a knowledge part; a list takes another id` })
    const segs = list(l.segments).map((x) => obj(x) ?? {})
    unique(segs, `purposes[${i}].segments`)
    segs.forEach((s, j) => {
      rangeProblems(s, `purposes[${i}].segments[${j}]`, out)
      placements(s.placements, `purposes[${i}].segments[${j}].placements`)
    })
  })
  list(obj(entry.editing)?.cuts).forEach((c, i) => obj(c) && rangeProblems(obj(c)!, `editing.cuts[${i}]`, out))
  for (const part of ["notices", "relations", "names", "topics", "resupply"] as const) unique(list(entry[part]).map((x) => obj(x) ?? {}), part)
  list(entry.topics).forEach((t, i) => placements(obj(t)?.placements, `topics[${i}].placements`))
  // References between parts: each must name something this entry holds.
  const listIds = new Set(purposes.map((l) => l.id).filter((x): x is string => typeof x === "string"))
  const segIds = new Map(purposes.map((l) => [l.id, new Set(list(l.segments).map((s) => obj(s)?.id))]))
  const count = (part: string) => list(part === "observations" ? k.observations : k[part]).length
  const resolves = (ref: string): boolean => {
    const r = parseItemRef(ref)
    if (!r) return false
    if (r.part === "purpose") return !!segIds.get(r.list)?.has(r.segment)
    if (r.part === "segmentations") return list(segmentations.find((g) => g.id === r.segmentation)?.segments).length > r.index
    return r.index < count(r.part)
  }
  const refProblem = (ref: unknown, path: string) => {
    if (typeof ref === "string" && !resolves(ref)) out.push({ path, problem: `"${ref}" names no item of this entry (a list's item is <list id>/<item id>; a knowledge item is segments/0, sources/2, …)` })
  }
  list(entry.topics).forEach((t, i) => list(obj(t)?.placements).forEach((p, j) => refProblem(obj(p)?.ref, `topics[${i}].placements[${j}].ref`)))
  for (const [part] of parts) list(k[part]).forEach((x, i) => list(obj(x)?.placements).forEach((p, j) => refProblem(obj(p)?.ref, `knowledge.${part}[${i}].placements[${j}].ref`)))
  purposes.forEach((l, i) => {
    const dup = obj(l.duplicate_of)
    if (dup && typeof dup.of === "string" && dup.of !== "segments" && (dup.of === l.id || !listIds.has(dup.of))) out.push({ path: `purposes[${i}].duplicate_of.of`, problem: `"${dup.of}" is not another list of this entry, nor segments` })
    list(l.segments).forEach((s, j) => {
      refProblem(obj(s)?.same_as, `purposes[${i}].segments[${j}].same_as`)
      list(obj(s)?.placements).forEach((p, m) => refProblem(obj(p)?.ref, `purposes[${i}].segments[${j}].placements[${m}].ref`))
    })
  })
  list(entry.notices).forEach((n, i) => {
    const l = obj(n)?.list
    if (typeof l === "string" && !listIds.has(l)) out.push({ path: `notices[${i}].list`, problem: `"${l}" is not a list of this entry` })
  })
  list(entry.relations).forEach((x, i) => {
    const target = obj(x)?.target
    if (typeof target === "string" && typeof entry.screenwalk === "string" && target.replace(/^miadi-screenwalk:(\/\/)?/, "") === entry.screenwalk.trim().toLowerCase()) out.push({ path: `relations[${i}].target`, problem: "a registration does not relate to itself" })
  })
}

/** Every problem of an entry, by path. Empty when the door would write it as it stands. */
export function entryProblems(raw: unknown, mode: "create" | "amend" = "create"): EntryProblem[] {
  const out: EntryProblem[] = []
  shapeProblems(raw, "entry", "", mode, out)
  const o = obj(raw)
  if (o) meaningProblems(o, out)
  return out
}

function refuse(problems: EntryProblem[], what: string): never {
  throw new RegistrationError("invalid", `${what}: ${problems.length} field${problems.length === 1 ? "" : "s"} refused, nothing written. ${problems.slice(0, 3).map((p) => `${p.path} ${p.problem}`).join("; ")}${problems.length > 3 ? "; …" : ""}`, problems)
}

const ENTRY_PARTS = ["purposes", "notices", "relations", "names", "topics", "coverage", "resupply"] as const

/** Stamp `by` and `at` on a stamped item that has none. */
function stamped<T extends Record<string, unknown>>(x: T, by: string, at: string): T {
  return { ...x, by: (x.by as string | undefined) ?? by, at: (x.at as string | undefined) ?? at }
}

/** The parts the door stamps, ready for the tolerant reader: lists, notices, relations, names, topics, coverage, re-supply. */
function stampedParts(entry: Record<string, unknown>, by: string, at: string): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (entry.purposes) out.purposes = list(entry.purposes).map((l) => {
    const o = stamped(obj(l)!, by, at)
    const dup = obj(o.duplicate_of)
    return dup ? { ...o, duplicate_of: stamped(dup, by, at) } : o
  })
  for (const part of ["notices", "relations", "names", "topics", "resupply"] as const) if (entry[part]) out[part] = list(entry[part]).map((x) => stamped(obj(x)!, by, at))
  if (entry.coverage) out.coverage = stamped(obj(entry.coverage)!, by, at)
  if (obj(entry.knowledge)?.segmentations) out.segmentations = list(obj(entry.knowledge)!.segmentations).map((x) => stamped(obj(x)!, by, at))
  return out
}

/** True when the tolerant reader kept every item the entry holds: a last check that the door writes all it was given. */
function keptProblems(entry: Record<string, unknown>, record: ScreenwalkRegistration): EntryProblem[] {
  const out: EntryProblem[] = []
  const k = obj(entry.knowledge) ?? {}
  for (const part of ["segments", "aspects", "sources", "questions", "prompts"] as const) {
    if (list(k[part]).length !== record.knowledge[part].length) out.push({ path: `knowledge.${part}`, problem: `${list(k[part]).length} given, ${record.knowledge[part].length} readable` })
  }
  if (list(k.observations).length !== (record.knowledge.observations?.length ?? 0)) out.push({ path: "knowledge.observations", problem: "an item is not readable" })
  if (list(k.segmentations).length !== (record.knowledge.segmentations?.length ?? 0)) out.push({ path: "knowledge.segmentations", problem: "an item is not readable" })
  if (list(entry.purposes).length !== record.purposes.length) out.push({ path: "purposes", problem: "a list is not readable" })
  list(entry.purposes).forEach((l, i) => {
    const got = record.purposes.find((x) => x.id === obj(l)?.id)
    if (got && got.segments.length !== list(obj(l)?.segments).length) out.push({ path: `purposes[${i}].segments`, problem: "an item is not readable" })
  })
  for (const part of ["notices", "relations", "names", "topics", "resupply"] as const) if (list(entry[part]).length !== record[part].length) out.push({ path: part, problem: "an item is not readable" })
  if (entry.coverage && !record.coverage) out.push({ path: "coverage", problem: "is not readable" })
  return out
}

export interface CreateEntryInput {
  entry: unknown
  /** The episode folder the caller resolved from `entry.episode`. */
  episodeFolder: string
  at: string
  by: RegistrationActor
  proposedBy?: RegistrationActor
}

/**
 * A whole registration from one entry, or a refusal naming every failing field. Nothing is partly accepted: the entry
 * is checked field by field, references between its parts are resolved, and the record read back must hold every item.
 */
export function createFromEntry(input: CreateEntryInput): ScreenwalkRegistration {
  const problems = entryProblems(input.entry, "create")
  if (problems.length) refuse(problems, "The entry is refused")
  const entry = obj(input.entry)!
  const k = obj(entry.knowledge) ?? {}
  const base = registerScreenwalk({
    screenwalk: String(entry.screenwalk),
    episode: input.episodeFolder,
    at: input.at,
    by: input.by,
    ...(input.proposedBy ? { proposedBy: input.proposedBy } : {}),
    video: entry.video as RegistrationVideo,
    proposal: entry.proposal as NamesProposal,
    submit: entry.submit !== false,
    ...(typeof entry.basis === "string" ? { basis: entry.basis } : {}),
    knowledge: { ...(k as Partial<RegistrationKnowledge>), transcript: { state: "absent", parts: [] } },
    ...(entry.stages ? { stages: entry.stages as never } : {}),
    ...(entry.editing ? { editing: entry.editing as RegistrationEditing } : {}),
  })
  const parts = stampedParts(entry, input.by.name, input.at)
  const raw = {
    ...base,
    knowledge: { ...base.knowledge, ...(parts.segmentations ? { segmentations: parts.segmentations } : {}) },
    purposes: parts.purposes ?? [],
    notices: parts.notices ?? [],
    relations: parts.relations ?? [],
    names: (parts.names as Record<string, unknown>[] | undefined)?.map((n) => ({ ...n, state: "unconfirmed" })) ?? [],
    topics: parts.topics ?? [],
    resupply: parts.resupply ?? [],
    ...(parts.coverage ? { coverage: parts.coverage } : {}),
    ...(entry.test === true ? { test: true } : {}),
  }
  const record = toScreenwalkRegistration(raw)
  if (!record) refuse([{ path: "(the body)", problem: "the record does not read back" }], "The entry is refused")
  const lost = keptProblems(entry, record)
  if (lost.length) refuse(lost, "The entry is refused")
  return record
}

/** The same value, whatever the order of its keys; an undefined key counts as absent. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  const o = obj(value)
  if (!o) return value
  return Object.fromEntries(Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => [k, canonical(o[k])]))
}
const same = (a: unknown, b: unknown) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b))

/** What a person did on the record that an amendment must keep exactly: verified items, routes, holds, settled names, supplied asks, withdrawn notices. */
function keptActProblems(before: ScreenwalkRegistration, after: ScreenwalkRegistration, parts: Set<string>): EntryProblem[] {
  const out: EntryProblem[] = []
  if (parts.has("knowledge")) {
    for (const part of ["segments", "aspects", "sources", "questions"] as const) {
      const verifiedBefore = (before.knowledge[part] as Provenance[]).filter((x) => x.verification === "verified")
      for (const v of verifiedBefore) if (!(after.knowledge[part] as Provenance[]).some((x) => same(x, v))) out.push({ path: `knowledge.${part}`, problem: `an item a person verified (${v.verified?.by}, ${v.verified?.at}) is changed or gone; keep it exactly as it stands` })
      const forged = (after.knowledge[part] as Provenance[]).filter((x) => x.verification === "verified" && !verifiedBefore.some((v) => same(v, x)))
      if (forged.length) out.push({ path: `knowledge.${part}`, problem: "marks an item verified: a person marks it on the page" })
    }
  }
  if (parts.has("purposes")) {
    for (const l of before.purposes) {
      const al = after.purposes.find((x) => x.id === l.id)
      for (const s of l.segments) {
        const acted = s.verification === "verified" || s.routes.length || s.hold
        if (!acted) continue
        const as = al?.segments.find((x) => x.id === s.id)
        if (!as) out.push({ path: `purposes.${l.id}.${s.id}`, problem: "a person verified, routed or held this item; it cannot be removed" })
        else {
          if (s.verification === "verified" && !same({ ...s, routes: [], hold: undefined }, { ...as, routes: [], hold: undefined })) out.push({ path: `purposes.${l.id}.${s.id}`, problem: "a person verified this item; keep it exactly as it stands" })
          if (!same(as.routes.slice(0, s.routes.length), s.routes)) out.push({ path: `purposes.${l.id}.${s.id}.routes`, problem: "the routes recorded are kept as they stand" })
          if (s.hold && !same(as.hold, s.hold)) out.push({ path: `purposes.${l.id}.${s.id}.hold`, problem: "the hold recorded is kept as it stands" })
        }
      }
    }
    for (const l of after.purposes) {
      const bl = before.purposes.find((x) => x.id === l.id)
      for (const s of l.segments) {
        const bs = bl?.segments.find((x) => x.id === s.id)
        if (s.routes.length > (bs?.routes.length ?? 0)) out.push({ path: `purposes.${l.id}.${s.id}.routes`, problem: "adds a route: record where an item went with the route act" })
        if (s.hold && !bs?.hold) out.push({ path: `purposes.${l.id}.${s.id}.hold`, problem: "adds a hold: hold an item with the hold act" })
        if (s.verification === "verified" && bs?.verification !== "verified") out.push({ path: `purposes.${l.id}.${s.id}.verification`, problem: "marks an item verified: a person marks it on the page" })
      }
    }
  }
  const keepBy = <T extends { id: string }>(part: string, a: T[], b: T[], acted: (x: T) => boolean, kept: string, forged: string) => {
    for (const x of a.filter(acted)) if (!b.some((y) => same(y, x))) out.push({ path: `${part}.${x.id}`, problem: `${kept}; keep it exactly as it stands` })
    for (const y of b.filter(acted)) if (!a.some((x) => same(x, y))) out.push({ path: `${part}.${y.id}`, problem: forged })
  }
  if (parts.has("names")) keepBy("names", before.names, after.names, (n) => n.state !== "unconfirmed", "a person settled this name", "marks a name as settled: a person settles a name, on the page")
  if (parts.has("resupply")) keepBy("resupply", before.resupply, after.resupply, (q) => !!q.supplied, "this ask was marked supplied", "marks an ask as supplied: the supplied act does that")
  if (parts.has("notices")) keepBy("notices", before.notices, after.notices, (n) => !!n.withdrawn, "this notice was withdrawn", "marks a notice as withdrawn: the withdraw_notice act does that")
  return out
}

export interface AmendInput {
  /** The parts to replace, each whole, in the entry's shape: AMEND_PARTS. */
  parts: Record<string, unknown>
  /** Why: kept with the amendment. */
  note: string
  by: string
  at: string
  expectedRevision: number
}

/**
 * Replace parts of an existing record, each whole, under the same validation as an entry. A person's acts on the
 * record are kept exactly (see `keptActProblems`); the names of a round already decided are not amended (a new
 * round is proposed instead). One revision, one entry in `amendments`.
 */
export function amendRegistration(record: ScreenwalkRegistration, input: AmendInput): ScreenwalkRegistration {
  guard(record, input.expectedRevision)
  const note = text(input.note, 4000)
  const given = Object.keys(input.parts)
  const problems: EntryProblem[] = []
  if (!note) problems.push({ path: "note", problem: "is required: say why the record is amended" })
  for (const key of given) if (!(AMEND_PARTS as readonly string[]).includes(key)) problems.push({ path: key, problem: `is not a part an amendment replaces; the parts are: ${AMEND_PARTS.join(", ")}` })
  if (!given.length) problems.push({ path: "(the body)", problem: `names no part to replace: ${AMEND_PARTS.join(", ")}` })
  if (problems.length) refuse(problems, "The amendment is refused")
  const open = openRound(record)
  if ((input.parts.proposal !== undefined || input.parts.basis !== undefined) && (!open || record.decisions.some((d) => d.round === open.round))) {
    refuse([{ path: input.parts.proposal !== undefined ? "proposal" : "basis", problem: "the names of this round were decided; propose a new round instead" }], "The amendment is refused")
  }
  // The amended record as an entry, so every part is checked the way a new one is, with the record's own parts kept.
  const current: Record<string, unknown> = {
    screenwalk: record.screenwalk,
    episode: record.episode,
    video: record.video,
    proposal: open?.proposal ?? record.rounds[record.rounds.length - 1]?.proposal ?? {},
    knowledge: (({ transcript: _t, ...rest }) => rest)(record.knowledge),
    purposes: record.purposes,
    notices: record.notices,
    relations: record.relations,
    names: record.names,
    topics: record.topics,
    resupply: record.resupply,
    editing: record.editing,
    ...(record.coverage ? { coverage: record.coverage } : {}),
    ...(record.test ? { test: true } : {}),
  }
  const merged: Record<string, unknown> = { ...current, ...input.parts }
  if (input.parts.knowledge !== undefined) {
    const kn = obj(input.parts.knowledge)
    if (kn && "transcript" in kn) refuse([{ path: "knowledge.transcript", problem: "the transcript is stored on the page, not amended" }], "The amendment is refused")
  }
  const shape = entryProblems(stripForEntry(merged, record), "amend")
  if (shape.length) refuse(shape, "The amendment is refused")
  const by = input.by
  const at = input.at
  const parts = stampedParts(input.parts, by, at)
  const raw: Record<string, unknown> = { ...record }
  if (input.parts.video !== undefined) raw.video = input.parts.video
  if (input.parts.stages !== undefined) raw.stages = BLUE_STEPS.map((s) => ({ key: s.key, ...(obj(obj(input.parts.stages)?.[s.key]) ?? { state: "not_started" }) }))
  if (input.parts.knowledge !== undefined) raw.knowledge = { ...obj(input.parts.knowledge), transcript: record.knowledge.transcript, ...(parts.segmentations ? { segmentations: parts.segmentations } : {}) }
  for (const part of ENTRY_PARTS) if (input.parts[part] !== undefined) raw[part] = parts[part] ?? (part === "coverage" ? undefined : [])
  if (input.parts.editing !== undefined) raw.editing = input.parts.editing
  if (input.parts.test !== undefined) raw.test = input.parts.test === true
  if (open && (input.parts.proposal !== undefined || input.parts.basis !== undefined)) {
    const proposal = input.parts.proposal !== undefined ? toNames(input.parts.proposal) : open.proposal
    const basis = input.parts.basis !== undefined ? text(input.parts.basis, 4000) : open.basis
    raw.rounds = record.rounds.map((r) => (r.round === open.round ? { ...r, proposal, ...(basis ? { basis } : {}) } : r))
  }
  const amended = toScreenwalkRegistration(raw)
  if (!amended) refuse([{ path: "(the body)", problem: "the amended record does not read back" }], "The amendment is refused")
  const lost = [...keptProblems(entryView(amended, merged), amended).filter((p) => given.some((g) => p.path.startsWith(g))), ...keptActProblems(record, amended, new Set(given))]
  if (lost.length) refuse(lost, "The amendment is refused")
  const revision = record.revision + 1
  return {
    ...amended,
    revision,
    status: registrationStatus(amended.rounds),
    amendments: [...(record.amendments ?? []), { at, by, note: note!, revision, parts: given }],
  }
}

/** The amended entry with the record's own server-made fields put aside, for the entry check. */
function stripForEntry(merged: Record<string, unknown>, record: ScreenwalkRegistration): Record<string, unknown> {
  const out = { ...merged }
  // The episode on a record is its folder; the entry check reads it as a reference, which a folder name is.
  out.episode = record.episode
  return out
}

/** The parts of `merged` that `keptProblems` compares, from the amended record's point of view. */
function entryView(_record: ScreenwalkRegistration, merged: Record<string, unknown>): Record<string, unknown> {
  return merged
}

/** True when the door may remove the record: a test record, at the revision the caller read, named by its reference. */
export function removalProblems(record: ScreenwalkRegistration, input: { expectedRevision?: number; confirm?: string }): EntryProblem[] {
  const out: EntryProblem[] = []
  if (!record.test) out.push({ path: "test", problem: "only a test record is removed through the door; this is the registration of a real walk" })
  if (input.expectedRevision !== record.revision) out.push({ path: "expected_revision", problem: `must be the revision you read, ${record.revision}` })
  if (input.confirm !== record.reference) out.push({ path: "confirm", problem: `must be the record's reference, ${record.reference}` })
  if (record.testimonies.length) out.push({ path: "testimonies", problem: "a person's recording is kept with it; it is not removed through the door" })
  return out
}

// ── amending through the entry door: the same pasted entry, for a walk already registered ─────────────────────────

/** Keys of an entry sent to the door that are not parts of the record: which walk, where it is kept, and the amendment's own fields. */
export const AMEND_ENTRY_CONTROL = ["screenwalk", "episode", "expected_revision", "note", "agent", "dry_run"] as const
/** Keys of an entry that only a new registration takes: an amendment leaves what they set as it stands. */
export const CREATE_ONLY_KEYS = ["submit", "proposed_by"] as const

/**
 * The record as an entry the door takes: what a registering agent would send to write it again, with what a person did
 * on it kept (verified items, routes, holds, settled names). Pasted back unchanged, it amends nothing.
 */
export function entryOf(record: ScreenwalkRegistration): Record<string, unknown> {
  const round = openRound(record) ?? record.rounds[record.rounds.length - 1]
  const { transcript: _transcript, ...knowledge } = record.knowledge
  const stages = Object.fromEntries(record.stages.map(({ key, state, note, refs }) => [key, { state, ...(note ? { note } : {}), ...(refs?.length ? { refs } : {}) }]))
  return {
    screenwalk: record.screenwalk,
    episode: record.episode,
    video: record.video,
    proposal: round?.proposal ?? {},
    ...(round?.basis ? { basis: round.basis } : {}),
    stages,
    knowledge,
    purposes: record.purposes,
    notices: record.notices,
    relations: record.relations,
    names: record.names,
    topics: record.topics,
    ...(record.coverage ? { coverage: record.coverage } : {}),
    resupply: record.resupply,
    editing: record.editing,
    ...(record.test ? { test: true } : {}),
  }
}

/** What an entry for a registered walk amends: the parts that differ from the record, and what it leaves as it stands. */
export interface EntryAmendment {
  /** The parts that read differently from the record, ready for `amendRegistration`. */
  parts: Record<string, unknown>
  /** The parts the entry gave that read the same as the record. */
  unchanged: string[]
  /** Keys only a new registration takes (`submit`, `proposed_by`): left as they stand. */
  ignored: string[]
  problems: EntryProblem[]
}

const STAMPED_PARTS = ["purposes", "notices", "relations", "names", "topics", "resupply"] as const

/** One item of a part as the record would read it, or null when it does not read. */
function readItem(record: ScreenwalkRegistration, part: (typeof STAMPED_PARTS)[number], item: unknown): unknown {
  const read = toScreenwalkRegistration({ ...record, [part]: [item] })
  return read ? (read[part] as unknown[])[0] ?? null : null
}

/**
 * An item given without `by` or `at` that reads exactly as the record's item of the same id keeps that item's own
 * `by` and `at`: an unchanged relation stays recorded by whoever recorded it. A changed item is stamped by the amender.
 */
function carryStamps(record: ScreenwalkRegistration, part: string, value: unknown): unknown {
  if (part === "coverage") {
    const c = obj(value)
    const before = record.coverage
    if (!c || !before || (c.by !== undefined && c.at !== undefined)) return value
    const candidate = { ...c, by: c.by ?? before.by, at: c.at ?? before.at }
    const read = toScreenwalkRegistration({ ...record, coverage: candidate })?.coverage
    return read && same(read, before) ? candidate : value
  }
  if (part === "knowledge") {
    const k = obj(value)
    const given = k && Array.isArray(k.segmentations) ? k.segmentations : null
    if (!k || !given) return value
    const existing = record.knowledge.segmentations ?? []
    const segmentations = given.map((item) => {
      const o = obj(item)
      if (!o || typeof o.id !== "string" || (o.by !== undefined && o.at !== undefined)) return item
      const before = existing.find((x) => x.id === o.id)
      if (!before) return item
      const candidate = { ...o, by: o.by ?? before.by, at: o.at ?? before.at }
      const read = toScreenwalkRegistration({ ...record, knowledge: { ...record.knowledge, segmentations: [candidate] } })?.knowledge.segmentations?.[0]
      return read && same(read, before) ? candidate : item
    })
    return { ...k, segmentations }
  }
  const stamped = STAMPED_PARTS.find((p) => p === part)
  if (!stamped || !Array.isArray(value)) return value
  const existing = record[stamped] as unknown as { id: string; by?: string; at?: string }[]
  return value.map((item) => {
    const o = obj(item)
    if (!o || typeof o.id !== "string" || (o.by !== undefined && o.at !== undefined)) return item
    const before = existing.find((x) => x.id === o.id)
    if (!before) return item
    const candidate = { ...o, by: o.by ?? before.by, at: o.at ?? before.at }
    const read = readItem(record, stamped, candidate)
    return read && same(read, before) ? candidate : item
  })
}

/** The record's value for a part, the way an amendment changes it. */
function partOf(record: ScreenwalkRegistration, part: string): unknown {
  return part === "test" ? record.test === true : (record as unknown as Record<string, unknown>)[part]
}

/**
 * Read an entry sent for a walk already registered (Guillaume's brief of 2026-11-26): the same entry a registration
 * takes, whole or in part. Each part it gives is compared with the record as the record reads it; only the parts that
 * differ are amended, each whole. Parts it does not give are left as they stand. Refuses an entry naming another walk.
 */
export function amendmentFromEntry(record: ScreenwalkRegistration, raw: unknown, input: { by: string; at: string }): EntryAmendment {
  const out: EntryAmendment = { parts: {}, unchanged: [], ignored: [], problems: [] }
  const entry = obj(raw)
  if (!entry) {
    out.problems.push({ path: "(the body)", problem: "must be a JSON object: the walk's entry" })
    return out
  }
  if (typeof entry.screenwalk === "string") {
    const id = entry.screenwalk.trim().toLowerCase().replace(/^miadi-screenwalk:(\/\/)?/, "").replace(/^screenwalk-/, "")
    if (id !== record.screenwalk) out.problems.push({ path: "screenwalk", problem: `names ${id}; this amendment is of ${record.screenwalk}` })
  }
  const round = openRound(record) ?? record.rounds[record.rounds.length - 1]
  for (const [key, value] of Object.entries(entry)) {
    if ((AMEND_ENTRY_CONTROL as readonly string[]).includes(key)) continue
    if ((CREATE_ONLY_KEYS as readonly string[]).includes(key)) {
      out.ignored.push(key)
      continue
    }
    if (!(AMEND_PARTS as readonly string[]).includes(key)) {
      out.problems.push({ path: key, problem: `is not a field of an entry; the parts an amendment replaces are: ${AMEND_PARTS.join(", ")}` })
      continue
    }
    if (key === "test" && value === true && !record.test) {
      out.problems.push({ path: "test", problem: "a registered walk does not become a test record through a correction: a test record leaves its episode's card and is removable" })
      continue
    }
    if (key === "proposal") {
      if (same(toNames(value), round?.proposal ?? {})) out.unchanged.push(key)
      else out.parts.proposal = value
      continue
    }
    if (key === "basis") {
      if ((typeof value === "string" ? text(value, 4000) : undefined) === round?.basis) out.unchanged.push(key)
      else out.parts.basis = value
      continue
    }
    const given = carryStamps(record, key, value)
    let differs = true
    try {
      const alone = amendRegistration(record, { parts: { [key]: given }, note: "(compared, not written)", by: input.by, at: input.at, expectedRevision: record.revision })
      differs = !same(partOf(alone, key), partOf(record, key))
    } catch {
      // A part that does not pass alone is amended, so the whole amendment reports its problems in full.
    }
    if (differs) out.parts[key] = given
    else out.unchanged.push(key)
  }
  return out
}

/** What a correction changes inside one part: the items it adds, removes or changes, by id, or the fields it changes. */
export interface PartChange {
  part: string
  added: string[]
  removed: string[]
  changed: string[]
  /** How each item reads on the record page, by id: "continues the shoot of miadi-screenwalk:2611260729-002". */
  labels?: Record<string, string>
}

/** One item of a part as a person reads it on the record page. */
function itemWords(part: string, item: Record<string, unknown>): string {
  if (part === "relations") return `${RELATION_WORDS[item.kind as RelationKind]?.out ?? String(item.kind)} ${String(item.target)}${item.label ? ` (${String(item.label)})` : ""}`
  if (part === "names") return `"${String(item.heard)}"${item.likely ? `, likely ${String(item.likely)}` : ""}`
  if (part === "notices") return `${String(item.kind)}: ${String(item.text)}`
  if (part === "resupply") return String(item.ask)
  return String(item.label ?? item.id)
}

/** What an amendment changes, part by part, read from the record before and after: what a person sees before confirming. */
export function amendmentChanges(before: ScreenwalkRegistration, after: ScreenwalkRegistration, parts: string[]): PartChange[] {
  const byId = (part: string, a: { id: string }[], b: { id: string }[]) => {
    const added = b.filter((y) => !a.some((x) => x.id === y.id))
    const removed = a.filter((x) => !b.some((y) => y.id === x.id))
    const changed = b.filter((y) => a.some((x) => x.id === y.id && !same(x, y)))
    const labels = Object.fromEntries([...added, ...removed, ...changed].map((x) => [x.id, itemWords(part, x as unknown as Record<string, unknown>)]))
    return { added: added.map((x) => x.id), removed: removed.map((x) => x.id), changed: changed.map((x) => x.id), labels }
  }
  const fields = (a: unknown, b: unknown) => {
    const x = obj(a) ?? {}
    const y = obj(b) ?? {}
    return [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => !same(x[k], y[k]))
  }
  return parts.map((part) => {
    if ((STAMPED_PARTS as readonly string[]).includes(part)) return { part, ...byId(part, partOf(before, part) as { id: string }[], partOf(after, part) as { id: string }[]) }
    if (part === "proposal" || part === "basis") {
      const a = openRound(before) ?? before.rounds[before.rounds.length - 1]
      const b = openRound(after) ?? after.rounds[after.rounds.length - 1]
      return { part, added: [], removed: [], changed: part === "basis" ? ["basis"] : fields(a?.proposal, b?.proposal) }
    }
    if (part === "test") return { part, added: [], removed: [], changed: ["test"] }
    if (part === "stages") {
      const changed = after.stages.filter((s) => !same(s, before.stages.find((b) => b.key === s.key))).map((s) => s.key)
      return { part, added: [], removed: [], changed, labels: Object.fromEntries(changed.map((k) => [k, `the ${k} step`])) }
    }
    return { part, added: [], removed: [], changed: fields(partOf(before, part), partOf(after, part)) }
  })
}

/** The door's own description, from the spec it checks: every field, required or not, its type and allowed values. */
export function entryDescription(): { schema: string; fields: Record<string, Record<string, EntryField>>; amend_parts: readonly string[] } {
  return { schema: SCREENWALK_REGISTRATION_SCHEMA, fields: ENTRY_SPEC, amend_parts: AMEND_PARTS }
}
