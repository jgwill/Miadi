// KV-backed voice ledger — the Miadi absorption of the source `messages.json`
// manifest. One KV value holds `{ messages: [] }`; order is append order; the
// UI sorts newest first. Invalid/corrupt content recovers to empty and is NOT
// destroyed silently (we only overwrite on an explicit append/mark).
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

function ledgerKey(): string {
  const prefix = process.env.ASSEMBLY_VOICE_KV_PREFIX || "assembly-voice";
  return `${prefix}:manifest`;
}

function coerceManifest(raw: unknown): Manifest {
  // invalid → empty recovery (never throw on a corrupt/missing manifest)
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return { messages: [] };
    }
  }
  if (
    raw &&
    typeof raw === "object" &&
    Array.isArray((raw as Manifest).messages)
  ) {
    return { messages: (raw as Manifest).messages };
  }
  return { messages: [] };
}

export class KvVoiceLedger implements VoiceLedger {
  private redis: Redis;
  private key: string;

  constructor(redis?: Redis) {
    this.redis =
      redis ??
      new Redis({
        url: process.env.KV_REST_API_URL as string,
        token: process.env.KV_REST_API_TOKEN as string,
        // raw strings so WE own invalid→empty recovery
        automaticDeserialization: false,
      });
    this.key = ledgerKey();
  }

  async read(): Promise<Manifest> {
    const raw = await this.redis.get<string | null>(this.key);
    return coerceManifest(raw);
  }

  private async write(manifest: Manifest): Promise<void> {
    await this.redis.set(this.key, JSON.stringify(manifest));
  }

  async append(msg: VoiceMessage): Promise<VoiceMessage> {
    const manifest = await this.read();
    manifest.messages.push(msg);
    await this.write(manifest);
    return msg;
  }

  async markListened(id: string): Promise<VoiceMessage | null> {
    const manifest = await this.read();
    const found = manifest.messages.find((m) => m.id === id);
    if (!found) return null;
    if (!found.listened) {
      found.listened = true;
      await this.write(manifest);
    }
    return found;
  }

  async markAll(): Promise<number> {
    const manifest = await this.read();
    let marked = 0;
    for (const m of manifest.messages) {
      if (!m.listened) {
        m.listened = true;
        marked += 1;
      }
    }
    if (marked > 0) await this.write(manifest);
    return marked;
  }

  async unlistened(): Promise<{ count: number; messages: VoiceMessage[] }> {
    const manifest = await this.read();
    const messages = manifest.messages.filter((m) => !m.listened);
    return { count: messages.length, messages };
  }
}

let _ledger: VoiceLedger | undefined;

/** Process-wide ledger singleton (KV client reuse across route invocations). */
export function getLedger(): VoiceLedger {
  if (!_ledger) _ledger = new KvVoiceLedger();
  return _ledger;
}
