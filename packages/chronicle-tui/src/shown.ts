/**
 * The drafts shown to me (`w`): what an author showed this reader of their sessions being prepared,
 * read from the Miadi app by their relations, never their words. The browser asks every thirty
 * seconds while a token is set, and the header counts what changed since the window was last open.
 * One key asks what a draft implies; the answer comes back in the author's approved words.
 *
 * The app's door is `GET /api/tide/drafts/shown[?since=<cursor>]`, and the question is
 * `POST /api/tide/drafts/<id>/implication`, both as the person the token names.
 */

import type { MiadiApi } from "./api.js"
import { whenOf } from "./circles.js"

/** A draft as its reader sees it: no words, no pane, no paths. */
export interface ReaderDraft {
  id: string
  state: string
  /** False once it was sent, cleared or withdrawn: its relations are no longer shown. */
  preparing: boolean
  team: string | null
  target_session: string | null
  version: number
  changed_at: string | null
  send_at: string | null
  scheduler: string | null
  labels: { addresses?: string[]; packages?: string[]; capabilities?: string[] }
}

/** This reader's newest question about a draft, and its answer once approved and answered. */
export interface ReaderRequest {
  id: string
  asked_at: string
  state: "asked" | "approved" | "declined" | "answered"
  wording?: string
  answered_at?: string
  about_version?: number | null
}

export interface ShownDraft {
  draft: ReaderDraft
  shown_by: string | null
  shown_at: string
  request: ReaderRequest | null
  may_ask: boolean
  changed: string
}

export interface ShownAnswer {
  drafts: ShownDraft[]
  cursor: string
  /** The author asked: the list is what they showed to anyone. */
  preview?: boolean
}

export function loadShown(api: MiadiApi, since?: string): Promise<ShownAnswer> {
  return api.get<ShownAnswer>(`/api/tide/drafts/shown${since ? `?since=${encodeURIComponent(since)}` : ""}`)
}

/** Ask what a draft implies. The question carries no words: the author's side decides and answers. */
export function askImplication(api: MiadiApi, draft: string): Promise<unknown> {
  return api.postAsPerson(`/api/tide/drafts/${encodeURIComponent(draft)}/implication`, {})
}

/** A draft's state as the window names it. */
export const STATE_WORDS: Record<string, string> = {
  typing: "being prepared",
  parked: "being prepared",
  restored: "being prepared",
  restoring: "being prepared",
  ready: "ready",
  launching: "launching",
  started: "started",
  sent: "sent",
  withdrawn: "withdrawn",
  cleared: "cleared",
  expired: "expired",
}

/** The request's state as the window names it. */
export const REQUEST_WORDS: Record<ReaderRequest["state"], string> = {
  asked: "asked, waiting",
  approved: "approved, being answered",
  declined: "declined",
  answered: "answered",
}

/** Every relation a draft carries, addresses first. */
export function relationsOf(draft: ReaderDraft): string[] {
  return [...(draft.labels.addresses ?? []), ...(draft.labels.packages ?? []), ...(draft.labels.capabilities ?? [])]
}

/** One row of the window: the session it would start, its team, state, version, age and who showed it. */
export function shownLine(entry: ShownDraft, now: Date = new Date()): string {
  const { draft } = entry
  const session = draft.target_session ?? "a session not named yet"
  const team = draft.team ? ` · ${draft.team}` : ""
  const state = STATE_WORDS[draft.state] ?? draft.state
  const age = draft.changed_at ? ` · ${whenOf(draft.changed_at, now)}` : ""
  const by = entry.shown_by ? ` · from ${entry.shown_by}` : ""
  const asked = entry.request ? ` · ${REQUEST_WORDS[entry.request.state]}` : ""
  return `${session}${team} · ${state} · v${draft.version}${age}${by}${asked}`
}

/** The drafts that changed since the window was last open, counted once each. */
export function freshIds(previous: ReadonlySet<string>, answer: ShownAnswer): Set<string> {
  const next = new Set(previous)
  for (const entry of answer.drafts) next.add(entry.draft.id)
  return next
}
