/**
 * The vocabulary of the LLMOps layer, as types: six axes, each with its own
 * short list of values, and where each resource sits on them.
 *
 * Source: `miadi-foundation:tracing-provider-vocabulary/vocabulary.md`
 * (jgwill/Miadi c9b033ea). The French terms marked † there are the
 * coordinator's choice, open to a French-speaking reader's correction.
 */

import { TRACING_DOMAINS, TRACING_RESOURCES, type TracingDomain, type TracingResource } from "@miadi/tracing"

/** An English and a French label. */
export interface Label {
  en: string
  fr: string
}

// ── domain: in which project, under which keys? ─────────────────────────────

export const DOMAINS = TRACING_DOMAINS
export type Domain = TracingDomain

export const DOMAIN_LABELS: Record<Domain, Label> = {
  creative: { en: "Creative", fr: "Créatif" },
  ceremony: { en: "Ceremonial", fr: "Cérémoniel" },
  eng: { en: "Engineering", fr: "Ingénierie" },
}

// ── class: what kind of thing is it? ────────────────────────────────────────

export const CLASSES = ["record", "instrument", "assessment"] as const
export type Class = (typeof CLASSES)[number]

export const CLASS_LABELS: Record<Class, Label> = {
  record: { en: "record", fr: "enregistrement" },
  instrument: { en: "instrument", fr: "instrument" },
  assessment: { en: "assessment", fr: "évaluation" },
}

// ── capability: which part of LLMOps handles it? ────────────────────────────

export const CAPABILITIES = ["tracing", "prompt-management", "dataset-management", "evaluation", "usage-accounting", "skill-management"] as const
export type Capability = (typeof CAPABILITIES)[number]

export const CAPABILITY_LABELS: Record<Capability, Label> = {
  tracing: { en: "tracing", fr: "traçage" },
  "prompt-management": { en: "prompt management", fr: "gestion des consignes" },
  "dataset-management": { en: "dataset management", fr: "gestion des jeux de données" },
  evaluation: { en: "evaluation", fr: "évaluation" },
  "usage-accounting": { en: "usage accounting", fr: "comptabilité d'usage" },
  "skill-management": { en: "skill management", fr: "gestion des compétences" },
}

// ── circle: who is accountable for it? ──────────────────────────────────────

export const CIRCLES = ["story", "stewardship", "engineering", "evaluation", "continuity"] as const
export type Circle = (typeof CIRCLES)[number]

export const CIRCLE_LABELS: Record<Circle, Label> = {
  story: { en: "Story", fr: "Récit" },
  stewardship: { en: "Stewardship", fr: "Intendance" },
  engineering: { en: "Engineering", fr: "Ingénierie" },
  evaluation: { en: "Evaluation", fr: "Évaluation" },
  continuity: { en: "Continuity", fr: "Continuité" },
}

// ── status: how real is what it says? (jgwill/Miadi#815) ────────────────────

export const STATUSES = ["fact", "hypothesis", "envisioned", "fiction"] as const
export type Status = (typeof STATUSES)[number]

export const STATUS_LABELS: Record<Status, Label> = {
  fact: { en: "fact", fr: "fait constaté" },
  hypothesis: { en: "hypothesis", fr: "hypothèse de travail" },
  envisioned: { en: "envisioned", fr: "envisagé" },
  fiction: { en: "fiction", fr: "fiction" },
}

// ── source: how does the record know it? ────────────────────────────────────

export const SOURCES = ["captured", "given", "reported", "retrieved", "inferred", "assumed"] as const
export type Source = (typeof SOURCES)[number]

export const SOURCE_LABELS: Record<Source, Label> = {
  captured: { en: "captured", fr: "capté" },
  given: { en: "given", fr: "donné" },
  reported: { en: "reported", fr: "rapporté" },
  retrieved: { en: "retrieved", fr: "récupéré" },
  inferred: { en: "inferred", fr: "inféré" },
  assumed: { en: "assumed", fr: "présumé" },
}

// ── resources: what an address names, and where each sits on the axes ──────

export const RESOURCES = TRACING_RESOURCES
export type Resource = TracingResource

export interface ResourceConcept {
  /** The concept's name in the vocabulary: `score-config` is a metric. */
  concept: Label
  class: Class
  capability: Capability
}

export const RESOURCE_CONCEPTS: Record<Resource, ResourceConcept> = {
  trace: { concept: { en: "trace", fr: "trace" }, class: "record", capability: "tracing" },
  session: { concept: { en: "session", fr: "session" }, class: "record", capability: "tracing" },
  prompt: { concept: { en: "prompt", fr: "consigne" }, class: "instrument", capability: "prompt-management" },
  dataset: { concept: { en: "dataset", fr: "jeu de données" }, class: "instrument", capability: "dataset-management" },
  "score-config": { concept: { en: "metric", fr: "métrique" }, class: "instrument", capability: "evaluation" },
}

/**
 * A skill sits on the same axes and is addressed apart from the resources
 * above: `miadi-skill:` is its own canonical form, so the provider of skill
 * management can differ from the provider of tracing.
 */
export const SKILL_CONCEPT = { concept: { en: "skill", fr: "compétence" }, class: "instrument", capability: "skill-management" } as const satisfies ResourceConcept

const includes = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === "string" && (list as readonly string[]).includes(value)

export const isDomain = (value: unknown): value is Domain => includes(DOMAINS, value)
export const isClass = (value: unknown): value is Class => includes(CLASSES, value)
export const isCapability = (value: unknown): value is Capability => includes(CAPABILITIES, value)
export const isCircle = (value: unknown): value is Circle => includes(CIRCLES, value)
export const isStatus = (value: unknown): value is Status => includes(STATUSES, value)
export const isSource = (value: unknown): value is Source => includes(SOURCES, value)
