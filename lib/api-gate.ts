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

// Peer addresses that mean "this request never left the machine".
const LOOPBACK_IPS = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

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
// Headers that mean a request came through someone else's proxy. Measured
// 2026-07-29: Next.js 16 injects x-forwarded-for / -host / -proto on EVERY
// request when a proxy/middleware is present, including plain loopback curls,
// so their mere presence proves nothing and rejecting on it refused every local
// caller — nine of them, caught by the suite one minute after being written.
// Only these are genuinely foreign.
// `tailscale-*` added 2026-07-30: tailscaled STAMPS these on a VIP request and
// strips any the client sent, so their presence is proof of a tailnet hop — the
// one proxy on this host that was forwarding a forged Host inward.
const FORWARDED_MARKERS = [
  "ngrok-trace-id",
  "cf-connecting-ip",
  "forwarded",
  "tailscale-user-login",
  "tailscale-headers-info",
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

  // A foreign proxy's fingerprint is disqualifying on its own.
  for (const marker of FORWARDED_MARKERS) {
    if (request.headers.get(marker) !== null) return false;
  }

  // Next injects x-forwarded-host on local requests too, carrying the loopback
  // authority it was actually reached on. A tunnelled request carries the public
  // hostname instead — so compare the value rather than test for presence.
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost !== null) {
    const first = forwardedHost.split(",")[0]!.trim();
    const bare = first.startsWith("[")
      ? first.slice(0, first.indexOf("]") + 1).toLowerCase()
      : first.split(":")[0]!.toLowerCase();
    if (!LOOPBACK_HOSTS.has(bare)) return false;
  }

  // THE BIND WAS NOT THE WHOLE BOUNDARY, and this is the half that stayed open
  // for a day. A Tailscale SERVICE — `tailscale serve --service=svc:miadi
  // --https=443 127.0.0.1:3335`, a VIP rather than a node — terminates TLS on
  // this host and reaches the app over loopback, forwarding the client's Host
  // verbatim. So on 2026-07-30 a plain tailnet peer still got real data with one
  // header and no token:
  //   ssh hu "curl --resolve miadi.tail3b11eb.ts.net:443:100.64.132.10 \
  //           -H 'Host: localhost' https://miadi.tail3b11eb.ts.net/api/tide/herdr"
  //   → 200 {"available":true,"workspaces":[{"label":"stcbot",…
  // ngrok answers 421 to a foreign Host; tailscale serve does not. That asymmetry
  // is the hole — 585334e5 closed direct sockets and left the trusted local proxy
  // carrying a stranger's claim in its own hands.
  //
  // X-Forwarded-For is the one field that path cannot lie about: tailscaled SETS
  // it to the tailnet source and OVERWRITES whatever the client sent (measured —
  // sent 127.0.0.1, arrived fd7a:115c:a1e0::1f01:54b). Next fills in 127.0.0.1
  // for genuine local callers, so every one of them is admitted unchanged.
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor !== null) {
    let hop = forwardedFor.split(",")[0]!.trim();
    if (hop.startsWith("[")) hop = hop.slice(1, hop.indexOf("]"));
    else if (hop.split(":").length === 2) hop = hop.split(":")[0]!;
    hop = hop.toLowerCase();
    if (!LOOPBACK_IPS.has(hop) && !hop.startsWith("127.")) return false;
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
  // ITERAX_TOKEN is deliberately NOT accepted. It is set in .env and is the
  // app's *publicly documented* reader token (app/docs/apis/gpt/page.tsx:64), so
  // honouring it here would have quietly published every gated route to anyone
  // who read the docs. It appeared in the first version of this list by
  // inattention, not by decision — the stated rationale for accepting legacy
  // names covers ITERAX_TOKEN_WRITER, which scripts/stc-triage-key.sh reads, and
  // nothing beyond it.
  const readers = [...writers, e.MIADI_API_TOKEN, e.ITERAX_TOKEN_READER];
  return (write ? writers : readers).filter((v): v is string => typeof v === "string" && v.length > 0);
}

/**
 * Compares without leaking the position of the first differing byte.
 *
 * It does NOT hide length: the early return below reveals whether the presented
 * token is the right size. Stated plainly because the previous docstring claimed
 * "length-independent" while the code did the opposite, and a comment that
 * contradicts its function is worse than no comment. The leak is judged
 * acceptable here — the tokens are 43-character random strings, and network
 * jitter over a tunnel swamps the timing difference.
 */
function tokensMatch(expected: string, presented: string): boolean {
  if (expected.length !== presented.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ presented.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * True when this request arrived over the Tailscale SERVICE and carries an
 * identity tailscaled itself stamped — the VPN standing in for a password.
 *
 * William's ask, 2026-07-30: "when we are on our VPN and not on the public
 * domain, that would be a way to start working with all of that without being
 * stuck in too much security issues."
 *
 * THREE LOCKS, and the first one is the load-bearing one. Each was measured on
 * this host before this function was written.
 *
 *  1. THE HOST MUST BE THE SERVICE HOSTNAME, and the public tunnel physically
 *     cannot deliver it. ngrok binds one hostname and answers 421 to anything
 *     else — verified: `Host: miadi.tail3b11eb.ts.net` → 421, `Host: localhost`
 *     → 421, no Host games → 401. So no internet caller can even present a
 *     request this function would look at twice. Every other lock is defence in
 *     depth behind that fact.
 *  2. THE FIRST X-FORWARDED-FOR HOP MUST BE A TAILNET ADDRESS. tailscaled SETS
 *     this and overwrites what the client sent (measured: sent 127.0.0.1,
 *     arrived as the peer's tailnet IP).
 *  3. THE IDENTITY MUST BE ALLOWLISTED. `tailscale-user-login` is stamped by
 *     tailscaled, which STRIPS any Tailscale-* header a client supplies — a
 *     forged one does not survive the hop. Measured from a peer:
 *     `tailscale-user-login: jgi@jgwill.com`. Tagged nodes (gaia itself is
 *     `tagged-devices`) carry NO login and are therefore refused, which is
 *     correct: a machine identity is not a person.
 *
 * OFF UNLESS DECLARED. `MIADI_TRUST_TAILNET_SERVICE` must name the hostname and
 * `MIADI_TAILNET_LOGINS` must list the identities. Absent, this returns false
 * and nothing changes — the same opt-in shape as MIADI_GATE_TRUST_LOOPBACK_HOST,
 * for the same reason: an assumption that a network implies trust is tolerable
 * only when someone wrote down that it does.
 *
 * WHAT THIS GRANTS, stated plainly: every allowlisted identity on the tailnet is
 * a writer. That is the deliberate trade — the tailnet is William's own devices,
 * and the alternative was a writer token typed on a phone or carried in a URL,
 * which is how the 2026-07-29 leak happened.
 */
export function isTrustedTailnetRequest(request: Request): boolean {
  const serviceHost = process.env.MIADI_TRUST_TAILNET_SERVICE?.trim().toLowerCase();
  if (!serviceHost) return false;

  const logins = (process.env.MIADI_TAILNET_LOGINS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (logins.length === 0) return false;

  // Lock 1 — both the Host and the authority tailscaled forwarded.
  if (hostname(request) !== serviceHost) return false;
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost !== null) {
    const first = forwardedHost.split(",")[0]!.trim().split(":")[0]!.toLowerCase();
    if (first !== serviceHost) return false;
  }

  // Lock 2 — a tailnet source address. IPv4 CGNAT 100.64.0.0/10, or the tailnet
  // ULA prefix fd7a:115c:a1e0::/48.
  const hop = (request.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim().toLowerCase();
  if (!hop) return false;
  const v4 = /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(hop);
  const v6 = hop.replace(/^\[|\]$/g, "").startsWith("fd7a:115c:a1e0:");
  if (!v4 && !v6) return false;

  // Lock 3 — a person, named by tailscaled.
  const login = request.headers.get("tailscale-user-login")?.trim().toLowerCase();
  return Boolean(login) && logins.includes(login!);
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
  if (isTrustedTailnetRequest(request)) return null;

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
