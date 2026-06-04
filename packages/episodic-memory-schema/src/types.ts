/**
 * Episodic Memory — durable session-to-session memory.
 *
 * The cognitive-science analogue: Tulving (1972) distinguishes episodic memory
 * (memory of experienced events) from semantic memory (facts) and procedural
 * memory (skills). One Miadi session produces one episodic memory record,
 * feedable back into world memory as lineage for the next session.
 *
 * The schema has five layers:
 *   1. episode      — session metadata + charter
 *   2. narrative    — NCP-aligned subtext + storytelling
 *   3. world        — settings, themes, character advancement (this episode's delta)
 *   4. provenance   — sources, consent decisions, authority flags (PROV-DM / OAIS-informed)
 *   5. continuity   — open promises, canonical facts, contradictions
 *
 * Plus follow-up commissions — seeds for the next episode.
 */

import type { NarrativeContribution } from "./narrative.js"

export const SCHEMA_VERSION = "episodic-memory.v1.0" as const
export type SchemaVersion = typeof SCHEMA_VERSION

export interface EpisodicMemory {
  schemaVersion: SchemaVersion
  episode: EpisodeMetadata
  narrative?: NarrativeContribution
  world?: WorldStateDelta
  provenance: ProvenanceRecord
  continuity: ContinuityState
  evaluations?: NarrativeEvaluation[]
  followUpCommissions?: FollowUpCommission[]
}

// ── Episode metadata ────────────────────────────────────────────────────────

export interface EpisodeMetadata {
  sessionId: string
  openedAt: string
  closedAt?: string
  charter: SessionCharter
  parentEpisodeId?: string
  childCommissionIds?: string[]
}

export interface SessionCharter {
  purpose: string
  protocols?: string[]
  audience?: string
  authority?: "draft" | "review" | "final"
}

// ── World state delta ───────────────────────────────────────────────────────

export interface WorldStateDelta {
  settings?: WorldSetting[]
  rulesIntroduced?: string[]
  charactersAdvanced?: CharacterAdvancement[]
  themes?: string[]
}

export interface WorldSetting {
  name: string
  type: "real" | "invented" | "hybrid"
  locked: boolean
  notes?: string
}

export interface CharacterAdvancement {
  name: string
  role: string
  stake?: string
  beatIds?: string[]
}

// ── Provenance (W3C PROV-DM / OAIS-informed) ────────────────────────────────

export interface ProvenanceRecord {
  sources: Source[]
  consentDecisions: ConsentDecision[]
  authorityFlags: AuthorityFlag[]
}

export type SourceAuthority =
  | "open"
  | "restricted"
  | "sacred"
  | "community-controlled"

export interface Source {
  id: string
  title: string
  authority: SourceAuthority
  citation?: string
  usedIn: string[]
  attribution?: string
}

export interface ConsentDecision {
  id: string
  gate: string
  decision: string
  decidedBy: string
  confirmedByHuman: boolean
  at: string
  notes?: string
}

export interface AuthorityFlag {
  id: string
  flag: string
  raisedBy: string
  routedTo: string
  status: "open" | "resolved" | "pause"
}

// ── Continuity state ────────────────────────────────────────────────────────

export interface ContinuityState {
  promises: StoryPromise[]
  facts: StoryFact[]
  contradictions: Contradiction[]
  chapterVersions?: ChapterVersion[]
}

/**
 * HAWK-style versioned audit trail for chapter state.
 * Reference: Cheng et al. (2025), "Versioned State Update", §4.1.5.
 */
export interface ChapterVersion {
  chapterId: string
  version: string
  at: string
  environmentDelta?: string
  characterMemoryDelta?: string
}

export interface StoryPromise {
  id: string
  text: string
  status: "open" | "fulfilled" | "broken"
  beatId?: string
}

export interface StoryFact {
  id: string
  text: string
  source?: string
}

export interface Contradiction {
  id: string
  description: string
  resolved: boolean
  resolution?: string
}

// ── Narrative evaluation (HAWK 10-predicate rubric) ─────────────────────────
//
// Reference: Cheng, Y., Xu, Y., Yu, C., Zhao, Y. (2025).
// "HAWK: A Hierarchical Agent Workflow Framework for Multi-Agent Collaboration."
// arXiv:2507.04067, Figure 3 (Decision Agent), §4.2.
//
// The Decision Agent evaluates candidate plot trajectories against ten
// predicates: five Goal-Eval (coherence, progression, originality, tension,
// resonance) and five Plan-Eval (feasibility, consistency, interactivity,
// suspense, cohesion). Each value is a truth signal in [-1, 1].

export interface NarrativeEvaluation {
  id: string
  evaluatedAt: string
  evaluatedBy: string
  target: EvaluationTarget
  goal?: GoalEvaluation
  plan?: PlanEvaluation
  notes?: string
}

export interface EvaluationTarget {
  type: "beat" | "chapter" | "outline" | "draft" | "bible"
  id: string
}

/** HAWK Decision Agent predicates p1–p5. Each value ∈ [-1, 1]. */
export interface GoalEvaluation {
  coherence?: number
  progression?: number
  originality?: number
  tension?: number
  resonance?: number
}

/** HAWK Decision Agent predicates p6–p10. Each value ∈ [-1, 1]. */
export interface PlanEvaluation {
  feasibility?: number
  consistency?: number
  interactivity?: number
  suspense?: number
  cohesion?: number
}

// ── Follow-up commissions ───────────────────────────────────────────────────

export interface FollowUpCommission {
  id: string
  description: string
  rationale?: string
  proposedBy?: string
}
