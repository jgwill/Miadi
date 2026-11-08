// Token tiers for the voice API — the two names, and nothing else.
//
// This mirrors the portal's own law (`lib/api-tokens.ts`): there are exactly two
// tokens, and the NAME STATES THE TIER.
//
//   MIADI_API_TOKEN_WRITER  — read and write
//   MIADI_API_TOKEN_READER  — read only
//
// plus the browser-visible reader for client components:
//
//   NEXT_PUBLIC_MIADI_API_TOKEN_READER
//
// The portal accumulated eight names for two ideas before that law; the MCP
// server held a reader-tier value under a writer-sounding name and every write
// it attempted came back 401 with nothing in the name to explain why. A client
// that resolves a token without also reporting its TIER reproduces exactly that
// failure at one remove, so this module always answers with both.
//
// FAIL CLOSED. An unset variable is not an open door: no token resolves to tier
// `none`, and a `none` client reaching a write-gated route over a non-loopback
// host will be refused by the server — correctly.

/** Which grade of credential a client is carrying. */
export type TokenTier = "writer" | "reader" | "none";

/** The env names, in the order a client should prefer them. */
export const WRITER_ENV = "MIADI_API_TOKEN_WRITER";
export const READER_ENV = "MIADI_API_TOKEN_READER";
export const PUBLIC_READER_ENV = "NEXT_PUBLIC_MIADI_API_TOKEN_READER";

/** A resolved credential: the value, its tier, and the name it came from. */
export interface ResolvedToken {
  token: string | null;
  tier: TokenTier;
  /** The env variable the value came from, for diagnostics. Never the value. */
  source: string | null;
}

export type EnvLike = Record<string, string | undefined>;

function configured(env: EnvLike, name: string): string | null {
  const value = env[name];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Resolve the strongest token present.
 *
 * Writer first — a writer token satisfies every read, so a process holding one
 * never needs to think about tiers again. The reader names are consulted only
 * so a read-only deployment answers reads instead of refusing to start.
 */
export function resolveVoiceToken(env: EnvLike = readEnv()): ResolvedToken {
  const writer = configured(env, WRITER_ENV);
  if (writer) return { token: writer, tier: "writer", source: WRITER_ENV };

  const reader = configured(env, READER_ENV);
  if (reader) return { token: reader, tier: "reader", source: READER_ENV };

  const publicReader = configured(env, PUBLIC_READER_ENV);
  if (publicReader) {
    return { token: publicReader, tier: "reader", source: PUBLIC_READER_ENV };
  }

  return { token: null, tier: "none", source: null };
}

/**
 * `process.env` when there is one, an empty environment otherwise.
 *
 * This package runs in a browser as well as in Node — `app/voice` is a client
 * component — and a bare `process.env` reference there is a ReferenceError, not
 * an empty object.
 */
export function readEnv(): EnvLike {
  return typeof process !== "undefined" && process.env
    ? (process.env as EnvLike)
    : {};
}

/**
 * The header a token is presented in.
 *
 * `Authorization: Bearer` is the carrier for API clients and scripts. The gate
 * also accepts `x-miadi-token` and `?token=`, but a query token lands in access
 * logs and browser history, so this client never puts one there.
 */
export function authHeaders(token: string | null | undefined): Record<string, string> {
  return token ? { authorization: `Bearer ${token}` } : {};
}

/** One line naming the tier and its source — for a startup log, never a secret. */
export function describeToken(resolved: ResolvedToken): string {
  if (resolved.tier === "none") {
    return `no token (${WRITER_ENV} / ${READER_ENV} unset) — writes will be refused off-loopback`;
  }
  return `${resolved.tier} tier from ${resolved.source}`;
}
