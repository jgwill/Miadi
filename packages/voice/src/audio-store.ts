// Pluggable audio storage (Q1 decision). LocalAudioStore is the default and is
// production-valid on gaia (persistent systemd server, port 3335 — not
// serverless). BlobAudioStore is a dormant slot, auto-selected when
// BLOB_READ_WRITE_TOKEN is present; it is written but untested until a token
// arrives. Both hide their specifics behind the AudioStore interface so the
// #457 adapter and the audio route stay backend-agnostic.
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";

export interface PutResult {
  /** The store key the ledger records in `audio_file`. */
  key: string;
  /** Public URL when the driver exposes one (recorded in `metadata.audio_url`). */
  url?: string;
}

export type AudioFetch =
  | { kind: "bytes"; bytes: Buffer; contentType: string }
  | { kind: "redirect"; url: string };

export interface AudioStore {
  readonly name: string;
  put(key: string, bytes: Uint8Array, contentType: string): Promise<PutResult>;
  fetch(key: string): Promise<AudioFetch | null>;
}

/** Keys are single path segments: alphanumerics, dot, underscore, hyphen. No
 *  separators, no `..`. This is the traversal gate for the local driver. */
const KEY_RE = /^[A-Za-z0-9._-]+$/;

export function assertSafeKey(key: string): void {
  if (typeof key !== "string" || key.length === 0 || key.length > 200) {
    throw new Error("Invalid audio key");
  }
  if (!KEY_RE.test(key) || key.includes("..") || key === "." ) {
    throw new Error("Invalid audio key");
  }
}

export class LocalAudioStore implements AudioStore {
  readonly name = "local";
  private dir: string;
  private ready?: Promise<string>;

  constructor(dir?: string) {
    this.dir =
      dir ||
      process.env.ASSEMBLY_VOICE_AUDIO_DIR ||
      "/srv/miadi/voice-audio";
  }

  /** Ensure the audio dir exists; fall back to <cwd>/var/voice-audio if the
   *  configured dir is not creatable/writable. Resolves to the effective dir. */
  private async ensureDir(): Promise<string> {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      const primary = path.resolve(this.dir);
      try {
        await fs.mkdir(primary, { recursive: true });
        await fs.access(primary);
        this.dir = primary;
        return primary;
      } catch {
        const fallback = path.resolve(process.cwd(), "var/voice-audio");
        await fs.mkdir(fallback, { recursive: true });
        this.dir = fallback;
        return fallback;
      }
    })();
    return this.ready;
  }

  async put(key: string, bytes: Uint8Array, _contentType: string): Promise<PutResult> {
    assertSafeKey(key);
    const dir = await this.ensureDir();
    await fs.writeFile(path.join(dir, key), bytes);
    return { key };
  }

  async fetch(key: string): Promise<AudioFetch | null> {
    assertSafeKey(key);
    const dir = await this.ensureDir();
    const full = path.join(dir, key);
    // Defense in depth: the resolved path must stay inside the audio dir.
    if (path.dirname(path.resolve(full)) !== path.resolve(dir)) return null;
    try {
      const bytes = await fs.readFile(full);
      return { kind: "bytes", bytes, contentType: contentTypeFor(key) };
    } catch {
      return null;
    }
  }
}

/** Dormant driver — selected when BLOB_READ_WRITE_TOKEN is set. Written but not
 *  exercised until a token exists; do not treat as verified. */
export class BlobAudioStore implements AudioStore {
  readonly name = "blob";
  constructor(private token: string) {}

  async put(key: string, bytes: Uint8Array, contentType: string): Promise<PutResult> {
    assertSafeKey(key);
    const blob = await loadBlobModule();
    const res = await blob.put(key, Buffer.from(bytes), {
      access: "public",
      token: this.token,
      contentType,
      addRandomSuffix: false,
    });
    return { key, url: res.url as string };
  }

  async fetch(key: string): Promise<AudioFetch | null> {
    assertSafeKey(key);
    try {
      const blob = await loadBlobModule();
      const meta = await blob.head(key, { token: this.token });
      const url = (meta.downloadUrl ?? meta.url) as string | undefined;
      return url ? { kind: "redirect", url } : null;
    } catch {
      // The message's metadata.audio_url is the canonical URL for the blob path.
      return null;
    }
  }
}

interface BlobModule {
  put(
    key: string,
    body: Buffer,
    opts: Record<string, unknown>,
  ): Promise<{ url: string }>;
  head(
    key: string,
    opts: Record<string, unknown>,
  ): Promise<{ url?: string; downloadUrl?: string }>;
}

/**
 * Load @vercel/blob at runtime only. A variable specifier keeps TypeScript from
 * requiring the module to be installed (types resolve to the local BlobModule),
 * and webpackIgnore keeps the bundler from trying to resolve it — the driver is
 * dormant until BLOB_READ_WRITE_TOKEN is set AND the package is installed.
 */
async function loadBlobModule(): Promise<BlobModule> {
  const specifier = "@vercel/blob";
  return (await import(/* webpackIgnore: true */ specifier)) as BlobModule;
}

/** Select the audio store from the environment. Blob wins iff its token is set. */
export function getAudioStore(): AudioStore {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (token) return new BlobAudioStore(token);
  return new LocalAudioStore();
}

export function contentTypeFor(key: string): string {
  const ext = path.extname(key).toLowerCase();
  if (ext === ".mp3") return "audio/mpeg";
  if (ext === ".wav") return "audio/wav";
  if (ext === ".ogg") return "audio/ogg";
  if (ext === ".webm") return "audio/webm";
  return "application/octet-stream";
}

export function tmpDirBase(): string {
  return process.env.ASSEMBLY_VOICE_TMP || os.tmpdir();
}
