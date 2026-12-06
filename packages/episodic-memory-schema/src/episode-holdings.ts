/**
 * What an episode HOLDS, every kind in one list.
 *
 * Each kind is typed in its own module (a review in `episode-review.ts`, a
 * prototype in `episode-prototype.ts`, a story in `episode-story.ts`, …). This list names them together so a
 * host that offers, gates or counts what an episode holds covers every kind,
 * and a kind added here reaches all of them: Miadi gives one permission per
 * kind, and one for all of them, from it (jgwill/Miadi#830).
 *
 * The `tracing:` list holds two kinds. A prompt is held to be reused and
 * versioned; every other tracing resource (a trace, a session, a dataset, a
 * score config) is the record of a run. `tracingHoldingKind` says which.
 */

import type { TracingResource } from "./episode-tracing.js"

export const EPISODE_HOLDING_KINDS = [
  "review",
  "prototype",
  "story",
  "prompt",
  "trace",
  "foundation",
  "notebook",
  "rispec",
  "capability",
  "pde",
  "lineage",
  "inquiry",
  "media",
] as const
export type EpisodeHoldingKind = (typeof EPISODE_HOLDING_KINDS)[number]

export interface EpisodeHolding {
  kind: EpisodeHoldingKind
  /** A plural noun for a heading or a menu. */
  label: string
}

export const EPISODE_HOLDINGS: readonly EpisodeHolding[] = [
  { kind: "review", label: "Reviews" },
  { kind: "prototype", label: "Prototypes" },
  { kind: "story", label: "Stories" },
  { kind: "prompt", label: "Prompts" },
  { kind: "trace", label: "Traces" },
  { kind: "foundation", label: "Foundations" },
  { kind: "notebook", label: "Notebooks" },
  { kind: "rispec", label: "Specifications" },
  { kind: "capability", label: "Capabilities" },
  { kind: "pde", label: "Decompositions" },
  { kind: "lineage", label: "Lineage" },
  { kind: "inquiry", label: "Inquiries" },
  { kind: "media", label: "Images and the cover" },
]

export function isEpisodeHoldingKind(value: unknown): value is EpisodeHoldingKind {
  return typeof value === "string" && (EPISODE_HOLDING_KINDS as readonly string[]).includes(value)
}

/** The kind a tracing resource is held as: `prompt` for a prompt, `trace` for every other resource. */
export function tracingHoldingKind(resource: TracingResource): "prompt" | "trace" {
  return resource === "prompt" ? "prompt" : "trace"
}
