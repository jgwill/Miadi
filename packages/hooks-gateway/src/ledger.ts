// Idempotency ledger — the gateway's memory of what already arrived.
//
// Episode 128's receipt discipline shapes the contract: a duplicate delivery
// returns the original entry and increments its attempt count instead of
// re-running side effects, and nothing is ever erased. The interface is where
// the Postgres ledger from SPEC.md lands later; the in-memory implementation
// is the first-slice default.

import type { HookEventEnvelope } from "@miadi/hooks-core";

export type LedgerEntry = {
  envelope: HookEventEnvelope;
  first_received_at: string;
  /** Delivery attempts observed for this idempotency key, first one included. */
  attempts: number;
  /**
   * false once recorded and until every publisher took it; absent for a ledger that does not track
   * dispatch (the in-memory first slice publishes in the same call).
   */
  dispatched?: boolean;
};

export type LedgerRecordOutcome = {
  status: "accepted" | "duplicate";
  entry: LedgerEntry;
};

export interface GatewayLedger {
  record(envelope: HookEventEnvelope, receivedAt: string): Promise<LedgerRecordOutcome>;
  get(idempotencyKey: string): Promise<LedgerEntry | undefined>;
  list(): Promise<LedgerEntry[]>;
  /** Records that every publisher took the event; a ledger that does not track dispatch omits it. */
  markDispatched?(idempotencyKey: string, at: string): Promise<void>;
}

export class MemoryLedger implements GatewayLedger {
  private readonly entries = new Map<string, LedgerEntry>();

  async record(
    envelope: HookEventEnvelope,
    receivedAt: string
  ): Promise<LedgerRecordOutcome> {
    const existing = this.entries.get(envelope.idempotency_key);
    if (existing) {
      existing.attempts += 1;
      return { status: "duplicate", entry: existing };
    }
    const entry: LedgerEntry = {
      envelope,
      first_received_at: receivedAt,
      attempts: 1
    };
    this.entries.set(envelope.idempotency_key, entry);
    return { status: "accepted", entry };
  }

  async get(idempotencyKey: string): Promise<LedgerEntry | undefined> {
    return this.entries.get(idempotencyKey);
  }

  async list(): Promise<LedgerEntry[]> {
    return [...this.entries.values()];
  }
}
