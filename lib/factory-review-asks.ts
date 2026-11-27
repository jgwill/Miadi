/**
 * What a person asks for from a review's page, as the connector tool that records it. Managing a review goes through
 * the connector and never around it: each ask is the same tool a ChatGPT conversation calls, so it records the same
 * request with the person's name and waits for the same decision. Deleting a review is not offered.
 *
 * Pure, so it runs under `node --test`. The call itself is `lib/connector-tool.ts`. Ref: jgwill/Miadi#961.
 */

import { createHash } from "node:crypto"
import type { ReviewAsk } from "./factory-reviews-view"

export const ASKS: readonly ReviewAsk[] = ["new_version", "import_markdown", "transcript", "deep_diver", "link_episode"]

export interface AskInput {
  action?: unknown
  version?: unknown
  markdown?: unknown
  episode?: unknown
  relation?: unknown
  intention?: unknown
}

export interface AskedReview {
  id: string
  video_url: string | null
  latest_version: number
}

export type AskPlan = { ok: true; action: ReviewAsk; tool: string; args: Record<string, unknown> } | { ok: false; message: string }

export const MAX_MARKDOWN = 400_000
const EPISODE = /^(?:miadi-chronicle:(?:\/\/)?)?0*(\d{1,5})\/?$/i
const EPISODE_FOLDER = /^\d{4}-\d{2}-\d{2}-episode-\d+[\w-]*$/i

const text = (v: unknown, max: number): string | undefined => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined)

/** An episode as written: its number, its address or its folder. */
export function episodeNamed(value: unknown): string | undefined {
  const s = typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : ""
  const m = EPISODE.exec(s)
  if (m) return m[1]
  return EPISODE_FOLDER.test(s) ? s : undefined
}

export function planAsk(review: AskedReview, input: AskInput): AskPlan {
  const action = ASKS.find((a) => a === input.action)
  if (!action) return { ok: false, message: `action is one of ${ASKS.join(", ")}.` }
  const intention = text(input.intention, 2000)
  const why = intention ? { intention } : {}
  const version = Number(input.version)
  const versioned = Number.isInteger(version) && version >= 1 && version <= review.latest_version

  if (action === "transcript") return { ok: true, action, tool: "ensure_review_transcript", args: { review: review.id, ...why } }

  if (action === "new_version") {
    // Asking twice while one waits returns the first request. Once it is decided, the same key makes a new one.
    return { ok: true, action, tool: "request_review_operation", args: { operation: "new_version", review_id: review.id, idempotency_key: `factory-reviews:${review.id}:new_version`, ...why } }
  }

  if (action === "import_markdown") {
    const markdown = typeof input.markdown === "string" ? input.markdown : ""
    if (!markdown.trim()) return { ok: false, message: "Write or paste the version first." }
    if (markdown.length > MAX_MARKDOWN) return { ok: false, message: `A version holds at most ${MAX_MARKDOWN.toLocaleString("en-US")} characters.` }
    if (!review.video_url) return { ok: false, message: "This review names no video, so the connector cannot import a version of it." }
    const digest = createHash("sha256").update(markdown, "utf8").digest("hex").slice(0, 20)
    return { ok: true, action, tool: "request_review_operation", args: { operation: "import_markdown", review_id: review.id, video: review.video_url, markdown, idempotency_key: `factory-reviews:${review.id}:import:${digest}`, ...why } }
  }

  if (!versioned) return { ok: false, message: review.latest_version ? `Choose a version from 1 to ${review.latest_version}.` : "This review holds no version yet." }

  if (action === "deep_diver") {
    const episode = input.episode === undefined || input.episode === "" ? undefined : episodeNamed(input.episode)
    if (input.episode !== undefined && input.episode !== "" && !episode) return { ok: false, message: "Name the episode by its number or its miadi-chronicle:// address." }
    // The connector's own key is the review and the version, so it would hand back a waiting request that names no
    // episode, or another one. Naming an episode makes its own key; naming none keeps the connector's.
    const key = episode ? { idempotency_key: `${review.id}:v${version}:ep${episode}` } : {}
    return { ok: true, action, tool: "request_deep_diver", args: { review_id: review.id, version, ...(episode ? { episode } : {}), ...key, ...why } }
  }

  const episode = episodeNamed(input.episode)
  if (!episode) return { ok: false, message: "Name the episode by its number or its miadi-chronicle:// address." }
  const relation = text(input.relation, 80)
  // Likewise for how the episode holds it, which the connector's key does not count.
  const key = relation ? { idempotency_key: `${review.id}:v${version}:${episode}:${relation}`.slice(0, 200) } : {}
  return { ok: true, action, tool: "link_review_to_episode", args: { review_id: review.id, version, episode, ...(relation ? { relation } : {}), ...key, ...why } }
}
