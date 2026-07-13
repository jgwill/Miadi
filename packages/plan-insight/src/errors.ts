export type PlanInsightErrorCode =
  | "request.invalid"
  | "capability.missing"
  | "capability.failed"
  | "contract.invalid"

export type PlanInsightStage =
  | "request"
  | "perspective"
  | "chart"
  | "trace"
  | "memory"
  | "contract"

export class PlanInsightError extends Error {
  readonly code: PlanInsightErrorCode
  readonly stage: PlanInsightStage
  readonly details?: Record<string, unknown>

  constructor(
    code: PlanInsightErrorCode,
    stage: PlanInsightStage,
    message: string,
    options: { cause?: unknown; details?: Record<string, unknown> } = {},
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause })
    this.name = "PlanInsightError"
    this.code = code
    this.stage = stage
    this.details = options.details
  }
}
