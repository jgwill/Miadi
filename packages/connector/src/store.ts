/**
 * The connector's own state, kept in one directory (default
 * /srv/miadi/connector, which the daily /srv/miadi backup carries).
 *
 * - oauth.json   registered OAuth clients, pending sign-ins, codes and tokens.
 *                Tokens are stored as sha256 digests, never as issued. The
 *                person's Miadi token is kept so the connector can act as
 *                them; the directory is created 0700 for that reason.
 * - ledger.jsonl the records people contribute through the connector
 *                (observations, handoffs, proposals). Append-only: a record
 *                is never edited, a later record supersedes it.
 * - client-tools.json  the tool list each client last fetched: its version and
 *                tool names, by OAuth client id or by session id. No token and
 *                no person (client-tools.ts).
 */
import { chmodSync, closeSync, existsSync, fstatSync, fsyncSync, mkdirSync, openSync, readFileSync, readSync, statSync, writeSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { join } from "node:path";
import { readJsonSafe, writeJsonAtomic } from "@miadi/node-service-kit/json";

export function digest(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export function newSecret(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function ensureStateDir(dir: string): void {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true, mode: 0o700 });
  try {
    chmodSync(dir, 0o700);
  } catch {
    /* a directory owned by another user keeps its mode; reads still work */
  }
}

export class JsonFile<T> {
  constructor(
    private readonly path: string,
    private readonly empty: () => T,
  ) {}

  read(): T {
    const r = readJsonSafe<T>(this.path);
    if (r.ok) return r.data;
    if (r.missing) return this.empty();
    throw new Error(`${this.path} could not be read (${r.corrupt ? "corrupt" : r.code})`);
  }

  write(value: T): void {
    writeJsonAtomic(this.path, value);
  }

  update(fn: (value: T) => void): T {
    const value = this.read();
    fn(value);
    this.write(value);
    return value;
  }
}

export class Ledger<R extends { id: string }> {
  /** The parsed file, reused until its size or modification time changes. */
  private cache: { size: number; mtimeMs: number; records: R[] } | null = null;

  constructor(private readonly path: string) {}

  /**
   * Add one record and commit it to disk. A host that goes down during an append leaves a torn tail with no
   * newline; the record then starts its own line, because all() skips a line it cannot parse (jgwill/Miadi#1316).
   */
  append(record: R): R {
    const fd = openSync(this.path, "a+", 0o600);
    try {
      const { size } = fstatSync(fd);
      const last = Buffer.alloc(1);
      const torn = size > 0 && readSync(fd, last, 0, 1, size - 1) === 1 && last[0] !== 10;
      const line = Buffer.from((torn ? "\n" : "") + JSON.stringify(record) + "\n");
      let written = 0;
      while (written < line.length) written += writeSync(fd, line, written, line.length - written);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    return record;
  }

  /** A processing receipt is committed to disk before its dependent stage starts, as every append is. */
  appendDurable(record: R): R {
    return this.append(record);
  }

  all(): R[] {
    if (!existsSync(this.path)) return [];
    const st = statSync(this.path);
    if (this.cache && this.cache.size === st.size && this.cache.mtimeMs === st.mtimeMs) return [...this.cache.records];
    const out: R[] = [];
    for (const raw of readFileSync(this.path, "utf8").split("\n")) {
      // A crash can leave NUL bytes where a write never reached the disk. A whole record after them is kept.
      const line = raw.replace(/^\0+/, "");
      if (!line.trim()) continue;
      try {
        out.push(JSON.parse(line) as R);
      } catch {
        /* a torn last line from a crash is skipped, not fatal */
      }
    }
    this.cache = { size: st.size, mtimeMs: st.mtimeMs, records: out };
    return [...out];
  }
}

export function statePaths(dir: string) {
  return {
    oauth: join(dir, "oauth.json"),
    ledger: join(dir, "ledger.jsonl"),
    clientTools: join(dir, "client-tools.json"),
    deliveries: join(dir, "deliveries.json"),
  };
}
