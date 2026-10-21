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
