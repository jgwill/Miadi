import {
  perspectiveReadyEventFromRecord,
  planReviewIdempotencyKey,
  validatePlanReviewEvent,
  type PlanPerspectiveRecord,
} from "@miadi/hooks-core"

import { PlanInsightError } from "./errors"
import { preparePlanInsight } from "./prepare"
import type {
  CapabilityOutput,
  PerspectiveCapabilityOutput,
  PlanInsightArtifact,
  PlanInsightCapabilities,
  PlanInsightCapabilityName,
  PlanInsightInput,
  PlanInsightResult,
  PreparedPlanInsight,
} from "./types"

const REQUIRED_CAPABILITIES: readonly PlanInsightCapabilityName[] = [
  "perspective",
  "chart",
  "trace",
  "memory",
]

function resolveCapabilities<P, C, T>(
  registry: Partial<PlanInsightCapabilities<P, C, T>> | null | undefined,
): PlanInsightCapabilities<P, C, T> {
  if (registry === null || typeof registry !== "object") {
    throw new PlanInsightError(
      "capability.missing",
      "request",
      `Missing required Plan Insight capabilities: ${REQUIRED_CAPABILITIES.join(", ")}`,
      { details: { missing: [...REQUIRED_CAPABILITIES] } },
    )
  }

  let descriptors: PropertyDescriptorMap
  try {
    descriptors = Object.getOwnPropertyDescriptors(registry)
  } catch (cause) {
    throw new PlanInsightError(
      "contract.invalid",
      "request",
      "Capability registry descriptors could not be inspected safely",
      { cause },
    )
  }

  const accessors = REQUIRED_CAPABILITIES.filter((name) => {
    const descriptor = descriptors[name]
    return descriptor !== undefined && !("value" in descriptor)
  })
  if (accessors.length > 0) {
    throw new PlanInsightError(
      "contract.invalid",
      "request",
      "Capability registry must use own data properties, not accessors",
      { details: { accessors } },
    )
  }

  const missing = REQUIRED_CAPABILITIES.filter(
    (name) => typeof descriptors[name]?.value !== "function",
  )
  if (missing.length > 0) {
    throw new PlanInsightError(
      "capability.missing",
      "request",
      `Missing required Plan Insight capabilities: ${missing.join(", ")}`,
      { details: { missing } },
    )
  }

  return Object.fromEntries(
    REQUIRED_CAPABILITIES.map((name) => [name, descriptors[name].value]),
  ) as unknown as PlanInsightCapabilities<P, C, T>
}

async function executeCapability<T>(
  stage: Exclude<PlanInsightCapabilityName, never>,
  execute: () => Promise<T>,
): Promise<T> {
  try {
    return await execute()
  } catch (cause) {
    throw new PlanInsightError(
      "capability.failed",
      stage,
      `${stage} capability failed`,
      { cause },
    )
  }
}

function normalizeCapabilityOutput<T>(
  stage: PlanInsightCapabilityName,
  raw: unknown,
): CapabilityOutput<T> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new PlanInsightError(
      "contract.invalid",
      stage,
      `${stage} capability must return a CapabilityOutput object`,
    )
  }

  let descriptors: PropertyDescriptorMap
  try {
    descriptors = Object.getOwnPropertyDescriptors(raw)
  } catch (cause) {
    throw new PlanInsightError(
      "contract.invalid",
      stage,
      `${stage} capability output could not be inspected safely`,
      { cause },
    )
  }
  for (const field of ["value", "externalId", "provenance"] as const) {
    const descriptor = descriptors[field]
    if (descriptor !== undefined && !("value" in descriptor)) {
      throw new PlanInsightError(
        "contract.invalid",
        stage,
        `${stage} capability output must use data properties`,
        { details: { field } },
      )
    }
  }
  if (!("value" in (descriptors.value ?? {})) || descriptors.value.value === undefined) {
    throw new PlanInsightError(
      "contract.invalid",
      stage,
      `${stage} capability output requires a defined value`,
    )
  }
  if (
    descriptors.externalId?.value !== undefined &&
    typeof descriptors.externalId.value !== "string"
  ) {
    throw new PlanInsightError(
      "contract.invalid",
      stage,
      `${stage} capability externalId must be a string when present`,
    )
  }
  if (
    descriptors.provenance?.value !== undefined &&
    (typeof descriptors.provenance.value !== "object" ||
      descriptors.provenance.value === null ||
      Array.isArray(descriptors.provenance.value))
  ) {
    throw new PlanInsightError(
      "contract.invalid",
      stage,
      `${stage} capability provenance must be an object when present`,
    )
  }

  return {
    value: descriptors.value.value as T,
    externalId: descriptors.externalId?.value as string | undefined,
    provenance: descriptors.provenance?.value as Record<string, unknown> | undefined,
  }
}

function normalizePerspectiveOutput<T>(raw: unknown): PerspectiveCapabilityOutput<T> {
  const output = normalizeCapabilityOutput<T>("perspective", raw)
  const descriptors = Object.getOwnPropertyDescriptors(raw as object)
  const recordDescriptor = descriptors.record
  if (recordDescriptor === undefined || !("value" in recordDescriptor)) {
    throw new PlanInsightError(
      "contract.invalid",
      "perspective",
      "Perspective capability must return a hooks-core PlanPerspectiveRecord",
    )
  }
  const record = recordDescriptor.value
  if (typeof record !== "object" || record === null || Array.isArray(record)) {
    throw new PlanInsightError(
      "contract.invalid",
      "perspective",
      "Perspective capability record must be an object",
    )
  }
  return { ...output, record: record as PlanPerspectiveRecord }
}

function artifact<T>(
  kind: PlanInsightCapabilityName,
  prepared: PreparedPlanInsight,
  output: CapabilityOutput<T>,
): PlanInsightArtifact<T> {
  return {
    id: prepared.artifactIds[kind],
    kind,
    value: output.value,
    externalId: output.externalId,
    provenance: output.provenance,
  }
}

function validatePerspectiveOutput<T>(
  output: PerspectiveCapabilityOutput<T>,
  input: PlanInsightInput,
): void {
  if (!output || !output.record) {
    throw new PlanInsightError(
      "contract.invalid",
      "perspective",
      "Perspective capability must return a hooks-core PlanPerspectiveRecord",
    )
  }
  if (output.record.session_id !== input.provenance.source_session_id) {
    throw new PlanInsightError(
      "contract.invalid",
      "perspective",
      "Perspective record session_id does not match request provenance",
      {
        details: {
          expected: input.provenance.source_session_id,
          actual: output.record.session_id,
        },
      },
    )
  }
  if (output.record.latest_plan_path !== input.provenance.plan_path) {
    throw new PlanInsightError(
      "contract.invalid",
      "perspective",
      "Perspective record latest_plan_path does not match request provenance",
      {
        details: {
          expected: input.provenance.plan_path,
          actual: output.record.latest_plan_path,
        },
      },
    )
  }
}

export async function runPlanInsight<P = unknown, C = unknown, T = unknown>(
  input: PlanInsightInput,
  capabilities: Partial<PlanInsightCapabilities<P, C, T>> | null | undefined,
): Promise<PlanInsightResult<P, C, T>> {
  const prepared = preparePlanInsight(input)
  const complete = resolveCapabilities(capabilities)
  const canonicalInput = structuredClone(input)
  const baseContext = () => ({
    input: structuredClone(canonicalInput),
    prepared: structuredClone(prepared),
  })

  const rawPerspectiveOutput = await executeCapability("perspective", () =>
    complete.perspective(baseContext()),
  )
  const perspectiveOutput = normalizePerspectiveOutput<P>(rawPerspectiveOutput)
  validatePerspectiveOutput(perspectiveOutput, canonicalInput)
  const perspective = artifact("perspective", prepared, perspectiveOutput)

  const rawChartOutput = await executeCapability("chart", () =>
    complete.chart({ ...baseContext(), perspective }),
  )
  const chartOutput = normalizeCapabilityOutput<C>("chart", rawChartOutput)
  const chart = artifact("chart", prepared, chartOutput)

  const rawTraceOutput = await executeCapability("trace", () =>
    complete.trace({ ...baseContext(), perspective, chart }),
  )
  const traceOutput = normalizeCapabilityOutput<T>("trace", rawTraceOutput)
  const trace = artifact("trace", prepared, traceOutput)

  const rawMemoryOutput = await executeCapability("memory", () =>
    complete.memory({ ...baseContext(), perspective, chart, trace }),
  )
  const memoryOutput = normalizeCapabilityOutput<
    PlanInsightResult<P, C, T>["memory"]["value"]
  >("memory", rawMemoryOutput)
  const memory = artifact("memory", prepared, memoryOutput)

  const perspectiveReadyEvent = perspectiveReadyEventFromRecord(
    perspectiveOutput.record,
    {
      episode_key: canonicalInput.episodeKey,
      source: { ...canonicalInput.source },
      plan_pane_id: canonicalInput.provenance.plan_pane_id,
      event_id: `evt_plan_insight_${prepared.idempotencyKey.slice(0, 24)}`,
      occurred_at: canonicalInput.capturedAt,
    },
  )
  const validation = validatePlanReviewEvent(perspectiveReadyEvent)
  if (!validation.valid) {
    throw new PlanInsightError(
      "contract.invalid",
      "contract",
      "hooks-core rejected the perspective-ready event",
      { details: { errors: validation.errors } },
    )
  }

  return {
    runId: prepared.runId,
    idempotencyKey: prepared.idempotencyKey,
    provenance: { ...prepared.provenance },
    perspective,
    chart,
    trace,
    memory,
    perspectiveReadyEvent,
    perspectiveReadyIdempotencyKey: planReviewIdempotencyKey(perspectiveReadyEvent),
  }
}
