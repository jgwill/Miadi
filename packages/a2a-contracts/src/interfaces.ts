/**
 * The 16 standardized HAWK interfaces (Cheng et al. 2025, §3.2) expressed as
 * Miadi-A2A v2 contract types.
 *
 * Each interface I_n is a pair of TypeScript types: an inbound payload that
 * carries the request and an outbound payload that carries the result. Both
 * are always wrapped in `Envelope<P>` (see `envelope.ts`).
 *
 * Reference:
 *   Cheng, Y., Xu, Y., Yu, C., Zhao, Y. (2025).
 *   "HAWK: A Hierarchical Agent Workflow Framework for Multi-Agent Collaboration."
 *   arXiv:2507.04067. Section 3.2, Figure 1.
 */

import type { AgentId, ModuleId, Result } from "./envelope.js"

// ── I1 — TaskParser → WorkflowEngine ────────────────────────────────────────

export interface I1_ParsedTaskSubmission {
  taskId: string
  rawBrief: string
  intent: string
  constraints: Record<string, string | number | boolean>
  unknowns: string[]
  metaInstructions: string[]
  audience?: string
}

export interface I1_TaskAccepted {
  taskId: string
  acceptedAt: string
  workflowId: string
}

// ── I2 — WorkflowOptimizer ⇌ WorkflowEngine ─────────────────────────────────

export interface I2_OptimizerObservation {
  workflowId: string
  observedAt: string
  signals: {
    avgStageLatencyMs?: number
    failureRate?: number
    rubricGoalMean?: number
    rubricPlanMean?: number
    pendingStages?: number
  }
}

export interface I2_OptimizerAdjustment {
  workflowId: string
  adjustments: Array<
    | { type: "reorder"; stageIds: string[] }
    | { type: "swap-model"; moduleId: ModuleId; modelId: string; reason: string }
    | { type: "parallelize"; stageIds: string[] }
    | { type: "pause"; reason: string }
  >
}

// ── I3 — WorkflowEngine → WorkflowPlanner ───────────────────────────────────

export interface I3_PlanRequest {
  workflowId: string
  longTermGoal: string
  endingCondition: string
  currentState: Record<string, unknown>
}

export interface I3_PlanResponse {
  workflowId: string
  plan: Array<{
    stageId: string
    label: string
    owner: ModuleId
    dependencies: string[]
    shortTermGoal: string
  }>
  estimatedDurationMs?: number
}

// ── I4 — WorkflowEngine → WorkflowMonitor ───────────────────────────────────

export interface I4_TelemetryEvent {
  workflowId: string
  stageId: string
  at: string
  kind:
    | "stage.started"
    | "stage.completed"
    | "stage.failed"
    | "hallucination.detected"
    | "rule.violation.detected"
    | "human.escalation.required"
  detail?: Record<string, unknown>
}

export interface I4_TelemetryAck {
  workflowId: string
  receivedAt: string
}

// ── I5–I10 — WorkflowEngine → Operator modules ──────────────────────────────

export interface I5_EnvironmentRequest  { workflowId: string; stageId: string; op: "load" | "snapshot" | "diff"; key: string }
export interface I5_EnvironmentResponse { workflowId: string; key: string; value: Record<string, unknown> }

export interface I6_MemoryRequest  { workflowId: string; stageId: string; op: "read" | "write" | "append"; key: string; value?: unknown }
export interface I6_MemoryResponse { workflowId: string; key: string; value?: unknown }

export interface I7_TaskMgmtRequest  { workflowId: string; stageId: string; op: "dispatch" | "cancel" | "status"; assignTo?: AgentId }
export interface I7_TaskMgmtResponse { workflowId: string; stageId: string; status: "queued" | "running" | "completed" | "failed" }

export interface I8_TaskOptimizerRequest  { workflowId: string; stageId: string; candidate: Record<string, unknown> }
export interface I8_TaskOptimizerResponse { workflowId: string; stageId: string; selected: Record<string, unknown>; score: number }

export interface I9_ReasoningRequest  { workflowId: string; stageId: string; prompt: string; modelHint?: string }
export interface I9_ReasoningResponse { workflowId: string; stageId: string; output: string; modelUsed: string; tokens?: { input: number; output: number } }

export interface I10_SecurityRequest  { workflowId: string; stageId: string; subject: AgentId; resource: string; action: string }
export interface I10_SecurityResponse { workflowId: string; stageId: string; allow: boolean; reason?: string }

// ── I11–I14 — TaskManagement → Agent lifecycle ──────────────────────────────

export interface I11_AgentSpecification {
  agentId: AgentId
  mandate: string
  inputs: string[]
  outputs: string[]
  respects: string[]
}

export interface I12_AgentPublication {
  agentId: AgentId
  endpoint: string
  publishedAt: string
}

export interface I13_AgentRegistration {
  agentId: AgentId
  registry: string
  capabilities: string[]
}

export interface I14_AgentDiscoveryQuery    { capability: string; limit?: number }
export interface I14_AgentDiscoveryResponse { matches: AgentId[] }

// ── I15 — Operator Layer → Resource Layer ───────────────────────────────────

export interface I15_ResourceAccess {
  workflowId: string
  stageId: string
  kind: "data" | "model" | "device" | "tool"
  uri: string
  op: "read" | "write" | "invoke"
  payload?: unknown
}

export interface I15_ResourceAccessResult {
  workflowId: string
  stageId: string
  result: Result<unknown>
  loggedAt: string
}

// ── I16 — Agent Layer → Resource Layer ──────────────────────────────────────

export interface I16_AgentResourceInvocation {
  agentId: AgentId
  kind: "model" | "tool"
  uri: string
  payload: unknown
}

export interface I16_AgentResourceInvocationResult {
  agentId: AgentId
  result: Result<unknown>
}

// ── Discriminated map of interface ID → payload pair ────────────────────────

export interface InterfacePayloads {
  I1:  { request: I1_ParsedTaskSubmission;          response: I1_TaskAccepted }
  I2:  { request: I2_OptimizerObservation;          response: I2_OptimizerAdjustment }
  I3:  { request: I3_PlanRequest;                    response: I3_PlanResponse }
  I4:  { request: I4_TelemetryEvent;                 response: I4_TelemetryAck }
  I5:  { request: I5_EnvironmentRequest;             response: I5_EnvironmentResponse }
  I6:  { request: I6_MemoryRequest;                  response: I6_MemoryResponse }
  I7:  { request: I7_TaskMgmtRequest;                response: I7_TaskMgmtResponse }
  I8:  { request: I8_TaskOptimizerRequest;           response: I8_TaskOptimizerResponse }
  I9:  { request: I9_ReasoningRequest;               response: I9_ReasoningResponse }
  I10: { request: I10_SecurityRequest;               response: I10_SecurityResponse }
  I11: { request: I11_AgentSpecification;            response: { acknowledged: true } }
  I12: { request: I12_AgentPublication;              response: { acknowledged: true } }
  I13: { request: I13_AgentRegistration;             response: { acknowledged: true } }
  I14: { request: I14_AgentDiscoveryQuery;           response: I14_AgentDiscoveryResponse }
  I15: { request: I15_ResourceAccess;                response: I15_ResourceAccessResult }
  I16: { request: I16_AgentResourceInvocation;       response: I16_AgentResourceInvocationResult }
}

export type InterfaceId = keyof InterfacePayloads
export type RequestOf<I extends InterfaceId>  = InterfacePayloads[I]["request"]
export type ResponseOf<I extends InterfaceId> = InterfacePayloads[I]["response"]
