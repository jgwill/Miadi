/**
 * A mission's result, as its agent submitted it (jgwill/Miadi#921).
 *
 * The agent returns its work through the record it already makes at the end:
 * `propose_session_completion` naming the mission in `mission`, with its reason,
 * its evidence refs and, since 0.1.16, an optional structured `result` (summary,
 * outputs with hashes, tests, blockers). This file joins those submissions to the
 * mission by exact id and checks them:
 *
 * - A submission is `verified` when it names the mission, ends one of the sessions
 *   the mission is bound to (the factory receipt's session id or a signed
 *   `session:` ref) and was made with Miadi's write tier (the factory's writer
 *   token included): a session id is a field anyone can type (#922 R3). Anything
 *   else naming the mission is `unverified_association`; citing it only in refs is
 *   `cited_only`. Only a verified submission sets the completion decision (#922 R4).
 * - What the agent wrote (summary, tests, blockers) is the agent's claim. Outputs
 *   on GitHub are checked through GitHub as the connector can read it; a reference
 *   it cannot read is `unverified` with the reason, never `not_found`.
 * - The completion decision stays the person's: pending, accepted, declined or
 *   sent back, read from the proposal's own decision. An idle pane is none of these.
 */
import type { ConnectorRecord } from "./records.js";

export type GithubAnswer = { ok: true; json: any } | { ok: false; status: number; access: string };
/** GET a GitHub REST path (e.g. /repos/o/r/commits/sha) as the connector can read it. */
export type GithubGet = (path: string) => Promise<GithubAnswer>;

export type OutputType = "commit" | "file" | "issue_or_pr" | "review" | "episode_file" | "record" | "link" | "unrecognized";

export interface OutputCheck {
  /**
   * verified: the connector read it now. changed_since_submission: it reads now, but its content
   * changed after the agent submitted it. unverified: it could not be read (see access).
   * not_found: a connector record id the ledger does not hold. unrecognized: not a reference the
   * connector can resolve. not_checked: a kind the connector does not read here.
   */
  state: "verified" | "changed_since_submission" | "unverified" | "not_found" | "unrecognized" | "not_checked";
  access?: string;
  /** The commit sha, or the file's git blob sha, as read now. */
  sha?: string;
  size?: number;
  committed_at?: string;
  /** The file's latest commit on its ref, when its ref is a branch. */
  last_changed_at?: string;
  /** The ref is a branch, so the content behind the URL can move. */
  ref_moves?: boolean;
  checked_at: string;
  note?: string;
}

export interface MissionOutput {
  ref: string;
  type: OutputType;
  label?: string;
  repository?: string;
  commit?: string;
  path?: string;
  git_ref?: string;
  /** The git sha the agent declared for it, when it declared one. */
  declared_sha?: string;
  check: OutputCheck;
  /** How to read the whole of it, with the reader's own access. */
  read?: string;
}

export type CompletionDecision = "pending_approval" | "accepted" | "declined" | "revision_requested";

/** Why a submission is not verified, as a code a viewer of any tier may read. */
export type AssociationReason = "cited_only" | "no_binding" | "not_bound_session" | "submitter_below_write_tier";

const REASON_TEXT: Record<AssociationReason, string> = {
  cited_only: "It cites the mission in refs but does not name it in its mission field.",
  no_binding: "The mission has no bound session to compare the submitting session with.",
  not_bound_session: "It ends a session this mission is not bound to.",
  submitter_below_write_tier: "It was submitted below Miadi's write tier; a result is verified only when the write tier or the factory's writer token submits it.",
};

export interface ResultSubmission {
  record: string;
  submitted_at: string;
  submitted_by: { name: string; person_id: string };
  /** verified: names this mission and ends one of its bound sessions. unverified_association: names it, from a session the mission is not bound to (or none to compare). cited_only: cites it in refs only. */
  association: "verified" | "unverified_association" | "cited_only";
  association_code?: AssociationReason;
  association_reason?: string;
  session_id?: string;
  ending?: string;
  decision: CompletionDecision;
  decided_by?: string;
  decided_at?: string;
}

export interface ResultTests {
  /** agent_claim: the agent's own count. not_structured: no test receipt beyond the summary's words. */
  state: "agent_claim" | "not_structured";
  command?: string;
  passed?: number;
  failed?: number;
  skipped?: number;
  note?: string;
}

export interface MissionResult {
  state: "no_result_submitted" | "submitted";
  /** The standing submission is verified; only then does it set the completion decision. */
  verified: boolean;
  /** The submission that stands: the newest verified one, else the newest naming the mission. */
  current?: ResultSubmission & {
    /** The agent's own account: a claim, not a verification. */
    summary: string;
    summary_claim: "agent_claim";
    outputs: MissionOutput[];
    tests: ResultTests;
    blockers: string[];
    /** Where a write-tier person decides the ending, while it is pending. */
    approval_url?: string;
  };
  /** Every record that submits or cites a result for this mission, newest first. */
  submissions: ResultSubmission[];
  /** The completion decision of the standing submission when it is verified; "none" otherwise. */
  completion: CompletionDecision | "none";
  notes: string[];
}

export interface MissionResultDeps {
  githubGet?: GithubGet;
  /** Whether the submitter of a record held Miadi's write tier when it was made. Default: the record says so. */
  submittedWithWriteTier?: (r: ConnectorRecord) => boolean;
  approvalUrl?: (id: string) => string;
  now?: () => Date;
}

const MAX_OUTPUTS = 30;
/** GitHub calls one answer may make: the anonymous limit is 60 an hour (#922 R9, R19). */
const MAX_GITHUB_CHECKS = 8;
const SHA = /^[0-9a-f]{7,40}$/;
// An owner or repository is one safe path segment: never "." or "..", so a ref cannot reach another API path (#922 R9).
const SEG = "((?!\\.\\.?(?:/|$))[\\w-][\\w.-]*)";
const COMMIT_URL = new RegExp(`^https://github\\.com/${SEG}/${SEG}/commit/([0-9a-f]{7,40})/?$`);
const BLOB_URL = new RegExp(`^https://github\\.com/${SEG}/${SEG}/blob/([^/]+)/(.+)$`);
const ISSUE_URL = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/(?:pull|issues)\/(\d+)\/?$/;
const ISSUE_REF = /^([\w.-]+)\/([\w.-]+)#(\d+)$/;
const REVIEW_REF = /^miadi-review:(\/\/)?[0-9a-f-]{36}$/;
const EPISODE_FILE = /^miadi-chronicle:\/\/\d+\/.+/;
const RECORD_ID = /^[a-z_]+:[0-9a-f][0-9a-f-]{7,}$/;
const SESSION_REF = /^session:/;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const newestFirst = (a: ConnectorRecord, b: ConnectorRecord) => b.created_at.localeCompare(a.created_at);

function decisionOf(r: ConnectorRecord): CompletionDecision {
  switch (r.approval_state) {
    case "approved":
      return "accepted";
    case "declined":
      return "declined";
    case "revision_requested":
      return "revision_requested";
    default:
      return "pending_approval";
  }
}

/** What one reference is, before anything is read. */
export function classifyOutput(ref: string): Omit<MissionOutput, "check"> {
  let m = COMMIT_URL.exec(ref);
  if (m) return { ref, type: "commit", repository: `${m[1]}/${m[2]}`, commit: m[3], read: ref };
  m = BLOB_URL.exec(ref);
  if (m) {
    const path = m[4].split("#")[0];
    if (path.split("/").some((x) => x === "." || x === ".." || x === "")) return { ref, type: "link", read: ref };
    let gitRef: string;
    try {
      gitRef = decodeURIComponent(m[3]);
    } catch {
      return { ref, type: "link", read: ref }; // a malformed escape is a link, never a failed answer (#922 R14)
    }
    return { ref, type: "file", repository: `${m[1]}/${m[2]}`, git_ref: gitRef, path, read: ref };
  }
  m = ISSUE_URL.exec(ref) ?? ISSUE_REF.exec(ref);
  if (m) return { ref, type: "issue_or_pr", repository: `${m[1]}/${m[2]}`, read: `mission_status or get_context with ${m[1]}/${m[2]}#${m[3]}` };
  if (REVIEW_REF.test(ref)) return { ref, type: "review", read: "review_lookup" };
  if (EPISODE_FILE.test(ref)) return { ref, type: "episode_file", read: "read_episode_file" };
  if (RECORD_ID.test(ref)) return { ref, type: "record", read: "get_run_result or list_records" };
  if (/^https?:\/\//.test(ref)) return { ref, type: "link", read: ref };
  return { ref, type: "unrecognized" };
}

async function checkOutput(
  out: Omit<MissionOutput, "check">,
  ctx: { records: ConnectorRecord[]; githubGet?: GithubGet; submittedAt: string; now: Date; budget: { left: number } },
): Promise<OutputCheck> {
  const checked_at = ctx.now.toISOString();
  if (out.type === "unrecognized") return { state: "unrecognized", checked_at, note: "Not a reference the connector resolves." };
  if (out.type === "record") {
    return ctx.records.some((r) => r.id === out.ref)
      ? { state: "verified", checked_at }
      : { state: "not_found", checked_at, note: "The connector ledger holds no record with this id." };
  }
  if (out.type !== "commit" && out.type !== "file") return { state: "not_checked", checked_at };
  if (!ctx.githubGet) return { state: "unverified", access: "github_not_consulted", checked_at };
  if (ctx.budget.left <= 0) return { state: "not_checked", checked_at, note: `One answer makes at most ${MAX_GITHUB_CHECKS} GitHub calls.` };
  ctx.budget.left--;
  const repo = out.repository!;
  if (out.type === "commit") {
    const res = await ctx.githubGet(`/repos/${repo}/commits/${out.commit}`).catch(() => ({ ok: false as const, status: 0, access: "unreachable" }));
    if (!res.ok) return { state: "unverified", access: res.access, checked_at };
    const sha = str(res.json?.sha);
    const committed = str(res.json?.commit?.committer?.date) || str(res.json?.commit?.author?.date);
    if (out.declared_sha && sha && !sha.startsWith(out.declared_sha) && !out.declared_sha.startsWith(sha)) {
      return { state: "changed_since_submission", sha, checked_at, note: `The agent declared ${out.declared_sha}; the URL resolves to ${sha}.` };
    }
    return { state: "verified", ...(sha ? { sha } : {}), ...(committed ? { committed_at: committed } : {}), checked_at };
  }
  // A file at a ref.
  const path = out.path!.split("/").map(encodeURIComponent).join("/");
  const ref = encodeURIComponent(out.git_ref!);
  const res = await ctx.githubGet(`/repos/${repo}/contents/${path}?ref=${ref}`).catch(() => ({ ok: false as const, status: 0, access: "unreachable" }));
  if (!res.ok) {
    return {
      state: "unverified",
      access: res.access,
      checked_at,
      // Only a token that still gets a 404 leaves the slash ambiguity as a cause; without one, the token is the cause (F2).
      ...(res.status === 404 && res.access === "not_visible_to_token" ? { note: "A branch name holding a slash cannot be told from the path in a GitHub URL; it is read as its first segment." } : {}),
    };
  }
  const sha = str(res.json?.sha);
  const size = typeof res.json?.size === "number" ? res.json.size : undefined;
  const moves = !SHA.test(out.git_ref!) || out.git_ref!.length < 40;
  const base: OutputCheck = { state: "verified", ...(sha ? { sha } : {}), ...(size !== undefined ? { size } : {}), ...(moves ? { ref_moves: true } : {}), checked_at };
  if (out.declared_sha && sha && out.declared_sha !== sha) {
    return { ...base, state: "changed_since_submission", note: `The agent declared blob ${out.declared_sha}; ${out.git_ref} now holds ${sha}.` };
  }
  if (moves && !out.declared_sha && ctx.budget.left > 0) {
    // A branch moves: the file's latest commit says whether it changed after the agent submitted it.
    ctx.budget.left--;
    const hist = await ctx.githubGet(`/repos/${repo}/commits?path=${path}&sha=${ref}&per_page=1`).catch(() => ({ ok: false as const, status: 0, access: "unreachable" }));
    const last = hist.ok && Array.isArray(hist.json) ? str(hist.json[0]?.commit?.committer?.date) : "";
    if (last) {
      base.last_changed_at = last;
      if (Date.parse(last) > Date.parse(ctx.submittedAt)) {
        return { ...base, state: "changed_since_submission", note: `The file changed on ${out.git_ref} at ${last}, after the submission at ${ctx.submittedAt}.` };
      }
    } else {
      base.note = "The submission declared no hash and the file's history could not be read; this is the content now.";
    }
  }
  return base;
}

interface StructuredResult {
  summary?: string;
  outputs?: { ref?: string; label?: string; git_sha?: string }[];
  tests?: { command?: string; passed?: number; failed?: number; skipped?: number; note?: string };
  blockers?: string[];
}

/**
 * The result a mission's agent submitted, checked. `boundSessions` are the Claude
 * Code session ids the mission is bound to (empty when the viewer may not see them).
 */
/**
 * Whether a submission is verified: it names the mission, ends one of the sessions the mission is bound to,
 * and was made with the write tier. The one rule `missionResult` reads a result by, and the one a completion's
 * capability holdings are filed by (jgwill/Miadi#993): a session id is a field anyone can type (#922 R3).
 */
export function associationOf(i: { names: boolean; sessionId: string; boundSessions: ReadonlySet<string>; writeTier: boolean }): {
  association: ResultSubmission["association"];
  code?: AssociationReason;
} {
  if (!i.names) return { association: "cited_only", code: "cited_only" };
  if (!i.boundSessions.size) return { association: "unverified_association", code: "no_binding" };
  if (!i.sessionId || !i.boundSessions.has(i.sessionId)) return { association: "unverified_association", code: "not_bound_session" };
  if (!i.writeTier) return { association: "unverified_association", code: "submitter_below_write_tier" };
  return { association: "verified" };
}

export const ASSOCIATION_REASON_TEXT: Record<AssociationReason, string> = REASON_TEXT;

export async function missionResult(
  mission: ConnectorRecord,
  records: ConnectorRecord[],
  boundSessions: Set<string>,
  deps: MissionResultDeps = {},
): Promise<MissionResult> {
  const now = deps.now?.() ?? new Date();
  const notes: string[] = [];
  const proposals = records.filter((r) => r.kind === "session_completion_proposal" && r.id !== mission.id).sort(newestFirst);
  const submissions: (ResultSubmission & { r: ConnectorRecord })[] = [];
  for (const r of proposals) {
    const b = (r.body ?? {}) as Record<string, unknown>;
    const names = str(b.mission) === mission.id;
    const cites = r.refs.includes(mission.id) || r.evidence_refs.includes(mission.id);
    if (!names && !cites) continue;
    const sessionId = str(b.session_id).replace(/^session:/, "");
    const { association, code } = associationOf({ names, sessionId, boundSessions, writeTier: (deps.submittedWithWriteTier ?? submittedWithWriteTier)(r) });
    const receipt = (r.completion_receipt ?? {}) as Record<string, any>;
    submissions.push({
      r,
      record: r.id,
      submitted_at: r.created_at,
      submitted_by: { name: r.actor.name, person_id: r.actor.person_id },
      association,
      ...(code ? { association_code: code, association_reason: REASON_TEXT[code] } : {}),
      ...(sessionId ? { session_id: sessionId } : {}),
      ...(str(b.ending) ? { ending: str(b.ending) } : {}),
      decision: decisionOf(r),
      ...(str(receipt.decided_by?.name) ? { decided_by: str(receipt.decided_by.name) } : {}),
      ...(str(receipt.decided_at) ? { decided_at: str(receipt.decided_at) } : {}),
    });
  }
  const strip = ({ r: _r, ...s }: ResultSubmission & { r: ConnectorRecord }): ResultSubmission => s;
  const standing = submissions.find((s) => s.association === "verified") ?? submissions.find((s) => s.association === "unverified_association");
  if (!standing) {
    if (submissions.length) notes.push(`${submissions.length} record(s) cite this mission without naming it as their mission; none is read as its result.`);
    return { state: "no_result_submitted", verified: false, submissions: submissions.map(strip), completion: "none", notes };
  }
  const verified = standing.association === "verified";
  if (!verified) notes.push(`The standing submission is an unverified association: ${standing.association_reason} Its decision is not read as the mission's completion.`);
  const others = submissions.filter((s) => s !== standing && s.association !== "cited_only");
  if (others.length) notes.push(`${others.length} other submission(s) name this mission; the newest verified one stands, every one is listed in submissions.`);

  const body = (standing.r.body ?? {}) as Record<string, unknown>;
  const structured = (body.result && typeof body.result === "object" ? body.result : {}) as StructuredResult;
  const declared = new Map<string, { label?: string; git_sha?: string }>();
  for (const o of structured.outputs ?? []) if (str(o?.ref)) declared.set(str(o.ref), { label: str(o.label) || undefined, git_sha: str(o.git_sha) || undefined });
  const refs = [...new Set([...declared.keys(), ...standing.r.evidence_refs])].filter((x) => !SESSION_REF.test(x) && x !== mission.id);
  if (refs.length > MAX_OUTPUTS) notes.push(`${refs.length} outputs were submitted; the first ${MAX_OUTPUTS} are listed.`);
  const outputs: MissionOutput[] = [];
  const budget = { left: MAX_GITHUB_CHECKS };
  for (const ref of refs.slice(0, MAX_OUTPUTS)) {
    const d = declared.get(ref);
    const base = { ...classifyOutput(ref), ...(d?.label ? { label: d.label } : {}), ...(d?.git_sha && SHA.test(d.git_sha) ? { declared_sha: d.git_sha } : {}) };
    outputs.push({ ...base, check: await checkOutput(base, { records, githubGet: deps.githubGet, submittedAt: standing.submitted_at, now, budget }) });
  }
  if (outputs.some((o) => o.check.state === "unverified")) notes.push("Some outputs could not be read by the connector; they are unverified, not missing.");
  if (outputs.some((o) => o.check.state === "changed_since_submission")) notes.push("Some outputs changed after the agent submitted them; read them at the submitted commit.");

  const t = structured.tests;
  const num = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : undefined);
  const tests: ResultTests =
    t && typeof t === "object" && (num(t.passed) !== undefined || num(t.failed) !== undefined || str(t.command))
      ? {
          state: "agent_claim",
          ...(str(t.command) ? { command: str(t.command) } : {}),
          ...(num(t.passed) !== undefined ? { passed: num(t.passed) } : {}),
          ...(num(t.failed) !== undefined ? { failed: num(t.failed) } : {}),
          ...(num(t.skipped) !== undefined ? { skipped: num(t.skipped) } : {}),
          ...(str(t.note) ? { note: str(t.note) } : {}),
        }
      : { state: "not_structured", note: "The submission records no structured test receipt; the summary is the agent's own account of its tests." };
  const blockers = Array.isArray(structured.blockers) ? structured.blockers.map(str).filter(Boolean) : [];

  return {
    state: "submitted",
    verified,
    current: {
      ...strip(standing),
      summary: str(structured.summary) || str(body.reason),
      summary_claim: "agent_claim",
      outputs,
      tests,
      blockers,
      ...(standing.decision === "pending_approval" && deps.approvalUrl ? { approval_url: deps.approvalUrl(standing.record) } : {}),
    },
    submissions: submissions.map(strip),
    completion: verified ? standing.decision : "none",
    notes,
  };
}

/** Endings made before 0.1.16 carry no recorded tier; from this time on every ending carries one (#922 R18). */
export const TIER_RECORDED_SINCE = "2026-11-05T00:00:00.000Z";

/**
 * Whether a submission was made with Miadi's write tier. The factory's writer token is write tier
 * by construction. Since 0.1.16 the connector records the submitter's tier on every ending. An
 * ending without it is trusted only when it is older than TIER_RECORDED_SINCE: nobody can add a
 * tier to it now, and a newer one without a tier was not written by this connector.
 */
export function submittedWithWriteTier(r: ConnectorRecord): boolean {
  if (r.actor.person_id === "system:writer") return true;
  const body = (r.body ?? {}) as Record<string, unknown>;
  if (!("submitted_with_tier" in body)) return r.created_at < TIER_RECORDED_SINCE;
  return body.submitted_with_tier === "write";
}

/** The result as a viewer below the write tier reads it: no session ids, which are operator data. */
export function redactResult(result: MissionResult): MissionResult {
  const clean = <T extends { session_id?: string }>(x: T): T => {
    const { session_id: _s, ...rest } = x;
    return rest as T;
  };
  return {
    ...result,
    ...(result.current ? { current: clean(result.current) } : {}),
    submissions: result.submissions.map(clean),
  };
}
