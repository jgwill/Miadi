/**
 * Where a request stands, read once for every surface that shows it: the
 * decision card in the conversation, the approval page, get_run_result and
 * Miadi's /research (jgwill/Miadi#889, Mission A). A surface shows the
 * projection's `label` and `lines`. It does not read the record's state,
 * approval state or receipt by itself.
 *
 * Stages, from the ledger's folded record (see `current()`):
 * - awaiting_decision: awaiting_approval, nothing decided
 * - recording: a decision is being recorded, or it was approved and its run is
 *   going (written ahead as outcome `running`, jgwill/Miadi#924)
 * - declined, sent_back: decided, nothing ran
 * - dispatching: approved, and its brief is queued or running (state in_progress)
 * - completed: approved, and its run finished (state completed)
 * - failed: approved, and its run failed (state blocked); the same approval may run it again
 *
 * Approving with changes keeps the changes with the decision. A kind whose run
 * does not carry instructions (approve.ts runBrief carries them only for runs and
 * work proposals) lists them as outstanding. The projection never says they ran.
 */
import { transcriptLines } from "./captions.js";
import type { ConnectorRecord } from "./records.js";

export const APPROVABLE_KINDS = [
  "run_request",
  "review_operation_request",
  "participant_consent_request",
  "deep_diver_request",
  "review_episode_link_request",
  "work_proposal",
  "session_completion_proposal",
  "inquiry_episode_request",
  "episode_request",
  "media_delivery_request",
  "session_steer_request",
] as const;

export const APPROVABLE: ReadonlySet<string> = new Set<string>(APPROVABLE_KINDS);

/** The kinds whose approved run carries the approver's instructions into what it does. */
const CARRIES_INSTRUCTIONS: ReadonlySet<string> = new Set(["run_request", "work_proposal"]);

/** `recording`: a decision was taken a moment ago and its run is still going (in memory, or written ahead as outcome `running`). */
export type RequestStage = "awaiting_decision" | "recording" | "declined" | "sent_back" | "dispatching" | "completed" | "failed";
export type RequestStanding = "waiting" | "open" | "done" | "stopped";

export interface RequestDecision {
  /** approve, approve_with_changes, request_revision, decline or done_elsewhere, as the person chose. */
  choice: string;
  by: string;
  by_id?: string;
  at?: string;
  via?: string;
  instructions?: string;
  rerun_by?: string;
}

export interface RequestProjection {
  ref: string;
  kind: string;
  stage: RequestStage;
  standing: RequestStanding;
  /** Plain words for where it stands. Names, times and instructions are not in it, so it is safe before sign-in. */
  label: string;
  decision?: RequestDecision;
  /** The receipt's outcome: queued, done, failed, linked, woven, minted_and_woven, marked_ready, decided, nothing_to_run. */
  outcome?: string;
  failure?: string;
  /** The review the request produced or changed, at the review service, when the receipt names one. */
  receipt_url?: string;
  /** Approved and failed: a write-tier person may run it again with the same approval and instructions. */
  rerun: { available: boolean; by?: string };
  /** Work the approver asked for that did not run. Empty when nothing is outstanding. */
  outstanding: string[];
  /** Every sentence a surface shows under the label, names and instructions included. */
  lines: string[];
  /** The version the request is at (jgwill/Miadi#919); a decision names it. 1 for a request never revised. */
  version: number;
  /** A request retired as an earlier version of another: the request to decide instead. */
  superseded_by?: string;
}

export interface ProjectionContext {
  /** The review service's public address, for receipt_url. Default MIADI_REVIEW_BASE_URL, else the public service. */
  reviewBase?: string;
  /** The factory queue state of a brief (queued, delivered, missing, not_queued), when the caller read it. */
  queue?: { state: string };
  /** A decision on this request is being recorded now (its run may still be going). */
  recording?: boolean;
}

const CHOICE_WORDS: Record<string, string> = {
  approve: "Approved",
  approve_with_changes: "Approved with changes",
  request_revision: "Sent back for revision",
  decline: "Declined",
  done_elsewhere: "Done outside this request",
  covered_by_grant: "Covered by the approved run's steering grant",
  covered_by_standing_permission: "Covered by the person's standing permission to steer",
  superseded: "Superseded by a later version",
};

const OUTCOME_WORDS: Record<string, string> = {
  running: "running",
  queued: "queued for the factory intake",
  done: "done",
  linked: "filed in the episode",
  woven: "woven into the episode",
  minted_and_woven: "a new episode minted with it",
  awaiting_bytes: "waiting for the file",
  delivered: "in the episode",
  marked_ready: "marked ready for Deep Diver",
  decided: "recorded",
  released: "the source is released",
  nothing_to_run: "nothing to run",
  done_elsewhere: "done outside this request, nothing ran",
  accepted: "typed into an idle session, which turned busy; its delivery says whether the model read it",
  queued_at_runtime: "handed to the session's inbox, on its way to the model",
  delivered_to_agent_context: "delivered: the model has it",
  acknowledged: "delivered, and the agent said so",
  behavior_adjusted: "delivered, and the agent's next action shows it",
  expired: "expired before the model read it",
  submitted: "typed into the session, acceptance unconfirmed",
  failed: "failed",
};

const NOT_CARRIED =
  "The changes you approved are recorded and did not run: this kind of request does not carry instructions into its run. They are still to do.";

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

function reviewBaseOf(ctx: ProjectionContext): string {
  const base = ctx.reviewBase ?? process.env.MIADI_REVIEW_BASE_URL ?? "https://miadi-review-service.vercel.app";
  return base.replace(/\/$/, "");
}

/**
 * The projection of an approvable request, or null for a record that is not one. A
 * request retired as an earlier version of another reads as superseded; a revised one
 * says its version, and a request sent back says which version answers it (#919).
 */
export function projectRequest(record: ConnectorRecord, ctx: ProjectionContext = {}): RequestProjection | null {
  const p = projectCore(record, ctx);
  if (!p) return null;
  const version = typeof record.version === "number" && record.version >= 1 ? record.version : 1;
  const receipt = (record.completion_receipt ?? {}) as Record<string, any>;
  if (record.approval_state === "declined" && receipt.decision === "superseded") {
    const by = text(receipt.superseded_by);
    const who = text(receipt.decided_by?.name) || "someone";
    const when = text(receipt.decided_at) ? ` at ${text(receipt.decided_at)}` : "";
    const why = text(receipt.reason) ? `: ${text(receipt.reason).replace(/[.\s]+$/, "")}` : "";
    return {
      ...p,
      version,
      label: "Superseded by a later version",
      decision: p.decision ? { ...p.decision, choice: "superseded" } : p.decision,
      ...(by ? { superseded_by: by } : {}),
      lines: [`Superseded by ${by || "a later request"}, as ${who} asked${when}${why}.`, `Nothing runs from this version. Decide ${by || "the later request"} instead.`],
    };
  }
  const lines = [...p.lines];
  if (record.approval_state === "awaiting_approval" && receipt.decision === "request_revision" && receipt.answered_by_version) {
    const who = text(receipt.decided_by?.name) || "someone";
    const asked = text(receipt.instructions).replace(/[.\s]+$/, "");
    const answered = Number(receipt.answered_by_version);
    lines.push(`Sent back for revision by ${who}${asked ? `: ${asked}` : ""}. Version ${answered} ${answered === version ? "answers" : "answered"} it.`);
  }
  if (version > 1) lines.unshift(`Version ${version}; the earlier versions stay readable (get_request_history).`);
  return { ...p, version, lines };
}

function projectCore(record: ConnectorRecord, ctx: ProjectionContext = {}): Omit<RequestProjection, "version"> | null {
  if (!APPROVABLE.has(record.kind)) return null;
  const receipt = (record.completion_receipt ?? {}) as Record<string, any>;
  const choice = text(receipt.decision) || undefined;
  const instructions = text(receipt.instructions) || undefined;
  const decision: RequestDecision | undefined =
    record.approval_state === "awaiting_approval" || !choice
      ? undefined
      : {
          choice,
          by: text(receipt.decided_by?.name) || "someone",
          ...(receipt.decided_by?.person_id ? { by_id: String(receipt.decided_by.person_id) } : {}),
          ...(text(receipt.decided_at) ? { at: text(receipt.decided_at) } : {}),
          ...(text(receipt.via) ? { via: text(receipt.via) } : {}),
          ...(instructions ? { instructions } : {}),
          ...(text(receipt.rerun_by?.name) ? { rerun_by: text(receipt.rerun_by.name) } : {}),
        };
  const base = { ref: record.id, kind: record.kind, rerun: { available: false } as RequestProjection["rerun"], outstanding: [] as string[] };

  if (record.approval_state === "awaiting_approval" && ctx.recording) {
    return finish({ ...base, stage: "recording", standing: "open", label: "Being recorded" }, [
      "A decision on this request is being recorded. It shows here when it is done.",
    ]);
  }
  if (record.approval_state === "awaiting_approval") {
    return finish({ ...base, stage: "awaiting_decision", standing: "waiting", label: "Awaiting a decision" }, [
      record.kind === "participant_consent_request" ? `Waiting for ${text((record.body as Record<string, unknown>).decider_name)} to decide.` : "Waiting for a person with Miadi's write tier to decide.",
    ]);
  }
  // A Mission's work done outside its request: nothing ran, and the request is done (jgwill/Miadi#1344).
  if (record.approval_state === "declined" && choice === "done_elsewhere") {
    const lines = decisionLines(decision).map((l) => l.replace(/^Instructions: /, "Where it was done: "));
    lines.push("Nothing ran from this request.");
    return finish({ ...base, stage: "completed", standing: "done", decision, label: "Done outside this request", outcome: "done_elsewhere" }, lines);
  }
  if (record.approval_state === "declined") {
    return finish({ ...base, stage: "declined", standing: "stopped", decision, label: "Declined" }, decisionLines(decision));
  }
  if (record.approval_state === "revision_requested") {
    const lines = decisionLines(decision);
    if (instructions) lines.push(`Instructions for whoever asked: ${instructions}`);
    return finish({ ...base, stage: "sent_back", standing: "waiting", decision, label: "Sent back for revision" }, lines);
  }
  // A grant-covered steer runs without its own decision: its authorization is
  // the approved run's steering grant or the person's standing permission, which the receipt names.
  const approved = record.approval_state === "approved" || (record.approval_state === "not_required" && record.kind === "session_steer_request");
  if (!approved) return null;

  const changes = choice === "approve_with_changes";
  const outcome = text(receipt.outcome) || undefined;
  const outcomeWord = outcome ? (OUTCOME_WORDS[outcome] ?? outcome.replace(/_/g, " ")) : undefined;
  const rerunBy = decision?.rerun_by;

  if (record.state === "blocked") {
    const resp = (receipt.response ?? {}) as Record<string, any>;
    const status = typeof receipt.status === "number" ? receipt.status : undefined;
    const failure =
      text(receipt.message) || text(resp.message) || text(resp.error) || (status !== undefined ? `the door answered ${status}` : "the door it called refused");
    const outstanding = outstandingFor(record, decision);
    const lines = [...decisionLines(decision), `Failure: ${failure}`];
    if (receipt.outcome) lines.push(`Outcome: ${outcomeWord}.`);
    lines.push(...transcriptLines(receipt.transcript));
    lines.push(...outstanding);
    return finish(
      {
        ...base,
        stage: "failed",
        standing: "stopped",
        decision,
        label: `${changes ? "Approved with changes" : "Approved"}, but running it failed`,
        outcome: outcome ?? "failed",
        failure,
        rerun: { available: true, ...(rerunBy ? { by: rerunBy } : {}) },
        outstanding,
      },
      lines,
    );
  }

  // Approved and written ahead of its run, which is still going (#924): a transient stage every surface refreshes.
  if (record.state === "in_progress" && outcome === "running") {
    return finish(
      { ...base, stage: "recording", standing: "open", decision, label: `${changes ? "Approved with changes" : "Approved"}, running`, outcome },
      [...decisionLines(decision), "Running it now. The outcome shows here when it finishes."],
    );
  }

  // Approved, and its file comes from whoever asked: for seven days, then it is asked again (jgwill/Miadi#1390).
  if (record.state === "in_progress" && outcome === "awaiting_bytes") {
    const until = text(receipt.expires_at);
    const ended = Date.parse(until) <= Date.now();
    const lines = decisionLines(decision);
    lines.push(ended ? `The file did not come before ${until}. Ask again with request_media_delivery.` : `Waiting for the approved file until ${until}. Whoever asked brings it, with deliver_media or with PUT.`);
    if (text(receipt.last_try?.message)) lines.push(`Last try: ${text(receipt.last_try.message)}`);
    return finish(
      { ...base, stage: ended ? "failed" : "dispatching", standing: ended ? "stopped" : "open", decision, label: ended ? "Approved, and the file never came" : "Approved, waiting for the file", outcome },
      lines,
    );
  }

  if (record.state === "in_progress") {
    const delivered = ctx.queue?.state === "delivered";
    const outstanding: string[] = [];
    if (ctx.queue?.state === "missing") outstanding.push("The brief is missing from the factory queue, so the intake cannot deliver it.");
    if (ctx.queue?.state === "cancelled" || ctx.queue?.state === "stale") {
      outstanding.push(`The factory intake set the brief aside (${ctx.queue.state}), so nothing is running for it.`);
    }
    if (ctx.queue?.state === "refused") {
      outstanding.push(`${(ctx.queue as { note?: string }).note ?? "The factory runner refused to launch it."} Nothing is running for it.`);
    }
    const lines = [...decisionLines(decision), outcomeWord ? `Outcome: ${outcomeWord}.` : "Outcome: queued for the factory intake."];
    const place = placeLine(receipt);
    if (place) lines.push(place);
    if (delivered) lines.push("Delivered to an agent session.");
    lines.push(...outstanding);
    return finish(
      {
        ...base,
        stage: "dispatching",
        standing: "open",
        decision,
        label: `${changes ? "Approved with changes" : "Approved"}, ${delivered ? "delivered to a session" : "dispatching"}`,
        outcome,
        outstanding,
      },
      lines,
    );
  }

  const outstanding = outstandingFor(record, decision);
  const receiptUrl = reviewUrlOf(record, receipt, ctx);
  const lines = [...decisionLines(decision)];
  if (outcomeWord) lines.push(`Outcome: ${outcomeWord}.`);
  if (receiptUrl) lines.push(`Review: ${receiptUrl}`);
  if (record.kind === "media_delivery_request" && text(receipt.open)) lines.push(`It opens at ${text(receipt.open)} for a person signed in to Miadi.`);
  lines.push(...transcriptLines(receipt.transcript));
  if (receipt.source_words?.title_taken === false) lines.push("The source's title and description were sent, and the review service does not use them yet, so this review was written from the video alone.");
  lines.push(...outstanding);
  return finish(
    {
      ...base,
      stage: "completed",
      standing: outstanding.length ? "open" : "done",
      decision,
      label: outstanding.length
        ? "Approved with changes, changes outstanding"
        : `${changes ? "Approved with changes" : "Approved"}${outcomeWord ? `, ${outcomeWord}` : ""}`,
      outcome,
      ...(receiptUrl ? { receipt_url: receiptUrl } : {}),
      outstanding,
    },
    lines,
  );
}

/** Where the approval sent the Mission, so a person reads that the account they chose was used (jgwill/Miadi#1301). */
function placeLine(receipt: Record<string, any>): string {
  const account = text(receipt.account);
  const to = text(receipt.to);
  if (!account || !to) return "";
  const why = receipt.account_by === "approver" ? ", chosen by the approver" : receipt.account_by === "request" ? ", which the request names" : "";
  return to.startsWith("new:") ? `Opens in account ${account}${why}, as session ${to.slice(4)}.` : `Goes to session ${to} in account ${account}${why}.`;
}

function finish(p: Omit<RequestProjection, "lines" | "version">, lines: string[]): Omit<RequestProjection, "version"> {
  return { ...p, lines: lines.filter((l) => l.length > 0) };
}

function decisionLines(decision: RequestDecision | undefined): string[] {
  if (!decision) return [];
  const when = decision.at ? ` at ${decision.at}` : "";
  const through = decision.via ? ` (through ${decision.via})` : "";
  const out = [`${CHOICE_WORDS[decision.choice] ?? decision.choice} by ${decision.by}${when}${through}.`];
  if (decision.instructions) out.push(`Instructions: ${decision.instructions}`);
  if (decision.rerun_by) out.push(`Run again by ${decision.rerun_by}.`);
  return out;
}

function outstandingFor(record: ConnectorRecord, decision: RequestDecision | undefined): string[] {
  if (decision?.choice !== "approve_with_changes" || !decision.instructions) return [];
  if (CARRIES_INSTRUCTIONS.has(record.kind)) return [];
  return [NOT_CARRIED];
}

function reviewUrlOf(record: ConnectorRecord, receipt: Record<string, any>, ctx: ProjectionContext): string | undefined {
  if (record.kind !== "review_operation_request" && record.kind !== "deep_diver_request") return undefined;
  if (receipt.outcome !== "done" && receipt.outcome !== "marked_ready") return undefined;
  const id = text(receipt.response?.id) || text((record.body as Record<string, any>).review_id);
  return id ? `${reviewBaseOf(ctx)}/review/${encodeURIComponent(id)}` : undefined;
}
