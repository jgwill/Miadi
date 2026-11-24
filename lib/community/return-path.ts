/**
 * Where a person returns after signing in or registering. jgwill/Miadi#709.
 *
 * Every door to /me and /register carries the address the person was on as
 * `?next=`, and both pages send them back there once they are in. Without it a
 * person who signed in from a talking circle landed on their profile and had
 * to find the circle again.
 *
 * `next` is only ever a path on this site. A value with a scheme, a host, a
 * protocol-relative `//`, a backslash or a control character is dropped, so the
 * parameter cannot send anyone elsewhere. /me and /register themselves are
 * dropped too, so a return never loops onto the page that reads it.
 *
 * No imports: the server pages and the client pages share it.
 */

const PROBE_ORIGIN = "http://return.invalid"
const NOT_A_RETURN = new Set(["/me", "/register"])

/** A same-site path to return to, or null when `value` is not one. */
export function safeReturnPath(value: unknown): string | null {
  if (typeof value !== "string") return null
  const raw = value.trim()
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return null
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(raw)) return null
  let url: URL
  try {
    url = new URL(raw, PROBE_ORIGIN)
  } catch {
    return null
  }
  if (url.origin !== PROBE_ORIGIN) return null
  const pathname = url.pathname.replace(/\/+$/, "") || "/"
  if (NOT_A_RETURN.has(pathname)) return null
  return url.pathname + url.search + url.hash
}

function withNext(base: string, next: unknown, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams(extra)
  const safe = safeReturnPath(next)
  if (safe) params.set("next", safe)
  const query = params.toString()
  return query ? `${base}?${query}` : base
}

/** `/me`, with `?next=` when `next` is a path worth returning to. */
export function signInHref(next?: unknown): string {
  return withNext("/me", next)
}

/** `/register`, with `?next=` likewise and an invitation `code` when there is one. */
export function registerHref(next?: unknown, code?: string | null): string {
  return withNext("/register", next, code ? { code } : {})
}

/**
 * Whether a return path names a place worth offering to someone who is already signed in.
 * The site's first page is not one: the bar leads there from every page, and "You came here
 * from /" told a person who had opened their profile nothing (2026-11-24).
 */
export function isPlaceToReturnTo(next: string | null | undefined): next is string {
  const safe = safeReturnPath(next)
  if (!safe) return false
  return (new URL(safe, PROBE_ORIGIN).pathname.replace(/\/+$/, "") || "/") !== "/"
}

/** The `next` a page was opened with, already checked. */
export function returnPathFrom(search: string | URLSearchParams): string | null {
  const params = typeof search === "string" ? new URLSearchParams(search) : search
  return safeReturnPath(params.get("next"))
}
