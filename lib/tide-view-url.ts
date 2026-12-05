/**
 * What the open pane shows, kept in the cockpit's URL beside the pane itself
 * (`mux`, `session`, `pane`, `label`), so a bookmark or a reload comes back to
 * it: full screen, annotating the agent's last reply, and the part of that
 * reply in focus.
 *
 *   /tide?mux=tmux&session=t1-tide&pane=%2512&full=1
 *   /tide?mux=tmux&session=t1-tide&pane=%2512&annotate=1&part=4
 *
 * Annotating is always full screen in the cockpit, so `annotate=1` implies it
 * and `full` is written only for the conversation. `part` is the reply's block
 * index as @miadi/annotate-ui numbers it; it means nothing without `annotate`.
 * React-free, so it is unit-tested directly (tests/tide-view-url.test.mjs).
 */

export interface InspectorView {
  full: boolean
  annotate: boolean
  /** The reply part in focus while annotating, or null. */
  part: number | null
}

export const VIEW_KEYS = ["full", "annotate", "part"] as const

export const EMPTY_VIEW: InspectorView = { full: false, annotate: false, part: null }

const on = (v: string | null) => v === "1" || v === "true"

/** The view a URL asks for. Anything it does not say is off. */
export function readInspectorView(q: URLSearchParams): InspectorView {
  const annotate = on(q.get("annotate"))
  const raw = q.get("part")
  const part = annotate && raw !== null && /^\d{1,5}$/.test(raw) ? Number(raw) : null
  return { full: annotate || on(q.get("full")), annotate, part }
}

/** Write `view` into `q`, replacing what the view keys said before. */
export function writeInspectorView(q: URLSearchParams, view: InspectorView): void {
  for (const k of VIEW_KEYS) q.delete(k)
  if (view.annotate) {
    q.set("annotate", "1")
    if (view.part !== null) q.set("part", String(view.part))
  } else if (view.full) {
    q.set("full", "1")
  }
}

export function sameView(a: InspectorView, b: InspectorView): boolean {
  return a.full === b.full && a.annotate === b.annotate && a.part === b.part
}

/** The tab the cockpit's header shows: the panes, the drafts being prepared, or a new session. */
export type CockpitTab = "panes" | "sessions" | "drafts" | "new"

/** The id of a prepared session, as lib/tide-team-session.ts has it. Kept here so this file imports nothing. */
const PREPARED_ID = /^[0-9a-f]{32}$/

/**
 * `view` and, on the new-session tab, `team` and `prepared`: /tide?view=sessions, /tide?view=drafts,
 * /tide?view=new&team=T1, /tide?view=new&prepared=<id>. Panes writes none of them. `prepared` is
 * the id of a prepared session (jgwill/Miadi#1022): the page reads the record from
 * /api/tide/prepared/<id>, so the link carries no name, no folder and no prompt.
 */
export function readCockpitTab(q: URLSearchParams): { tab: CockpitTab; team: string | null; prepared: string | null } {
  const view = q.get("view")
  if (view === "drafts") return { tab: "drafts", team: null, prepared: null }
  if (view === "sessions") return { tab: "sessions", team: null, prepared: null }
  if (view === "new") {
    const prepared = q.get("prepared")?.trim() ?? ""
    return { tab: "new", team: q.get("team")?.trim() || null, prepared: PREPARED_ID.test(prepared) ? prepared : null }
  }
  return { tab: "panes", team: null, prepared: null }
}

export function writeCockpitTab(q: URLSearchParams, tab: CockpitTab, team: string | null, prepared: string | null = null): void {
  q.delete("view")
  q.delete("team")
  q.delete("prepared")
  if (tab === "panes") return
  q.set("view", tab)
  if (tab !== "new") return
  if (team) q.set("team", team)
  if (prepared && PREPARED_ID.test(prepared)) q.set("prepared", prepared)
}
