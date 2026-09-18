/**
 * The one Medicine Wheel store.
 *
 * A lazily-created, shared `@medicine-wheel/storage-provider` instance over the
 * SAME `.mw/store` jsonl the Medicine Wheel app (`:3339`) and the MW MCP already
 * read and write. Defaults to the jsonl backend at `<cwd>/.mw/store`;
 * `MW_DATA_DIR` (explicit directory) and `MW_STORAGE_PROVIDER` (jsonl | neon)
 * override.
 *
 * This replaces the retired Upstash-Redis shadow (`lib/medicine-wheel-store.ts`)
 * for the ceremony read/write and ceremonial-diary/github-ceremony surfaces.
 * The Redis-local ceremony spiral was retired on 2026-09-18 (jgwill/Miadi#647); consensus,
 * structural-tension, archive — is a separate concern and is untouched.
 */

import { createProvider, type StorageProvider } from '@medicine-wheel/storage-provider';

let providerPromise: Promise<StorageProvider> | null = null;

/** Resolve the shared, connected storage provider (one per server process). */
export function getMwStore(): Promise<StorageProvider> {
  if (!providerPromise) {
    providerPromise = createProvider().catch((err) => {
      // Let the next caller retry rather than caching a failed connection.
      providerPromise = null;
      throw err;
    });
  }
  return providerPromise;
}
