/**
 * Server-side settings for the cockpit's reply annotator.
 *
 * MIADI_TIDE_ANNOTATE_GRACE_MS — how long, in milliseconds, a text selection
 * the phone just cleared can still be used by "use selected words". It is read
 * on each request to /tide, so changing it needs a restart, not a rebuild.
 * The 1500 default was chosen with the phone fix (jgwill/Miadi#381), not
 * measured; this setting is how it gets tuned (jgwill/Miadi#683, Q4).
 */

export const TIDE_ANNOTATE_GRACE_ENV = "MIADI_TIDE_ANNOTATE_GRACE_MS"
export const DEFAULT_TIDE_ANNOTATE_GRACE_MS = 1500
export const MAX_TIDE_ANNOTATE_GRACE_MS = 10_000

/** An integer from 0 to 10000; anything else is the default. */
export function readTideAnnotateGraceMs(raw: string | undefined): number {
  if (raw === undefined || !/^\s*\d+\s*$/.test(raw)) return DEFAULT_TIDE_ANNOTATE_GRACE_MS
  const ms = Number(raw.trim())
  return ms <= MAX_TIDE_ANNOTATE_GRACE_MS ? ms : DEFAULT_TIDE_ANNOTATE_GRACE_MS
}
