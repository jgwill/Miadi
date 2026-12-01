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

export const CAPABILITIES = ["tracing", "prompt-management", "dataset-management", "evaluation", "usage-accounting"] as const
export type Capability = (typeof CAPABILITIES)[number]

export const CAPABILITY_LABELS: Record<Capability, Label> = {
  tracing: { en: "tracing", fr: "traçage" },
  "prompt-management": { en: "prompt management", fr: "gestion des consignes" },
  "dataset-management": { en: "dataset management", fr: "gestion des jeux de données" },
  evaluation: { en: "evaluation", fr: "évaluation" },
  "usage-accounting": { en: "usage accounting", fr: "comptabilité d'usage" },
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
  // A decision instance (jgwill/Miadi#1147). It is kept in a ledger on a host; the provider holds its trace once sent.
  decision: { concept: { en: "decision instance", fr: "instance de décision" }, class: "record", capability: "tracing" },
}

// ── decision: a decision a model made, and what is said about it (jgwill/Miadi#1147) ──
//
// The words are rispec 85's (DMDF 0.3, "The decision instance" and "Reviewing a decision").
// Where each sits on the class and capability axes, and the French labels, are this package's
// reading, open to correction like the terms marked † in the vocabulary.

export const DECISION_CONCEPTS = ["instance", "definition-pin", "route", "ruling", "review"] as const
export type DecisionConcept = (typeof DECISION_CONCEPTS)[number]

export const DECISION_CONCEPT_AXES: Record<DecisionConcept, ResourceConcept> = {
  // one decision actually made: the lines of a ledger that name one run
  instance: { concept: { en: "decision instance", fr: "instance de décision" }, class: "record", capability: "tracing" },
  // the name, version and sha256 of the model's document the instance ran on
  "definition-pin": { concept: { en: "definition pin", fr: "définition épinglée" }, class: "instrument", capability: "tracing" },
  // the table's outcome, its route, the rule and the categories that routed it
  route: { concept: { en: "route", fr: "voie" }, class: "record", capability: "tracing" },
  // a person's or a seat's decision on a run, kept as a line of its own
  ruling: { concept: { en: "ruling", fr: "décision rendue" }, class: "assessment", capability: "evaluation" },
  // upheld, superseded or reversed, as a new line: the ruling it reviews is unchanged
  review: { concept: { en: "review", fr: "révision" }, class: "assessment", capability: "evaluation" },
}

/** The parts an instance holds, in rispec 85's order. */
export const DECISION_PARTS = ["definition", "inputs", "scorer", "answers", "route", "ruling", "outcome", "reviews"] as const
export type DecisionPart = (typeof DECISION_PARTS)[number]

export const DECISION_PART_LABELS: Record<DecisionPart, Label> = {
  definition: { en: "definition", fr: "définition" },
  inputs: { en: "inputs", fr: "entrées" },
  scorer: { en: "scorer", fr: "évaluateur" },
  answers: { en: "answers", fr: "réponses" },
  route: { en: "route", fr: "voie" },
  ruling: { en: "ruling", fr: "décision rendue" },
  outcome: { en: "outcome", fr: "suite donnée" },
  reviews: { en: "reviews", fr: "révisions" },
}

/** A review's outcome. `upheld` counts as agreeing and `reversed` as not; `superseded` is not counted. */
export const REVIEW_OUTCOMES = ["upheld", "superseded", "reversed"] as const
export type ReviewOutcome = (typeof REVIEW_OUTCOMES)[number]

export const REVIEW_OUTCOME_LABELS: Record<ReviewOutcome, Label> = {
  upheld: { en: "upheld", fr: "maintenue" },
  superseded: { en: "superseded", fr: "remplacée" },
  reversed: { en: "reversed", fr: "infirmée" },
}

const includes = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === "string" && (list as readonly string[]).includes(value)

export const isDomain = (value: unknown): value is Domain => includes(DOMAINS, value)
export const isClass = (value: unknown): value is Class => includes(CLASSES, value)
export const isCapability = (value: unknown): value is Capability => includes(CAPABILITIES, value)
export const isCircle = (value: unknown): value is Circle => includes(CIRCLES, value)
export const isStatus = (value: unknown): value is Status => includes(STATUSES, value)
export const isSource = (value: unknown): value is Source => includes(SOURCES, value)
export const isDecisionConcept = (value: unknown): value is DecisionConcept => includes(DECISION_CONCEPTS, value)
export const isDecisionPart = (value: unknown): value is DecisionPart => includes(DECISION_PARTS, value)
export const isReviewOutcome = (value: unknown): value is ReviewOutcome => includes(REVIEW_OUTCOMES, value)
