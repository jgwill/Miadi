/**
 * The relation between /missions and the /tide cockpit (jgwill/Miadi#868), React-free so it is
 * unit-tested directly (tests/tide-missions.test.mjs).
 *
 * - `missionsBySession`: the missions each tmux session works on, for the cockpit's bar. A
 *   mission's sessions carry the tmux name they ran under (`MissionSessionLink.tmux`,
 *   @miadi/llmops/missions), the same name the cockpit's pane carries as `session_name`.
 * - `tideHref`: the cockpit link a mission's session opens at, in the grammar the cockpit's
 *   arrival already reads (`mux`, `session`, `pane`), full screen (`full=1`, lib/tide-view-url.ts):
 *   from mission control a person arrives at the one session, not at the list (Guillaume,
 *   2026-11-03). `fresh=1` after a resume, because the pane is seconds old and the cockpit's tmux
 *   inventory may be a cached one.
 * - `missionHref`: the one mission on /missions, the way back from the cockpit.
 */

/** The fields of `MissionView` this relation reads. */
export interface MissionLike {
  id: string
  source: string
  title: string
  status: string
  sessions: Array<{ id: string; how: string; tmux?: string | null }>
}

/** One mission as the cockpit's bar lists it. */
export interface MissionBrief {
  id: string
  source: string
  title: string
  status: string
  /** how the session belongs to it: launched, given, fork-of, received … */
  how: string
}

const STATUS_RANK: Record<string, number> = { running: 0, paused: 1, draft: 2 }

/** tmux session name → the missions its sessions work on, running ones first. */
export function missionsBySession(missions: readonly MissionLike[]): Record<string, MissionBrief[]> {
  const index: Record<string, MissionBrief[]> = {}
  for (const m of missions) {
    for (const s of m.sessions) {
      const name = s.tmux?.trim()
      if (!name) continue
      const list = (index[name] ??= [])
      if (list.some((b) => b.id === m.id && b.source === m.source)) continue
      list.push({ id: m.id, source: m.source, title: m.title, status: m.status, how: s.how })
    }
  }
  for (const list of Object.values(index)) {
    list.sort((a, b) => (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9))
  }
  return index
}

/** The cockpit at the pane a session runs in. */
export function tideHref(where: { tmux_session: string; pane_id?: string | null }, opts: { fresh?: boolean } = {}): string {
  const q = new URLSearchParams({ mux: "tmux", session: where.tmux_session })
  if (where.pane_id) q.set("pane", where.pane_id)
  q.set("full", "1")
  if (opts.fresh) q.set("fresh", "1")
  return `/tide?${q.toString()}`
}

/** One mission on /missions. */
export function missionHref(id: string): string {
  return `/missions?${new URLSearchParams({ mission: id }).toString()}`
}

/** The query /missions opens with: one mission to show, and the search box's words. */
export function readMissionsQuery(q: URLSearchParams): { mission: string | null; query: string } {
  return { mission: q.get("mission")?.trim() || null, query: q.get("q")?.trim() ?? "" }
}
