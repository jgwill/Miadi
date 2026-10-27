/**
 * Prompt labels: what a label on a prompt version means to the factory.
 *
 * A provider labels prompt versions (`production`, `latest`, or any name a
 * person gives). The factory gives meaning to its own labels and leaves the
 * provider's alone. The first is `creative-ready`, decided as E2 of the
 * factory's next-step plan (2026-10-26) on Guillaume's D4 answer: a label that
 * lists the ceremony prompts "influencing my Author's desk, this is
 * interesting … do it??". It is set on a version when a person sets it, or when
 * the seat's reading (J4) finds the prompt ready; a label is reversible.
 *
 * A prompt reference carries its labels in one of three shapes, and
 * `promptLabelsOf` reads all three:
 *   - `labels`            a provider's PromptSummary, a ResourceSummary, a MissionView's prompt
 *   - `labels_at_prepare` a miadi-run MissionRecord's prompt (the labels when it was pinned)
 *   - `label`             an episode's tracing entry (the label it was chosen by)
 *
 * Ref: jgwill/Miadi#868.
 */

import type { Label } from "./vocabulary.js"

/** The label that marks a prompt version ready to steer the Author's Desk. */
export const CREATIVE_READY = "creative-ready"

/** The labels the factory gives meaning to. Any other label passes through unread. */
export const FACTORY_PROMPT_LABELS = [CREATIVE_READY] as const
export type FactoryPromptLabel = (typeof FACTORY_PROMPT_LABELS)[number]

/** English and French terms (the French is the coordinator's choice, open to correction). */
export const FACTORY_PROMPT_LABEL_TERMS: Record<FactoryPromptLabel, Label> = {
  "creative-ready": { en: "ready for the Author's Desk", fr: "prête pour le bureau de l'auteur" },
}

export const isFactoryPromptLabel = (value: unknown): value is FactoryPromptLabel =>
  typeof value === "string" && (FACTORY_PROMPT_LABELS as readonly string[]).includes(value)

/** Any of the three shapes a prompt reference carries its labels in. */
export interface PromptLabelCarrier {
  labels?: readonly unknown[] | null
  labels_at_prepare?: readonly unknown[] | null
  label?: unknown
}

/**
 * Every label a prompt reference carries, trimmed, each once, in the order
 * given (`labels`, then `labels_at_prepare`, then `label`). Anything that is
 * not a reference yields [].
 */
export function promptLabelsOf(ref: unknown): string[] {
  if (typeof ref !== "object" || ref === null) return []
  const r = ref as PromptLabelCarrier
  const out: string[] = []
  const add = (value: unknown) => {
    if (typeof value !== "string") return
    const label = value.trim()
    if (label && !out.includes(label)) out.push(label)
  }
  for (const list of [r.labels, r.labels_at_prepare]) if (Array.isArray(list)) list.forEach(add)
  add(r.label)
  return out
}

/** The factory's own labels among those a reference carries. */
export function factoryLabelsOf(ref: unknown): FactoryPromptLabel[] {
  return promptLabelsOf(ref).filter(isFactoryPromptLabel)
}

/** True when the reference carries `creative-ready`. */
export function isCreativeReady(ref: unknown): boolean {
  return promptLabelsOf(ref).includes(CREATIVE_READY)
}
