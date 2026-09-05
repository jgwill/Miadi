/**
 * The two API tokens. There are no others.
 *
 * WHY THIS EXISTS. This portal accumulated eight names for two ideas. A route
 * might accept `ITERAX_TOKEN`, `ITERAX_TOKEN_READER`, `ITERAX_TOKEN_WRITER`,
 * `THREEWAY_TOKEN`, `THREEWAY_EH_TOKEN`, `EH_TOKEN`, `MIADI_EH_TOKEN` or
 * `MIADI_API_TOKEN` depending on when it was written, and no two routes agreed
 * on the set. The MCP server held a reader-tier token under a writer-sounding
 * name and every write it attempted came back 401 — the tools looked broken
 * when the credential was simply one tier too low and nobody could tell, because
 * the tier was not written anywhere in the name.
 *
 * From here there are exactly two names, and the name states the tier:
 *
 *   MIADI_API_TOKEN_WRITER  — read and write
 *   MIADI_API_TOKEN_READER  — read only
 *
 * plus one browser-visible token for client components:
 *
 *   NEXT_PUBLIC_MIADI_API_TOKEN_READER
 *
 * A writer token satisfies every read. A reader token never satisfies a write.
 *
 * THE BROWSER TOKEN IS A DIFFERENT VALUE, deliberately. Next inlines any
 * NEXT_PUBLIC_* variable into public JavaScript chunks, so whatever it holds is
 * published. It opens the reader-tier routes (memory, docs, cluster) and it
 * must never open the gated steering surface — see isReaderToken below.
 *
 * FAIL CLOSED. When a tier has no token configured, no presented token can
 * match it — an unset variable never becomes an open door.
 */

const WRITER_ENV = "MIADI_API_TOKEN_WRITER";
const READER_ENV = "MIADI_API_TOKEN_READER";
const PUBLIC_READER_ENV = "NEXT_PUBLIC_MIADI_API_TOKEN_READER";

function configured(name: string): string | null {
  const value = process.env[name];
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** The write-tier token, or null when none is configured. */
export function writerToken(): string | null {
  return configured(WRITER_ENV);
}

/** The read-tier token, or null when none is configured. */
export function readerToken(): string | null {
  return configured(READER_ENV);
}

/** True only for the write-tier token. */
export function isWriterToken(token: string | null | undefined): boolean {
  if (!token) return false;
  const writer = writerToken();
  return writer !== null && token === writer;
}

/**
 * True for anything allowed to read: writer, server reader, or the browser
 * mirror.
 *
 * The browser mirror is included HERE and nowhere else. `lib/api-gate.ts` asks
 * for `readerToken()` / `writerToken()` directly and never consults this
 * function, which is what keeps the token Next inlines into public chunks from
 * opening the gated steering surface — the exact separation that the
 * 2026-07-29 finding was about, restated as code instead of as a paragraph
 * about which legacy name to leave out of a list.
 */
export function isReaderToken(token: string | null | undefined): boolean {
  if (!token) return false;
  if (isWriterToken(token)) return true;
  const reader = readerToken();
  if (reader !== null && token === reader) return true;
  const publicReader = configured(PUBLIC_READER_ENV);
  return publicReader !== null && token === publicReader;
}

/** Extract a Bearer token from a request, or null when absent/malformed. */
export function bearerToken(request: Request): string | null {
  const header = request.headers.get("Authorization") ?? request.headers.get("authorization");
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

/**
 * The one check a route handler needs.
 * `requireWriter` distinguishes a write from a read; nothing else does.
 */
export function validateToken(request: Request, requireWriter = false): boolean {
  const token = bearerToken(request);
  return requireWriter ? isWriterToken(token) : isReaderToken(token);
}

/**
 * Token for browser code: the public mirror of the reader tier.
 *
 * Static member access on purpose. Next inlines `process.env.NEXT_PUBLIC_*`
 * into browser chunks only when the name is written out literally; the dynamic
 * `process.env[name]` lookup `configured()` uses stays undefined in the browser,
 * and every client fetch then carried an empty Bearer and got 401 (found
 * 2026-09-05 on /pde/workbench).
 */
export function publicReaderToken(): string {
  const value = process.env.NEXT_PUBLIC_MIADI_API_TOKEN_READER;
  if (!value) return "";
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : "";
}

export const TOKEN_ENV_NAMES = {
  writer: WRITER_ENV,
  reader: READER_ENV,
  publicReader: PUBLIC_READER_ENV,
} as const;
