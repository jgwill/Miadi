/**
 * IGGY'S PORTAL, its two working records over the screenwalk registry: the DISCOVERY LOG (jgwill/Miadi#1242) and the
 * FOLLOWUP lifecycle (jgwill/Miadi#1241). Parent: jgwill/Miadi#1239.
 *
 * Both are related entities of a registration, never prose inside it: the registration stays the single source of
 * what the walk holds, and these records cite it (walk stamp and revision, a purpose segment's id).
 *
 * Each is kept as an append-only event log beside the registration, one JSON line per act, never rewritten:
 * `captures/screenwalk-<id>/discoveries.jsonl` and `captures/screenwalk-<id>/followups.jsonl`. A record's state is
 * read from its events (`discoveriesOf`, `followUpsOf`). The events are what a feed carries (jgwill/Miadi#1244).
 *
 * Every act carries its actor (from the token) and a capacity label (jgwill/Miadi#1233: capacity, mandate source,
 * on behalf of). A label the caller did not give is recorded as `unstated`, visibly, never filled in.
 *
 * Pure: no fs, no fetch, no clock and no random source. The caller passes `at`. Self-contained (no relative
 * import), so a host can read this file from source.
 */

export const SCREENWALK_DISCOVERY_FILE = "discoveries.jsonl"
export const DISCOVERY_EVENT_SCHEMA = "miadi.screenwalk-discovery-event/1"

/** A refusal in the portal's words: `invalid` is a bad input, `conflict` an act the record's state refuses, `not_found` an unknown id. */
export class PortalError extends Error {
  constructor(
    public code: "invalid" | "conflict" | "not_found",
    message: string,
  ) {
    super(message)
    this.name = "PortalError"
  }
}

// ── who acts, in which capacity, routed where ────────────────────────────────────────────────────────────────────

/** The same shape as the registration's actor: a person (wheel id) or an agent (named, with its session or seat). */
export interface PortalActor {
  kind: "person" | "agent"
  name: string
  /** The wheel id, `node:…`. */
  id?: string
  session?: string
  seat?: string
}

/**
 * The capacity an act is made in (jgwill/Miadi#1233, open: the shape is recorded, not ruled). `capacity` is the
 * caller's words ("registering agent", "Factory-mandated: #1241 build", "personal assistant of Guillaume"), or
 * `unstated` when none was given.
 */
export interface CapacityLabel {
  capacity: string
  mandate_source?: string
  on_behalf_of?: string
}

export const PORTAL_ROUTE_KINDS = ["goal", "subgoal", "issue", "pr", "session", "side-chat", "starter-prompt", "person", "held"] as const
export type PortalRouteKind = (typeof PORTAL_ROUTE_KINDS)[number]

/** Where a record was sent to be worked: routing does not move it, its state stays known here. */
export interface PortalRoute {
  kind: PortalRouteKind
  /** What it was routed to: `jgwill/Miadi#1241`, a goal id, a tmux session, a side chat's name. */
  ref: string
  note?: string
}

const text = (v: unknown, max = 4000): string | undefined => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined)

function required(v: unknown, what: string, max = 4000): string {
  const t = text(v, max)
  if (!t) throw new PortalError("invalid", `${what} is required.`)
  return t
}

function oneOf<T extends string>(v: unknown, list: readonly T[], what: string): T {
  if (typeof v === "string" && (list as readonly string[]).includes(v)) return v as T
  throw new PortalError("invalid", `${what} is one of: ${list.join(", ")}.`)
}

/** The capacity label an act carries: what the caller gave, or `unstated`. */
export function capacityOf(input: unknown): CapacityLabel {
  if (typeof input === "string") return { capacity: text(input, 200) ?? "unstated" }
  const c = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
  const label: CapacityLabel = { capacity: text(c.capacity, 200) ?? "unstated" }
  const mandate = text(c.mandate_source, 300)
  const behalf = text(c.on_behalf_of, 200)
  if (mandate) label.mandate_source = mandate
  if (behalf) label.on_behalf_of = behalf
  return label
}

export function routeOf(input: unknown, what = "route"): PortalRoute {
  const r = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
  const route: PortalRoute = { kind: oneOf(r.kind, PORTAL_ROUTE_KINDS, `${what}.kind`), ref: required(r.ref, `${what}.ref`, 400) }
  const note = text(r.note, 1000)
  if (note) route.note = note
  return route
}

/** Read an event log's text: one JSON object per line. A line that does not parse is refused, never skipped. */
export function parseEventLog<T>(content: string, file = "the log"): T[] {
  const out: T[] = []
  content.split("\n").forEach((line, i) => {
    if (!line.trim()) return
    try {
      out.push(JSON.parse(line) as T)
    } catch {
      throw new PortalError("invalid", `${file}, line ${i + 1}, is not JSON: the log is append-only and must be repaired by hand.`)
    }
  })
  return out
}

/** Who and when, for one act. */
export interface ActContext {
  at: string
  by: PortalActor
  capacity: CapacityLabel
  /** The last event the caller read (`seq`); the act is refused when the log moved since. */
  expected_seq?: number
}

function checkSeq(events: { seq: number }[], expected: number | undefined) {
  if (expected === undefined || expected === null) return
  const last = events.length ? events[events.length - 1].seq : 0
  if (Number(expected) !== last) throw new PortalError("conflict", `The log moved since it was read: its last event is ${last}, not ${expected}. Read it again.`)
}

const nextSeq = (events: { seq: number }[]) => (events.length ? events[events.length - 1].seq + 1 : 1)

// ── the Discovery log (jgwill/Miadi#1242) ─────────────────────────────────────────────────────────────────────────

export const DISCOVERY_KINDS = ["cannot-do", "missing-permission", "missing-data", "schema-gap", "name-unsettled", "transcription-absent", "other"] as const
export type DiscoveryKind = (typeof DISCOVERY_KINDS)[number]

/** new → triaged (routed | accepted-limitation | needs-decision) → resolved | wont-fix. */
export const DISCOVERY_STATES = ["new", "triaged", "resolved", "wont-fix"] as const
export type DiscoveryState = (typeof DISCOVERY_STATES)[number]

export const TRIAGE_OUTCOMES = ["routed", "accepted-limitation", "needs-decision"] as const
export type TriageOutcome = (typeof TRIAGE_OUTCOMES)[number]

export const SEVERITIES = ["low", "medium", "high"] as const
export type Severity = (typeof SEVERITIES)[number]

/**
 * The six acts that take a person's decision (deletion, credential, name, money, someone else's repository, outside
 * audience). A needs-decision item names the trigger it meets, or `none`: the trigger is recorded, never ruled here.
 */
export const SIX_TRIGGERS = ["deletion", "credential", "name", "money", "someone-elses-repository", "outside-audience"] as const
export type SixTrigger = (typeof SIX_TRIGGERS)[number]

/** `linked` and `unblocked` are the FollowUp side of the link (jgwill/Miadi#1241): a follow-up blocked by it, and the follow-ups its resolution unblocked. */
export const DISCOVERY_EVENTS = ["captured", "triaged", "routed", "noted", "resolved", "wont-fix", "linked", "unblocked"] as const
export type DiscoveryEventKind = (typeof DISCOVERY_EVENTS)[number]

export interface DiscoveryEvent {
  schema: typeof DISCOVERY_EVENT_SCHEMA
  seq: number
  discovery: string
  event: DiscoveryEventKind
  at: string
  by: PortalActor
  capacity: CapacityLabel
  data: Record<string, unknown>
}

export interface Discovery {
  id: string
  screenwalk: string
  /** The registration's revision the discovery was made on. */
  revision: number
  kind: DiscoveryKind
  description: string
  /** What the agent wanted to do. */
  wanted_action: string
  /** What she tried. */
  tried: string
  /** What answered: the refusal, the silence, the missing thing. */
  answered: string
  /** What stands in the way, in the agent's words. */
  blocked_by?: string
  /** Who discovered it, when another than who recorded it (an agent recording from a walk's record). */
  discovered_by: { name: string; kind?: "person" | "agent" }
  recorded_by: PortalActor
  capacity: CapacityLabel
  captured_at: string
  state: DiscoveryState
  triage: {
    outcome: TriageOutcome
    severity: Severity
    suggested_route: PortalRoute
    note?: string
    needs_decision?: { question: string; trigger: SixTrigger | "none"; reaches_person: boolean }
    at: string
    by: PortalActor
  } | null
  routed_to: (PortalRoute & { at: string; by: PortalActor })[]
  notes: { text: string; at: string; by: PortalActor }[]
  resolution: { link: string; note?: string; at: string; by: PortalActor } | null
  wont_fix: { reason: string; at: string; by: PortalActor } | null
  /** The follow-ups it was named as blocking (jgwill/Miadi#1241), and those its resolution unblocked. */
  blocks: string[]
  unblocked: string[]
  last_event_at: string
  /** Its events, in order: the history, append-only. */
  history: DiscoveryEvent[]
}

/** The Discoveries a log holds, each with its state read from its events, in the order they were captured. */
export function discoveriesOf(events: DiscoveryEvent[], screenwalk = ""): Discovery[] {
  const byId = new Map<string, Discovery>()
  for (const e of events) {
    const d = e.data ?? {}
    if (e.event === "captured") {
      byId.set(e.discovery, {
        id: e.discovery,
        screenwalk: (d.screenwalk as string) || screenwalk,
        revision: Number(d.revision) || 0,
        kind: d.kind as DiscoveryKind,
        description: d.description as string,
        wanted_action: d.wanted_action as string,
        tried: d.tried as string,
        answered: d.answered as string,
        ...(d.blocked_by ? { blocked_by: d.blocked_by as string } : {}),
        discovered_by: (d.discovered_by as Discovery["discovered_by"]) ?? { name: e.by.name, kind: e.by.kind },
        recorded_by: e.by,
        capacity: e.capacity,
        captured_at: e.at,
        state: "new",
        triage: null,
        routed_to: [],
        notes: [],
        resolution: null,
        wont_fix: null,
        blocks: [],
        unblocked: [],
        last_event_at: e.at,
        history: [e],
      })
      continue
    }
    const x = byId.get(e.discovery)
    if (!x) continue
    x.history.push(e)
    x.last_event_at = e.at
    if (e.event === "triaged") {
      x.state = "triaged"
      x.triage = { ...(d as Omit<NonNullable<Discovery["triage"]>, "at" | "by">), at: e.at, by: e.by }
      if (d.outcome === "routed") x.routed_to.push({ ...(d.suggested_route as PortalRoute), at: e.at, by: e.by })
    } else if (e.event === "routed") x.routed_to.push({ ...(d.route as PortalRoute), at: e.at, by: e.by })
    else if (e.event === "noted") x.notes.push({ text: d.text as string, at: e.at, by: e.by })
    else if (e.event === "resolved") {
      x.state = "resolved"
      x.resolution = { link: d.link as string, ...(d.note ? { note: d.note as string } : {}), at: e.at, by: e.by }
    } else if (e.event === "wont-fix") {
      x.state = "wont-fix"
      x.wont_fix = { reason: d.reason as string, at: e.at, by: e.by }
    } else if (e.event === "linked") {
      if (!x.blocks.includes(d.followup as string)) x.blocks.push(d.followup as string)
    } else if (e.event === "unblocked") {
      for (const f of (d.followups as string[]) ?? []) if (!x.unblocked.includes(f)) x.unblocked.push(f)
    }
  }
  return [...byId.values()]
}

export interface DiscoveryCapture {
  kind?: unknown
  description?: unknown
  wanted_action?: unknown
  tried?: unknown
  answered?: unknown
  blocked_by?: unknown
  discovered_by?: unknown
}

/**
 * Capture a discovery, mid-registration, in one call: what was wanted, what was tried and what answered are
 * required; the kind is `other` when none is given. Returns the event to append; its id is `d-<n>` in the walk.
 */
export function captureDiscovery(events: DiscoveryEvent[], walk: { screenwalk: string; revision: number }, input: DiscoveryCapture, ctx: ActContext): DiscoveryEvent {
  checkSeq(events, ctx.expected_seq)
  const wanted = required(input.wanted_action, "wanted_action (what you wanted to do)")
  const tried = required(input.tried, "tried (what you tried)")
  const answered = required(input.answered, "answered (what answered)")
  const kind = input.kind === undefined || input.kind === null || input.kind === "" ? "other" : oneOf(input.kind, DISCOVERY_KINDS, "kind")
  const who = (input.discovered_by && typeof input.discovered_by === "object" ? input.discovered_by : typeof input.discovered_by === "string" ? { name: input.discovered_by } : null) as Record<string, unknown> | null
  const discoveredBy = who && text(who.name, 120) ? { name: text(who.name, 120)!, ...(who.kind === "person" || who.kind === "agent" ? { kind: who.kind } : {}) } : { name: ctx.by.name, kind: ctx.by.kind }
  const n = events.filter((e) => e.event === "captured").length + 1
  const blockedBy = text(input.blocked_by, 1000)
  return {
    schema: DISCOVERY_EVENT_SCHEMA,
    seq: nextSeq(events),
    discovery: `d-${n}`,
    event: "captured",
    at: ctx.at,
    by: ctx.by,
    capacity: ctx.capacity,
    data: {
      screenwalk: walk.screenwalk,
      revision: walk.revision,
      kind,
      description: text(input.description, 4000) ?? wanted,
      wanted_action: wanted,
      tried,
      answered,
      ...(blockedBy ? { blocked_by: blockedBy } : {}),
      discovered_by: discoveredBy,
    },
  }
}

export type DiscoveryAct =
  | { act: "triage"; outcome: unknown; severity: unknown; suggested_route: unknown; note?: unknown; question?: unknown; trigger?: unknown }
  | { act: "route"; route: unknown }
  | { act: "note"; text: unknown }
  | { act: "resolve"; link: unknown; note?: unknown }
  | { act: "wont-fix"; reason: unknown }

const DISCOVERY_ACT_NAMES = ["triage", "route", "note", "resolve", "wont-fix"] as const

/** One act on a discovery, checked against its state. Returns the event to append. */
export function discoveryAct(events: DiscoveryEvent[], id: string, input: DiscoveryAct | Record<string, unknown>, ctx: ActContext): DiscoveryEvent {
  checkSeq(events, ctx.expected_seq)
  const current = discoveriesOf(events).find((d) => d.id === id)
  if (!current) throw new PortalError("not_found", `No discovery ${id} in this walk's log.`)
  const a = input as Record<string, unknown>
  const act = oneOf(a.act, DISCOVERY_ACT_NAMES, "act")
  const open = current.state === "new" || current.state === "triaged"
  const base = { schema: DISCOVERY_EVENT_SCHEMA, seq: nextSeq(events), discovery: id, at: ctx.at, by: ctx.by, capacity: ctx.capacity } as const
  if (act === "note") return { ...base, event: "noted", data: { text: required(a.text, "text", 4000) } }
  if (!open) throw new PortalError("conflict", `Discovery ${id} is ${current.state}: it takes notes only.`)
  if (act === "route") return { ...base, event: "routed", data: { route: routeOf(a.route) } }
  if (act === "triage") {
    const outcome = oneOf(a.outcome, TRIAGE_OUTCOMES, "outcome")
    const data: Record<string, unknown> = {
      outcome,
      severity: oneOf(a.severity, SEVERITIES, "severity"),
      suggested_route: routeOf(a.suggested_route, "suggested_route"),
    }
    const note = text(a.note, 2000)
    if (note) data.note = note
    if (outcome === "needs-decision") {
      const trigger = oneOf(a.trigger, [...SIX_TRIGGERS, "none"] as const, "trigger (one of the six, or none)")
      data.needs_decision = { question: required(a.question, "question (the decision needed)", 2000), trigger, reaches_person: trigger !== "none" }
    }
    return { ...base, event: "triaged", data }
  }
  if (act === "resolve") {
    const note = text(a.note, 2000)
    return { ...base, event: "resolved", data: { link: required(a.link, "link (what resolved it)", 400), ...(note ? { note } : {}) } }
  }
  return { ...base, event: "wont-fix", data: { reason: required(a.reason, "reason", 2000) } }
}

/** "What agents are hitting": open discoveries across walks, counted by kind. */
export function discoveryAggregate(walks: { screenwalk: string; discoveries: Discovery[] }[], options: { state?: DiscoveryState | "open" | "all"; kind?: DiscoveryKind } = {}) {
  const wanted = options.state ?? "open"
  const items = walks
    .flatMap((w) => w.discoveries.map((d) => ({ ...d, screenwalk: d.screenwalk || w.screenwalk })))
    .filter((d) => (wanted === "all" ? true : wanted === "open" ? d.state === "new" || d.state === "triaged" : d.state === wanted))
    .filter((d) => !options.kind || d.kind === options.kind)
    .sort((a, b) => Date.parse(b.captured_at) - Date.parse(a.captured_at))
  const by_kind: Record<string, number> = {}
  for (const k of DISCOVERY_KINDS) by_kind[k] = 0
  for (const d of items) by_kind[d.kind] += 1
  return { state: wanted, total: items.length, by_kind, walks: new Set(items.map((d) => d.screenwalk)).size, items }
}

// ── the FollowUp lifecycle (jgwill/Miadi#1241) ───────────────────────────────────────────────────────────────────

export const SCREENWALK_FOLLOWUP_FILE = "followups.jsonl"
export const FOLLOWUP_EVENT_SCHEMA = "miadi.screenwalk-followup-event/1"

/**
 * candidate → open → claimed → in_progress → blocked → contributed → verified → done; plus declined, superseded,
 * reopened. `contributed` is not completion: evidence exists and waits for a named verifier (Episode 590's semantics).
 */
export const FOLLOWUP_STATES = ["candidate", "open", "claimed", "in_progress", "blocked", "contributed", "verified", "done", "declined", "superseded", "reopened"] as const
export type FollowUpState = (typeof FOLLOWUP_STATES)[number]

/** The Cosmo report template's FollowUp kinds (screenwalk-report-template-261126), and `action` for work a walk names. */
export const FOLLOWUP_KINDS = ["research-question", "starter-prompt", "session-to-trigger", "note", "action"] as const
export type FollowUpKind = (typeof FOLLOWUP_KINDS)[number]

/** No citation, not a FollowUp: a purpose segment, a knowledge question, a validation-pass step, a Discovery, or a person's named addition. */
export const FOLLOWUP_SOURCE_KINDS = ["segment", "question", "validation", "discovery", "addition"] as const
export type FollowUpSourceKind = (typeof FOLLOWUP_SOURCE_KINDS)[number]

export const EVIDENCE_KINDS = ["registry-revision", "media", "youtube", "goal", "issue", "pr", "ceremony-turn", "file", "commit"] as const
export type EvidenceKind = (typeof EVIDENCE_KINDS)[number]

export const VERIFICATION_METHODS = ["registry-read-back", "watch-page", "listening", "file-check"] as const
export type VerificationMethod = (typeof VERIFICATION_METHODS)[number]

export const FOLLOWUP_EVENTS = ["born", "confirmed", "claimed", "released", "started", "noted", "routed", "blocked", "unblocked", "evidence-added", "contributed", "verified", "done", "declined", "superseded", "reopened", "take-up-read", "take-up-ruled"] as const
export type FollowUpEventKind = (typeof FOLLOWUP_EVENTS)[number]

/**
 * What the take-up model answers about a FollowUp (`FollowUpTakeUp`, Episode 587, on Guillaume's take of 2026-12-22:
 * the obvious follow-ups need no person's yes). The model never changes a state: its answer is a `take-up-read` event,
 * a person's correction a `take-up-ruled` one, and both stay in the log. jgwill/Miadi#1323.
 */
export const TAKE_UP_OUTCOMES = ["agent_now", "person_first", "done_already", "carried_elsewhere", "not_a_task"] as const
export type TakeUpOutcome = (typeof TAKE_UP_OUTCOMES)[number]

/** Each answer in plain words, as a row says it, and as a count says it. */
export const TAKE_UP_WORDS: Record<TakeUpOutcome, { row: string; count: string }> = {
  agent_now: { row: "An agent can take this", count: "for an agent" },
  person_first: { row: "A person comes first", count: "for a person" },
  done_already: { row: "May be finished: its proof is looked for first", count: "maybe finished" },
  carried_elsewhere: { row: "Another record may carry this", count: "maybe elsewhere" },
  not_a_task: { row: "Not a task", count: "not a task" },
}

/** What whoever takes a FollowUp up does first: the model was given titles, not finished work. */
export const TAKE_UP_LEAD = "An answer is a lead, not a proof. Look first for the proof that the work is finished, and do the work if it is not."

export interface TakeUpReading {
  outcome: TakeUpOutcome
  /** The model's rule that gave it, from 1, and its words. */
  rule: number | null
  because?: string
  /** The records nearest in words that the model was given, a line each: `owner/repo#n · state · title`, or `walk <stamp>/<id> · later follow-up · words`. */
  records?: string[]
  decision_id: string
  model: { name: string; version: string; sha256: string }
  at: string
  by: PortalActor
}

export interface TakeUpRuling {
  outcome: TakeUpOutcome
  words: string
  /** The run it answers. */
  decision_id: string
  at: string
  by: PortalActor
}

export interface TakeUp {
  /** The answer that stands: the person's latest ruling, else the model's latest reading. */
  standing: { outcome: TakeUpOutcome; from: "ruling" | "reading" } | null
  /** Every run, in order: a second one hides nothing. */
  readings: TakeUpReading[]
  rulings: TakeUpRuling[]
}

/**
 * The stale flag: open or reopened, unclaimed, no event for N days. Guillaume confirmed 14 days on 2026-12-21
 * (jgwill/Miadi#1323). The flag reads N from one setting, and a server where that setting is absent answers `unset`
 * and flags nothing.
 */
export const FOLLOWUP_STALE = {
  state: "unset",
  confirmed_days: 14,
  setting: "MIADI_FOLLOWUP_STALE_DAYS",
  confirmed_by: "Guillaume",
  confirmed_on: "2026-12-21",
  recorded_in: "jgwill/Miadi#1323",
} as const

/**
 * Guillaume's hybrid (2026-12-21, jgwill/Miadi#1323): a walk's follow-ups are born by themselves at registration, all
 * as candidates, and a person promotes one to an open follow-up with the `confirm` act. It governs the walks
 * registered from the decision on; a walk registered before keeps the birth by an act and #1241's source rule.
 */
export const FOLLOWUPS_BORN_AT_REGISTRATION = {
  since: "2026-12-21T23:50:00.000Z",
  decided_by: "Guillaume",
  recorded_in: "jgwill/Miadi#1323",
} as const

/** The purpose lists whose segments become FollowUps: the work a walk names, and what it left unfinished. */
export const FOLLOWUP_BIRTH_PURPOSES = ["follow-up", "unfinished"] as const

export interface FollowUpSource {
  kind: FollowUpSourceKind
  /** The registration revision the citation was read from. */
  revision: number
  /** segment: the purpose list's id and the segment's id. */
  purpose?: string
  segment?: string
  start?: string
  end?: string
  /** question: its position in `knowledge.questions`, from 1. */
  question?: number
  /** validation: the step cited; discovery: its id, `d-<n>`. */
  ref?: string
  /** addition: the person who asked for it, and where they said it. */
  said_by?: string
  where?: string
  /** The cited words as they read at birth. */
  cited?: string
}

export interface Evidence {
  kind: EvidenceKind
  ref: string
  note?: string
  /** youtube: when and how the URL was read back. */
  read_back?: string
  at: string
  by: PortalActor
}

export interface FollowUpEvent {
  schema: typeof FOLLOWUP_EVENT_SCHEMA
  seq: number
  followup: string
  event: FollowUpEventKind
  at: string
  by: PortalActor
  capacity: CapacityLabel
  data: Record<string, unknown>
}

export interface FollowUp {
  id: string
  screenwalk: string
  text: string
  kind: FollowUpKind
  source: FollowUpSource
  /** Who the walk names for it: a historical fact, never a commitment. */
  named_in_walk: { name: string } | null
  state: FollowUpState
  born: { at: string; by: PortalActor; capacity: CapacityLabel }
  confirmed: { at: string; by: PortalActor } | null
  /** The Portal act of taking it on: timestamped, releasable. */
  claimed_by: { actor: PortalActor; at: string; capacity: CapacityLabel } | null
  routed_to: (PortalRoute & { at: string; by: PortalActor })[]
  evidence: Evidence[]
  /** The discoveries blocking it now. */
  blocked_by: string[]
  contributed: { by: PortalActor; at: string } | null
  verification: { verifier: PortalActor; method: VerificationMethod; note?: string; same_as_contributor: boolean; at: string } | null
  done: { by: PortalActor; at: string; evidence: Evidence[] } | null
  declined: { reason: string; decider: PortalActor; at: string } | null
  superseded: { link: string; by: PortalActor; at: string } | null
  reopened: number
  notes: { text: string; at: string; by: PortalActor }[]
  take_up: TakeUp
  /** The last event that says something about the work: the model's own answer is not one, so it never clears a stale flag. */
  last_event_at: string
  history: FollowUpEvent[]
}

/** The least of a registration a FollowUp's citation is checked against. */
export interface CitableRegistration {
  screenwalk: string
  revision: number
  /** When the walk was registered: what says whether its follow-ups are born by themselves. */
  registered?: { at: string }
  purposes: {
    id: string
    purpose: string
    label?: string
    /** `identical`: the list repeats another whole, so its own purpose was not answered. */
    duplicate_of?: { extent: string }
    segments: { id: string; label: string; start?: string; end?: string; owner?: { name: string } }[]
  }[]
  knowledge: { questions: { text: string }[] }
}

/** True for a walk registered from Guillaume's decision on: its follow-ups are born at registration, as candidates. */
export function bornAtRegistration(registration: Pick<CitableRegistration, "registered">): boolean {
  const at = Date.parse(registration.registered?.at ?? "")
  return Number.isFinite(at) && at >= Date.parse(FOLLOWUPS_BORN_AT_REGISTRATION.since)
}

const CLOSED: FollowUpState[] = ["done", "declined", "superseded"]

function sameActor(a: PortalActor | undefined | null, b: PortalActor | undefined | null): boolean {
  if (!a || !b) return false
  if (a.id && b.id) return a.id === b.id
  return a.kind === b.kind && a.name.toLowerCase() === b.name.toLowerCase()
}

/** The FollowUps a log holds, each with its state read from its events, in the order they were born. */
export function followUpsOf(events: FollowUpEvent[], screenwalk = ""): FollowUp[] {
  const byId = new Map<string, FollowUp & { before_block?: FollowUpState }>()
  for (const e of events) {
    const d = e.data ?? {}
    if (e.event === "born") {
      byId.set(e.followup, {
        id: e.followup,
        screenwalk: (d.screenwalk as string) || screenwalk,
        text: d.text as string,
        kind: d.kind as FollowUpKind,
        source: d.source as FollowUpSource,
        named_in_walk: (d.named_in_walk as FollowUp["named_in_walk"]) ?? null,
        state: d.state as FollowUpState,
        born: { at: e.at, by: e.by, capacity: e.capacity },
        confirmed: null,
        claimed_by: null,
        routed_to: [],
        evidence: [],
        blocked_by: [],
        contributed: null,
        verification: null,
        done: null,
        declined: null,
        superseded: null,
        reopened: 0,
        notes: [],
        take_up: { standing: null, readings: [], rulings: [] },
        last_event_at: e.at,
        history: [e],
      })
      continue
    }
    const x = byId.get(e.followup)
    if (!x) continue
    x.history.push(e)
    if (e.event !== "take-up-read") x.last_event_at = e.at
    const addEvidence = () => {
      for (const ev of (d.evidence as Omit<Evidence, "at" | "by">[]) ?? []) x.evidence.push({ ...ev, at: e.at, by: e.by })
    }
    switch (e.event) {
      case "confirmed":
        x.state = "open"
        x.confirmed = { at: e.at, by: e.by }
        break
      case "claimed":
        x.state = "claimed"
        x.claimed_by = { actor: e.by, at: e.at, capacity: e.capacity }
        break
      case "released":
        x.state = "open"
        x.claimed_by = null
        break
      case "started":
        x.state = "in_progress"
        break
      case "noted":
        x.notes.push({ text: d.text as string, at: e.at, by: e.by })
        break
      case "routed":
        x.routed_to.push({ ...(d.route as PortalRoute), at: e.at, by: e.by })
        break
      case "blocked":
        if (x.state !== "blocked") x.before_block = x.state
        x.state = "blocked"
        for (const id of (d.discoveries as string[]) ?? []) if (!x.blocked_by.includes(id)) x.blocked_by.push(id)
        break
      case "unblocked":
        x.blocked_by = x.blocked_by.filter((id) => id !== d.discovery)
        if (!x.blocked_by.length) {
          x.state = (d.state as FollowUpState) ?? x.before_block ?? "open"
          x.before_block = undefined
        }
        break
      case "evidence-added":
        addEvidence()
        break
      case "contributed":
        addEvidence()
        x.state = "contributed"
        x.contributed = { by: e.by, at: e.at }
        break
      case "verified":
        x.state = "verified"
        x.verification = {
          verifier: e.by,
          method: d.method as VerificationMethod,
          ...(d.note ? { note: d.note as string } : {}),
          same_as_contributor: d.same_as_contributor === true,
          at: e.at,
        }
        break
      case "done":
        addEvidence()
        x.state = "done"
        x.done = { by: e.by, at: e.at, evidence: [...x.evidence] }
        break
      case "declined":
        x.state = "declined"
        x.declined = { reason: d.reason as string, decider: e.by, at: e.at }
        break
      case "superseded":
        x.state = "superseded"
        x.superseded = { link: d.link as string, by: e.by, at: e.at }
        break
      case "reopened":
        x.state = "reopened"
        x.reopened += 1
        x.claimed_by = null
        x.contributed = null
        x.verification = null
        x.done = null
        x.declined = null
        x.superseded = null
        break
      case "take-up-read":
        x.take_up.readings.push({ ...(d as unknown as Omit<TakeUpReading, "at" | "by">), at: e.at, by: e.by })
        if (!x.take_up.rulings.length) x.take_up.standing = { outcome: d.outcome as TakeUpOutcome, from: "reading" }
        break
      case "take-up-ruled":
        x.take_up.rulings.push({ ...(d as unknown as Omit<TakeUpRuling, "at" | "by">), at: e.at, by: e.by })
        x.take_up.standing = { outcome: d.outcome as TakeUpOutcome, from: "ruling" }
        break
    }
  }
  return [...byId.values()].map(({ before_block, ...f }) => f)
}

function evidenceOf(input: unknown, required: boolean): Omit<Evidence, "at" | "by">[] {
  const list = input === undefined || input === null ? [] : Array.isArray(input) ? input : [input]
  const out = list.map((raw, i) => {
    const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
    const ev: Omit<Evidence, "at" | "by"> = { kind: oneOf(r.kind, EVIDENCE_KINDS, `evidence[${i}].kind`), ref: required_(r.ref, `evidence[${i}].ref`) }
    const note = text(r.note, 1000)
    if (note) ev.note = note
    if (ev.kind === "youtube") ev.read_back = required_(r.read_back, `evidence[${i}].read_back (a YouTube URL counts once it was read back: when, and what it showed)`)
    return ev
  })
  if (required && !out.length) throw new PortalError("invalid", "evidence is required: { kind, ref }, kind one of " + EVIDENCE_KINDS.join(", ") + ".")
  return out
}
const required_ = (v: unknown, what: string) => required(v, what, 600)

export interface FollowUpBirth {
  source?: unknown
  text?: unknown
  kind?: unknown
  /** Start a citation that would be open as a candidate instead: an inference waiting for a named confirmation. */
  candidate?: unknown
}

const citesSegment = (f: FollowUp, purpose: string, segment: string) => f.source.kind === "segment" && f.source.purpose === purpose && f.source.segment === segment

/** The next `f-<n>`, for a FollowUp that takes no segment's id. */
function nextOwnId(existing: FollowUp[]): string {
  let n = existing.filter((f) => /^f-\d+$/.test(f.id)).length + 1
  while (existing.some((f) => f.id === `f-${n}`)) n += 1
  return `f-${n}`
}

/**
 * A FollowUp born from a cited source. A person's named addition is born open. On a walk registered before
 * `FOLLOWUPS_BORN_AT_REGISTRATION.since`, so is a segment of a `follow-up` purpose list, explicit in the record. Every
 * other source, and every segment of a walk registered since, is born a candidate, waiting for a named confirmation:
 * nothing is promoted into a commitment in someone's name. The walk's owner name is kept as `named_in_walk`, a
 * historical fact: nobody is claimed by being named.
 *
 * A FollowUp born from a segment takes the segment's id. When another list's segment took that id first, it takes the
 * next `f-<n>`, so that nothing is lost at birth.
 */
export function bornFollowUp(events: FollowUpEvent[], registration: CitableRegistration, input: FollowUpBirth, ctx: ActContext, discoveries: Discovery[] = []): FollowUpEvent {
  checkSeq(events, ctx.expected_seq)
  const existing = followUpsOf(events)
  const src = (input.source && typeof input.source === "object" ? input.source : {}) as Record<string, unknown>
  const sourceKind = oneOf(src.kind, FOLLOWUP_SOURCE_KINDS, "source.kind")
  const source: FollowUpSource = { kind: sourceKind, revision: registration.revision }
  let id: string
  let words: string | undefined = text(input.text)
  let named: { name: string } | null = null
  let explicit = false
  if (sourceKind === "segment") {
    const purposeId = required(src.purpose, "source.purpose (the purpose list's id)", 120)
    const segmentId = required(src.segment, "source.segment (the segment's id)", 120)
    const list = registration.purposes.find((p) => p.id === purposeId)
    const seg = list?.segments.find((x) => x.id === segmentId)
    if (!list || !seg) throw new PortalError("invalid", `No segment ${segmentId} in purpose list ${purposeId} at revision ${registration.revision}: no citation, not a FollowUp.`)
    Object.assign(source, { purpose: purposeId, segment: segmentId, ...(seg.start ? { start: seg.start } : {}), ...(seg.end ? { end: seg.end } : {}), cited: seg.label })
    if (existing.some((f) => citesSegment(f, purposeId, segmentId))) throw new PortalError("conflict", `Follow-up ${segmentId} of ${purposeId} is already born in this walk.`)
    id = existing.some((f) => f.id === segmentId) ? nextOwnId(existing) : segmentId
    words = words ?? seg.label
    named = seg.owner?.name ? { name: seg.owner.name } : null
    explicit = list.purpose === "follow-up" && !bornAtRegistration(registration)
  } else {
    id = nextOwnId(existing)
    if (sourceKind === "question") {
      const n = Number(src.question)
      const q = Number.isInteger(n) && n >= 1 ? registration.knowledge.questions[n - 1] : undefined
      if (!q) throw new PortalError("invalid", `source.question is a knowledge question's position, 1 to ${registration.knowledge.questions.length}.`)
      Object.assign(source, { question: n, cited: q.text })
      words = words ?? q.text
    } else if (sourceKind === "validation") {
      Object.assign(source, { ref: required(src.ref, "source.ref (the validation-pass step cited)", 600) })
    } else if (sourceKind === "discovery") {
      const ref = required(src.ref, "source.ref (the discovery, d-<n>)", 40)
      const disc = discoveries.find((x) => x.id === ref)
      if (!disc) throw new PortalError("invalid", `No discovery ${ref} in this walk's log: no citation, not a FollowUp.`)
      Object.assign(source, { ref, cited: disc.wanted_action })
      words = words ?? disc.wanted_action
    } else {
      Object.assign(source, { said_by: required(src.said_by, "source.said_by (the person who asked for it)", 120), where: required(src.where, "source.where (where they said it)", 600) })
      explicit = true
    }
  }
  if (!words) throw new PortalError("invalid", "text is required: what the follow-up is.")
  if (existing.some((f) => f.id === id)) throw new PortalError("conflict", `Follow-up ${id} is already born in this walk.`)
  const kind = input.kind === undefined || input.kind === null || input.kind === "" ? (sourceKind === "question" ? "research-question" : "action") : oneOf(input.kind, FOLLOWUP_KINDS, "kind")
  const state: FollowUpState = explicit && input.candidate !== true ? "open" : "candidate"
  return {
    schema: FOLLOWUP_EVENT_SCHEMA,
    seq: nextSeq(events),
    followup: id,
    event: "born",
    at: ctx.at,
    by: ctx.by,
    capacity: ctx.capacity,
    data: { screenwalk: registration.screenwalk, text: words, kind, source, named_in_walk: named, state },
  }
}

/** One FollowUp per segment of a purpose list not yet born, in the list's order. */
export function seedFollowUps(events: FollowUpEvent[], registration: CitableRegistration, purposeId: string, ctx: ActContext): FollowUpEvent[] {
  checkSeq(events, ctx.expected_seq)
  const list = registration.purposes.find((p) => p.id === purposeId)
  if (!list) throw new PortalError("invalid", `No purpose list ${purposeId} in this registration (lists: ${registration.purposes.map((p) => p.id).join(", ") || "none"}).`)
  const out: FollowUpEvent[] = []
  const born = followUpsOf(events)
  for (const seg of list.segments) {
    if (born.some((f) => citesSegment(f, purposeId, seg.id))) continue
    const event = bornFollowUp([...events, ...out], registration, { source: { kind: "segment", purpose: purposeId, segment: seg.id } }, { ...ctx, expected_seq: undefined })
    out.push(event)
  }
  return out
}

/** The segments of the follow-up and unfinished lists that no FollowUp cites yet, list by list, in the record's order. A list that repeats another whole holds none of its own. */
export function unbornSegments<P extends CitableRegistration["purposes"][number]>(events: FollowUpEvent[], registration: { purposes: P[] }): { list: P; segments: P["segments"] }[] {
  const born = followUpsOf(events)
  return registration.purposes
    .filter((l) => (FOLLOWUP_BIRTH_PURPOSES as readonly string[]).includes(l.purpose) && l.duplicate_of?.extent !== "identical")
    .map((list) => ({ list, segments: list.segments.filter((s) => !born.some((f) => citesSegment(f, list.id, s.id))) }))
    .filter((x) => x.segments.length > 0)
}

/**
 * The births a registration, or an amendment that adds segments, brings by itself: one candidate per segment of the
 * follow-up and unfinished lists that no FollowUp cites yet. None for a walk registered before Guillaume's decision.
 * Each event says what brought it (`brought_by`), so a birth by the rule reads apart from a birth by a person's act.
 */
export function bearAtRegistration(events: FollowUpEvent[], registration: CitableRegistration, ctx: ActContext, broughtBy: "registration" | "amendment"): FollowUpEvent[] {
  if (!bornAtRegistration(registration)) return []
  const out: FollowUpEvent[] = []
  for (const { list } of unbornSegments(events, registration)) {
    for (const e of seedFollowUps([...events, ...out], registration, list.id, { ...ctx, expected_seq: undefined })) out.push({ ...e, data: { ...e.data, brought_by: broughtBy } })
  }
  return out
}

const FOLLOWUP_ACTS = ["confirm", "claim", "release", "start", "note", "route", "block", "unblock", "evidence", "contribute", "verify", "done", "decline", "supersede", "reopen", "rule"] as const
export type FollowUpActName = (typeof FOLLOWUP_ACTS)[number]

/**
 * One act on a FollowUp, checked against its state. Returns the events to append: the FollowUp's, and for `block`
 * the `linked` events of the discoveries named (`discoveryEvents`), so the link reads from both histories.
 * `steward` lets a steward act on a claim that is not theirs (release, start, contribute).
 */
export function followUpAct(
  events: FollowUpEvent[],
  id: string,
  input: Record<string, unknown>,
  ctx: ActContext,
  options: { discoveries?: DiscoveryEvent[]; steward?: boolean; takeUpDecides?: boolean } = {},
): { events: FollowUpEvent[]; discoveryEvents: DiscoveryEvent[] } {
  checkSeq(events, ctx.expected_seq)
  const f = followUpsOf(events).find((x) => x.id === id)
  if (!f) throw new PortalError("not_found", `No follow-up ${id} in this walk's log.`)
  const act = oneOf(input.act, FOLLOWUP_ACTS, "act")
  const base = { schema: FOLLOWUP_EVENT_SCHEMA, seq: nextSeq(events), followup: id, at: ctx.at, by: ctx.by, capacity: ctx.capacity } as const
  const one = (event: FollowUpEventKind, data: Record<string, unknown> = {}) => ({ events: [{ ...base, event, data }], discoveryEvents: [] as DiscoveryEvent[] })
  const refuse = (allowed: FollowUpState[]) => {
    if (!allowed.includes(f.state)) throw new PortalError("conflict", `Follow-up ${id} is ${f.state}: ${act} takes ${allowed.join(" or ")}.`)
  }
  const holder = () => {
    if (!options.steward && !sameActor(f.claimed_by?.actor, ctx.by)) throw new PortalError("conflict", `Follow-up ${id} is claimed by ${f.claimed_by?.actor.name ?? "nobody"}: ${act} is theirs, or a steward's.`)
  }
  switch (act) {
    case "confirm":
      refuse(["candidate"])
      // `takeUpDecides`: a walk whose candidates the model reads. An agent promotes only what an agent can take.
      if (options.takeUpDecides && ctx.by.kind === "agent" && f.take_up.standing?.outcome !== "agent_now") {
        const stands = f.take_up.standing ? `the answer that stands is "${TAKE_UP_WORDS[f.take_up.standing.outcome].row}"` : "the take-up model has not read it yet"
        throw new PortalError("conflict", `An agent promotes only a follow-up an agent can take, and for ${id} ${stands}. A person may promote it.`)
      }
      return one("confirmed", text(input.note) ? { note: text(input.note) } : {})
    case "claim":
      refuse(["open", "reopened"])
      return one("claimed", text(input.note) ? { note: text(input.note) } : {})
    case "release":
      refuse(["claimed", "in_progress"])
      holder()
      return one("released", text(input.reason) ? { reason: text(input.reason) } : {})
    case "start":
      refuse(["claimed"])
      holder()
      return one("started")
    case "note":
      return one("noted", { text: required(input.text, "text") })
    case "route":
      if (CLOSED.includes(f.state)) throw new PortalError("conflict", `Follow-up ${id} is ${f.state}: it is not routed any more.`)
      return one("routed", { route: routeOf(input.route) })
    case "block": {
      refuse(["open", "claimed", "in_progress", "reopened", "blocked"])
      const named = (Array.isArray(input.discoveries) ? input.discoveries : input.discovery !== undefined ? [input.discovery] : []).map((x) => String(x).trim()).filter(Boolean)
      if (!named.length) throw new PortalError("invalid", "A block links the Discovery that blocks it: discoveries: [\"d-<n>\"].")
      const log = options.discoveries ?? []
      const known = discoveriesOf(log)
      for (const did of named) {
        const disc = known.find((x) => x.id === did)
        if (!disc) throw new PortalError("invalid", `No discovery ${did} in this walk's log: capture it first (POST …/discoveries).`)
        if (disc.state === "resolved" || disc.state === "wont-fix") throw new PortalError("conflict", `Discovery ${did} is ${disc.state}: it blocks nothing now.`)
      }
      const fresh = named.filter((did) => !f.blocked_by.includes(did))
      if (!fresh.length) throw new PortalError("conflict", `Follow-up ${id} is already blocked by ${named.join(", ")}.`)
      let seq = log.length ? log[log.length - 1].seq : 0
      const linked: DiscoveryEvent[] = fresh.map((did) => ({ schema: DISCOVERY_EVENT_SCHEMA, seq: ++seq, discovery: did, event: "linked", at: ctx.at, by: ctx.by, capacity: ctx.capacity, data: { followup: id, relation: "blocks" } }))
      return { events: [{ ...base, event: "blocked", data: { discoveries: fresh, ...(text(input.note) ? { note: text(input.note) } : {}) } }], discoveryEvents: linked }
    }
    case "unblock": {
      refuse(["blocked"])
      const did = required(input.discovery, "discovery (the one no longer blocking it)", 40)
      if (!f.blocked_by.includes(did)) throw new PortalError("invalid", `Follow-up ${id} is not blocked by ${did} (blocked by ${f.blocked_by.join(", ")}).`)
      return one("unblocked", { discovery: did, reason: required(input.reason, "reason (why it no longer blocks; resolving the discovery unblocks it by itself)") })
    }
    case "evidence":
      if (f.state === "candidate" || CLOSED.includes(f.state)) throw new PortalError("conflict", `Follow-up ${id} is ${f.state}: evidence is added to a follow-up being worked.`)
      return one("evidence-added", { evidence: evidenceOf(input.evidence, true) })
    case "contribute": {
      refuse(["claimed", "in_progress"])
      holder()
      const added = evidenceOf(input.evidence, false)
      if (!added.length && !f.evidence.length) throw new PortalError("invalid", "A contribution rests on evidence: give evidence: [{ kind, ref }].")
      return one("contributed", { evidence: added, ...(text(input.note) ? { note: text(input.note) } : {}) })
    }
    case "verify": {
      refuse(["contributed"])
      const method = oneOf(input.method, VERIFICATION_METHODS, "method")
      const same = sameActor(f.contributed?.by, ctx.by)
      if (same && input.same_as_contributor !== true) {
        throw new PortalError("conflict", `${ctx.by.name} contributed ${id}: a verifier is someone else, or says so with same_as_contributor: true.`)
      }
      const note = text(input.note, 2000)
      return one("verified", { method, same_as_contributor: same, ...(note ? { note } : {}) })
    }
    case "done": {
      refuse(["verified"])
      const added = evidenceOf(input.evidence, false)
      if (!added.length && !f.evidence.length) throw new PortalError("invalid", "Done rests on an evidence link: give evidence: [{ kind, ref }].")
      return one("done", { evidence: added })
    }
    case "decline":
      refuse(["candidate", "open", "claimed", "in_progress", "blocked", "reopened"])
      return one("declined", { reason: required(input.reason, "reason (a decline is never silent)") })
    case "supersede":
      if (CLOSED.includes(f.state)) throw new PortalError("conflict", `Follow-up ${id} is ${f.state}.`)
      return one("superseded", { link: required(input.link, "link (what supersedes it)", 400) })
    case "reopen":
      refuse(["contributed", "verified", "done", "declined", "superseded"])
      return one("reopened", { reason: required(input.reason, "reason") })
    case "rule": {
      if (ctx.by.kind !== "person") throw new PortalError("conflict", `A ruling on the model's answer is a person's. An agent that reads it otherwise says so in a note: { act: "note", text }.`)
      const latest = f.take_up.readings[f.take_up.readings.length - 1]
      if (!latest) throw new PortalError("conflict", `The take-up model has not read ${id} yet: there is no answer to correct.`)
      const run = text(input.decision_id, 80) || latest.decision_id
      if (!f.take_up.readings.some((r) => r.decision_id === run)) throw new PortalError("invalid", `No answer ${run} on ${id}.`)
      return one("take-up-ruled", { outcome: oneOf(input.outcome, TAKE_UP_OUTCOMES, "outcome"), words: required(input.words, "words (what is wrong with the answer, in the person's own words)", 2000), decision_id: run })
    }
  }
  throw new PortalError("invalid", `Unknown act ${String(act)}.`)
}

/**
 * The model's answer on one FollowUp, as the event to append. It changes no state. Refused when the FollowUp is not in
 * the log (its walk was removed while the model read) or when the run is recorded already.
 */
export function takeUpRead(events: FollowUpEvent[], id: string, answer: Omit<TakeUpReading, "at" | "by">, ctx: ActContext): FollowUpEvent {
  checkSeq(events, ctx.expected_seq)
  const f = followUpsOf(events).find((x) => x.id === id)
  if (!f) throw new PortalError("not_found", `No follow-up ${id} in this walk's log.`)
  const run = required(answer.decision_id, "decision_id", 80)
  if (f.take_up.readings.some((r) => r.decision_id === run)) throw new PortalError("conflict", `The run ${run} is on ${id} already.`)
  const data = {
    outcome: oneOf(answer.outcome, TAKE_UP_OUTCOMES, "outcome"),
    rule: answer.rule,
    ...(answer.because ? { because: answer.because } : {}),
    ...(answer.records?.length ? { records: answer.records.slice(0, 12).map((r) => String(r).slice(0, 300)) } : {}),
    decision_id: run,
    model: { name: required(answer.model?.name, "model.name", 80), version: required(answer.model?.version, "model.version", 40), sha256: required(answer.model?.sha256, "model.sha256", 64) },
  }
  return { schema: FOLLOWUP_EVENT_SCHEMA, seq: nextSeq(events), followup: id, event: "take-up-read", at: ctx.at, by: ctx.by, capacity: ctx.capacity, data }
}

/** How many of a list each answer stands on, and how many have none, in the order the answers are listed. */
export function takeUpCounts(list: FollowUp[]): { read: { outcome: TakeUpOutcome; n: number }[]; unread: string[] } {
  return {
    read: TAKE_UP_OUTCOMES.map((outcome) => ({ outcome, n: list.filter((f) => f.take_up.standing?.outcome === outcome).length })).filter((c) => c.n > 0),
    unread: list.filter((f) => !f.take_up.standing).map((f) => f.id),
  }
}

/**
 * When a discovery is resolved, the follow-ups it blocks are unblocked: one `unblocked` event on each follow-up and
 * one on the discovery naming them, so the unblock reads from both histories.
 */
export function unblockOnResolve(followupEvents: FollowUpEvent[], discoveryEvents: DiscoveryEvent[], discoveryId: string, ctx: Omit<ActContext, "expected_seq">): { events: FollowUpEvent[]; discoveryEvents: DiscoveryEvent[] } {
  const blocked = followUpsOf(followupEvents).filter((f) => f.state === "blocked" && f.blocked_by.includes(discoveryId))
  if (!blocked.length) return { events: [], discoveryEvents: [] }
  let seq = followupEvents.length ? followupEvents[followupEvents.length - 1].seq : 0
  const events: FollowUpEvent[] = blocked.map((f) => ({
    schema: FOLLOWUP_EVENT_SCHEMA,
    seq: ++seq,
    followup: f.id,
    event: "unblocked",
    at: ctx.at,
    by: ctx.by,
    capacity: ctx.capacity,
    data: { discovery: discoveryId, reason: `discovery ${discoveryId} resolved` },
  }))
  const dseq = discoveryEvents.length ? discoveryEvents[discoveryEvents.length - 1].seq : 0
  return {
    events,
    discoveryEvents: [{ schema: DISCOVERY_EVENT_SCHEMA, seq: dseq + 1, discovery: discoveryId, event: "unblocked", at: ctx.at, by: ctx.by, capacity: ctx.capacity, data: { followups: blocked.map((f) => f.id) } }],
  }
}

export const FOLLOWUP_GROUPS = [
  { key: "needs-attention", label: "Needs attention", states: ["candidate", "open", "reopened"] },
  { key: "in-hand", label: "In hand", states: ["claimed", "in_progress", "contributed", "verified"] },
  { key: "blocked", label: "Blocked", states: ["blocked"] },
  { key: "done", label: "Done (with evidence)", states: ["done"] },
  { key: "closed", label: "Declined or superseded", states: ["declined", "superseded"] },
] as const satisfies readonly { key: string; label: string; states: readonly FollowUpState[] }[]

/**
 * The follow-ups grouped by state, as the Portal presents them. `staleDays` is the interval in effect on this server, or
 * null where the setting is absent: then no follow-up carries a stale flag and the answer names the setting to give.
 */
export function groupFollowUps(list: FollowUp[], options: { now: string; staleDays: number | null }) {
  const days = options.staleDays && options.staleDays > 0 ? options.staleDays : null
  const now = Date.parse(options.now)
  const stale = (f: FollowUp) => (f.state === "open" || f.state === "reopened") && !f.claimed_by && now - Date.parse(f.last_event_at) > days! * 86_400_000
  const items = days === null ? list : list.map((f) => ({ ...f, stale: stale(f) }))
  return {
    stale: days === null ? { ...FOLLOWUP_STALE } : { state: "in-effect", days, setting: FOLLOWUP_STALE.setting },
    groups: FOLLOWUP_GROUPS.map((g) => ({ key: g.key, label: g.label, items: items.filter((f) => (g.states as readonly string[]).includes(f.state)) })),
  }
}
