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

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v : undefined
}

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
  /** Whom the item is addressed to: a person's name, a seat handle or a team.
   *  Absent on items written before 0.17.0, which read as addressed to no one
   *  in particular. */
  for?: string
  /** The adding agent's answers to the four Knowledge Focus Ethics criteria,
   *  kept on the item so a reader can see why it was judged to need a person. */
  focus?: KnowledgeFocusAnswers
}

// ── Knowledge Focus Ethics: the test before an item is added ────────────────
//
// Review 2c8c8f1d ("Reflective Return and Knowledge Focus Ethics in Agentic
// Pipelines", 2026-10-24): "a four-part definition of Knowledge Focus Ethics
// … where AI inquiry is guided by relational responsibility, epistemic
// worthiness, and intentional attention rather than raw output
// optimization." Guillaume's note on it: "agents tend to invent attention
// inquiry for human, this could help resolve that". An agent answers the four
// before it adds an attention item; an item is added only when all four hold.

export const KNOWLEDGE_FOCUS_CRITERIA = [
  {
    id: "relational-responsibility",
    label: "Relational responsibility",
    question:
      "Is this question the person's to answer, in their relation to the work, and not one the agent could answer from what the episode, the charts and the records already hold?",
  },
  {
    id: "epistemic-worth",
    label: "Epistemic worthiness",
    question:
      "Will the answer change what is done next, and is the knowledge it asks for absent from the facts already recorded?",
  },
  {
    id: "intentional-attention",
    label: "Intentional attention",
    question:
      "Is the person's attention asked for on purpose: one question, addressed to someone named, with what answering it unlocks stated?",
  },
  {
    id: "output-optimisation-excluded",
    label: "Output optimisation excluded",
    question:
      "Is the item free of output optimisation: not added to fill a list, to show activity, or to hand back work the agent can finish?",
  },
] as const

export type KnowledgeFocusCriterion = (typeof KNOWLEDGE_FOCUS_CRITERIA)[number]["id"]

export const KNOWLEDGE_FOCUS_CRITERION_IDS: readonly KnowledgeFocusCriterion[] =
  KNOWLEDGE_FOCUS_CRITERIA.map((c) => c.id)

export interface KnowledgeFocusAnswer {
  /** True when the criterion holds for the item. */
  holds: boolean
  /** One line: what in the facts shows it. */
  reason?: string
}

export type KnowledgeFocusAnswers = Partial<Record<KnowledgeFocusCriterion, KnowledgeFocusAnswer>>

export interface KnowledgeFocusVerdict {
  /** True only when all four are answered and all four hold. */
  admit: boolean
  unanswered: KnowledgeFocusCriterion[]
  failing: KnowledgeFocusCriterion[]
}

export function isKnowledgeFocusCriterion(value: unknown): value is KnowledgeFocusCriterion {
  return typeof value === "string" && (KNOWLEDGE_FOCUS_CRITERION_IDS as readonly string[]).includes(value)
}

/** The test: an item needs a person only when every criterion is answered and holds. */
export function knowledgeFocusVerdict(answers: KnowledgeFocusAnswers | null | undefined): KnowledgeFocusVerdict {
  const unanswered: KnowledgeFocusCriterion[] = []
  const failing: KnowledgeFocusCriterion[] = []
  for (const id of KNOWLEDGE_FOCUS_CRITERION_IDS) {
    const a = answers?.[id]
    if (!a || typeof a.holds !== "boolean") unanswered.push(id)
    else if (!a.holds) failing.push(id)
  }
  return { admit: unanswered.length === 0 && failing.length === 0, unanswered, failing }
}

/** Tolerant reader: known criteria with a boolean `holds`, anything else dropped. */
export function toKnowledgeFocusAnswers(raw: unknown): KnowledgeFocusAnswers | undefined {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return undefined
  const out: KnowledgeFocusAnswers = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isKnowledgeFocusCriterion(key) || typeof value !== "object" || value === null) continue
    const v = value as Record<string, unknown>
    if (typeof v.holds !== "boolean") continue
    const reason = str(v.reason)
    out[key] = reason ? { holds: v.holds, reason } : { holds: v.holds }
  }
  return Object.keys(out).length ? out : undefined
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

/** Tolerant per-item reader: id + question are required, the rest optional. */
export function toAttentionItem(raw: unknown): AttentionItem | null {
  if (typeof raw !== "object" || raw === null) return null
  const r = raw as Record<string, unknown>
  const id = str(r.id)
  const question = str(r.question)
  if (!id || !question) return null
  const item: AttentionItem = {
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
  // Added in 0.17.0, set only when present so an older item reads back unchanged.
  const addressee = str(r.for)
  if (addressee) item.for = addressee.trim()
  const focus = toKnowledgeFocusAnswers(r.focus)
  if (focus) item.focus = focus
  return item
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
