/**
 * Plan-Insight types — Mighty Eagle pattern (issue #354)
 *
 * Preserves full metadata for future miadi-chronicle / voice-episodes
 * pre-production: source agent, session id, plan filename/path, job id,
 * idempotency key, generated perspective, STC reference, trace status,
 * and failure trace.
 */

// ─── POST payload ────────────────────────────────────────────────────────────

export interface PlanInsightPayload {
  /** Inline plan markdown (already in memory at hook save time) */
  plan_content: string
  /** Absolute path to the saved plan file */
  plan_path: string
  /** Basename without extension — used for Langfuse trace naming & idempotency */
  plan_filename: string
  /** UUID of the Claude / Codex / Gemini session */
  session_id: string
  /** Absolute path to the session's data folder */
  session_folder: string
  /** Originating agent: "claude" | "codex" | "gemini" */
  source_agent: string
}

// ─── Job state (stored in Redis) ─────────────────────────────────────────────

export type JobStatus = "queued" | "processing" | "completed" | "failed"

export interface PlanInsightJob {
  job_id: string
  idempotency_key: string
  status: JobStatus
  payload: PlanInsightPayload
  created_at: string
  updated_at: string
  /** Set once processing completes */
  result?: PlanInsightResult
  /** Set on error */
  error?: string
}

// ─── Validation ──────────────────────────────────────────────────────────────

export type ValidationVerdict = "pass" | "rework"

export interface ValidationResult {
  verdict: ValidationVerdict
  confidence: number // 0.0–1.0
  checked_dimensions: string[]
  warnings: string[]
}

// ─── Result (returned by GET and embedded in job) ────────────────────────────

export interface MiettePerspective {
  /** Mia's structured architectural summary */
  mia_summary: string
  /** Miette's narrative echo */
  miette_narrative: string
  /** Full markdown to write as miette_perspective.md */
  full_content: string
}

export interface PlanInsightResult {
  job_id: string
  idempotency_key: string
  session_id: string
  plan_filename: string
  plan_path: string
  source_agent: string
  /** Miette perspective — hook writes this back to disk */
  miette_perspective: MiettePerspective
  /** STC chart reference if created */
  stc_reference?: {
    chart_path?: string
    action_id?: string
    status: "created" | "skipped" | "failed"
    error?: string
  }
  /** Langfuse trace reference */
  trace_reference?: {
    trace_name?: string
    status: "logged" | "skipped" | "failed"
    error?: string
  }
  /** Optional quality-gate result from validatePerspective */
  validation?: ValidationResult
  completed_at: string
  /** Session context lines read (for chronicle metadata) */
  session_context_lines?: number
}
