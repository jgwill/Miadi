/**
 * The check every act on a session passes (jgwill/Miadi#1165, B6; M6 part 4: "the check runs
 * at every act, not only when listing").
 *
 * A route names the session's account, or names none and means the factory's own. The viewer
 * is the signed-in person. What they hold on the session is resolved the way the listing
 * resolved it (lib/cockpit-accounts.ts):
 *
 * - nothing: the route answers as if the session did not exist, with the same 404 for a
 *   session that is there and one that is not;
 * - witness: reads pass, and every write is refused with 403 and "witness: observe only",
 *   whatever role the viewer holds (M6 D2);
 * - full trust, or a grant on this one session: every act passes, with no permission of
 *   jgwill/Miadi#1106 beside it (M6 D3). `granted` says so to the route;
 * - the own seat: the route's own gates decide, as before.
 *
 * A request that carries no person (a shared token, the tailnet, the loopback) is the
 * service's own caller. On the factory's own account the route's gates decide as before. It
 * reaches no other account.
 */

import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { NextResponse } from "next/server"
import type { TideAccount } from "@miadi/tide-contract"
import { accountRead, doorPane } from "@/lib/account-door"
import { personAccess } from "@/lib/api-access"
import { resolutionFor, type ListingSources } from "@/lib/cockpit-accounts"
import { listingSourcesFor, viewerOf } from "@/lib/cockpit-viewer"
import type { Identity } from "@/lib/identity"
import type { CapabilitySource, SessionCapability } from "@/lib/session-capability"
import { parseAccountAddress, sameTideAccount } from "@/lib/tide-account-rows"

export const WITNESS_REFUSAL = "witness: observe only"
export type SessionAct = "read" | "write"

/** What a route names: the account's address when it is not the factory's, and the tmux pane or the session it acts on. */
export interface GateTarget {
  account?: string | null
  pane?: string | null
  session?: string | null
}

export type SessionGate =
  | {
      ok: true
      /** The signed-in person, or null for a request that carries none. */
      viewer: Identity["person"] | null
      account: TideAccount
      /** True when the session runs in an account other than the factory's: the act goes through lib/account-door.ts. */
      other: boolean
      /** Null only for a request with no person, on the factory's own account. */
      capability: SessionCapability | null
      /** True when a relation or a grant on this session gives the capability: it alone allows the act. */
      granted: boolean
    }
  | { ok: false; response: Response }

/** The answer for a session the viewer holds nothing on. It is also the answer for a session that does not exist. */
export function noSuchSession(): Response {
  return NextResponse.json({ error: "No such session." }, { status: 404, headers: { "cache-control": "no-store" } })
}

/** The refusal of a write by a witness. */
export function witnessOnly(): Response {
  return NextResponse.json({ error: WITNESS_REFUSAL, reason: WITNESS_REFUSAL }, { status: 403, headers: { "cache-control": "no-store" } })
}

/** The decision, from what was resolved. Pure: tests/session-gate.test.mjs reads it row by row. */
export function gateDecision(held: { capability: SessionCapability | null; act: SessionAct }): "allow" | "none" | "witness" {
  if (held.capability === null) return "none"
  if (held.capability === "session_witness" && held.act === "write") return "witness"
  return "allow"
}

const pExecFile = promisify(execFile)

/** The session a pane sits in, asked of the account's own tmux. Null when the pane is gone or the account does not answer. */
export async function paneSession(account: TideAccount, other: boolean, pane: string): Promise<string | null> {
  try {
    const id = doorPane(pane)
    const out = other ? await accountRead(account.user, { verb: "pane-session", pane: id }) : (await pExecFile(process.env.TIDE_TMUX_BIN?.trim() || "tmux", ["display-message", "-p", "-t", id, "#{session_name}"], { timeout: 5_000 })).stdout
    return out.trim() || null
  } catch {
    return null
  }
}

export interface GateDeps {
  /** The listing sources for the request's identity. A test passes fixtures. */
  sources?: (identity: Identity | null, options: { fresh?: boolean }) => ListingSources
  identity?: (request: Request) => Promise<Identity | null>
  paneSession?: typeof paneSession
}

/**
 * Resolves what the request's person holds on the session a route names, for a read or a
 * write. A write reads the viewer's relations from the wheel at that moment.
 */
export async function sessionGate(request: Request, target: GateTarget, act: SessionAct, deps: GateDeps = {}): Promise<SessionGate> {
  const identity = deps.identity ? await deps.identity(request) : ((await personAccess(request).catch(() => null))?.identity ?? null)
  const sources = (deps.sources ?? listingSourcesFor)(identity, { fresh: act === "write" })
  const viewer = viewerOf(identity)
  const factory = sources.factory

  const named = target.account?.trim()
  const account = named ? parseAccountAddress(named) : factory
  if (!account) return { ok: false, response: noSuchSession() }
  const other = !sameTideAccount(account, factory)

  if (!viewer) {
    if (other) return { ok: false, response: noSuchSession() }
    return { ok: true, viewer: null, account: factory, other: false, capability: null, granted: false }
  }

  if (other && !sources.reader.reach(account).reachable) return { ok: false, response: noSuchSession() }
  const resolution = await resolutionFor(sources)
  if (!resolution) return { ok: false, response: noSuchSession() }

  // The wheel stores the host as tide writes it, so the factory's own form of the account is the one resolved.
  const resolved = other ? account : factory
  let answer = resolution.resolve({ account: resolved })
  const pane = target.pane?.trim()
  // A grant on one session governs that session. Which session a pane sits in is asked of
  // tmux, never read from the request, and only for a viewer who holds such a grant.
  if (answer.owner_id && answer.capability !== "own" && resolution.scoped(answer.owner_id)) {
    const session = pane ? await (deps.paneSession ?? paneSession)(resolved, other, pane) : (target.session?.trim() || null)
    if (session) answer = resolution.resolve({ account: resolved, session_name: session })
  }

  const decision = gateDecision({ capability: answer.capability, act })
  if (decision === "none") return { ok: false, response: noSuchSession() }
  if (decision === "witness") return { ok: false, response: witnessOnly() }
  const source: CapabilitySource | null = answer.source
  return { ok: true, viewer, account: resolved, other, capability: answer.capability, granted: source === "relation" || source === "session grant" }
}

/**
 * The same check for a route that acts on the factory's own account and names no pane: the
 * drafts, the teams, a companion's seat. Null admits; otherwise the response to answer with.
 */
export async function factorySeatDenied(request: Request, act: SessionAct, deps: GateDeps = {}): Promise<Response | null> {
  const gate = await sessionGate(request, {}, act, deps)
  return gate.ok ? null : gate.response
}
