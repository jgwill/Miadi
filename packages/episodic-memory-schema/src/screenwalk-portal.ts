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

export const DISCOVERY_EVENTS = ["captured", "triaged", "routed", "noted", "resolved", "wont-fix"] as const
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
