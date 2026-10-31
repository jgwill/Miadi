/**
 * Read-only mission status (jgwill/Miadi#893, Phase 1A): where one mission
 * stands, joined from the connector ledger, the factory queue, tmux, Miadi's
 * session view and GitHub — with every stage named by its evidence, so an idle
 * pane or a merge is never read as completion.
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

export interface MissionStageTruth {
  approved: boolean;
  queued: boolean;
  delivered: boolean;
  /** "evidence" only while a bound session is live; an idle pane proves nothing. */
  running: "evidence" | "no_evidence";
  pr_merged: "merged" | "open_or_absent" | "no_pr";
  released: "evidence" | "no_evidence";
  closed: boolean;
}

export interface MissionStatus {
  ref: string;
  found: boolean;
  via?: string;
  subject?: { id: string; kind: string; created_at: string; by: string; circle?: string; intention?: string };
  standing?: RequestProjection;
  queue?: { state: string };
  sessions?: MissionSession[];
  issues?: { ref: string; state: string; title?: string; merged?: boolean }[];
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
  issueOf?: (owner: string, repo: string, n: string) => Promise<{ state: string; title?: string; merged?: boolean }>;
  now?: () => Date;
}

const ISSUE_REF = /^([\w.-]+)\/([\w.-]+)#(\d+)$/;
const SESSION_REF = /^session:([0-9a-f-]{36})$/;

/** The record a mission reference resolves to, and how it was found. */
export function resolveMissionSubject(ref: string, records: ConnectorRecord[]): { record: ConnectorRecord; via: string } | null {
  const exact = records.find((r) => r.id === ref);
  if (exact) return { record: exact, via: "record_id" };
  const session = SESSION_REF.exec(ref);
  if (session) {
    const citing = records
      .filter((r) => (r.kind === "run_request" || r.kind === "work_proposal") && r.refs.includes(ref))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    if (citing.length) return { record: citing[0], via: "session_ref" };
    return null;
  }
  if (ISSUE_REF.test(ref)) {
    const citing = records
      .filter((r) => (r.kind === "run_request" || r.kind === "work_proposal") && (r.refs.includes(ref) || r.evidence_refs.includes(ref)))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    if (citing.length) return { record: citing[0], via: "issue_ref" };
    return null;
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

export async function missionStatus(ref: string, records: ConnectorRecord[], deps: MissionStatusDeps): Promise<MissionStatus> {
  const notes: string[] = [];
  const found = resolveMissionSubject(ref, records);
  if (!found) return { ref, found: false, notes: ["No mission record resolves from this reference."] };
  const { record, via } = found;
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
    const key = `${association}:${session}`;
    if (seen.has(session)) return;
    seen.add(session);
    sessions.push({
      association,
      session,
      live: live ? (live.has(session) ? "running" : "absent") : "unknown",
      ...(deps.paneBusy && live?.has(session) ? { activity: deps.paneBusy(session) } : {}),
    });
    void key;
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
    for (const r of [...record.refs, ...record.evidence_refs]) {
      const m = ISSUE_REF.exec(r);
      if (!m) continue;
      const issue: { state: string; title?: string; merged?: boolean } = await deps
        .issueOf(m[1], m[2], m[3])
        .catch(() => ({ state: "unavailable" }));
      issues.push({ ref: r, state: issue.state, ...(issue.title ? { title: issue.title } : {}), ...(issue.merged !== undefined ? { merged: issue.merged } : {}) });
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
  const stageTruth: MissionStageTruth = {
    approved: record.approval_state === "approved",
    queued: queue?.state === "queued" || queue?.state === "delivered",
    delivered: queue?.state === "delivered",
    running: anyLive ? "evidence" : "no_evidence",
    pr_merged: prs.length ? (prs.every((p) => p.merged) ? "merged" : "open_or_absent") : "no_pr",
    released: receipt.published || receipt.version ? "evidence" : "no_evidence",
    closed: standing?.stage === "completed" && standing?.standing === "done",
  };
  if (stageTruth.running === "no_evidence" && record.approval_state === "approved") {
    notes.push("No bound session shows live; an idle or absent pane is not proof of completion or failure.");
  }

  return {
    ref,
    found: true,
    via,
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
    next_authorized_action: nextAction(record, standing ?? null, queue),
    notes,
  };
}
