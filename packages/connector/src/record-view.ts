/**
 * What a ledger record shows to a signed-in reader, the rule `list_records`, `fetch` and the factory's pages read by.
 *
 * A private reading (its drafts and its completion text) is for its source's owner and the write tier. Below the write
 * tier, someone else's record keeps its story and loses the operator details a session view also withholds (session,
 * cwd, the seat a brief went to) and its long bodies.
 *
 * Exported as `@miadi/connector/record-view` (jgwill/Miadi#961).
 */

import type { ConnectorRecord } from "./records.js";
import { canReadReading, readingOwner } from "./reading/privacy.js";

export interface RecordViewer {
  id: string;
  api_tier?: string | null;
}

/** One record as this viewer may see it. The write tier and the record's author see it whole. */
export function redactRecord(r: ConnectorRecord, viewer: RecordViewer | undefined): ConnectorRecord {
  if (!viewer || viewer.api_tier === "write" || r.actor.person_id === viewer.id) return r;
  if (r.body.reading && r.kind === "observation") {
    const stage = r.body.reading as Record<string, unknown>;
    return { ...r, refs: [], evidence_refs: [], body: { reading: { workflow_id: stage.workflow_id, stage: stage.stage, status: stage.status, sha256: stage.sha256, visibility: "source_owner_or_factory_operator" } } };
  }
  const body = { ...r.body } as Record<string, unknown>;
  // Grants contain source rights and locators; only the owner and operators inspect them.
  if (body.reading) body.reading = { visibility: "source_owner_or_factory_operator" };
  // A steer's binding, pane, target and artifact path name the seat as the session does (#922 R2).
  for (const k of ["session", "cwd", "session_id", "binding", "pane"]) delete body[k];
  // So does the account a Mission opens in (jgwill/Miadi#1301).
  if (r.kind === "run_request" || r.kind === "work_proposal") for (const k of ["account", "default_account"]) delete body[k];
  // One sent under a standing permission goes to a person's own session: its words, account and session stay theirs (jgwill/Miadi#1306).
  const standing = r.kind === "session_steer_request" && typeof body.standing_permission === "string";
  if (standing) {
    for (const k of ["account", "reach", "expect_next_action"]) delete body[k];
    body.instruction = `${String(body.instruction ?? "").length} chars`;
  }
  if (r.kind === "steering_permission" || r.kind === "steering_revocation") delete body.note;
  for (const k of ["markdown", "transcript"]) if (typeof body[k] === "string") body[k] = `${(body[k] as string).length} chars`;
  const receipt = r.completion_receipt ? { ...r.completion_receipt } : undefined;
  if (receipt) for (const k of ["to", "file", "session_id", "target", "artifact", "model_routing", "account", "account_pane"]) delete receipt[k];
  // A steer's message names its target pane.
  if (receipt && r.kind === "session_steer_request") delete receipt.message;
  if (receipt && standing) delete receipt.runtime_session_id;
  return { ...r, body, ...(standing ? { refs: r.refs.filter((x) => !x.startsWith("session:")) } : {}), ...(receipt ? { completion_receipt: receipt } : {}) };
}

/** Folded records (`current()`) as this viewer may read them: private readings left out, the rest redacted. */
export function recordsSeenBy(records: ConnectorRecord[], viewer: RecordViewer | undefined): ConnectorRecord[] {
  // Completion results can contain exact drafts too. Their parent mission is hidden as well, so no reader of the
  // ledger can rehydrate it from trusted records.
  return records
    .filter((r) => !viewer || canReadReading(r, records, viewer))
    // An intention is read at Miadi's write tier only (jgwill/Miadi#1280).
    .filter((r) => !viewer || r.kind !== "intention" || viewer.api_tier === "write")
    .map((r) => (readingOwner(r, records) === viewer?.id ? r : redactRecord(r, viewer)));
}
