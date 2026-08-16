/**
 * The chronicle ATTENTION store — where agents record WHAT NEEDS A HUMAN,
 * and the only place the human has to look (William's word, 2026-08-15,
 * ep332: no terminals, no raw markdown — the /chronicle page shows it).
 *
 * Contract: `attention.json` at an episode folder's root.
 *
 * ```json
 * {
 *   "attention": 1,
 *   "items": [
 *     {
 *       "id": "d1-consent-render",
 *       "question": "One line: what is asked of the human.",
 *       "unlocks": "What answering it releases.",
 *       "asked": "2026-08-15",
 *       "state": "open",              // "open" | "answered"
 *       "answer": null,               // filled when answered
 *       "answered_at": null,
 *       "depth": ["where the full record lives — paths, owner/repo#n, chart ids"]
 *     }
 *   ]
 * }
 * ```
 *
 * Reading is tolerant by design: a malformed file yields no items rather than
 * a broken room — but the malformation is surfaced (`parseError`), never
 * swallowed, so a silently-ignored store cannot masquerade as an empty one
 * (an empty answer must be distinguishable from a failed look).
 */

import fs from "node:fs/promises"
import path from "node:path"
import { chronicleRoot } from "./getManifest"
import { resolveWithinRoot } from "./episodeRoom"

export const ATTENTION_FILE = "attention.json"
const MAX_BYTES = 200_000

export interface AttentionItem {
  id: string
  question: string
  unlocks?: string
  asked?: string
  state: "open" | "answered"
  answer?: string | null
  answered_at?: string | null
  depth?: string[]
}

export interface EpisodeAttention {
  episode: string
  items: AttentionItem[]
  /** Set when attention.json exists but could not be parsed — shown, not hidden. */
  parseError?: string
}

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v : undefined
}

function toItem(raw: unknown): AttentionItem | null {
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
    depth: Array.isArray(r.depth) ? r.depth.filter((d): d is string => typeof d === "string") : undefined,
  }
}

/** Read one episode's attention store; null when the file does not exist. */
export async function readEpisodeAttention(episode: string): Promise<EpisodeAttention | null> {
  const file = resolveWithinRoot(episode, ATTENTION_FILE)
  if (!file) return null
  let raw: string
  try {
    const stat = await fs.stat(file)
    if (!stat.isFile()) return null
    raw = (await fs.readFile(file)).subarray(0, MAX_BYTES).toString("utf8")
  } catch {
    return null
  }
  try {
    const parsed = JSON.parse(raw) as { items?: unknown[] }
    const items = Array.isArray(parsed.items)
      ? parsed.items.map(toItem).filter((i): i is AttentionItem => i !== null)
      : []
    return { episode, items }
  } catch (e) {
    return {
      episode,
      items: [],
      parseError: e instanceof Error ? e.message : String(e),
    }
  }
}

export interface OpenAttention extends AttentionItem {
  episode: string
}

/**
 * Every OPEN item across the chronicle, newest-asked first — the board the
 * human actually reads. Existence-checked per folder so a 175-episode
 * chronicle costs 175 stats, not 175 reads.
 */
export async function listOpenAttention(): Promise<OpenAttention[]> {
  const root = path.resolve(chronicleRoot())
  let names: string[]
  try {
    names = await fs.readdir(root)
  } catch {
    return []
  }
  const out: OpenAttention[] = []
  await Promise.all(
    names.map(async (name) => {
      try {
        const stat = await fs.stat(path.join(root, name, ATTENTION_FILE))
        if (!stat.isFile()) return
      } catch {
        return
      }
      const att = await readEpisodeAttention(name)
      if (!att) return
      for (const item of att.items) {
        if (item.state === "open") out.push({ ...item, episode: name })
      }
    }),
  )
  out.sort((a, b) => (b.asked ?? "").localeCompare(a.asked ?? ""))
  return out
}
