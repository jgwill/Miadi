/**
 * Chronicle ATTENTION in the terminal, as the web room has it (jgwill/Miadi#706).
 *
 * The room shows attention twice: a chronicle-wide board of every open item,
 * newest-asked first, filtered by the same search box as the episodes
 * (`app/chronicle/components/ChronicleAttention.tsx`), and each episode's own
 * panel with Open and History and the cited context of each question
 * (`EpisodeAttention.tsx`). Both are hosts of `@miadi/attention-core`, whose
 * plain functions decide which list shows, what each heading says and whether
 * an answer may be recorded. This module is the terminal's host of the same
 * core: it reads through `@miadi/inquiry-weave` exactly as the app does, and
 * answers through the app's `POST /api/chronicle/attention`.
 */

import {
  DEFAULT_ANSWER_MAX_LENGTH,
  headingMeta,
  headingText,
  partitionItems,
  resolveLabels,
  resolveView,
  validateAnswer,
  type AttentionPanelLabels,
  type AttentionView,
} from "@miadi/attention-core"
import {
  listChronicleAttention,
  readEpisodeAttention,
  type ChronicleAttentionItem,
} from "@miadi/inquiry-weave"

export type { AttentionView }
export type BoardItem = ChronicleAttentionItem

/** The board's words, as the web room's board says them. */
export const BOARD_LABELS = resolveLabels({
  title: "Needs your attention",
  completeTitle: "Nothing waits on you",
  openSuffix: "newest first — answer one here, or open its room",
  completeSuffix: "decisions recorded across the chronicle",
})

/** One episode's panel keeps the core's own words. */
export const ROOM_LABELS = resolveLabels()

export function readOnlyLabel(tokenEnv: string): string {
  return `View only — answering needs the Miadi app and ${tokenEnv} or MIADI_PERSON_TOKEN (or --env <file>).`
}

/** Every open item across the chronicle, newest-asked first: what the board lists. */
export async function loadBoard(root: string): Promise<BoardItem[]> {
  // A chronicle read from the app (its root is the app's address): no attention file is on this host.
  if (/^https?:\/\//i.test(root)) return []
  const items = await listChronicleAttention(root, { state: "open" })
  return items.filter((item) => item.state === "open")
}

export interface EpisodePanel {
  episode: string
  items: BoardItem[]
  parseError?: string
}

/** One episode's items with the cited context of each, as the room reads them. */
export async function loadEpisodePanel(root: string, episode: string): Promise<EpisodePanel> {
  if (/^https?:\/\//i.test(root)) return { episode, items: [], parseError: "Attention is kept on the app's host: o opens the episode's room, which shows it." }
  const attention = await readEpisodeAttention(root, episode, { includeContext: true })
  return { episode, items: attention?.items ?? [], parseError: attention?.parseError }
}

/** The board answers the episode search box: question, episode and what it unlocks. */
export function filterBoard(items: readonly BoardItem[], query: string): BoardItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return [...items]
  return items.filter((item) => {
    const haystack = [item.question, item.episode, item.unlocks, item.id].filter(Boolean).join(" ").toLowerCase()
    return words.every((word) => haystack.includes(word))
  })
}

/** The list a panel shows, and its heading, decided by the core. */
export function panelView(
  items: readonly BoardItem[],
  selected: AttentionView,
  labels: Required<AttentionPanelLabels>,
  parseError?: string,
): { view: AttentionView; shown: BoardItem[]; heading: string; meta: string } {
  const { open, answered } = partitionItems(items)
  const view = resolveView(selected, open.length, answered.length)
  return {
    view,
    shown: view === "history" ? answered : view === "open" ? open : [],
    heading: headingText(open.length > 0, labels),
    meta: headingMeta({ parseError, openCount: open.length, answeredCount: answered.length, labels }),
  }
}

/** Check an answer the way every host checks it, before anything is sent. */
export function checkAnswer(draft: string, maxLength = DEFAULT_ANSWER_MAX_LENGTH) {
  return validateAnswer(draft, ROOM_LABELS, maxLength)
}

/** What the room says once an answer is recorded: the wheel is reported, never assumed. */
export function answeredMessage(result: { synchronized?: boolean } | undefined): { tone: "ok" | "warn"; message: string } {
  return result?.synchronized === true
    ? { tone: "ok", message: "Answer recorded in the episode and verified on the wheel." }
    : { tone: "warn", message: "Answer recorded in the episode; the wheel projection is pending." }
}
