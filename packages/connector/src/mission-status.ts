/**
 * Read-only mission status (jgwill/Miadi#893, Phase 1A; corrected by #913): where
 * one mission stands, joined from the connector ledger, the factory queue, tmux,
 * Miadi's session view and GitHub — with every stage named by its evidence, so an
 * idle pane, a merge, a version string or a completed request is never read as
 * release or closure.
 *
 * Mission identity (#913 A). A record's *primary* issue is the one it implements:
 * `body.primary_issue` when the requester declared it (provenance `declared`),
 * else, for records made before that field, the first owner/repo#n in its refs
 * (provenance `first_issue_ref`, an inference). Every other issue it cites is
 * *related*. An issue or session reference resolves to one mission only when one
 * candidate holds it as primary; several are `ambiguous_mission`, and a reference
 * cited only as related is `related_only`. Newest-first selection is gone.
 * Only `exact` (a record id) and `declared_primary` authorize a steer, release or
 * closure against the answer; an inference names its candidate and authorizes nothing.
 *
 * The caller (tools.ts) decides the viewer's tier first: without the write
 * tier there are no operator details (live panes, session internals); the
 * record's own standing still answers.
 */
import type { ConnectorRecord } from "./records.js";
import type { RequestProjection } from "./request-state.js";
import type { SteerDelivery } from "./runtime-steer.js";
import type { SteeringSupport } from "./steering-adapters.js";
import { steerAttempts, steeringGrantOf, steeringRevoked, checkGrant } from "./steer.js";
import type { FactoryReceipt } from "./factory-receipt.js";
import { modelMatches } from "./claude-models.js";
import { missionResult, redactResult, submittedWithWriteTier, type GithubGet, type MissionResult } from "./mission-result.js";

export interface MissionSession {
  /**
   * How this session is bound to the mission: factory_receipt (the factory runner's delivery
   * receipt names the record, the tmux session, the pane and the Claude Code session id that
   * took the brief), signed_ref (a session: ref on the record), brief_target (the delivered
   * brief's `to`), named (the requested name).
   */
  association: "factory_receipt" | "signed_ref" | "brief_target" | "named";
  session: string;
  /** The local account whose tmux server holds the session, when it is not the factory's own (jgwill/Miadi#1282). */
  account?: string;
  live: "running" | "absent" | "unknown";
  /** Busy or idle is the seat's turn state, never completion. */
  activity?: "busy" | "idle" | "unknown";
  /** miadi_registry: Miadi's session registry; pane_peek: a read-only capture of the bound pane. */
  activity_source?: "miadi_registry" | "pane_peek";
  /** When the registry last saw that activity. */
  activity_at?: string;
  /** The Claude Code session id (factory_receipt). */
  session_id?: string;
  /** The tmux pane id the brief was typed into (factory_receipt). */
  pane_id?: string;
  delivered_at?: string;
  /**
   * verified: the factory receipt and Miadi's session registry agree on the session id, tmux session
   * and pane. receipt_only: only the receipt says so (the registry is unavailable or shows no live
   * seat). unverified_association: the registry places that session elsewhere.
   */
  binding?: "verified" | "receipt_only" | "unverified_association";
  binding_reason?: string;
  /** The fields the receipt and the registry were compared on; a field one side lacks is not compared. */
  binding_compared?: string[];
  /** Present when Miadi's session view was joined (write tier). */
  miadi?: unknown;
}

/** The model a mission's launch used: who chose it, what the launch line asked, and which model answered (jgwill/Miadi#943). */
export interface MissionModel {
  /** What the launch was told to use; null when it passed no flag. */
  chosen: string | null;
  /** request, jev, configured_fallback, cli_default, existing_session or unavailable. */
  source: string | null;
  fallback_reasons?: string[];
  confidence?: number | null;
  /** The flag on the launch line, from the runner's receipt, once it delivered. */
  flag?: string | null;
  /** The model the session's own transcript says answered, read now. null: none has yet. */
  observed?: string | null;
  /** False when another model answered than the one chosen. */
  match: boolean | "unknown";
}

/** The provider the mission asked for, the one resolved on the host, and the one that ran. */
export interface MissionProvider {
  requested: string | null;
  resolved: string | null;
  actual: string | null;
  actual_source?: "factory_receipt" | "miadi_registry";
  /** False when the agent that ran is not the one requested or resolved; nothing was re-run because of it. */
  match: boolean | "unknown";
}

function missionModel(record: ConnectorRecord, receipt: FactoryReceipt | undefined, answeredOf: ((sessionId: string) => string | null) | undefined): MissionModel | undefined {
  const routing = ((record.completion_receipt ?? {}) as Record<string, any>).model_routing as Record<string, any> | undefined;
  const ran = receipt?.model;
  if (!routing && !ran) return undefined;
  const chosen: string | null = routing?.model ?? ran?.requested ?? null;
  const source: string | null = routing?.source ?? ran?.source ?? null;
  // A session that was already running answers on its own model, from long before this mission.
  const observed = source !== "existing_session" && receipt?.session_id && answeredOf ? answeredOf(receipt.session_id) : undefined;
  return {
    chosen,
    source,
    ...(routing?.fallback_reasons ? { fallback_reasons: routing.fallback_reasons } : {}),
    ...(routing?.decider ? { confidence: routing.decider.confidence ?? null } : {}),
    ...(receipt ? { flag: ran?.flag ?? null } : {}),
    ...(observed !== undefined ? { observed } : {}),
    match: chosen && observed ? modelMatches(chosen, observed) : "unknown",
  };
}

/** How long a delivered session may name no model before a reader is told. */
const NO_ANSWER_NOTE_MS = 5 * 60 * 1000;

/** What the connector could establish about a GitHub reference. `unverified` is never `not_found`: without access the connector cannot tell. */
export interface IssueLookup {
  state: string;
  title?: string;
  merged?: boolean;
  /** Why the state is `unverified`: no_github_token, not_visible_to_token, token_rejected, forbidden_or_rate_limited, github_<status>, unreachable. */
  access?: string;
}

/** A release receipt: what was released, where, and how production was checked, when. */
export interface ReleaseEvidence {
  artifact: string;
  target: string;
  verified_at: string;
  verification: string;
  /** The record that carries it and who made it. */
  record: string;
  by: string;
  /** The receipt was recorded by the person who approved the mission. */
  by_approver: boolean;
  /** The version the connector itself is running, when the receipt's target is the connector. */
  live_version?: string;
}

export interface ClosureEvidence {
  record: string;
  ending: string;
  session_id: string;
  /** The ending names one of the mission's own sessions. False when the mission names none to compare. */
  session_bound: boolean;
  decided_by?: string;
  decided_at?: string;
}

export interface MissionStageTruth {
  approved: boolean;
  /** The decision as taken: approve or approve_with_changes, the approver's instructions and what is still outstanding. */
  approval: { state: string; choice?: string; instructions?: string; outstanding: string[] };
  queued: boolean;
  delivered: boolean;
  /** "evidence" only while a bound session is live; an idle pane proves nothing. */
  running: "evidence" | "no_evidence";
  /** The run_request or work_proposal finished. This is the request, not the mission. */
  request_completed: boolean;
  /** "unverified": GitHub could not be read, so no merge state is claimed either way. */
  pr_merged: "merged" | "open_or_absent" | "no_pr" | "unverified";
  /**
   * verified: the connector itself confirmed it: the receipt targets miadi-connector and the running version
   * is the one released. receipt_recorded: a complete, fresh receipt (artifact, target, production check, time)
   * recorded by the named person; the connector cannot check it. stale: the check is older than the freshness
   * window. live_mismatch: the connector runs another version than its receipt names. claimed_unverified: a
   * version, a published flag, an incomplete or future-dated release object. no_evidence: nothing.
   */
  released: "verified" | "receipt_recorded" | "stale" | "live_mismatch" | "claimed_unverified" | "no_evidence";
  release_evidence?: ReleaseEvidence;
  /** The agent submitted a result naming this mission (a completion proposal). Its own claim; see result. */
  result_submitted: boolean;
  /** The standing submission names the mission, ends a bound session and was made with the write tier. */
  result_verified: boolean;
  /** The person's decision on the standing submission's ending; none without one. Accepted is not closed unless the ending exits. */
  completion: MissionResult["completion"];
  /** True only with an approved ending (exit or complete_then_exit) naming this mission in its `mission` field, for one of its sessions. A completed request is not a closure. */
  closed: boolean;
  closure_evidence?: ClosureEvidence;
}

export type MissionResolution = "exact" | "declared_primary" | "factory_bound" | "inferred_primary" | "ambiguous_mission" | "related_only";

export interface MissionCandidate {
  id: string;
  kind: string;
  created_at: string;
  /** primary: the reference is this record's primary issue. related: an issue it cites and does not implement. cited: a session it cites. bound: the session the factory delivered it to. */
  relation: "primary" | "related" | "cited" | "bound";
  /** declared: body.primary_issue. first_issue_ref: inferred from the first issue in refs. cited_ref: the reference is in its refs. factory_receipt: the factory delivered it to that session. */
  provenance: "declared" | "first_issue_ref" | "cited_ref" | "factory_receipt";
  primary_issue?: string;
}

export interface MissionIdentity {
  resolution: MissionResolution;
  /** A declared primary that another request also holds by inference: reported, not authorizing. */
  contested?: boolean;
  /** True only for exact, factory_bound and an uncontested declared_primary: a steer, release or closure may name this mission. */
  authorizes_actions: boolean;
  primary_issue?: { ref: string; provenance: "declared" | "first_issue_ref" };
  /** Every request citing the reference, newest first, with its relation. Empty for an exact id. */
  candidates: MissionCandidate[];
}

export interface MissionStatus {
  /** The model its launch used, for the write tier. */
  model?: MissionModel;
  ref: string;
  found: boolean;
  via?: string;
  identity?: MissionIdentity;
  subject?: { id: string; kind: string; created_at: string; by: string; circle?: string; intention?: string };
  standing?: RequestProjection;
  terminal_draft?: { id: string; version: number };
  queue?: { state: string };
  sessions?: MissionSession[];
  provider?: MissionProvider;
  issues?: { ref: string; relation: "primary" | "related"; state: string; title?: string; merged?: boolean; access?: string }[];
  steering?: {
    grant: "none" | "active" | "expired_grant" | "exhausted" | "revoked";
    attempts_used: number;
    max_attempts?: number;
    /** Each correction sent under this mission and where it stands, by its own evidence (jgwill/Miadi#930; write tier). */
    steers?: { id: string; at: string; by: string; state: string; route: string; delivery: SteerDelivery }[];
    /** What a session of this mission's provider can promise on this host, and how that is known. */
    support?: SteeringSupport;
  };
  stage_truth?: MissionStageTruth;
  /**
   * The furthest stage with evidence, read first: draft, awaiting_decision, recording, sent_back, declined,
   * approved, queued, delivered, running, result_submitted_unverified, result_submitted_awaiting_completion_approval,
   * result_submitted_completion_declined, result_submitted_revision_requested, completion_accepted,
   * merged, released, closed. stage_truth holds each stage on its own.
   */
  mission_stage?: string;
  /** Decisions only a person takes that this mission waits on, each with where it is taken. */
  pending_human_gates?: { gate: "run_approval" | "completion_approval" | "unverified_completion_approval" | "steer_approval"; record: string; approval_url?: string }[];
  /** What the agent returned: summary, outputs with their checks, tests, blockers and the completion decision (jgwill/Miadi#921). */
  result?: MissionResult;
  next_authorized_action?: string;
  notes: string[];
}

export interface MissionStatusDeps {
  /** The app reads an explicitly created factory Mission under its author's identity (#1274). */
  draftMissionOf?: (id: string) => Promise<{ id: string; state: "draft"; terminal_draft: { id: string; version: number } } | null>;
  queueOf?: (record: ConnectorRecord) => { state: string } | undefined;
  projectOf: (record: ConnectorRecord) => RequestProjection | null;
  /** Live tmux session names, when the host can list them (write tier only). */
  tmuxSessions?: () => string[];
  /** The sessions of another local account, read through the host's door (jgwill/Miadi#1282). Absent, such a session is unknown. */
  accountSessions?: (account: string) => string[];
  /** The account the factory runs as: a mission naming it is on the factory's own tmux. */
  ownAccount?: string;
  /** Read-only peek: is the named session's pane mid-turn? The pane id when the binding names one, else the first pane. (write tier only.) */
  paneBusy?: (session: string, paneId?: string) => "busy" | "idle" | "unknown";
  /** Where one steer stands, read from the runtime's inbox and the session's transcript (write tier only). */
  steerDeliveryOf?: (steer: ConnectorRecord) => SteerDelivery | null;
  /** The steering support of a provider on this host (write tier only). */
  steeringSupportOf?: (provider: string) => SteeringSupport;
  /** Whether the tmux session still holds the pane id (write tier only); undefined when it cannot be listed. */
  panePresent?: (session: string, paneId: string) => boolean | undefined;
  /** The model that first answered in a session, from its own transcript (write tier only). */
  modelAnsweredOf?: (sessionId: string) => string | null;
  /** The factory runner's delivery receipts for one record, newest first (write tier only). */
  factoryReceiptsOf?: (recordId: string) => FactoryReceipt[];
  /** The records the factory delivered to one Claude Code session id (write tier only). */
  recordsBoundTo?: (sessionId: string) => string[];
  /** GitHub reads for a result's outputs, as the connector can make them. */
  githubGet?: GithubGet;
  /**
   * The Claude Code session ids the factory delivered a record to, for every tier: what a result
   * and a closure are checked against never depends on who is reading (#922 R5). Never shown.
   */
  boundSessionIdsOf?: (recordId: string) => string[];
  /** The unredacted ledger, for checking results and closures; what is shown still comes from `records`. */
  trustedRecords?: ConnectorRecord[];
  /** The viewer holds the write tier: session ids in the result and the closure are shown. Default true. */
  operator?: boolean;
  /** The approval page of a record. */
  approvalUrl?: (id: string) => string;
  /** Miadi's session view by session:<uuid> (write tier only). */
  sessionOf?: (id: string) => Promise<unknown>;
  issueOf?: (owner: string, repo: string, n: string) => Promise<IssueLookup>;
  /** The version a package runs at on this host, when the connector can know it (its own VERSION). */
  liveVersionOf?: (pkg: string) => string | undefined;
  /** How old a production check may be and still count as verified. Default seven days. */
  releaseFreshnessMs?: number;
  now?: () => Date;
}

const ISSUE_REF = /^([\w.-]+)\/([\w.-]+)#(\d+)$/;
const SESSION_REF = /^session:([0-9a-f-]{36})$/;
const MISSION_KINDS = new Set(["run_request", "work_proposal"]);
const CLOSING_ENDINGS = new Set(["exit", "complete_then_exit"]);
export const RELEASE_FRESHNESS_MS = 7 * 24 * 3600_000;
const CLOCK_SKEW_MS = 5 * 60_000;
/** A release receipt whose target the connector can check itself. */
const SELF_TARGET = /miadi-connector/;

/** The issue a mission implements, and how that is known. */
export function primaryIssueOf(record: ConnectorRecord): { ref: string; provenance: "declared" | "first_issue_ref" } | undefined {
  const declared = (record.body as Record<string, unknown>)?.primary_issue;
  if (typeof declared === "string" && ISSUE_REF.test(declared)) return { ref: declared, provenance: "declared" };
  const first = record.refs.find((r) => ISSUE_REF.test(r));
  return first ? { ref: first, provenance: "first_issue_ref" } : undefined;
}

const newestFirst = (a: ConnectorRecord, b: ConnectorRecord) => b.created_at.localeCompare(a.created_at);

function candidate(r: ConnectorRecord, relation: MissionCandidate["relation"], provenance: MissionCandidate["provenance"]): MissionCandidate {
  const primary = primaryIssueOf(r);
  return { id: r.id, kind: r.kind, created_at: r.created_at, relation, provenance, ...(primary ? { primary_issue: primary.ref } : {}) };
}

export interface ResolvedSubject {
  record?: ConnectorRecord;
  via: string;
  resolution: MissionResolution;
  contested?: boolean;
  candidates: MissionCandidate[];
}

/** Whether a resolved reference may be acted on: an exact id, the one record the factory delivered to a session, or a declared primary nobody else holds. */
export function authorizesActions(found: Pick<ResolvedSubject, "resolution" | "contested">): boolean {
  return found.resolution === "exact" || found.resolution === "factory_bound" || (found.resolution === "declared_primary" && !found.contested);
}

/**
 * The record a mission reference resolves to, how it was found, and every other
 * candidate. `record` is absent when the reference is ambiguous or only related.
 * Expects the folded ledger (`current()`), so a superseding record never stands
 * as a mission of its own.
 */
export function resolveMissionSubject(
  ref: string,
  records: ConnectorRecord[],
  opts: { recordsBoundTo?: (sessionId: string) => string[] } = {},
): ResolvedSubject | null {
  const exact = records.find((r) => r.id === ref);
  if (exact) return { record: exact, via: "record_id", resolution: "exact", candidates: [] };
  // A request retired as an earlier version of another (jgwill/Miadi#919) is not a mission of its own.
  const missions = records.filter((r) => MISSION_KINDS.has(r.kind) && (r.completion_receipt as { decision?: string } | undefined)?.decision !== "superseded").sort(newestFirst);

  // A session the factory delivered a mission to is bound by the runner's receipt, not by a citation (jgwill/Miadi#909).
  const sessionMatch = SESSION_REF.exec(ref);
  if (sessionMatch && opts.recordsBoundTo) {
    const ids = new Set(opts.recordsBoundTo(sessionMatch[1]));
    const bound = missions.filter((r) => ids.has(r.id));
    if (bound.length === 1) return { record: bound[0], via: "factory_receipt", resolution: "factory_bound", candidates: [candidate(bound[0], "bound", "factory_receipt")] };
    if (bound.length > 1) return { via: "factory_receipt", resolution: "ambiguous_mission", candidates: bound.map((r) => candidate(r, "bound", "factory_receipt")) };
  }

  if (SESSION_REF.test(ref)) {
    const citing = missions.filter((r) => r.refs.includes(ref));
    if (!citing.length) return null;
    if (citing.length === 1) return { record: citing[0], via: "session_ref", resolution: "inferred_primary", candidates: [candidate(citing[0], "cited", "cited_ref")] };
    return { via: "session_ref", resolution: "ambiguous_mission", candidates: citing.map((r) => candidate(r, "cited", "cited_ref")) };
  }

  if (ISSUE_REF.test(ref)) {
    const citing = missions.filter((r) => r.refs.includes(ref) || r.evidence_refs.includes(ref));
    if (!citing.length) return null;
    const cands = citing.map((r) => {
      const primary = primaryIssueOf(r);
      return primary?.ref === ref ? candidate(r, "primary", primary.provenance) : candidate(r, "related", "cited_ref");
    });
    const declared = cands.filter((c) => c.relation === "primary" && c.provenance === "declared");
    const inferred = cands.filter((c) => c.relation === "primary" && c.provenance === "first_issue_ref");
    const pick = (c: MissionCandidate) => citing.find((r) => r.id === c.id)!;
    if (declared.length === 1) {
      return { record: pick(declared[0]), via: "issue_ref", resolution: "declared_primary", ...(inferred.length ? { contested: true } : {}), candidates: cands };
    }
    if (declared.length > 1) return { via: "issue_ref", resolution: "ambiguous_mission", candidates: cands };
    if (inferred.length === 1) return { record: pick(inferred[0]), via: "issue_ref", resolution: "inferred_primary", candidates: cands };
    if (inferred.length > 1) return { via: "issue_ref", resolution: "ambiguous_mission", candidates: cands };
    return { via: "issue_ref", resolution: "related_only", candidates: cands };
  }
  return null;
}

function nextAction(record: ConnectorRecord, standing: RequestProjection | null, queue: { state: string } | undefined, result?: MissionResult): string {
  if (!standing) return "Read the record itself; it is not an approvable request.";
  if (result?.current && !result.verified && (standing.stage === "dispatching" || standing.stage === "completed")) {
    return `A result names this mission but is not verified (${result.current.association_reason}) Read it as a claim; its decision does not complete the mission.`;
  }
  if (result?.current && (standing.stage === "dispatching" || standing.stage === "completed")) {
    switch (result.completion) {
      case "pending_approval":
        return `The agent submitted its result (${result.current.record}). Read result.current; a person with Miadi's write tier decides its ending on its approval page. Nothing closes before that.`;
      case "accepted":
        return "The person accepted the ending. What remains is any merge or release this mission needs, each by its own receipt.";
      case "declined":
        return "The person declined the ending; the session stays open. Follow it, or steer it inside the approved grant.";
      case "revision_requested":
        return "The person sent the ending back; the agent revises its result and submits again.";
    }
  }
  switch (standing.stage) {
    case "awaiting_decision":
      return "A person with Miadi's write tier decides on its approval page or a decisions card.";
    case "recording":
      return "A decision is being recorded; read it again shortly.";
    case "declined":
    case "sent_back":
      return standing.stage === "declined" ? "Nothing runs; a new request is needed." : "Submit a revised request citing the old id.";
    case "dispatching":
      return queue?.state === "delivered"
        ? "The brief is with its session. Follow it, or steer it with request_session_steer inside the approved grant."
        : queue?.state === "refused"
          ? "The factory runner refused to launch it, and the queue says why; nothing runs. The requester decides on a new request."
          : "Wait for the factory intake to deliver the brief.";
    case "failed":
      return standing.rerun.available ? "A write-tier person may run it again with the same approval." : "Read the failure and decide.";
    case "completed":
      return standing.outstanding.length
        ? "The approved changes are still outstanding; they need their own authorized step."
        : "The request is done. A mission closes when its session's ending is decided, not when this request completes.";
  }
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** name@version from "npm:@scope/name@1.2.3" or "@scope/name@1.2.3". */
function artifactVersion(artifact: string): { pkg: string; version: string } | undefined {
  const m = /^(?:npm:)?((?:@[\w.-]+\/)?[\w.-]+)@(\d[\w.+-]*)$/.exec(artifact.trim());
  return m ? { pkg: m[1], version: m[2] } : undefined;
}

/** Records that carry evidence about this mission: itself, then any record citing its id, newest first. */
function evidenceRecords(record: ConnectorRecord, records: ConnectorRecord[]): ConnectorRecord[] {
  const citing = records.filter((r) => r.id !== record.id && (r.refs.includes(record.id) || r.evidence_refs.includes(record.id))).sort(newestFirst);
  return [record, ...citing];
}

function releaseTruth(
  record: ConnectorRecord,
  records: ConnectorRecord[],
  deps: MissionStatusDeps,
  now: Date,
): { released: MissionStageTruth["released"]; release_evidence?: ReleaseEvidence } {
  let claimed = false;
  for (const r of evidenceRecords(record, records)) {
    const receipt = (r.completion_receipt ?? {}) as Record<string, any>;
    const rel = (receipt.release ?? (r.body as Record<string, any>)?.release) as Record<string, unknown> | undefined;
    if (rel && typeof rel === "object") {
      const ev = { artifact: str(rel.artifact), target: str(rel.target), verified_at: str(rel.verified_at), verification: str(rel.verification) };
      const at = Date.parse(ev.verified_at);
      if (!ev.artifact || !ev.target || !ev.verification || Number.isNaN(at) || at > now.getTime() + CLOCK_SKEW_MS) {
        claimed = true;
        continue;
      }
      const approver = str(((record.completion_receipt ?? {}) as Record<string, any>).decided_by?.person_id);
      const evidence: ReleaseEvidence = { ...ev, record: r.id, by: r.actor.name, by_approver: Boolean(approver) && r.actor.person_id === approver };
      const av = artifactVersion(ev.artifact);
      const self = av && SELF_TARGET.test(ev.target) ? deps.liveVersionOf?.(av.pkg) : undefined;
      if (av && self !== undefined) {
        evidence.live_version = self;
        if (self !== av.version) return { released: "live_mismatch", release_evidence: evidence };
      }
      if (now.getTime() - at > (deps.releaseFreshnessMs ?? RELEASE_FRESHNESS_MS)) return { released: "stale", release_evidence: evidence };
      return { released: self !== undefined ? "verified" : "receipt_recorded", release_evidence: evidence };
    }
    if (r.id === record.id && (receipt.published || receipt.version)) claimed = true;
  }
  return { released: claimed ? "claimed_unverified" : "no_evidence" };
}

/**
 * The approved ending that closes this mission: it names the mission in its own `mission` field (one ending,
 * one mission; a citation in refs is not enough) and, when the mission names sessions, ends one of them.
 */
function closureTruth(record: ConnectorRecord, records: ConnectorRecord[], missionSessions: Set<string>): ClosureEvidence | undefined {
  // A person decided the Mission as done outside its request: that decision is its closure, with no session (jgwill/Miadi#1344).
  const own = (record.completion_receipt ?? {}) as Record<string, any>;
  if (record.approval_state === "declined" && str(own.decision) === "done_elsewhere") {
    return {
      record: record.id,
      ending: "done_elsewhere",
      session_id: "",
      session_bound: false,
      ...(str(own.decided_by?.name) ? { decided_by: str(own.decided_by.name) } : {}),
      ...(str(own.decided_at) ? { decided_at: str(own.decided_at) } : {}),
    };
  }
  const endings = records
    .filter((r) => {
      const b = (r.body ?? {}) as Record<string, unknown>;
      if (r.kind !== "session_completion_proposal" || r.approval_state !== "approved" || b.mission !== record.id) return false;
      if (!CLOSING_ENDINGS.has(str(b.ending))) return false;
      // The same trust as a verified result: an ending submitted below the write tier closes nothing (#922 R3, R4).
      if (!submittedWithWriteTier(r)) return false;
      return missionSessions.size === 0 || missionSessions.has(str(b.session_id));
    })
    .sort(newestFirst);
  const e = endings[0];
  if (!e) return undefined;
  const receipt = (e.completion_receipt ?? {}) as Record<string, any>;
  const sessionId = str((e.body as Record<string, unknown>).session_id);
  return {
    record: e.id,
    ending: str((e.body as Record<string, unknown>).ending),
    session_id: sessionId,
    session_bound: missionSessions.has(sessionId),
    ...(str(receipt.decided_by?.name) ? { decided_by: str(receipt.decided_by.name) } : {}),
    ...(str(receipt.decided_at) ? { decided_at: str(receipt.decided_at) } : {}),
  };
}

export async function missionStatus(ref: string, records: ConnectorRecord[], deps: MissionStatusDeps): Promise<MissionStatus> {
  const notes: string[] = [];
  if (/^mission:[0-9a-f]{32}$/.test(ref) && deps.draftMissionOf) {
    const mission = await deps.draftMissionOf(ref);
    if (mission?.id === ref && mission.state === "draft") {
      return {
        ref, found: true, via: "record_id",
        identity: { resolution: "exact", authorizes_actions: false, candidates: [] },
        mission_stage: mission.state,
        terminal_draft: { id: mission.terminal_draft.id, version: mission.terminal_draft.version },
        notes,
      };
    }
  }
  const found = resolveMissionSubject(ref, records, { recordsBoundTo: deps.recordsBoundTo });
  if (!found) return { ref, found: false, notes: ["No mission record resolves from this reference."] };
  if (!found.record) {
    const ambiguous = found.resolution === "ambiguous_mission";
    return {
      ref,
      found: false,
      via: found.via,
      identity: { resolution: found.resolution, authorizes_actions: false, candidates: found.candidates },
      next_authorized_action: "Name the mission by its record id. Nothing is steered, released or closed against this reference.",
      notes: [
        ambiguous
          ? "Several requests hold this reference as their primary mission; none is chosen for you, the newest included."
          : "Requests cite this reference only as related; none implements it, so it names no mission.",
      ],
    };
  }
  const { record, via } = found;
  const primary = primaryIssueOf(record);
  const identity: MissionIdentity = {
    resolution: found.resolution,
    ...(found.contested ? { contested: true } : {}),
    authorizes_actions: authorizesActions(found),
    ...(primary ? { primary_issue: primary } : {}),
    candidates: found.candidates,
  };
  if (found.resolution === "inferred_primary") {
    notes.push(
      `Resolved by inference (${via === "session_ref" ? "the only request citing this session" : "the first issue in the request's refs"}). Name ${record.id} before any steer, release or closure.`,
    );
  }
  const standing = deps.projectOf(record) ?? undefined;
  const queue = deps.queueOf?.(record);
  const now = deps.now?.() ?? new Date();

  // The sessions this mission names, each with how it is bound.
  const sessions: MissionSession[] = [];
  // A lister that fails says nothing: unknown, never absent (#922 R10).
  let live: Set<string> | undefined;
  // A run in another account is looked for on that account's server; the factory's panes say nothing of it. The account
  // is the one its approval sent it to, else the request's, else the one the runner delivered to (jgwill/Miadi#1282, #1301).
  const deliveredTo = (deps.factoryReceiptsOf?.(record.id) ?? []).find((rc) => rc.account)?.account;
  const accountNamed =
    str(((record.completion_receipt ?? {}) as Record<string, unknown>).account) || str((record.body as Record<string, unknown>).account) || deliveredTo || undefined;
  const account = accountNamed && accountNamed !== deps.ownAccount ? accountNamed : undefined;
  const ownPanes = !account;
  try {
    live = account ? (deps.accountSessions ? new Set(deps.accountSessions(account)) : undefined) : deps.tmuxSessions ? new Set(deps.tmuxSessions()) : undefined;
  } catch {
    live = undefined;
  }
  const briefTo = ((record.completion_receipt ?? {}) as Record<string, any>).to;
  const named = String((record.body as Record<string, unknown>).session ?? "") || undefined;
  const seen = new Set<string>();
  const seenIds = new Set<string>();
  const view = async (id: string): Promise<unknown> => (deps.sessionOf ? deps.sessionOf(id).catch(() => ({ state: "unavailable" })) : undefined);

  // 1. The factory runner's receipt: the record, the tmux session, the pane and the session id that took the brief (jgwill/Miadi#909).
  const receipts = deps.factoryReceiptsOf?.(record.id) ?? [];
  let provider: MissionProvider | undefined;
  for (const rc of receipts) {
    if (seen.has(rc.tmux_session) && (!rc.session_id || seenIds.has(rc.session_id))) continue;
    seen.add(rc.tmux_session);
    if (rc.session_id) seenIds.add(rc.session_id);
    const miadi = rc.session_id ? ((await view(rc.session_id)) as Record<string, any> | undefined) : undefined;
    // Miadi's door answers { session: {...}, read_at }; the session itself holds live (jgwill/Miadi#921 F1).
    const seat = miadi && typeof miadi === "object" ? ((miadi.session && typeof miadi.session === "object" ? miadi.session : miadi) as Record<string, any>) : undefined;
    const reg = seat && seat.live && typeof seat.live === "object" ? (seat.live as Record<string, any>) : undefined;
    let binding: NonNullable<MissionSession["binding"]>;
    let binding_reason: string;
    let binding_compared: string[] | undefined;
    if (!rc.session_id) {
      binding = "receipt_only";
      binding_reason = "The runner recorded no session id for this delivery.";
    } else if (!miadi || (miadi as Record<string, unknown>).state === "unavailable" || (miadi as Record<string, unknown>).error) {
      binding = "receipt_only";
      binding_reason = "Miadi's session registry could not be read; only the runner's receipt binds this session.";
    } else if (!reg) {
      binding = "receipt_only";
      binding_reason = "Miadi's session registry knows the session but shows no live seat for it now.";
    } else if (str(reg.tmux_session) === rc.tmux_session && (!rc.pane_id || !str(reg.pane_id) || str(reg.pane_id) === rc.pane_id)) {
      binding = "verified";
      binding_compared = ["session_id", "tmux_session", ...(rc.pane_id && str(reg.pane_id) ? ["pane_id"] : [])];
      binding_reason = `The factory receipt and Miadi's session registry agree on ${binding_compared.join(", ")}.`;
    } else {
      binding = "unverified_association";
      binding_reason = `The receipt names ${rc.tmux_session} ${rc.pane_id ?? ""}, but the registry places session ${rc.session_id} in ${str(reg.tmux_session) || "(none)"} ${str(reg.pane_id)}.`.replace(/\s+/g, " ");
    }
    const inTmux = live ? live.has(rc.tmux_session) : undefined;
    const paneThere = inTmux && rc.pane_id && ownPanes && deps.panePresent ? deps.panePresent(rc.tmux_session, rc.pane_id) : undefined;
    const liveState: MissionSession["live"] = live ? (inTmux && paneThere !== false ? "running" : "absent") : reg ? "running" : "unknown";
    if (inTmux && paneThere === false) {
      binding_reason += ` Pane ${rc.pane_id} is no longer in ${rc.tmux_session}; the seat was replaced or restored.`;
      if (binding === "verified") binding = "unverified_association";
    }
    const regStatus = str(reg?.status);
    const activity: MissionSession["activity"] | undefined =
      binding === "verified" && (regStatus === "busy" || regStatus === "idle")
        ? regStatus
        : liveState === "running" && ownPanes && deps.paneBusy
          ? deps.paneBusy(rc.tmux_session, rc.pane_id)
          : undefined;
    sessions.push({
      association: "factory_receipt",
      session: rc.tmux_session,
      ...(account ? { account } : {}),
      ...(rc.session_id ? { session_id: rc.session_id } : {}),
      ...(rc.pane_id ? { pane_id: rc.pane_id } : {}),
      delivered_at: rc.at,
      live: liveState,
      ...(activity ? { activity, activity_source: binding === "verified" && regStatus ? ("miadi_registry" as const) : ("pane_peek" as const) } : {}),
      ...(activity && binding === "verified" && str(reg?.updated_at) ? { activity_at: str(reg!.updated_at) } : {}),
      binding,
      binding_reason,
      ...(binding_compared ? { binding_compared } : {}),
      ...(miadi ? { miadi } : {}),
    });
    if (!provider) {
      const b = record.body as Record<string, unknown>;
      const requested = str(b.provider) || null;
      const resolved = str(b.resolved_provider) || null;
      const actual = rc.provider || str(seat?.agent) || null;
      provider = {
        requested,
        resolved,
        actual,
        ...(actual ? { actual_source: rc.provider ? ("factory_receipt" as const) : ("miadi_registry" as const) } : {}),
        match: !actual || !(resolved ?? requested) ? "unknown" : actual === (resolved ?? requested),
      };
      if (provider.match === false) {
        notes.push(`The mission asked for ${requested ?? "(none)"}${resolved && resolved !== requested ? ` (resolved ${resolved})` : ""}; the factory ran ${actual}. Nothing was re-run because of it.`);
      }
    }
  }

  const model = deps.factoryReceiptsOf ? missionModel(record, receipts[0], deps.modelAnsweredOf) : undefined;
  if (model?.match === false) {
    notes.push(`The launch asked for ${model.chosen}; the session's transcript says ${model.observed} answered. Nothing was re-run because of it.`);
  }
  if (model && receipts[0] && model.chosen && model.source !== "existing_session" && !model.flag) {
    notes.push(`${model.chosen} was chosen, but the runner's receipt shows no --model: a factory runner older than 0.1.5 ignores it, so read observed for what ran.`);
  }
  if (model?.observed === null && receipts[0] && Date.now() - Date.parse(receipts[0].at) > NO_ANSWER_NOTE_MS) {
    notes.push("Five minutes after delivery, the session's transcript names no model that answered. It may be slow, or its model may have been refused at launch: read the pane.");
  }

  const addSession = (session: string, association: MissionSession["association"]) => {
    if (seen.has(session)) return;
    seen.add(session);
    sessions.push({
      association,
      session,
      ...(account ? { account } : {}),
      live: live ? (live.has(session) ? "running" : "absent") : "unknown",
      ...(ownPanes && deps.paneBusy && live?.has(session) ? { activity: deps.paneBusy(session), activity_source: "pane_peek" as const } : {}),
    });
  };
  if (typeof briefTo === "string" && briefTo) addSession(briefTo.replace(/^new:/, ""), "brief_target");
  if (named) addSession(named, "named");
  for (const r of record.refs) {
    const m = SESSION_REF.exec(r);
    if (m) {
      if (seenIds.has(m[1])) continue; // the receipt already binds it
      const miadi = await view(m[1]);
      sessions.push({ association: "signed_ref", session: r, session_id: m[1], live: "unknown", ...(miadi ? { miadi } : {}) });
    }
  }
  if (!live) notes.push("Live session state was not joined (the viewer's tier or the host does not allow it).");
  if (deps.factoryReceiptsOf && !receipts.length && record.approval_state === "approved") {
    notes.push("The factory has no delivery receipt for this mission; its session is known only by name.");
  }
  // The sessions a result must come from: the runner's receipts (for every tier), else the session refs the record carries.
  const boundIds = new Set<string>([...seenIds, ...(deps.boundSessionIdsOf?.(record.id) ?? [])]);
  if (!boundIds.size) for (const r of record.refs) {
    const m = SESSION_REF.exec(r);
    if (m) boundIds.add(m[1]);
  }
  const evidence = deps.trustedRecords ?? records;
  const operator = deps.operator ?? true;
  // The closure set is built from the record as stored, not as this viewer is shown it (#922 R15).
  const stored = evidence.find((r) => r.id === record.id) ?? record;
  const storedTo = str(((stored.completion_receipt ?? {}) as Record<string, any>).to).replace(/^new:/, "");
  const storedNamed = str((stored.body as Record<string, unknown>).session);

  const issues: NonNullable<MissionStatus["issues"]> = [];
  if (deps.issueOf) {
    for (const r of [...new Set([...record.refs, ...record.evidence_refs])]) {
      const m = ISSUE_REF.exec(r);
      if (!m) continue;
      const issue: IssueLookup = await deps.issueOf(m[1], m[2], m[3]).catch(() => ({ state: "unverified", access: "unreachable" }));
      issues.push({
        ref: r,
        relation: primary?.ref === r ? "primary" : "related",
        state: issue.state,
        ...(issue.title ? { title: issue.title } : {}),
        ...(issue.merged !== undefined ? { merged: issue.merged } : {}),
        ...(issue.access ? { access: issue.access } : {}),
      });
    }
    if (issues.some((i) => i.state === "unverified")) {
      notes.push("Some GitHub references could not be read by the connector; they are unverified, not missing.");
    }
  }

  const grant = steeringGrantOf(record);
  const attempts = steerAttempts(records, record.id);
  const grantCheck = grant ? checkGrant(grant, attempts, now, steeringRevoked(records, record.id)) : null;
  const grantState: "none" | "active" | "expired_grant" | "exhausted" | "revoked" =
    grantCheck === null ? "none" : grantCheck === "ok" ? "active" : grantCheck === "expired_grant" ? "expired_grant" : grantCheck === "revoked" ? "revoked" : "exhausted";
  const steers = deps.steerDeliveryOf
    ? records.filter((r) => r.kind === "session_steer_request" && r.refs.includes(record.id)).flatMap((r) => {
        const delivery = deps.steerDeliveryOf!(r);
        return delivery ? [{ id: r.id, at: r.created_at, by: r.actor.name, state: delivery.state, route: delivery.route, delivery }] : [];
      })
    : [];

  const receipt = (record.completion_receipt ?? {}) as Record<string, any>;
  const anyLive = sessions.some((s) => s.live === "running");
  const prs = issues.filter((i) => i.merged !== undefined);
  const unverifiedRefs = issues.some((i) => i.state === "unverified");
  const release = releaseTruth(record, records, deps, now);
  const missionSessions = new Set([
    ...sessions.map((x) => x.session.replace(/^session:/, "")),
    ...boundIds,
    ...(storedTo ? [storedTo] : []),
    ...(storedNamed ? [storedNamed] : []),
  ]);
  const closureFound = closureTruth(record, evidence, missionSessions);
  const closure = closureFound && !operator ? (({ session_id: _s, ...rest }) => rest as ClosureEvidence)(closureFound) : closureFound;
  const checked = await missionResult(record, evidence, boundIds, { githubGet: deps.githubGet, approvalUrl: deps.approvalUrl, now: () => now });
  const result = operator ? checked : redactResult(checked);
  const choice = standing?.decision?.choice ?? (str(receipt.decision) || undefined);
  const instructions = standing?.decision?.instructions ?? (str(receipt.instructions) || undefined);
  const stageTruth: MissionStageTruth = {
    approved: record.approval_state === "approved",
    approval: {
      state: record.approval_state ?? "not_required",
      ...(choice ? { choice } : {}),
      ...(instructions ? { instructions } : {}),
      outstanding: standing?.outstanding ?? [],
    },
    queued: queue?.state === "queued" || queue?.state === "delivered",
    delivered: queue?.state === "delivered",
    running: anyLive ? "evidence" : "no_evidence",
    request_completed: record.state === "completed",
    pr_merged: unverifiedRefs ? "unverified" : prs.length ? (prs.every((p) => p.merged) ? "merged" : "open_or_absent") : "no_pr",
    released: release.released,
    ...(release.release_evidence ? { release_evidence: release.release_evidence } : {}),
    result_submitted: result.state === "submitted",
    result_verified: result.verified,
    completion: result.completion,
    closed: Boolean(closure),
    ...(closure ? { closure_evidence: closure } : {}),
  };
  if (result.state === "submitted" && result.verified && result.completion === "pending_approval") {
    notes.push("The agent submitted its result; its ending waits for a person's decision. Submitted is not accepted, and accepted is not closed.");
  }
  if (stageTruth.running === "evidence" && result.state === "no_result_submitted") {
    notes.push("A live seat, busy or idle, is not a result: nothing names this mission as its submitted result yet.");
  }
  if (stageTruth.running === "no_evidence" && record.approval_state === "approved") {
    notes.push("No bound session shows live; an idle or absent pane is not proof of completion or failure.");
  }
  if (stageTruth.request_completed && !stageTruth.closed) {
    notes.push("The request completed; the mission stays open until an approved session ending cites it.");
  }
  if (stageTruth.pr_merged === "merged" && stageTruth.released !== "verified" && stageTruth.released !== "receipt_recorded") {
    notes.push("Merged is not released: no fresh production check is recorded for this mission.");
  }
  if (found.contested) {
    notes.push("This request declares the issue, and an earlier request holds it by inference; neither is acted on by issue. Name the record id.");
  }

  return {
    ref,
    found: true,
    via,
    identity,
    subject: {
      id: record.id,
      kind: record.kind,
      created_at: record.created_at,
      by: record.actor.name,
      ...(record.circle ? { circle: record.circle } : {}),
      ...(record.intention ? { intention: record.intention } : {}),
    },
    ...(standing ? { standing } : {}),
    ...(queue ? { queue } : {}),
    sessions,
    issues,
    steering: {
      grant: grantState,
      attempts_used: attempts,
      ...(grant?.max_attempts !== undefined ? { max_attempts: grant.max_attempts } : {}),
      ...(steers.length ? { steers } : {}),
      ...(deps.steeringSupportOf && (provider?.actual ?? provider?.resolved) ? { support: deps.steeringSupportOf(String(provider!.actual ?? provider!.resolved)) } : {}),
    },
    ...(provider ? { provider } : {}),
    ...(model ? { model } : {}),
    stage_truth: stageTruth,
    mission_stage: missionStage(standing ?? null, stageTruth),
    pending_human_gates: pendingGates(record, records, result, deps.approvalUrl),
    result,
    next_authorized_action: identity.authorizes_actions
      ? nextAction(record, standing ?? null, queue, result)
      : `Not authorizing (${found.contested ? "contested" : "inferred"}): call mission_status with ${record.id} before acting. ${nextAction(record, standing ?? null, queue, result)}`,
    notes,
  };
}

/** The furthest stage the evidence reaches. Each stage keeps its own truth in stage_truth. */
export function missionStage(standing: RequestProjection | null, t: MissionStageTruth): string {
  if (standing && ["awaiting_decision", "recording", "sent_back", "declined"].includes(standing.stage)) return standing.stage;
  if (t.closed) return "closed";
  if (t.released === "verified" || t.released === "receipt_recorded") return "released";
  if (t.pr_merged === "merged") return "merged";
  if (t.completion === "accepted") return "completion_accepted";
  if (t.result_submitted && !t.result_verified) return "result_submitted_unverified";
  if (t.result_submitted) {
    if (t.completion === "declined") return "result_submitted_completion_declined";
    if (t.completion === "revision_requested") return "result_submitted_revision_requested";
    return "result_submitted_awaiting_completion_approval";
  }
  if (t.running === "evidence") return "running";
  if (t.delivered) return "delivered";
  if (t.queued) return "queued";
  return t.approved ? "approved" : (standing?.stage ?? "recorded");
}

function pendingGates(
  record: ConnectorRecord,
  records: ConnectorRecord[],
  result: MissionResult,
  approvalUrl?: (id: string) => string,
): NonNullable<MissionStatus["pending_human_gates"]> {
  const gates: NonNullable<MissionStatus["pending_human_gates"]> = [];
  const url = (id: string) => (approvalUrl ? { approval_url: approvalUrl(id) } : {});
  if (record.approval_state === "awaiting_approval") gates.push({ gate: "run_approval", record: record.id, ...url(record.id) });
  if (result.current && result.current.decision === "pending_approval") {
    gates.push({ gate: result.verified ? "completion_approval" : "unverified_completion_approval", record: result.current.record, ...url(result.current.record) });
  }
  for (const r of records) {
    if (r.kind === "session_steer_request" && r.approval_state === "awaiting_approval" && r.refs.includes(record.id)) gates.push({ gate: "steer_approval", record: r.id, ...url(r.id) });
  }
  return gates;
}
