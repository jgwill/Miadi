import { requireApiAccess } from "@/lib/api-access"
import { NextResponse } from "next/server"
import { access, stat } from "node:fs/promises"
import { constants as FS_CONST } from "node:fs"
import { dirname, join } from "node:path"
import { hostname, userInfo } from "node:os"
import {
  daemonRequest,
  describeTransport,
  readNavigatorPosture,
  resolveTideBin,
  TideDaemonError,
} from "@miadi/tide"

// Live diagnostic — never cache.
export const dynamic = "force-dynamic"

/**
 * Operator-cockpit health surface. Tells a Hermes/Ava/Miadi session, before it
 * reads context or proposes a steer, WHICH transport is live and whether the
 * daemon is actually answering — so "auto" fallback is observable, not silent.
 *
 * `ok` is DERIVED, never asserted. Until 2026-07-29 this route returned a
 * literal `ok: true` beside `daemon.ok: false`, so the cockpit showed green over
 * a daemon that had been dead since 2026-06-13. `runtime/tide-runtime/foundations/README.md`
 * requires that the cockpit "project runtime/file-system truth rather than
 * invent UI-only state"; a hardcoded `ok` is exactly that invention.
 */

/**
 * Why the daemon is not answering. The distinction is load-bearing because each
 * value has a different fix:
 *   • `answering`         — socket up, speaking miadi.tide.daemon.v2.
 *   • `stale_socket`      — the socket FILE exists but nothing is bound to it.
 *                           Left behind by a daemon that died without unlinking
 *                           (SIGKILL/reboot). Fix: start the daemon — it unlinks
 *                           stale sockets on boot (`NavigatorDaemon._cleanup_stale`).
 *   • `unresponsive`      — a listener accepted the connection then went silent
 *                           or hung up. Fix: the daemon process is wedged.
 *   • `protocol_mismatch` — something IS listening and answering, but not with
 *                           this contract version. Fix: version skew.
 *   • `absent`            — no socket file at all; the CLI fallback is the design.
 */
type DaemonReason =
  | "answering"
  | "stale_socket"
  | "unresponsive"
  | "protocol_mismatch"
  | "absent"
  | "error"

interface DaemonProbe {
  ok: boolean
  /** True only when a process actually accepted the connection. */
  listening: boolean
  reason: DaemonReason
  error: string | null
}

/**
 * Ping the daemon and KEEP the failure reason.
 *
 * Deliberately calls `daemonRequest` rather than `pingDaemon`: `pingDaemon`
 * collapses every failure into `false` (`catch { return false }`), which is what
 * forced this route's previous, uselessly generic "socket present but ping did
 * not return pong" — a message that cannot tell a stale socket from a wedged
 * daemon from a version skew.
 */
async function probeDaemon(socketPath: string, timeoutMs: number): Promise<DaemonProbe> {
  try {
    const reply = await daemonRequest<unknown>("ping", {}, { socketPath, timeoutMs })
    if (reply === "pong") {
      return { ok: true, listening: true, reason: "answering", error: null }
    }
    return {
      ok: false,
      listening: true,
      reason: "protocol_mismatch",
      error: `daemon answered 'ping' with ${JSON.stringify(reply)}, expected "pong"`,
    }
  } catch (err) {
    const code = err instanceof TideDaemonError ? err.code : "error"
    const msg = err instanceof Error ? err.message : String(err)

    // ECONNREFUSED against a socket path that exists means the inode outlived
    // the process that bound it. Nothing is listening; the file is a corpse.
    if (code === "socket_error" && /ECONNREFUSED/.test(msg)) {
      return {
        ok: false,
        listening: false,
        reason: "stale_socket",
        error:
          `socket file ${socketPath} exists but nothing is listening (ECONNREFUSED) — ` +
          `it is a leftover from a daemon that exited without unlinking it; ` +
          `starting 'tide daemon' clears it and takes the path over`,
      }
    }
    if (code === "socket_error" && /ENOENT/.test(msg)) {
      return { ok: false, listening: false, reason: "absent", error: msg }
    }
    // Accepted, then silent (timeout) or hung up (closed): a live-but-wedged peer.
    if (code === "timeout" || code === "closed") {
      return { ok: false, listening: true, reason: "unresponsive", error: msg }
    }
    if (code === "bad_response") {
      return { ok: false, listening: true, reason: "protocol_mismatch", error: msg }
    }
    return { ok: false, listening: false, reason: "error", error: msg }
  }
}

/**
 * Is the CLI fallback actually reachable? Resolves the binary the same way
 * `runTideJson` will (`TIDE_BIN` → `which tide` → legacy path) and checks it is
 * executable. Deliberately does NOT spawn `tide context`: that costs a Python
 * interpreter and seconds, which a diagnostic polled by the cockpit must not.
 *
 * This matters because the Next.js server's PATH is not a shell's PATH — a
 * binary you can run from a terminal may be unreachable from the server, which
 * is precisely how a "fallback" becomes a second silent failure.
 */
async function probeCli(): Promise<{ available: boolean; bin: string | null; error: string | null }> {
  let resolved = ""
  try {
    resolved = await resolveTideBin()
    await access(resolved, FS_CONST.X_OK)
    return { available: true, bin: resolved, error: null }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return {
      available: false,
      bin: resolved || null,
      error: `tide CLI not executable at ${resolved || "<unresolved>"}: ${msg}`,
    }
  }
}

/**
 * How old is the context the CLI transport would serve?
 *
 * The CLI reads the daemon's collected snapshot from disk — so `tide context`
 * exits 0 with well-formed JSON long after the daemon has died, serving whatever
 * the corpse last wrote. Reporting a reachable CLI without its data's age is the
 * same class of untruth this route was fixing: the transport works, the answer
 * is history. Age is exposed as a number rather than folded into `ok` so the
 * caller decides what "too old" means.
 */
async function probeContextFreshness(
  socketPath: string,
): Promise<{ path: string; updatedAt: string | null; ageSeconds: number | null }> {
  // Mirrors the runtime's layout: ${MIADI_HOME|~/.miadi/navigator}/context/latest.json,
  // derived from the resolved socket path so both follow the same env overrides.
  const path = join(dirname(socketPath), "context", "latest.json")
  try {
    const s = await stat(path)
    return {
      path,
      updatedAt: new Date(s.mtimeMs).toISOString(),
      ageSeconds: Math.max(0, Math.round((Date.now() - s.mtimeMs) / 1000)),
    }
  } catch {
    return { path, updatedAt: null, ageSeconds: null }
  }
}

export async function GET(request: Request) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  const t = describeTransport() // { transport, socketPath, socketAvailable }

  // `socketAvailable` is a statSync().isSocket() file test — it is true for a
  // stale socket too, which is why it can never stand alone as health.
  const daemon: DaemonProbe = t.socketAvailable
    ? await probeDaemon(t.socketPath, 2_000)
    : {
        ok: false,
        listening: false,
        reason: "absent",
        error: "no daemon socket — getContext() will use the CLI fallback",
      }

  const [cli, context] = await Promise.all([probeCli(), probeContextFreshness(t.socketPath)])

  // What getContext() will actually serve from right now (socket only if it pings).
  const effective: "socket" | "cli" = daemon.ok ? "socket" : "cli"

  // Derived, not asserted: healthy means at least one transport can answer.
  const ok = daemon.ok || cli.available
  // Serving, but not from the transport that was selected — the condition the
  // old literal `ok: true` hid completely.
  const degraded = ok && effective !== t.transport

  return NextResponse.json({
    ok,
    degraded,
    transport: {
      selected: t.transport, // socket if the socket FILE exists (presence, not liveness)
      effective, // socket only if the daemon also answered ping
      fallback: "cli",
      socketPath: t.socketPath,
      socketAvailable: t.socketAvailable, // file exists and is a socket
      socketListening: daemon.listening, // a process actually accepted a connection
    },
    daemon: {
      pinged: t.socketAvailable,
      ok: daemon.ok,
      reason: daemon.reason,
      error: daemon.error,
    },
    cli,
    context,
    // Whether a send would land, answered BEFORE anyone types.
    //
    // Until now the only way a browser could learn the steer posture was to
    // attempt a send and read a 340-character error out of a 500 — so a person
    // composed a reply, pressed a button, and was told afterwards that nothing
    // was ever going to happen. The posture reader has been exported from
    // @miadi/tide the whole time and no route called it.
    //
    // This reports the lease; it never offers to open it. `tide mode controller`
    // requires human confirmation and the CLI states outright that agents cannot
    // enable it — that refusal is the consent, and a route that worked around it
    // would be a seat stamping its own permission to press Enter in a terminal.
    steer: (() => {
      const p = readNavigatorPosture()
      const enabledMs = Date.parse(p.enabled_at ?? "")
      const ttl = p.ttl_minutes ?? null
      return {
        mode: p.mode, // "observer" | "controller" | "unknown" — already TTL-resolved
        expired: p.expired ?? false,
        ttl_minutes: ttl,
        enabled_at: p.enabled_at ?? null,
        expires_at:
          Number.isFinite(enabledMs) && ttl && ttl > 0
            ? new Date(enabledMs + ttl * 60_000).toISOString()
            : null,
        source: p.source,
      }
    })(),
    // Whose tmux server the cockpit reads, on which host: the two parts a
    // `miadi-tmux://<account>@<host>:<session>` address needs beside the
    // session name, so a card can copy its session's address.
    origin: (() => {
      try {
        return { account: userInfo().username, host: hostname().toLowerCase() }
      } catch {
        return null
      }
    })(),
    timestamp: new Date().toISOString(),
  })
}
