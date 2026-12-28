// A durable ledger for an ingress that runs on one host (jgwill/Miadi#995).
//
// The first durable implementation of GatewayLedger, before the Postgres one SPEC.md names. Several
// processes on the host may record into the same folder.
//
// - `keys/<idempotency key>` is the fact. It holds the whole first envelope and is created in one atomic
//   step: written whole to a temporary file, then hard-linked to its name, which fails if the name exists.
//   So two writers never both accept a fact, and a key never exists without the fact it names. A crash
//   before the link leaves no trace of the fact; a crash after it leaves the fact recorded and not dispatched.
// - `ledger.jsonl` is the history: one line per fact accepted, per duplicate delivery, per finished dispatch.
//   Nothing is rewritten or erased. A torn last line from a crash is skipped and kept on its own line. So a process
//   reads it whole once, then only what was added since, whoever added it. A line counts once it ends.
//
// A fact with no `dispatched` line is not dispatched, whatever else happened, so its next delivery
// dispatches it. Key files written by 0.2.0 hold only the event id; their envelope is read from the
// history instead.

import { randomUUID } from "node:crypto";
import { closeSync, existsSync, fsyncSync, linkSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, statSync, unlinkSync, writeSync } from "node:fs";
import { join } from "node:path";

import type { HookEventEnvelope } from "@miadi/hooks-core";

import type { GatewayLedger, LedgerEntry, LedgerRecordOutcome } from "./ledger";

type Line =
  | { kind: "accepted"; idempotency_key: string; at: string; envelope: HookEventEnvelope }
  | { kind: "duplicate"; idempotency_key: string; at: string; id: string }
  | { kind: "dispatched"; idempotency_key: string; at: string };

/** A key that is also a safe file name: no separator, never `.` or `..`, never hidden. */
export const LEDGER_KEY = /^[A-Za-z0-9_:-][A-Za-z0-9._:-]{0,199}$/;

type History = { attempts: Map<string, number>; dispatched: Set<string>; accepted: Map<string, { envelope: HookEventEnvelope; at: string }> };

/** The parsed history, per file, reused by every ledger on that file. `read`: how far, to the end of a whole line. */
const histories = new Map<string, { ino: number; size: number; mtimeMs: number; read: number; history: History }>();

/** Writes `text` whole and durably to a temporary file beside `name`, then links it to `name`. False when `name` exists. */
export function createExclusive(dir: string, name: string, text: string, mode = 0o640): boolean {
  const tmp = join(dir, `.tmp-${process.pid}-${randomUUID()}`);
  const fd = openSync(tmp, "wx", mode);
  try {
    writeSync(fd, text);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  try {
    linkSync(tmp, join(dir, name));
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw error;
  } finally {
    unlinkSync(tmp);
  }
}

export class JsonlLedger implements GatewayLedger {
  readonly file: string;
  private readonly keys: string;

  constructor(readonly dir: string) {
    mkdirSync(dir, { recursive: true, mode: 0o750 });
    this.file = join(dir, "ledger.jsonl");
    this.keys = join(dir, "keys");
    mkdirSync(this.keys, { recursive: true, mode: 0o750 });
  }

  private append(line: Line): void {
    const fd = openSync(this.file, "a+", 0o640);
    try {
      // A torn tail from a crash keeps its own line, so the next record is never glued to it.
      const size = statSync(this.file).size;
      const last = Buffer.alloc(1);
      const torn = size > 0 && readSync(fd, last, 0, 1, size - 1) === 1 && last[0] !== 10;
      writeSync(fd, `${torn ? "\n" : ""}${JSON.stringify(line)}\n`);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
  }

  private history(): History {
    const empty: History = { attempts: new Map(), dispatched: new Set(), accepted: new Map() };
    if (!existsSync(this.file)) return empty;
    const st = statSync(this.file);
    const kept = histories.get(this.file);
    if (kept && kept.ino === st.ino && kept.size === st.size && kept.mtimeMs === st.mtimeMs) return kept.history;
    // The same file, longer: lines were added. Anything else is another file, and is read from its start.
    const { read, history: h } = kept && kept.ino === st.ino && st.size > kept.size ? kept : { read: 0, history: empty };
    const added = Buffer.alloc(st.size - read);
    const fd = openSync(this.file, "r");
    let got = 0;
    try {
      for (let n = -1; n !== 0 && got < added.length; got += n) n = readSync(fd, added, got, added.length - got, read + got);
    } finally {
      closeSync(fd);
    }
    const whole = added.subarray(0, got).lastIndexOf(10) + 1;
    for (const text of added.toString("utf8", 0, whole).split("\n")) {
      if (!text.trim()) continue;
      let line: Line;
      try {
        line = JSON.parse(text) as Line;
      } catch {
        continue; // a torn line from a crash is skipped, never repaired in place
      }
      const key = line.idempotency_key;
      if (line.kind === "accepted" && !h.accepted.has(key)) h.accepted.set(key, { envelope: line.envelope, at: line.at });
      else if (line.kind === "duplicate") h.attempts.set(key, (h.attempts.get(key) ?? 0) + 1);
      else if (line.kind === "dispatched") h.dispatched.add(key);
    }
    histories.set(this.file, { ino: st.ino, size: st.size, mtimeMs: st.mtimeMs, read: read + whole, history: h });
    return h;
  }

  /** The fact as its key file holds it, with the history's count of deliveries and whether it was dispatched. */
  private entryOf(key: string): LedgerEntry | undefined {
    const file = join(this.keys, key);
    if (!existsSync(file)) return undefined;
    const h = this.history();
    let first: { envelope: HookEventEnvelope; at: string } | undefined;
    try {
      const held = JSON.parse(readFileSync(file, "utf8")) as { envelope?: HookEventEnvelope; at?: string };
      if (held.envelope && typeof held.at === "string") first = { envelope: held.envelope, at: held.at };
    } catch {
      /* a 0.2.0 key holds only the event id */
    }
    first ??= h.accepted.get(key);
    if (!first) return undefined;
    return { envelope: first.envelope, first_received_at: first.at, attempts: 1 + (h.attempts.get(key) ?? 0), dispatched: h.dispatched.has(key) };
  }

  async record(envelope: HookEventEnvelope, receivedAt: string): Promise<LedgerRecordOutcome> {
    const key = envelope.idempotency_key;
    if (!LEDGER_KEY.test(key)) throw new Error("idempotency_key holds characters a ledger key cannot");
    if (createExclusive(this.keys, key, JSON.stringify({ envelope, at: receivedAt }))) {
      this.append({ kind: "accepted", idempotency_key: key, at: receivedAt, envelope });
      return { status: "accepted", entry: { envelope, first_received_at: receivedAt, attempts: 1, dispatched: false } };
    }
    this.append({ kind: "duplicate", idempotency_key: key, at: receivedAt, id: envelope.id });
    const entry = this.entryOf(key);
    // A 0.2.0 key whose accepted line was lost: the fact is this one, and it was never dispatched.
    return { status: "duplicate", entry: entry ?? { envelope, first_received_at: receivedAt, attempts: 2, dispatched: false } };
  }

  async markDispatched(idempotencyKey: string, at: string): Promise<void> {
    if (this.history().dispatched.has(idempotencyKey)) return;
    this.append({ kind: "dispatched", idempotency_key: idempotencyKey, at });
  }

  async get(idempotencyKey: string): Promise<LedgerEntry | undefined> {
    return LEDGER_KEY.test(idempotencyKey) ? this.entryOf(idempotencyKey) : undefined;
  }

  async list(): Promise<LedgerEntry[]> {
    return readdirSync(this.keys)
      .filter((name) => !name.startsWith("."))
      .flatMap((name) => {
        const entry = this.entryOf(name);
        return entry ? [entry] : [];
      });
  }
}
