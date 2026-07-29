// Authorization gate for the routes that expose this host's working state.
//
// WHY THIS EXISTS. On 2026-07-29 the herd/steering routes were verified
// answering 200 from the open internet, unauthenticated, through the ngrok
// tunnel: /api/tide/herdr, /api/tide/context and /api/stc/mentions all served
// to anyone with the address. The tide routes publish workspace labels, pane
// `cwd` paths and every agent's status; the stc routes are the steering
// surface itself. They were harmless only for as long as the herdr eye stayed
// blind — the repair to that eye is what made this gate necessary.
//
// WHY NOT middleware.ts. This repo's own middleware carries a written warning
// that middleware auth is unreliable under Next.js 16 and skips the check for
// that reason. A guard called at the top of a route handler always runs, so
// the authority lives here rather than in something the repo already distrusts.
//
// WHY LOOPBACK IS ALLOWED. The Cockpit page (`app/tide/page.tsx`) fetches its
// data client-side and sends no Authorization header; the .github-hooks
// scripts and scripts/stc-triage-key.sh call the portal over localhost. A
// loopback Host keeps every local caller working unchanged. A request arriving
// through the tunnel carries the tunnel's hostname, so it must present a
// token. This is a Host-header decision, stated plainly rather than dressed up
// as network-level trust: it closes the public surface without pretending to
// be a firewall.
//
// FAIL CLOSED. If no token is configured in the environment, a non-loopback
// request is refused rather than admitted.

import { NextResponse } from "next/server";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "0.0.0.0"]);

/** Host header with any port stripped, lowercased. Empty string when absent. */
function hostname(request: Request): string {
  const raw = request.headers.get("host") ?? "";
  // IPv6 literals arrive bracketed: [::1]:3335
  if (raw.startsWith("[")) return raw.slice(0, raw.indexOf("]") + 1).toLowerCase();
  return raw.split(":")[0]!.toLowerCase();
}

/** True when the request addressed this server as loopback. */
export function isLoopbackRequest(request: Request): boolean {
  return LOOPBACK_HOSTS.has(hostname(request));
}

/**
 * The token the caller presented, from any of three carriers:
 *   Authorization: Bearer <t>   — API clients and scripts
 *   x-miadi-token: <t>          — fetch() from a page that holds one
 *   ?token=<t>                  — a URL a human can open in a browser
 */
function presentedToken(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (auth && /^Bearer\s+/i.test(auth)) {
    const t = auth.replace(/^Bearer\s+/i, "").trim();
    if (t) return t;
  }
  const header = request.headers.get("x-miadi-token");
  if (header?.trim()) return header.trim();
  try {
    const t = new URL(request.url).searchParams.get("token");
    if (t?.trim()) return t.trim();
  } catch {
    /* a malformed URL is not a credential */
  }
  return null;
}

/**
 * Tokens this server accepts. MIADI_* are the tokens minted for these
 * surfaces; the ITERAX/THREEWAY names are honoured so existing callers
 * (scripts/stc-triage-key.sh reads ITERAX_TOKEN_WRITER) keep working without
 * a second secret to distribute.
 */
function acceptedTokens(write: boolean): string[] {
  const e = process.env;
  const writers = [e.MIADI_API_TOKEN_WRITER, e.ITERAX_TOKEN_WRITER, e.THREEWAY_TOKEN];
  const readers = [...writers, e.MIADI_API_TOKEN, e.ITERAX_TOKEN_READER, e.ITERAX_TOKEN];
  return (write ? writers : readers).filter((v): v is string => typeof v === "string" && v.length > 0);
}

/** Length-independent comparison that does not leak the match position. */
function tokensMatch(expected: string, presented: string): boolean {
  if (expected.length !== presented.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ presented.charCodeAt(i);
  }
  return diff === 0;
}

export type GateOptions = {
  /** Require a writer-grade token. Use for anything that mutates or steers. */
  write?: boolean;
};

/**
 * Call as the first statement of a route handler:
 *
 *   const denied = requireMiadiAuth(request);
 *   if (denied) return denied;
 *
 * Returns `null` when the caller may proceed, or a 401 Response to return
 * as-is. The 401 body names which carriers are accepted so an operator who
 * hits it from outside knows what to do, without disclosing whether any token
 * is configured.
 */
export function requireMiadiAuth(request: Request, options: GateOptions = {}): Response | null {
  if (isLoopbackRequest(request)) return null;

  const presented = presentedToken(request);
  const accepted = acceptedTokens(options.write === true);

  if (presented && accepted.some((expected) => tokensMatch(expected, presented))) {
    return null;
  }

  return NextResponse.json(
    {
      error: "Unauthorized",
      message:
        "This route exposes host working state and requires a token when reached from a non-loopback host. " +
        "Present it as 'Authorization: Bearer <token>', 'x-miadi-token: <token>', or '?token=<token>'.",
    },
    { status: 401, headers: { "cache-control": "no-store" } },
  );
}
