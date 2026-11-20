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
 * Pure: no fs, no fetch, no clock and no random source. The caller passes `at` and ids. Self-contained (no
 * relative import), so a host can read this file from source. Ref: jgwill/Miadi#1016.
 */

export const SCREENWALK_REGISTRATION_SCHEMA = "miadi.screenwalk-registration/1"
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
  title?: string
  description?: string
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
}

export interface Aspect extends Provenance {
  aspect: string
  ranges: TimeRange[]
}

export interface SourceCited extends Provenance {
  citation: string
  /** Where in the video it is named, when known. */
  at?: string
}

export interface QuestionCarried extends Provenance {
  text: string
  at?: string
}

export interface TranscriptPart extends TimeRange, Provenance {
  text: string
}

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
  observations?: (Provenance & { kind: string; text: string; at?: string })[]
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
  editing: RegistrationEditing
  /** Later steps keep their parts here, under their own key, until the schema names them. */
  extensions?: Record<string, unknown>
}

export class RegistrationError extends Error {
  constructor(
    readonly code: "invalid" | "conflict" | "not_open" | "no_round",
    message: string,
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

/** Problems with a proposal, in words: empty when it can be reviewed. */
export function proposalProblems(proposal: NamesProposal, screenwalk?: string): string[] {
  const problems: string[] = []
  if (!NAME_FIELDS.some((f) => text(proposal[f]))) problems.push("A proposal names at least one of: safe title, title, description.")
  if (proposal.safe_title) problems.push(...safeTitleProblems(proposal.safe_title, screenwalk))
  if (proposal.title && proposal.title.length > 100) problems.push(`A YouTube title is 100 characters at most; this one has ${proposal.title.length}.`)
  if (proposal.description && proposal.description.length > 5000) problems.push(`A YouTube description is 5000 characters at most; this one has ${proposal.description.length}.`)
  return problems
}

function toNames(raw: unknown): NamesProposal {
  const r = obj(raw) ?? {}
  const out: NamesProposal = {}
  for (const f of NAME_FIELDS) {
    const v = text(r[f], f === "description" ? 5000 : 300)
    if (v) out[f] = v
  }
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
  const segments: Segment[] = []
  for (const s of list(r.segments)) {
    const o = obj(s)
    const range = toRange(o)
    const label = o && text(o.label, 500)
    if (o && range && label) segments.push({ ...range, label, ...toProvenance(o) })
  }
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
    sources.push({ citation, ...(at ? { at } : {}), ...toProvenance(o) })
  }
  const questions: QuestionCarried[] = []
  for (const q of list(r.questions)) {
    const o = obj(q)
    const words = o && text(o.text, 1000)
    if (!o || !words) continue
    const at = text(o.at, 20)
    questions.push({ text: words, ...(at ? { at } : {}), ...toProvenance(o) })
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
    prompts.push(use)
  }
  const observations: NonNullable<RegistrationKnowledge["observations"]> = []
  for (const x of list(r.observations)) {
    const o = obj(x)
    const kind = o && text(o.kind, 80)
    const words = o && text(o.text, 2000)
    if (!o || !kind || !words) continue
    const at = text(o.at, 20)
    observations.push({ kind, text: words, ...(at ? { at } : {}), ...toProvenance(o) })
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
  return knowledge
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

/** The status the rounds give: the latest round's state, or proposed / needs review while it is open. */
export function registrationStatus(rounds: readonly ProposalRound[]): RegistrationStatus {
  const last = rounds[rounds.length - 1]
  if (!last) return "proposed"
  if (last.state === "open") return last.submitted ? "needs_review" : "proposed"
  return last.state
}

/**
 * Tolerant reader for a `registration.json`. Null when it names no screenwalk, no episode, no video URL or no
 * registering actor. Unknown parts are dropped; `extensions` is kept as it is.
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
    editing: toEditing(r.editing),
  }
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
  const items: Provenance[] = [...k.segments, ...(aspectsRepeatSegments(record) ? [] : k.aspects), ...k.sources, ...k.questions]
  return items.filter((i) => i.verification !== "verified").length
}

export function verificationSummary(record: ScreenwalkRegistration): Record<"segments" | "aspects" | "sources" | "questions", { verified: number; total: number }> {
  const count = (items: Provenance[]) => ({ verified: items.filter((i) => i.verification === "verified").length, total: items.length })
  const k = record.knowledge
  return { segments: count(k.segments), aspects: count(k.aspects), sources: count(k.sources), questions: count(k.questions) }
}

const mark = (p: Provenance) => (p.verification === "verified" ? "verified" : "unverified")

/**
 * What a model reads to become aware of the video and work on its aspects: the video, where its names stand,
 * its segments and aspects with their timeframes, sources, questions, transcript state and the prompts it was
 * questioned with, each item marked verified or unverified. Plain Markdown.
 */
export function registrationBrief(record: ScreenwalkRegistration): string {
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
  if (current.safe_title) lines.push(`- Safe title: ${current.safe_title}`)
  if (current.title) lines.push(`- Title: ${current.title}`)
  lines.push(`- Transcript: ${k.transcript.state}${k.transcript.source ? ` (${k.transcript.source})` : ""}${k.transcript.file ? `, in ${k.transcript.file}` : ""}. Items marked unverified come from a model that watched the video; check them against a transcript before quoting.`)
  if (current.description) lines.push("", "## Description", "", current.description)
  if (k.segments.length) {
    lines.push("", "## Segments")
    for (const s of k.segments) lines.push(`- ${s.start}–${s.end} ${s.label} (${mark(s)})`)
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
  if (k.prompts.length) {
    lines.push("", "## Prompts the video was questioned with")
    for (const p of k.prompts) lines.push(`- ${p.type}: ${p.asks}${p.address ? ` (${p.address})` : ""}${p.text_used === "described" ? "; the run's own words were not kept" : ""}`)
  }
  if (record.editing.cuts.length) {
    lines.push("", "## Cuts proposed for the editor")
    for (const c of record.editing.cuts) lines.push(`- ${c.start}–${c.end} ${c.purpose} (${c.state})`)
  }
  return lines.join("\n") + "\n"
}
