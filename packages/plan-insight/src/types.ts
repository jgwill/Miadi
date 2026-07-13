import type { EpisodicMemory } from "@miadi/episodic-memory-schema"
import type {
  PlanPerspectiveRecord,
  PlanProvenance,
  PlanReviewEventEnvelope,
  PlanReviewSource,
  PlanReviewValidation,
} from "@miadi/hooks-core"

export type PlanInsightProvenance = PlanProvenance & {
  source_session_id: string
  trace_id: string
  plan_pane_id: string
  plan_path: string
}

export interface PlanInsightInput {
  episodeKey: string
  planContent: string
  planFilename: string
  source: PlanReviewSource
  provenance: PlanInsightProvenance
  /** Caller-supplied timestamp; the package does not invent execution time. */
  capturedAt: string
}

export type PlanInsightArtifactIds = {
  perspective: string
  chart: string
  trace: string
  memory: string
}

export interface PreparedPlanInsight {
  runId: string
  idempotencyKey: string
  artifactIds: PlanInsightArtifactIds
  provenance: PlanInsightProvenance
}

export type PlanInsightCapabilityName = "perspective" | "chart" | "trace" | "memory"

export interface CapabilityOutput<T> {
  value: T
  /** Real provider/service reference, when one exists. */
  externalId?: string
  provenance?: Record<string, unknown>
}

export interface PerspectiveCapabilityOutput<T> extends CapabilityOutput<T> {
  record: PlanPerspectiveRecord
}

export interface PlanInsightArtifact<T> extends CapabilityOutput<T> {
  id: string
  kind: PlanInsightCapabilityName
}

export interface PlanInsightBaseContext {
  input: PlanInsightInput
  prepared: PreparedPlanInsight
}

export type PerspectiveCapability<T> = (
  context: PlanInsightBaseContext,
) => Promise<PerspectiveCapabilityOutput<T>>

export type ChartCapability<P, C> = (
  context: PlanInsightBaseContext & { perspective: PlanInsightArtifact<P> },
) => Promise<CapabilityOutput<C>>

export type TraceCapability<P, C, T> = (
  context: PlanInsightBaseContext & {
    perspective: PlanInsightArtifact<P>
    chart: PlanInsightArtifact<C>
  },
) => Promise<CapabilityOutput<T>>

export type MemoryCapability<P, C, T> = (
  context: PlanInsightBaseContext & {
    perspective: PlanInsightArtifact<P>
    chart: PlanInsightArtifact<C>
    trace: PlanInsightArtifact<T>
  },
) => Promise<CapabilityOutput<EpisodicMemory>>

export interface PlanInsightCapabilities<P = unknown, C = unknown, T = unknown> {
  perspective: PerspectiveCapability<P>
  chart: ChartCapability<P, C>
  trace: TraceCapability<P, C, T>
  memory: MemoryCapability<P, C, T>
}

export interface DiscoverPlanInsightPerspectivesOptions {
  episodeKey: string
  source: PlanReviewSource
  planPaneId?: string
}

export interface DiscoveredPlanInsightPerspective {
  record: PlanPerspectiveRecord
  event: PlanReviewEventEnvelope
  validation: PlanReviewValidation
  idempotencyKey: string
}

export interface PlanInsightResult<P = unknown, C = unknown, T = unknown> {
  runId: string
  idempotencyKey: string
  provenance: PlanInsightProvenance
  perspective: PlanInsightArtifact<P>
  chart: PlanInsightArtifact<C>
  trace: PlanInsightArtifact<T>
  memory: PlanInsightArtifact<EpisodicMemory>
  perspectiveReadyEvent: PlanReviewEventEnvelope
  perspectiveReadyIdempotencyKey: string
}
