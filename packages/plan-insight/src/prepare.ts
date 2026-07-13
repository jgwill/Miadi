import { deriveIdempotencyKey } from "@miadi/hooks-core"

import { PlanInsightError } from "./errors"
import type {
  PlanInsightInput,
  PlanInsightProvenance,
  PreparedPlanInsight,
} from "./types"

function requireText(value: string, field: string): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new PlanInsightError(
      "request.invalid",
      "request",
      `${field} must be a non-empty string`,
      { details: { field } },
    )
  }
}

function copyProvenance(provenance: PlanInsightProvenance): PlanInsightProvenance {
  return { ...provenance }
}

export function preparePlanInsight(input: PlanInsightInput): PreparedPlanInsight {
  requireText(input.episodeKey, "episodeKey")
  requireText(input.planContent, "planContent")
  requireText(input.planFilename, "planFilename")
  requireText(input.source?.system, "source.system")
  requireText(input.provenance?.source_session_id, "provenance.source_session_id")
  requireText(input.provenance?.trace_id, "provenance.trace_id")
  requireText(input.provenance?.plan_pane_id, "provenance.plan_pane_id")
  requireText(input.provenance?.plan_path, "provenance.plan_path")
  if (!input.capturedAt || Number.isNaN(Date.parse(input.capturedAt))) {
    throw new PlanInsightError(
      "request.invalid",
      "request",
      "capturedAt must be a parseable date-time",
      { details: { field: "capturedAt" } },
    )
  }

  const provenance = copyProvenance(input.provenance)
  const idempotencyKey = deriveIdempotencyKey({
    sessionId: provenance.source_session_id,
    agent: input.source.agent ?? input.source.system,
    nativeEvent: "plan-insight.run",
    payload: {
      episode_key: input.episodeKey,
      plan_content: input.planContent,
      plan_filename: input.planFilename,
      provenance,
      source: { ...input.source },
    },
  })
  const runId = `plan-insight:${idempotencyKey}`

  return {
    runId,
    idempotencyKey,
    artifactIds: {
      perspective: `${runId}:perspective`,
      chart: `${runId}:chart`,
      trace: `${runId}:trace`,
      memory: `${runId}:memory`,
    },
    provenance,
  }
}
