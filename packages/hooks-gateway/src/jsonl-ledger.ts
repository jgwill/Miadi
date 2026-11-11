// A durable ledger in one JSONL file, for an ingress that runs on one host (jgwill/Miadi#995).
//
// The first durable implementation of GatewayLedger, before the Postgres one SPEC.md names. One line per
// fact accepted, one per duplicate delivery, one when its dispatch finished; nothing is rewritten or erased.
// Several processes on the host may record into the same folder: a fact's first arrival is decided by
// creating `keys/<idempotency key>` exclusively, so two writers never both accept it.

import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, readSync, statSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";

import type { HookEventEnvelope } from "@miadi/hooks-core";

import type { GatewayLedger, LedgerEntry, LedgerRecordOutcome } from "./ledger";

type Line =
  | { kind: "accepted"; idempotency_key: string; at: string; envelope: HookEventEnvelope }
  | { kind: "duplicate"; idempotency_key: string; at: string; id: string }
  | { kind: "dispatched"; idempotency_key: string; at: string };

const KEY = /^[A-Za-z0-9._:-]{1,200}$/;

export class JsonlLedger implements GatewayLedger {
  readonly file: string;
  private readonly keys: string;
  private cache: { size: number; mtimeMs: number; entries: Map<string, LedgerEntry> } | null = null;

  constructor(readonly dir: string) {
    mkdirSync(dir, { recursive: true, mode: 0o750 });
    this.file = join(dir, "ledger.jsonl");
    this.keys = join(dir, "keys");
    mkdirSync(this.keys, { recursive: true, mode: 0o750 });
  }

  private append(line: Line): void {
    const fd = openSync(this.file, "a+", 0o640);
    try {
      // A torn tail from a crash keeps its own line, so the next fact is never glued to it.
      const size = statSync(this.file).size;
      const last = Buffer.alloc(1);
      const torn = size > 0 && readSync(fd, last, 0, 1, size - 1) === 1 && last[0] !== 10;
      writeSync(fd, `${torn ? "\n" : ""}${JSON.stringify(line)}\n`);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
  }

  private read(): Map<string, LedgerEntry> {
    if (!existsSync(this.file)) return new Map();
    const st = statSync(this.file);
    if (this.cache && this.cache.size === st.size && this.cache.mtimeMs === st.mtimeMs) return this.cache.entries;
    const entries = new Map<string, LedgerEntry>();
    for (const text of readFileSync(this.file, "utf8").split("\n")) {
      if (!text.trim()) continue;
      let line: Line;
      try {
        line = JSON.parse(text) as Line;
      } catch {
        continue; // a torn last line from a crash is skipped, never repaired in place
      }
      const entry = entries.get(line.idempotency_key);
      if (line.kind === "accepted" && !entry) entries.set(line.idempotency_key, { envelope: line.envelope, first_received_at: line.at, attempts: 1, dispatched: false });
      else if (line.kind === "duplicate" && entry) entry.attempts += 1;
      else if (line.kind === "dispatched" && entry) entry.dispatched = true;
    }
    this.cache = { size: st.size, mtimeMs: st.mtimeMs, entries };
    return entries;
  }

  async record(envelope: HookEventEnvelope, receivedAt: string): Promise<LedgerRecordOutcome> {
    const key = envelope.idempotency_key;
    if (!KEY.test(key)) throw new Error("idempotency_key holds characters a ledger key cannot");
    try {
      writeFileSync(join(this.keys, key), `${envelope.id}\n`, { flag: "wx", mode: 0o640 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      this.append({ kind: "duplicate", idempotency_key: key, at: receivedAt, id: envelope.id });
      const entry = this.read().get(key);
      // The key exists and its line is not written yet: the first writer is between the two steps.
      return { status: "duplicate", entry: entry ?? { envelope, first_received_at: receivedAt, attempts: 2, dispatched: true } };
    }
    this.append({ kind: "accepted", idempotency_key: key, at: receivedAt, envelope });
    return { status: "accepted", entry: this.read().get(key)! };
  }

  async markDispatched(idempotencyKey: string, at: string): Promise<void> {
    if (this.read().get(idempotencyKey)?.dispatched) return;
    this.append({ kind: "dispatched", idempotency_key: idempotencyKey, at });
  }

  async get(idempotencyKey: string): Promise<LedgerEntry | undefined> {
    return this.read().get(idempotencyKey);
  }

  async list(): Promise<LedgerEntry[]> {
    return [...this.read().values()];
  }
}
