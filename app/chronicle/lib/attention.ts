/**
 * Chronicle ATTENTION adapter for the web surface.
 *
 * The read model and answer transaction live in @miadi/inquiry-weave so the
 * app, MCP, and passages CLI cannot drift. This file supplies only the app's
 * configured Chronicle root and preserves the UI-facing names.
 *
 * Ref: jgwill/Miadi#631
 */

import {
  ATTENTION_FILE,
  ATTENTION_RECEIPT_FILE,
  listChronicleAttention,
  readEpisodeAttention as readAttention,
  type AttentionRegistration,
  type ChronicleAttentionItem,
  type EpisodeAttention,
} from "@miadi/inquiry-weave"
import { chronicleRoot } from "./getManifest"

export { ATTENTION_FILE, ATTENTION_RECEIPT_FILE }
export type { AttentionRegistration, EpisodeAttention }
export type AttentionItem = ChronicleAttentionItem

export interface OpenAttention extends ChronicleAttentionItem {
  state: "open"
}

/** Read one episode beside its room, including the cited context for dialogue. */
export async function readEpisodeAttention(episode: string): Promise<EpisodeAttention | null> {
  return readAttention(chronicleRoot(), episode, { includeContext: true })
}

/** Every open item across the Chronicle, newest-asked first. */
export async function listOpenAttention(): Promise<OpenAttention[]> {
  const items = await listChronicleAttention(chronicleRoot(), { state: "open" })
  return items.filter((item): item is OpenAttention => item.state === "open")
}
