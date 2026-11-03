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
import { steerAttempts, steeringGrantOf, checkGrant } from "./steer.js";

export interface MissionSession {
  /** How this session is bound to the mission: signed_ref (a session: ref on the record), brief_target (the delivered brief's `to`), named (the requested name). */
  association: "signed_ref" | "brief_target" | "named";
  session: string;
  live: "running" | "absent" | "unknown";
  activity?: "busy" | "idle" | "unknown";
  /** Present when Miadi's session view was joined (write tier). */
  miadi?: unknown;
}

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
  /** True only with an approved ending (exit or complete_then_exit) naming this mission in its `mission` field, for one of its sessions. A completed request is not a closure. */
  closed: boolean;
  closure_evidence?: ClosureEvidence;
}

export type MissionResolution = "exact" | "declared_primary" | "inferred_primary" | "ambiguous_mission" | "related_only";

export interface MissionCandidate {
  id: string;
  kind: string;
  created_at: string;
  /** primary: the reference is this record's primary issue. related: an issue it cites and does not implement. cited: a session it cites. */
  relation: "primary" | "related" | "cited";
  /** declared: body.primary_issue. first_issue_ref: inferred from the first issue in refs. cited_ref: the reference is in its refs. */
  provenance: "declared" | "first_issue_ref" | "cited_ref";
  primary_issue?: string;
}

export interface MissionIdentity {
  resolution: MissionResolution;
  /** A declared primary that another request also holds by inference: reported, not authorizing. */
  contested?: boolean;
  /** True only for exact and an uncontested declared_primary: a steer, release or closure may name this mission. */
  authorizes_actions: boolean;
  primary_issue?: { ref: string; provenance: "declared" | "first_issue_ref" };
  /** Every request citing the reference, newest first, with its relation. Empty for an exact id. */
  candidates: MissionCandidate[];
}

export interface MissionStatus {
  ref: string;
  found: boolean;
  via?: string;
  identity?: MissionIdentity;
  subject?: { id: string; kind: string; created_at: string; by: string; circle?: string; intention?: string };
  standing?: RequestProjection;
  queue?: { state: string };
  sessions?: MissionSession[];
  issues?: { ref: string; relation: "primary" | "related"; state: string; title?: string; merged?: boolean; access?: string }[];
  steering?: { grant: "none" | "active" | "expired_grant" | "exhausted"; attempts_used: number; max_attempts?: number };
  stage_truth?: MissionStageTruth;
  next_authorized_action?: string;
  notes: string[];
}

export interface MissionStatusDeps {
  queueOf?: (record: ConnectorRecord) => { state: string } | undefined;
  projectOf: (record: ConnectorRecord) => RequestProjection | null;
  /** Live tmux session names, when the host can list them (write tier only). */
  tmuxSessions?: () => string[];
  /** Read-only peek: is the named session's first pane mid-turn? (write tier only.) */
  paneBusy?: (session: string) => "busy" | "idle" | "unknown";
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

/** Whether a resolved reference may be acted on: an exact id, or a declared primary nobody else holds. */
export function authorizesActions(found: Pick<ResolvedSubject, "resolution" | "contested">): boolean {
  return found.resolution === "exact" || (found.resolution === "declared_primary" && !found.contested);
}

/**
 * The record a mission reference resolves to, how it was found, and every other
 * candidate. `record` is absent when the reference is ambiguous or only related.
 * Expects the folded ledger (`current()`), so a superseding record never stands
 * as a mission of its own.
 */
export function resolveMissionSubject(ref: string, records: ConnectorRecord[]): ResolvedSubject | null {
  const exact = records.find((r) => r.id === ref);
  if (exact) return { record: exact, via: "record_id", resolution: "exact", candidates: [] };
  // A request retired as an earlier version of another (jgwill/Miadi#919) is not a mission of its own.
  const missions = records.filter((r) => MISSION_KINDS.has(r.kind) && (r.completion_receipt as { decision?: string } | undefined)?.decision !== "superseded").sort(newestFirst);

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

function nextAction(record: ConnectorRecord, standing: RequestProjection | null, queue: { state: string } | undefined): string {
  if (!standing) return "Read the record itself; it is not an approvable request.";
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
  const endings = records
    .filter((r) => {
      const b = (r.body ?? {}) as Record<string, unknown>;
      if (r.kind !== "session_completion_proposal" || r.approval_state !== "approved" || b.mission !== record.id) return false;
      if (!CLOSING_ENDINGS.has(str(b.ending))) return false;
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
  const found = resolveMissionSubject(ref, records);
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
  const live = deps.tmuxSessions ? new Set(deps.tmuxSessions()) : undefined;
  const briefTo = ((record.completion_receipt ?? {}) as Record<string, any>).to;
  const named = String((record.body as Record<string, unknown>).session ?? "") || undefined;
  const seen = new Set<string>();
  const addSession = (session: string, association: MissionSession["association"]) => {
    if (seen.has(session)) return;
    seen.add(session);
    sessions.push({
      association,
      session,
      live: live ? (live.has(session) ? "running" : "absent") : "unknown",
      ...(deps.paneBusy && live?.has(session) ? { activity: deps.paneBusy(session) } : {}),
    });
  };
  if (typeof briefTo === "string" && briefTo) addSession(briefTo.replace(/^new:/, ""), "brief_target");
  if (named) addSession(named, "named");
  for (const r of record.refs) {
    const m = SESSION_REF.exec(r);
    if (m) {
      const miadi = deps.sessionOf ? await deps.sessionOf(m[1]).catch(() => ({ state: "unavailable" })) : undefined;
      sessions.push({ association: "signed_ref", session: r, live: "unknown", ...(miadi ? { miadi } : {}) });
    }
  }
  if (!live) notes.push("Live session state was not joined (the viewer's tier or the host does not allow it).");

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
  const grantCheck = grant ? checkGrant(grant, attempts, now) : null;
  const grantState: "none" | "active" | "expired_grant" | "exhausted" =
    grantCheck === null ? "none" : grantCheck === "ok" ? "active" : grantCheck === "expired_grant" ? "expired_grant" : "exhausted";

  const receipt = (record.completion_receipt ?? {}) as Record<string, any>;
  const anyLive = sessions.some((s) => s.live === "running");
  const prs = issues.filter((i) => i.merged !== undefined);
  const unverifiedRefs = issues.some((i) => i.state === "unverified");
  const release = releaseTruth(record, records, deps, now);
  const missionSessions = new Set(sessions.map((x) => x.session.replace(/^session:/, "")));
  const closure = closureTruth(record, records, missionSessions);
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
    closed: Boolean(closure),
    ...(closure ? { closure_evidence: closure } : {}),
  };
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
    steering: { grant: grantState, attempts_used: attempts, ...(grant?.max_attempts !== undefined ? { max_attempts: grant.max_attempts } : {}) },
    stage_truth: stageTruth,
    next_authorized_action: identity.authorizes_actions
      ? nextAction(record, standing ?? null, queue)
      : `Not authorizing (${found.contested ? "contested" : "inferred"}): call mission_status with ${record.id} before acting. ${nextAction(record, standing ?? null, queue)}`,
    notes,
  };
}
