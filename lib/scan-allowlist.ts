/**
 * Reader-token prefix allow-list for key-pattern scanning.
 *
 * `GET /api/scan` and `GET /api/gather-memory` confine non-writer tokens to a
 * set of key prefixes. That logic was duplicated by hand in both handlers, and
 * on a miss it *rewrote* the caller's pattern to a brace-glob of the allowed
 * prefixes and answered 200 — so a reader asking for `stc:triage:*` received an
 * authoritative result set for a question it never asked. The `regex` parameter,
 * the immediately following statement in both handlers, already refused plainly
 * with a 403.
 *
 * This module holds the single copy, makes the list configuration rather than a
 * deploy, and lets a deployment choose between the two honest behaviours:
 *
 *   ITERAX_READER_PREFIXES   comma-separated prefixes; defaults to the historical eight
 *   ITERAX_READER_STRICT     "true" → refuse with 403 instead of substituting
 *
 * Strict mode is opt-in on purpose: flipping silent substitution to refusal is
 * breaking for any caller that relied on the fallback, and the existence of that
 * fallback suggests something once did. Until callers are confirmed, the default
 * keeps serving them — but the response now says what it actually scanned.
 *
 * Ref: jgwill/Miadi#556
 */

/** The eight prefixes this platform has always allowed readers to scan. */
export const DEFAULT_READER_PREFIXES = [
  "redstones:",
  "lattice:",
  "lattices:",
  "Mia:",
  "Miette:",
  "ResoNova:",
  "Seraphine:",
  "Workspace.",
] as const

export function readerPrefixes(): string[] {
  const configured = process.env.ITERAX_READER_PREFIXES
  if (!configured) return [...DEFAULT_READER_PREFIXES]
  const parsed = configured
    .split(",")
    .map((prefix) => prefix.trim())
    .filter(Boolean)
  return parsed.length > 0 ? parsed : [...DEFAULT_READER_PREFIXES]
}

/** `true` when a reader's out-of-list pattern should be refused rather than replaced. */
export function readerScanIsStrict(): boolean {
  return process.env.ITERAX_READER_STRICT === "true"
}

/** The brace-glob covering every allowed prefix — the historical substitute pattern. */
export function fallbackPattern(prefixes: string[] = readerPrefixes()): string {
  return `{${prefixes.map((prefix) => `${prefix}*`).join(",")}}`
}

export interface PatternDecision {
  /** Whether the requested pattern is inside the reader allow-list. */
  allowed: boolean
  /** Exactly what the caller asked for. */
  requestedPattern: string
  /** What will actually be scanned — equal to `requestedPattern` when allowed. */
  effectivePattern: string
  /** True when `effectivePattern` is a substitute for what the caller asked. */
  clamped: boolean
  /** The prefixes in force for this decision, so a 403 can name them. */
  prefixes: string[]
}

/**
 * Decide what a non-writer token may scan.
 *
 * Note the historical list carried both `startsWith("redstones:")` and
 * `pattern === "redstones:*"` for all eight entries; the exact-match half was
 * always subsumed by the prefix half, since `"redstones:*".startsWith("redstones:")`.
 * Only the prefix test is kept.
 */
export function decideReaderPattern(
  requestedPattern: string,
  prefixes: string[] = readerPrefixes(),
): PatternDecision {
  const allowed = prefixes.some((prefix) => requestedPattern.startsWith(prefix))
  return {
    allowed,
    requestedPattern,
    effectivePattern: allowed ? requestedPattern : fallbackPattern(prefixes),
    clamped: !allowed,
    prefixes,
  }
}

/**
 * The 403 body for strict mode. Shaped like the `regex` refusal already returned
 * by both handlers, so a client sees one consistent denial.
 */
export function readerPatternRefusal(decision: PatternDecision): Response {
  return new Response(
    JSON.stringify({
      error: "Forbidden",
      message:
        "This key pattern is not available to a reader token. Use a writer token, or ask for a pattern under an allowed prefix.",
      requestedPattern: decision.requestedPattern,
      allowedPrefixes: decision.prefixes,
    }),
    { status: 403, headers: { "Content-Type": "application/json" } },
  )
}

/**
 * Keys that hold a credential. Only the writer tier reads them, whatever route
 * asks: the reader tier includes a person browsing keys at /c through the
 * cookie, and an API key has no business on that screen. `openai:config:<id>`
 * holds a provider key unmasked (`lib/openai-config.ts`), and the browser-shipped
 * reader token could once read it by name (jgwill/Miadi#712).
 */
export const SECRET_KEY_PREFIXES = ["openai:config:"] as const

export function isSecretKey(key: string): boolean {
  return SECRET_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))
}
