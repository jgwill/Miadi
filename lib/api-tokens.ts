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
 * A writer token satisfies every read. A reader token never satisfies a write.
 *
 * THERE IS NO BROWSER TOKEN. There used to be a third,
 * NEXT_PUBLIC_MIADI_API_TOKEN_READER, for client components. Next inlines any
 * NEXT_PUBLIC_* variable into public JavaScript chunks, so it was served to
 * every visitor, and the reader-tier routes it opened then answered strangers:
 * every PDE decomposition, any Redis key by name, the session hook. Measured on
 * the public front 2026-10-01 (jgwill/Miadi#712). A page now reads as the
 * person signed in at /me, through the `miadi_identity` cookie, and what that
 * person's role may read is decided in /admin → Config. The name is not
 * accepted here even if someone sets it again.
 *
 * FAIL CLOSED. When a tier has no token configured, no presented token can
 * match it — an unset variable never becomes an open door.
 */

const WRITER_ENV = "MIADI_API_TOKEN_WRITER";
const READER_ENV = "MIADI_API_TOKEN_READER";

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

/** True for anything allowed to read: the writer token or the server reader token. */
export function isReaderToken(token: string | null | undefined): boolean {
  if (!token) return false;
  if (isWriterToken(token)) return true;
  const reader = readerToken();
  return reader !== null && token === reader;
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

export const TOKEN_ENV_NAMES = {
  writer: WRITER_ENV,
  reader: READER_ENV,
} as const;
