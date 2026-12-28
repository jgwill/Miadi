// Receiving one envelope: validate, record, then dispatch. The HTTP ingress (server.ts) and an ingress that
// already runs inside another server (Miadi's /api/factory/review-events, jgwill/Miadi#995) share it.
//
// Recorded before dispatched: a fact is kept even when no subscriber took it yet. A redelivery of a fact
// whose dispatch did not finish (a crash between the two) dispatches it then, and only then; one that was
// dispatched runs nothing again.

import { SCHEMA_VERSION, type HookEventEnvelope } from "@miadi/hooks-core";

import { LEDGER_KEY } from "./jsonl-ledger";
import type { GatewayLedger } from "./ledger";

/** One stream destination (Redis/NATS later; the log worker and subscriber inboxes today). */
export type StreamPublisher = (envelope: HookEventEnvelope) => void | Promise<void>;

export type GatewayReceipt = {
  status: "accepted" | "duplicate";
  id: string;
  idempotency_key: string;
  attempts: number;
};

export function envelopeProblems(value: unknown): string[] {
  const problems: string[] = [];
  if (typeof value !== "object" || value === null) {
    return ["body must be a HookEventEnvelope object"];
  }
  const envelope = value as Partial<HookEventEnvelope>;
  if (envelope.schema_version !== SCHEMA_VERSION) {
    problems.push(`unsupported schema_version "${String(envelope.schema_version)}" (expected "${SCHEMA_VERSION}")`);
  }
  if (typeof envelope.id !== "string" || envelope.id.length === 0) {
    problems.push("id is required");
  }
  if (typeof envelope.idempotency_key !== "string" || envelope.idempotency_key.length === 0) {
    problems.push("idempotency_key is required");
  } else if (!LEDGER_KEY.test(envelope.idempotency_key)) {
    problems.push("idempotency_key holds characters a ledger key cannot");
  }
  if (typeof envelope.canonical_event !== "string" || envelope.canonical_event.length === 0) {
    problems.push("canonical_event is required");
  }
  return problems;
}

export async function receiveEnvelope(
  value: unknown,
  options: { ledger: GatewayLedger; publishers?: StreamPublisher[]; now?: () => string }
): Promise<{ receipt: GatewayReceipt } | { problems: string[] }> {
  const problems = envelopeProblems(value);
  if (problems.length > 0) return { problems };
  const envelope = value as HookEventEnvelope;
  const now = options.now ?? (() => new Date().toISOString());
  const outcome = await options.ledger.record(envelope, now());
  const receipt: GatewayReceipt = {
    status: outcome.status,
    id: outcome.entry.envelope.id,
    idempotency_key: outcome.entry.envelope.idempotency_key,
    attempts: outcome.entry.attempts
  };
  // Same key, already dispatched: the same event, no side effects re-run, the original id returned.
  if (outcome.status === "duplicate" && outcome.entry.dispatched !== false) return { receipt };
  for (const publish of options.publishers ?? []) {
    await publish(outcome.entry.envelope);
  }
  await options.ledger.markDispatched?.(envelope.idempotency_key, now());
  return { receipt };
}
