/**
 * A draft shown to one reader, and that reader's question about it (jgwill/Miadi#1023).
 *
 * The author of a draft chooses a person and shows them that one draft. The reader
 * sees it by its relations: its state, its team, the session it would start, and the
 * addresses, packages and capabilities it touches, limited to what they can open.
 * This is the observer of Episode 548 (pre-session-draft-audience.md, W3), for one
 * draft instead of all of them. It never carries the words, the pane, the host's
 * actor, the digest, a path, a repository or an issue.
 *
 * The reader may ask what the draft implies. The request is a record on the author's
 * side. A reading by the advance gate of Episode 564 that says `advance` approves it;
 * any other request waits for the author, who approves or declines it on the Drafts
 * card. An approved request is answered with wording about the draft, written by an
 * agent that reads the draft on its host. The wording is refused when it repeats a
 * run of the draft's own words.
 *
 * React-free. Its one import is lib/tide-drafts.ts, so it is tested directly:
 * tests/tide-draft-readers.test.mjs.
 */

import { projectDraft } from "./tide-drafts"

/** A draft's id as tide writes it. */
export const DRAFT_ID = /^[0-9a-f]{12,64}$/
/** A request's id: 64 random bits. */
export const REQUEST_ID = /^[0-9a-f]{16}$/
/** A wheel person id: `node:<kind>:<digits>:<suffix>`. */
export const READER_PERSON_ID = /^node:[a-z]+:\d+:[a-z0-9]+$/
export const READER_CIRCLE_ID = /^node:circle:\d+:[a-z0-9]+$/

/** How many people one draft is shown to, and how many requests it keeps. */
export const SHOWN_TO_MAX = 12
export const REQUESTS_MAX = 40
export const WORDING_MAX = 1500
/** How many of the draft's words in a row a wording may repeat before it is the draft's words. */
export const QUOTE_RUN = 8

/** Who did something to a record. The writer token and the tailnet name no person. */
export interface ReaderActor {
  kind: "person" | "writer token" | "tailnet"
  id?: string
  name?: string
}

export interface DraftShowing {
  person: string
  name: string
  by: ReaderActor
  at: string
}

export interface DraftCircleShowing {
  circle: string
  name: string
  by: ReaderActor
  at: string
}

export type ImplicationState = "asked" | "approved" | "declined" | "answered"

/** The bands of Episode 564's advance gate (advance-gate-261114/advance-gate.mjs). */
export const GATE_BANDS = ["advance", "hold_for_person", "look_first", "seat_reads"] as const
export type GateBand = (typeof GATE_BANDS)[number]

export interface ImplicationRequest {
  id: string
  draft: string
  asked_by: { id: string; name: string }
  asked_at: string
  /** The draft's version when the reader asked. */
  version: number
  state: ImplicationState
  /** What the advance gate read, when a seat ran it on this request. */
  gate?: { band: GateBand; decision_id: string | null; by: ReaderActor; at: string }
  decided?: { verdict: "approved" | "declined"; how: "gate" | "person"; by: ReaderActor; at: string }
  /**
   * The prepared session (jgwill/Miadi#1022) the approval set down for the agent that answers:
   * the author starts it from the cockpit. Absent when none could be prepared.
   */
  prepared?: string
  answer?: { wording: string; by: ReaderActor; at: string; version: number | null }
}

/** Everything kept about who reads one draft. */
export interface DraftReaders {
  draft: string
  shown_to: DraftShowing[]
  shown_to_circles?: DraftCircleShowing[]
  requests: ImplicationRequest[]
}

export const emptyReaders = (draft: string): DraftReaders => ({ draft, shown_to: [], requests: [] })

/** The newest grant that reaches this reader. A direct grant survives loss of circle access. */
export function showingFor(
  record: DraftReaders, person: string, circles: ReadonlySet<string>, preview = false,
): DraftShowing | DraftCircleShowing | undefined {
  const grants = [
    ...record.shown_to.filter((s) => preview || s.person === person),
    ...(record.shown_to_circles ?? []).filter((s) => preview || circles.has(s.circle)),
  ]
  return grants.reduce<DraftShowing | DraftCircleShowing | undefined>((latest, grant) =>
    !latest || grant.at > latest.at ? grant : latest, undefined)
}

// ── What the reader sees of the draft ─────────────────────────────────────────

/** The states in which a draft is still being prepared. */
const PREPARING = new Set(["preparing", "typing", "parked", "restored", "restoring", "ready"])

export const isPreparingDraft = (state: string): boolean => PREPARING.has(state)

export interface ReaderDraft {
  id: string
  state: string
  /** False once the draft was sent, cleared, withdrawn or otherwise closed: its relations are no longer shown. */
  preparing: boolean
  team: string | null
  target_session: string | null
  version: number
  changed_at: string | null
  /** A ready draft's moment, or null when a scheduler judges it or it is not ready. */
  send_at: string | null
  scheduler: string | null
  labels: { addresses?: string[]; packages?: string[]; capabilities?: string[] }
  /** The tmux session the draft became once it started, and when (jgwill/Miadi#1080). Null before. */
  started_session: string | null
  started_at: string | null
}

/**
 * One draft for the reader it is shown to. Built field by field from the observer's
 * projection, so nothing tide adds later reaches the reader by default. `openable`
 * holds the ceremony and circle addresses this reader is seated in. Null when the row
 * is not a mctgo draft.
 */
export function readerDraft(raw: unknown, openable: ReadonlySet<string> = new Set()): ReaderDraft | null {
  const card = projectDraft(raw, "observer", openable)
  if (!card || card.kind !== "mctgo") return null
  const preparing = isPreparingDraft(card.state)
  const labels: ReaderDraft["labels"] = {}
  if (preparing) {
    for (const kind of ["addresses", "packages", "capabilities"] as const) {
      const values = card.labels[kind]
      if (values?.length) labels[kind] = values
    }
  }
  return {
    id: card.id,
    state: card.state,
    preparing,
    team: card.team,
    target_session: card.target_session,
    version: card.version,
    changed_at: card.changed_at,
    send_at: preparing ? card.send_at : null,
    scheduler: preparing ? card.scheduler : null,
    labels,
    started_session: card.started_session,
    started_at: card.started_at,
  }
}

// ── The reader's question ─────────────────────────────────────────────────────

/** What the reader sees of their own request: its state and, once answered, the wording. */
export interface ReaderRequest {
  id: string
  asked_at: string
  state: ImplicationState
  wording?: string
  answered_at?: string
  /** The draft's version the wording is about. */
  about_version?: number | null
}

export function readerRequest(request: ImplicationRequest): ReaderRequest {
  const view: ReaderRequest = { id: request.id, asked_at: request.asked_at, state: request.state }
  if (request.state === "answered" && request.answer) {
    view.wording = request.answer.wording
    view.answered_at = request.answer.at
    view.about_version = request.answer.version
  }
  return view
}

/** This reader's newest request for the draft, or null. */
export function latestRequestOf(record: Pick<DraftReaders, "requests"> | null, person: string): ImplicationRequest | null {
  const own = (record?.requests ?? []).filter((r) => r.asked_by.id === person)
  return own.length ? own.reduce((a, b) => (a.asked_at >= b.asked_at ? a : b)) : null
}

/** Whether a request still waits for a decision or an answer. */
export const isOpenRequest = (request: Pick<ImplicationRequest, "state">): boolean => request.state === "asked" || request.state === "approved"

/**
 * Why this person may not ask now, or null when they may: the draft is shown to them,
 * it is still being prepared, and no request of theirs is still open.
 */
export function askRefusal(record: DraftReaders | null, person: string, draft: Pick<ReaderDraft, "preparing"> | null, circles: ReadonlySet<string> = new Set()): string | null {
  if (!record || !showingFor(record, person, circles)) return "This draft is not shown to you."
  if (!draft?.preparing) return "This draft is no longer being prepared."
  const latest = latestRequestOf(record, person)
  if (latest && isOpenRequest(latest)) return "Your earlier request is still open."
  if ((record?.requests.length ?? 0) >= REQUESTS_MAX) return "This draft holds as many requests as it keeps."
  return null
}

export type Transition = { request: ImplicationRequest } | { error: string }

/**
 * The advance gate's reading of a request. `advance` is a clear case: the request is
 * approved by the gate. Any other band is kept on the request, which goes on waiting
 * for the author.
 */
export function gateRead(request: ImplicationRequest, band: unknown, decisionId: unknown, by: ReaderActor, at: string): Transition {
  if (request.state !== "asked") return { error: `The request is ${request.state}: the gate reads a request that waits.` }
  if (typeof band !== "string" || !(GATE_BANDS as readonly string[]).includes(band)) return { error: `band is one of ${GATE_BANDS.join(", ")}.` }
  const decision_id = typeof decisionId === "string" && /^[\w.:-]{1,80}$/.test(decisionId) ? decisionId : null
  const gate = { band: band as GateBand, decision_id, by, at }
  if (band !== "advance") return { request: { ...request, gate } }
  return { request: { ...request, gate, state: "approved", decided: { verdict: "approved", how: "gate", by, at } } }
}

/** The author's decision on a request that waits. */
export function decideRequest(request: ImplicationRequest, verdict: unknown, by: ReaderActor, at: string): Transition {
  if (request.state !== "asked") return { error: `The request is ${request.state}: only one that waits is decided.` }
  if (verdict !== "approved" && verdict !== "declined") return { error: "The decision is approved or declined." }
  return { request: { ...request, state: verdict, decided: { verdict, how: "person", by, at } } }
}

const words = (text: string): string[] => text.toLowerCase().split(/\s+/).filter(Boolean)

/**
 * Whether `wording` repeats `run` of the draft's words in a row. The answer is wording
 * about the draft; a run of its own words would be the draft's words reaching the reader.
 */
export function quotesDraft(wording: string, draftText: string, run: number = QUOTE_RUN): boolean {
  const source = words(draftText)
  const said = words(wording)
  if (source.length < run || said.length < run) return false
  const runs = new Set<string>()
  for (let i = 0; i + run <= source.length; i += 1) runs.add(source.slice(i, i + run).join(" "))
  for (let i = 0; i + run <= said.length; i += 1) if (runs.has(said.slice(i, i + run).join(" "))) return true
  return false
}

/**
 * The answer to an approved request. `draftText` is the draft as its host holds it,
 * read by the route for this check alone and kept nowhere.
 */
export function answerRequest(request: ImplicationRequest, wording: unknown, draftText: string, by: ReaderActor, at: string, version: number | null): Transition {
  if (request.state !== "approved") return { error: `The request is ${request.state}: only an approved request is answered.` }
  const text = typeof wording === "string" ? wording.trim() : ""
  if (!text) return { error: "wording is the answer, in words about the draft." }
  if (text.length > WORDING_MAX) return { error: `wording holds at most ${WORDING_MAX} characters.` }
  if (quotesDraft(text, draftText)) return { error: `The wording repeats ${QUOTE_RUN} of the draft's words in a row. Say what the draft implies in other words: its words stay with its author.` }
  return { request: { ...request, state: "answered", answer: { wording: text, by, at, version } } }
}

// ── The agent that answers ────────────────────────────────────────────────────

/**
 * The session prepared for an approved request, as its record stands when the author reads it:
 * whether it still waits, was started (and under which name) or was withdrawn. Null when the
 * record cannot be read.
 */
export interface AnsweringSession {
  id: string
  state: "waiting" | "started" | "withdrawn"
  /** The name proposed for the session, without its minute. */
  session: string
  /** The name it was started under, once started. */
  started_as?: string
}

/** A request as the author's Drafts card receives it. */
export type AuthorRequest = ImplicationRequest & { agent?: AnsweringSession | null }

/** The team and the name proposed for the session that answers. The author may change the name before the start. */
export const ANSWERING_TEAM = "T8"
export const answeringSession = (draft: string): string => `t8-draft-implication-${draft.slice(0, 8)}`

/**
 * The first prompt of the session that answers one approved request. It names the draft and the
 * request by id and carries no word of the draft: the agent reads the draft where it is.
 */
export function answeringPrompt(request: Pick<ImplicationRequest, "id" | "draft" | "version">, targetSession: string | null): string {
  return [
    `A reader the author showed draft ${request.draft} to asked what it implies (request ${request.id}, about version ${request.version}, jgwill/Miadi#1023). Its author approved an answer. You write it.`,
    `Read the header of scripts/tide/draft-implication.mjs. Read the draft where it is: \`tide drafts list --json --text\` gives the words of draft ${request.draft}${targetSession ? `, the line that would start ${targetSession}` : ""}. Read its labels, and open what they name (the episode, each capability's page) as far as you need.`,
    "Write what the draft implies for someone who follows the factory's work without taking part in this session: the work it would start, what it touches, what it would change, what it leaves open. Plain sentences, at most 1,200 characters, in your own words. Do not quote the draft, and name nothing by a path.",
    `Save the wording to a file in your scratchpad and send it: \`node scripts/tide/draft-implication.mjs answer ${request.draft} ${request.id} --wording-file <file>\`. If the door refuses it because it repeats the draft's words, rewrite it and send it again.`,
    "Send nothing to anyone else and change no file. Do not send, change or withdraw the draft. Then say what you wrote, and stop.",
  ].join("\n\n")
}

// ── What the author sees ──────────────────────────────────────────────────────

/** Per draft, for the Drafts card's rows: how many people it is shown to and how many requests wait for the author. */
export interface ReadersSummary {
  shown: number
  /** Requests in `asked`: they wait for the author's decision. */
  asks: number
}

export function summarize(record: DraftReaders): ReadersSummary {
  return { shown: record.shown_to.length + (record.shown_to_circles ?? []).length, asks: record.requests.filter((r) => r.state === "asked").length }
}

/** The reader's page for a draft, as a path of this app. */
export const readerPath = (draft: string): string => `/drafts/${draft}`
