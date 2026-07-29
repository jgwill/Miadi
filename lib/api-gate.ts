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

// 0.0.0.0 is deliberately NOT here. It is a bind wildcard, not a loopback
// address, and accepting it as one would admit `Host: 0.0.0.0` from any peer.
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/** Host header with any port stripped, lowercased. Empty string when absent. */
function hostname(request: Request): string {
  const raw = request.headers.get("host") ?? "";
  // IPv6 literals arrive bracketed: [::1]:3335
  if (raw.startsWith("[")) return raw.slice(0, raw.indexOf("]") + 1).toLowerCase();
  return raw.split(":")[0]!.toLowerCase();
}

/**
 * Headers that only ever appear on a request that travelled through a proxy.
 * A forwarded request is not local, whatever its Host claims.
 */
const FORWARDED_MARKERS = [
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "forwarded",
  "ngrok-trace-id",
  "cf-connecting-ip",
];

/**
 * True when this request may be treated as local.
 *
 * ⚠️ THE HOST HEADER IS CLIENT-SUPPLIED AND IS NOT PROOF OF ANYTHING.
 *
 * Paid for on 2026-07-29, hours after this file was written. An adversarial
 * review defeated the first version of this gate with a single header. The
 * server was bound to `*:3335`, so any peer on the tailnet or the LAN could
 * connect directly and simply claim to be localhost. Measured, same socket,
 * varying only the header:
 *
 *   curl -H 'Host: evil.com'  http://localhost:3335/api/tide/herdr    → 401
 *   curl -H 'Host: localhost' http://localhost:3335/api/tide/herdr    → 200
 *   curl -H 'Host: localhost' http://100.104.5.64:3335/api/tide/herdr → 200  ← tailnet
 *   curl -H 'Host: localhost' http://192.168.2.32:3335/api/tide/herdr → 200  ← LAN
 *
 * Through that hole, token-free: the herd inventory, 27 workspace repos, 50
 * steering keys — and `/api/tide/peek`, which returns a live pane's `cwd`, PID,
 * `tmux attach` string and up to 200 lines of captured screen text for every
 * running agent. The 27-check suite missed it because it only probed loopback
 * and the tunnel, and ngrok rejects a spoofed Host with 421 before the app sees
 * it. That was ngrok's routing policy protecting us, not this code.
 *
 * SO THE ACTUAL BOUNDARY IS THE BIND ADDRESS, NOT THIS FUNCTION. The server
 * must listen on 127.0.0.1 so that no non-local peer can open a socket at all;
 * ngrok and `tailscale serve` both run on this host and reach it over loopback,
 * so the published surfaces keep working while direct peer access disappears.
 *
 * Two guards remain here, and neither is load-bearing on its own:
 *
 *  1. A request carrying any forwarding marker is never local, whatever its
 *     Host says. This closes Host-spoofing through a proxy independently of the
 *     bind.
 *  2. Loopback admission must be declared explicitly with
 *     `MIADI_GATE_TRUST_LOOPBACK_HOST=1`. An assumption that a header implies
 *     locality is only tolerable when someone has written down that the bind
 *     makes it true — so it is opt-in, and its absence fails closed.
 */
export function isLoopbackRequest(request: Request): boolean {
  if (process.env.MIADI_GATE_TRUST_LOOPBACK_HOST !== "1") return false;
  for (const marker of FORWARDED_MARKERS) {
    if (request.headers.get(marker) !== null) return false;
  }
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
