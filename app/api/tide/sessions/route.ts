import { hostname, userInfo } from "node:os"
import { statSync } from "node:fs"
import { NextRequest, NextResponse } from "next/server"
import { bindingLinePath, readBindingLines } from "@miadi/hooks-interpreter"
import { listPaneAgents, TideError } from "@miadi/tide"
import { requireApiAccess } from "@/lib/api-access"
import { factorySeatDenied } from "@/lib/session-gate"
import { compactPlace, foldAgentSessions, isSessionFilter, placeMatches, sessionPlaces, type AgentSessionFold } from "@/lib/tide-sessions"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * GET /api/tide/sessions: the cockpit's Sessions tab (jgwill/Miadi#1190). Every place an agent ran on
 * this account (a tmux session name), the newest agent session recorded there, and whether it runs
 * now, was cut, or was ended by a person (lib/tide-sessions.ts).
 *
 * Query:
 *   state   running | cut | exited | all          default all
 *   q       words, all of them found in the place  optional
 *   place   one place, with its earlier sessions   optional
 *   limit   1–2000                                 default 2000
 *
 * Bringing one back is POST /api/tide/agents/open: its plan first, then `run` with the plan's
 * fingerprint. Nothing here starts anything.
 *
 * The binding line is read again only when its size or time changes. Paths stay on the host for
 * the people who run it: the cockpit is for admins, and this asks the write tier, as
 * GET /api/session does, and the factory seat's read.
 */

let cache: { path: string; size: number; mtime: number; folds: AgentSessionFold[] } | null = null

function folds(): AgentSessionFold[] {
  const path = bindingLinePath()
  const st = statSync(path, { throwIfNoEntry: false })
  if (!st) return []
  if (cache && cache.path === path && cache.size === st.size && cache.mtime === st.mtimeMs) return cache.folds
  const all = [...foldAgentSessions(readBindingLines(path), hostname()).values()]
  cache = { path, size: st.size, mtime: st.mtimeMs, folds: all }
  return all
}

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function GET(req: NextRequest) {
  const seat = await factorySeatDenied(req, "read")
  if (seat) return seat
  const denied = await requireApiAccess(req, { write: true, readOnly: true })
  if (denied) return denied

  const p = new URL(req.url).searchParams
  const state = p.get("state") ?? "all"
  if (!isSessionFilter(state)) return json({ error: "state must be running, cut, exited or all" }, 400)
  const q = p.get("q")?.trim() ?? ""
  const place = p.get("place")?.trim() || null
  const limitRaw = Number(p.get("limit") ?? 2000)
  const limit = Number.isFinite(limitRaw) ? Math.min(2000, Math.max(1, Math.trunc(limitRaw))) : 2000

  let panes
  try {
    panes = await listPaneAgents()
  } catch (err) {
    const msg = err instanceof TideError || err instanceof Error ? err.message : String(err)
    return json({ error: `tide could not list the panes: ${msg}` }, 502)
  }
  let read
  try {
    read = sessionPlaces(folds(), panes)
  } catch (err) {
    return json({ error: `the binding line could not be read: ${err instanceof Error ? err.message : String(err)}` }, 503)
  }

  const account = `${userInfo().username}@${hostname()}`
  if (place) {
    const one = read.places.find(x => x.key === place)
    if (!one) return json({ error: `no agent was recorded under ${place}` }, 404)
    return json({ account, read_at: new Date().toISOString(), place: compactPlace(one, true) })
  }
  const matching = read.places.filter(x => (state === "all" || x.state === state) && placeMatches(x, q))
  return json({
    account,
    read_at: new Date().toISOString(),
    counts: read.counts,
    total: matching.length,
    places: matching.slice(0, limit).map(x => compactPlace(x)),
  })
}
