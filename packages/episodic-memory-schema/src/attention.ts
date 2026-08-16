/**
 * The chronicle ATTENTION contract — what needs a human, as data.
 *
 * William's requirement (2026-08-15, ep332): agents store "what needs
 * attention from a human" WITHIN the chronicle, and surfaces render it — he
 * opens no terminal and no markdown file. The store is `attention.json` at an
 * episode folder's root; every consumer (the Miadi /chronicle app, the
 * passages CLI verbs, inquiry-weave's wheel projection, forgewright's
 * chronicle view) types against THIS module, so the shape has one owner and
 * cannot fork into drifting copies.
 *
 * This module is pure — no fs, no fetch — so browser bundles and CJS CLIs can
 * both consume it. Reading files and walking folders stays with the consumer.
 */

/** The filename, at an episode folder's root. */
export const ATTENTION_FILE = "attention.json"

/** Stamped into wheel projections so a reader knows which shape it holds. */
export const ATTENTION_SCHEMA_VERSION = "chronicle.attention.v1"

export interface AttentionItem {
  /** Stable per-episode identity, e.g. "d1-consent-render". */
  id: string
  /** One line: what is asked of the human. */
  question: string
  /** What answering it releases. */
  unlocks?: string
  /** ISO date the question was raised. */
  asked?: string
  state: "open" | "answered"
  answer?: string | null
  answered_at?: string | null
  /** Where the full record lives — paths, owner/repo#n refs, chart ids. */
  depth?: string[]
}

export interface AttentionStore {
  attention: 1
  items: AttentionItem[]
}

export interface ParsedAttentionStore {
  items: AttentionItem[]
  /** Set when the raw value could not be read as a store — surfaced, never
   *  swallowed, so an empty answer stays distinguishable from a failed look. */
  parseError?: string
}

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v : undefined
}

/** Tolerant per-item reader: id + question are required, the rest optional. */
export function toAttentionItem(raw: unknown): AttentionItem | null {
  if (typeof raw !== "object" || raw === null) return null
  const r = raw as Record<string, unknown>
  const id = str(r.id)
  const question = str(r.question)
  if (!id || !question) return null
  return {
    id,
    question,
    unlocks: str(r.unlocks),
    asked: str(r.asked),
    state: r.state === "answered" ? "answered" : "open",
    answer: str(r.answer) ?? null,
    answered_at: str(r.answered_at) ?? null,
    depth: Array.isArray(r.depth)
      ? r.depth.filter((d): d is string => typeof d === "string")
      : undefined,
  }
}

/**
 * Parse a raw `attention.json` payload (string or already-parsed value).
 * Malformed input yields `{ items: [], parseError }` — the error travels with
 * the result instead of throwing, matching the render-path tolerance the
 * Miadi app shipped in jgwill/Miadi#615.
 */
export function parseAttentionStore(raw: unknown): ParsedAttentionStore {
  let value: unknown = raw
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw)
    } catch (e) {
      return { items: [], parseError: e instanceof Error ? e.message : String(e) }
    }
  }
  if (typeof value !== "object" || value === null) {
    return { items: [], parseError: "attention store is not an object" }
  }
  const items = (value as { items?: unknown[] }).items
  if (!Array.isArray(items)) return { items: [] }
  return { items: items.map(toAttentionItem).filter((i): i is AttentionItem => i !== null) }
}

/** Serialize a store canonically (stable field order, trailing newline). */
export function serializeAttentionStore(items: AttentionItem[]): string {
  const store: AttentionStore = { attention: 1, items }
  return JSON.stringify(store, null, 2) + "\n"
}
