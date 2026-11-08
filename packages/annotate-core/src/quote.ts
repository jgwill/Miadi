/**
 * Finding the one place a quote names. A phrase can appear more than once in a
 * reply; the prefix and suffix taken from the reader's selection pick out the
 * occurrence they meant. When they cannot, the answer says so instead of
 * guessing — a mark attached to the wrong sentence is worse than no mark.
 */

import type { QuoteSelector } from "./types.js";

/** How much text on either side of a selection travels with the quote. */
export const QUOTE_CONTEXT_CHARS = 32;

export type QuoteResolution =
  | { start: number; end: number; occurrences: number }
  | { ambiguous: number }
  | { missing: true };

export function isQuoteSelector(v: unknown): v is QuoteSelector {
  if (typeof v !== "object" || v === null) return false;
  const q = v as { exact?: unknown; prefix?: unknown; suffix?: unknown };
  return (
    typeof q.exact === "string" &&
    q.exact.length > 0 &&
    (q.prefix === undefined || typeof q.prefix === "string") &&
    (q.suffix === undefined || typeof q.suffix === "string")
  );
}

/** Every start index of `exact` in `text`, overlapping matches included. */
export function occurrences(text: string, exact: string): number[] {
  const out: number[] = [];
  if (!exact) return out;
  for (let at = text.indexOf(exact); at !== -1; at = text.indexOf(exact, at + 1)) out.push(at);
  return out;
}

// Selections read from a rendered page can differ from the source in runs of
// whitespace (a wrapped line, a trailing space). Context is compared with those
// runs collapsed; the exact words themselves are compared as they are.
const squash = (s: string) => s.replace(/\s+/g, " ");

function contextMatches(text: string, at: number, q: QuoteSelector): boolean {
  if (q.prefix) {
    const want = squash(q.prefix).trimStart();
    const before = squash(text.slice(Math.max(0, at - q.prefix.length - 16), at));
    if (want && !before.endsWith(want)) return false;
  }
  if (q.suffix) {
    const want = squash(q.suffix).trimEnd();
    const end = at + q.exact.length;
    const after = squash(text.slice(end, end + q.suffix.length + 16));
    if (want && !after.startsWith(want)) return false;
  }
  return true;
}

/**
 * The one range `quote` names in `text`. `occurrences` is how many times the
 * exact words appear at all, so a caller can tell a unique phrase from one the
 * context had to pick out.
 */
export function resolveQuote(text: string, quote: QuoteSelector): QuoteResolution {
  const all = occurrences(text, quote.exact);
  if (all.length === 0) return { missing: true };
  if (all.length === 1) {
    const start = all[0] as number;
    return { start, end: start + quote.exact.length, occurrences: 1 };
  }
  const fit = all.filter((at) => contextMatches(text, at, quote));
  if (fit.length === 1) {
    const start = fit[0] as number;
    return { start, end: start + quote.exact.length, occurrences: all.length };
  }
  return { ambiguous: fit.length > 1 ? fit.length : all.length };
}

/** The selector for `text.slice(start, end)`, with up to `context` characters either side. */
export function selectorAround(
  text: string,
  start: number,
  end: number,
  context: number = QUOTE_CONTEXT_CHARS,
): QuoteSelector {
  const selector: QuoteSelector = { exact: text.slice(start, end) };
  const prefix = text.slice(Math.max(0, start - context), start);
  const suffix = text.slice(end, end + context);
  if (prefix) selector.prefix = prefix;
  if (suffix) selector.suffix = suffix;
  return selector;
}
