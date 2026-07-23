// Path sanitization guard, extracted so it is testable in isolation (the
// producer module it used to live in pulls import.meta + the TTS/ledger graph).

/** A `pwd` safe to embed in `cd <pwd>` / `ssh … "cd <pwd> && exec bash"` copy
 *  strings: absolute-path-ish, no spaces or shell metacharacters. Returns the
 *  value if valid, else undefined (caller falls back to a trusted default). */
export function sanitizePwd(candidate?: string | null): string | undefined {
  if (typeof candidate !== "string") return undefined;
  const v = candidate.trim();
  if (!v || v.length > 512) return undefined;
  return /^[A-Za-z0-9._/~-]+$/.test(v) ? v : undefined;
}
