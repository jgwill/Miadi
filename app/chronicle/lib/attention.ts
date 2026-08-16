/**
 * The chronicle ATTENTION store, read for rendering — where agents record
 * WHAT NEEDS A HUMAN, and the only place the human has to look (William's
 * word, 2026-08-15, ep332: no terminals, no raw markdown — this page).
 *
 * The CONTRACT lives in @miadi/episodic-memory-schema (`attention.ts`) — one
 * owner for every surface (this app, the passages verbs, inquiry-weave's
 * wheel projection, forgewright). This module is only the fs shell: reading
 * a vessel's `attention.json`, walking the chronicle for open items, and
 * reading the `.mw-attention.json` receipt so an item whose wheel projection
 * is missing, pending, or stale wears an honest badge ON the surface the
 * human reads — the two surfaces (this app reads files; forgewright reads
 * the wheel) disagree exactly when that badge shows.
 */

import fs from "node:fs/promises"
import path from "node:path"
import {
  ATTENTION_FILE,
  parseAttentionStore,
  type AttentionItem as ContractAttentionItem,
} from "@miadi/episodic-memory-schema"
import { chronicleRoot } from "./getManifest"
import { resolveWithinRoot } from "./episodeRoom"

export { ATTENTION_FILE }
export const ATTENTION_RECEIPT_FILE = ".mw-attention.json"
const MAX_BYTES = 200_000

/** How this item stands on the wheel, per the truthful receipt. */
export type AttentionRegistration = "registered" | "pending" | "unregistered"

export interface AttentionItem extends ContractAttentionItem {
  /** Absent only when the episode carries no receipt at all. */
  registration?: AttentionRegistration
}

export interface EpisodeAttention {
  episode: string
  items: AttentionItem[]
  /** Set when attention.json exists but could not be parsed — shown, not hidden. */
  parseError?: string
}

interface ReceiptShape {
  synced_at?: string
  items?: Record<string, { state?: string; verified?: boolean }>
}

async function readReceipt(
  episode: string,
): Promise<{ receipt: ReceiptShape; mtimeMs: number } | null> {
  const file = resolveWithinRoot(episode, ATTENTION_RECEIPT_FILE)
  if (!file) return null
  try {
    const stat = await fs.stat(file)
    if (!stat.isFile()) return null
    const raw = (await fs.readFile(file)).subarray(0, MAX_BYTES).toString("utf8")
    return { receipt: JSON.parse(raw) as ReceiptShape, mtimeMs: stat.mtimeMs }
  } catch {
    return null
  }
}

/** Read one episode's attention store; null when the file does not exist. */
export async function readEpisodeAttention(episode: string): Promise<EpisodeAttention | null> {
  const file = resolveWithinRoot(episode, ATTENTION_FILE)
  if (!file) return null
  let raw: string
  let fileMtimeMs = 0
  try {
    const stat = await fs.stat(file)
    if (!stat.isFile()) return null
    fileMtimeMs = stat.mtimeMs
    raw = (await fs.readFile(file)).subarray(0, MAX_BYTES).toString("utf8")
  } catch {
    return null
  }
  const parsed = parseAttentionStore(raw)
  if (parsed.parseError) return { episode, items: [], parseError: parsed.parseError }

  const receiptRead = await readReceipt(episode)
  const items: AttentionItem[] = parsed.items.map((item) => {
    if (!receiptRead) return { ...item, registration: "unregistered" }
    const entry = receiptRead.receipt.items?.[item.id]
    if (!entry) return { ...item, registration: "unregistered" }
    if (entry.state !== "registered" || !entry.verified) return { ...item, registration: "pending" }
    // A file written after the last sync means the projection may be stale —
    // the honest word is the weaker one until a sync proves otherwise.
    if (fileMtimeMs > receiptRead.mtimeMs + 2000) return { ...item, registration: "pending" }
    return { ...item, registration: "registered" }
  })
  return { episode, items }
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
