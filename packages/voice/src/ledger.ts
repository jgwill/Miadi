// KV-backed voice ledger — atomic per-message model. Each message is its own
// key (`<prefix>:msg:<id>`) and its id is appended to an ordered list
// (`<prefix>:ids`). Concurrent publishes never collide: each does an isolated
// SET + RPUSH, so no read-modify-write on a shared blob can lose an update
// (the bug the single `{messages:[]}` blob had). Order = list order; the UI
// sorts newest first. Invalid/missing records recover to empty and are never
// destroyed. A one-time guarded migration lifts a legacy blob into per-key form.
import { Redis } from "@upstash/redis";
import type { VoiceMessage } from "./types";

export interface Manifest {
  messages: VoiceMessage[];
}

export interface VoiceLedger {
  read(): Promise<Manifest>;
  append(msg: VoiceMessage): Promise<VoiceMessage>;
  markListened(id: string): Promise<VoiceMessage | null>;
  markAll(): Promise<number>;
  unlistened(): Promise<{ count: number; messages: VoiceMessage[] }>;
}

function prefix(): string {
  return process.env.ASSEMBLY_VOICE_KV_PREFIX || "assembly-voice";
}

function coerceMessage(raw: unknown): VoiceMessage | null {
  // invalid → skip (never throw on a single corrupt record)
  let v = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch {
      return null;
    }
  }
  if (v && typeof v === "object" && typeof (v as VoiceMessage).id === "string") {
    return v as VoiceMessage;
  }
  return null;
}

function coerceLegacy(raw: unknown): VoiceMessage[] {
  let v = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch {
      return [];
    }
  }
  if (v && typeof v === "object" && Array.isArray((v as Manifest).messages)) {
    return (v as Manifest).messages.filter((m) => m && typeof m.id === "string");
  }
  return [];
}

export class KvVoiceLedger implements VoiceLedger {
  private redis: Redis;
  private p: string;
  private idsKey: string;
  private legacyKey: string;
  private migrLock: string;
  private migrated = false;

  constructor(redis?: Redis) {
    this.redis =
      redis ??
      new Redis({
        url: process.env.KV_REST_API_URL as string,
        token: process.env.KV_REST_API_TOKEN as string,
        // raw strings so WE own JSON parse + invalid→empty recovery
        automaticDeserialization: false,
      });
    this.p = prefix();
    this.idsKey = `${this.p}:ids`;
    this.legacyKey = `${this.p}:manifest`;
    this.migrLock = `${this.p}:migrated`;
  }

  private msgKey(id: string): string {
    return `${this.p}:msg:${id}`;
  }

  /** One-time lift of a legacy `{messages:[]}` blob into per-key form. Guarded
   *  by a SET-NX lock so only one worker migrates; the legacy blob is kept. */
  private async ensureMigrated(): Promise<void> {
    if (this.migrated) return;
    try {
      const won = await this.redis.set(this.migrLock, "1", { nx: true });
      if (won) {
        const idsLen = await this.redis.llen(this.idsKey);
        if (idsLen === 0) {
          const legacy = coerceLegacy(await this.redis.get(this.legacyKey));
          for (const m of legacy) {
            await this.redis.set(this.msgKey(m.id), JSON.stringify(m));
            await this.redis.rpush(this.idsKey, m.id);
          }
        }
      }
    } catch {
      /* migration is best-effort; never block reads/writes on it */
    }
    this.migrated = true;
  }

  async read(): Promise<Manifest> {
    await this.ensureMigrated();
    const ids = (await this.redis.lrange(this.idsKey, 0, -1)) as string[];
    if (!ids || ids.length === 0) return { messages: [] };
    const raws = (await this.redis.mget(...ids.map((id) => this.msgKey(id)))) as unknown[];
    const messages: VoiceMessage[] = [];
    for (const raw of raws) {
      const m = coerceMessage(raw);
      if (m) messages.push(m);
    }
    return { messages };
  }

  async append(msg: VoiceMessage): Promise<VoiceMessage> {
    await this.ensureMigrated();
    // SET the record first, then RPUSH the id — so any concurrent reader that
    // sees the id in the list also finds its record. Isolated per message:
    // parallel appends cannot overwrite one another.
    await this.redis.set(this.msgKey(msg.id), JSON.stringify(msg));
    await this.redis.rpush(this.idsKey, msg.id);
    return msg;
  }

  async markListened(id: string): Promise<VoiceMessage | null> {
    await this.ensureMigrated();
    const msg = coerceMessage(await this.redis.get(this.msgKey(id)));
    if (!msg) return null;
    if (!msg.listened) {
      msg.listened = true;
      // mutate only this message's key — no cross-message contention
      await this.redis.set(this.msgKey(id), JSON.stringify(msg));
    }
    return msg;
  }

  async markAll(): Promise<number> {
    await this.ensureMigrated();
    const ids = (await this.redis.lrange(this.idsKey, 0, -1)) as string[];
    if (!ids || ids.length === 0) return 0;
    const raws = (await this.redis.mget(...ids.map((id) => this.msgKey(id)))) as unknown[];
    const pipe = this.redis.pipeline();
    let marked = 0;
    ids.forEach((id, i) => {
      const m = coerceMessage(raws[i]);
      if (m && !m.listened) {
        m.listened = true;
        pipe.set(this.msgKey(id), JSON.stringify(m));
        marked += 1;
      }
    });
    if (marked > 0) await pipe.exec();
    return marked;
  }

  async unlistened(): Promise<{ count: number; messages: VoiceMessage[] }> {
    const { messages } = await this.read();
    const un = messages.filter((m) => !m.listened);
    return { count: un.length, messages: un };
  }
}

let _ledger: VoiceLedger | undefined;

/** Process-wide ledger singleton (KV client reuse across route invocations). */
export function getLedger(): VoiceLedger {
  if (!_ledger) _ledger = new KvVoiceLedger();
  return _ledger;
}
