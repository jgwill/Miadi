/**
 * Shared envelope and identity types for Miadi-A2A v2.
 *
 * Every message crossing one of the 16 HAWK-derived interfaces wraps its
 * payload in an `Envelope<P>`. Tracing, idempotency, and layer attribution
 * are envelope concerns, never payload concerns — payloads describe domain
 * intent, envelopes describe routing & provenance.
 */

export type Layer = "user" | "workflow" | "operator" | "agent" | "resource"

export type ModuleId =
  // User layer
  | "task.parser"
  // Workflow layer
  | "workflow.engine"
  | "workflow.optimizer"
  | "workflow.planner"
  | "workflow.monitor"
  // Operator layer
  | "operator.environment"
  | "operator.memory"
  | "operator.task-management"
  | "operator.task-optimizer"
  | "operator.reasoning"
  | "operator.security"
  // Agent layer
  | "agent.specification"
  | "agent.publication"
  | "agent.registration"
  | "agent.discovery"
  // Resource layer
  | "resource.data"
  | "resource.models"
  | "resource.devices"
  | "resource.tools"

export interface AgentId {
  id: string
  runtime?: string
  version?: string
}

export interface Envelope<P> {
  /** ULID or UUIDv7; monotonic preferred. */
  messageId: string
  /** Causal trace id linking related messages across layers. */
  traceId: string
  /** ISO 8601 timestamp at envelope creation. */
  createdAt: string
  /** Source module identifier. */
  from: ModuleId
  /** Destination module identifier. */
  to: ModuleId
  /** Logical layer of the sender — redundant with `from` but useful for routing. */
  sourceLayer: Layer
  /** Logical layer of the recipient. */
  targetLayer: Layer
  /** Optional reply-to messageId for request/response correlation. */
  inReplyTo?: string
  /** Optional session this message belongs to. */
  sessionId?: string
  /** Optional idempotency key — set when the producer wants exactly-once semantics. */
  idempotencyKey?: string
  /** The payload itself. */
  payload: P
}

export interface Result<T, E = ErrorInfo> {
  ok: boolean
  value?: T
  error?: E
}

export interface ErrorInfo {
  code: string
  message: string
  retryable: boolean
  details?: Record<string, unknown>
}
