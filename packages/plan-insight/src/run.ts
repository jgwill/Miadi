// Episode 128 run contracts — the code form of
// rispecs/episode-128-next-cycle.spec.md.
//
// One RunManifest describes one complete plan-insight run without confusing
// producer completion, plan permission, review delivery, or implementation
// authorization. The four axes never imply one another; artifact outcomes are
// partial and truthful; legacy Episode 128 manifests enter only through an
// explicit mapper that retains the original as evidence. This module carries
// contracts and validation only — no filesystem, network, credential, or Git
// behavior belongs here.

import type { PlanPermissionState, SupervisedLaunch } from "@miadi/hooks-core"

export const RUN_MANIFEST_SCHEMA = "miadi.plan-insight.run/v1"
export const LEGACY_EXIT_PLAN_RUN_SCHEMA = "miette.exit-plan-run/v1"

export const PRODUCER_PHASES = [
  "captured",
  "pane_ready",
  "launched",
  "perspective_ready",
  "completed",
  "failed",
] as const
export type ProducerPhase = (typeof PRODUCER_PHASES)[number]

export const REVIEW_DELIVERY_STATES = [
  "not_requested",
  "pending",
  "delivered",
  "failed",
] as const
export type ReviewDeliveryState = (typeof REVIEW_DELIVERY_STATES)[number]

export const IMPLEMENTATION_AUTHORIZATION_STATES = [
  "unauthorized",
  "authorized",
] as const
export type ImplementationAuthorizationState =
  (typeof IMPLEMENTATION_AUTHORIZATION_STATES)[number]

/** The four independent state axes. No axis value ever implies another. */
export type RunStateAxes = {
  producer_phase: ProducerPhase
  plan_permission: PlanPermissionState
  review_delivery: ReviewDeliveryState
  implementation_authorization: ImplementationAuthorizationState
  /** Bounded scope — required whenever implementation is authorized. */
  authorization_scope?: string
}

export const RUN_ARTIFACT_KINDS = [
  "perspective",
  "chart",
  "trace",
  "memory",
  "audio",
  "delivery",
] as const
export type RunArtifactKind = (typeof RUN_ARTIFACT_KINDS)[number]

export const ARTIFACT_OUTCOME_STATES = [
  "declared",
  "attempted",
  "verified",
  "failed",
  "unverified",
] as const
export type ArtifactOutcomeState = (typeof ARTIFACT_OUTCOME_STATES)[number]

/** Truthful partial outcome: perspective may be verified while trace is not. */
export type ArtifactOutcome = {
  state: ArtifactOutcomeState
  path?: string
  sha256?: string
  bytes?: number
  external_id?: string
  note?: string
}

export type RunManifestSource = {
  main_session_id: string
  prompt_id?: string
  tool_use_id?: string
  /** SHA-256 of the exact decoded source-plan bytes. */
  plan_source_sha256: string
  /** SHA-256 of the stored plan artifact — episode 128's one-byte transform
   * lesson: source and stored bytes are hashed separately. */
  plan_artifact_sha256?: string
  captured_at: string
}

export type RunManifestProducer = {
  producer_session_id: string
  /** Supervised launch record (see @miadi/hooks-core validateSupervisedLaunch). */
  launch?: SupervisedLaunch
  /** Display-safe argv. The exact argv is sealed separately and hashed below. */
  launch_argv_redacted?: string[]
  /** SHA-256 of the sealed exact-argv artifact, when one exists. */
  launch_argv_sha256?: string
  declared_side_effects?: string[]
}

/** Retained original evidence (e.g. a mapped legacy manifest). */
export type RetainedEvidence = {
  schema: string
  sha256: string
  note?: string
}

export type RunManifest = {
  schema: typeof RUN_MANIFEST_SCHEMA
  run_id: string
  source: RunManifestSource
  producer: RunManifestProducer
  axes: RunStateAxes
  artifacts: Partial<Record<RunArtifactKind, ArtifactOutcome>>
  evidence?: RetainedEvidence[]
}

export type RunManifestValidation = {
  valid: boolean
  errors: string[]
}

export class RunContractError extends Error {}

const SHA256_RE = /^[0-9a-f]{64}$/

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

function includes<T extends readonly string[]>(
  values: T,
  value: unknown,
): value is T[number] {
  return typeof value === "string" && (values as readonly string[]).includes(value)
}

const PLAN_PERMISSION_VALUES = [
  "unknown",
  "requested",
  "approved",
  "denied",
  "revised",
] as const

// Fail-closed structural validation. A legacy `miette.exit-plan-run/v1`
// manifest fails here with a schema/version error — it passes only through
// mapLegacyExitPlanRun, never through silent acceptance.
export function validateRunManifest(value: unknown): RunManifestValidation {
  const errors: string[] = []
  if (typeof value !== "object" || value === null) {
    return { valid: false, errors: ["run manifest must be an object"] }
  }
  const manifest = value as Partial<RunManifest> & { schema?: unknown }

  if (manifest.schema !== RUN_MANIFEST_SCHEMA) {
    return {
      valid: false,
      errors: [
        `schema/version mismatch: expected "${RUN_MANIFEST_SCHEMA}", got "${String(
          manifest.schema,
        )}"`,
      ],
    }
  }
  if (!isNonEmptyString(manifest.run_id)) {
    errors.push("run_id is required")
  }

  const source = manifest.source
  if (!source || typeof source !== "object") {
    errors.push("source block is required")
  } else {
    if (!isNonEmptyString(source.main_session_id)) {
      errors.push("source.main_session_id is required")
    }
    if (!SHA256_RE.test(source.plan_source_sha256 ?? "")) {
      errors.push("source.plan_source_sha256 must be a sha256 hex digest")
    }
    if (!isNonEmptyString(source.captured_at)) {
      errors.push("source.captured_at is required")
    }
  }

  const producer = manifest.producer
  if (!producer || typeof producer !== "object") {
    errors.push("producer block is required")
  } else if (!isNonEmptyString(producer.producer_session_id)) {
    errors.push("producer.producer_session_id is required")
  }

  // Episode 128 fixture: the planner and producer are two identities. A run
  // that collapses them cannot keep its axes independent.
  if (
    source &&
    producer &&
    isNonEmptyString(source.main_session_id) &&
    isNonEmptyString(producer.producer_session_id) &&
    source.main_session_id === producer.producer_session_id
  ) {
    errors.push(
      "source.main_session_id and producer.producer_session_id must remain distinct sessions",
    )
  }

  const axes = manifest.axes
  if (!axes || typeof axes !== "object") {
    errors.push("axes block is required")
  } else {
    if (!includes(PRODUCER_PHASES, axes.producer_phase)) {
      errors.push(`axes.producer_phase must be one of ${PRODUCER_PHASES.join("|")}`)
    }
    if (!includes(PLAN_PERMISSION_VALUES, axes.plan_permission)) {
      errors.push(
        `axes.plan_permission must be one of ${PLAN_PERMISSION_VALUES.join("|")}`,
      )
    }
    if (!includes(REVIEW_DELIVERY_STATES, axes.review_delivery)) {
      errors.push(
        `axes.review_delivery must be one of ${REVIEW_DELIVERY_STATES.join("|")}`,
      )
    }
    if (
      !includes(IMPLEMENTATION_AUTHORIZATION_STATES, axes.implementation_authorization)
    ) {
      errors.push(
        `axes.implementation_authorization must be one of ${IMPLEMENTATION_AUTHORIZATION_STATES.join("|")}`,
      )
    }
    if (
      axes.implementation_authorization === "authorized" &&
      !isNonEmptyString(axes.authorization_scope)
    ) {
      errors.push(
        "authorized implementation requires a bounded, non-empty axes.authorization_scope",
      )
    }
  }

  const artifacts = manifest.artifacts
  if (!artifacts || typeof artifacts !== "object") {
    errors.push("artifacts block is required (may be empty)")
  } else {
    for (const [kind, outcome] of Object.entries(artifacts)) {
      if (!includes(RUN_ARTIFACT_KINDS, kind)) {
        errors.push(`unknown artifact kind "${kind}"`)
        continue
      }
      const state = (outcome as ArtifactOutcome | undefined)?.state
      if (!includes(ARTIFACT_OUTCOME_STATES, state)) {
        errors.push(
          `artifacts.${kind}.state must be one of ${ARTIFACT_OUTCOME_STATES.join("|")}`,
        )
      }
    }
  }

  return { valid: errors.length === 0, errors }
}

// The only reading of authorization. producer_phase "completed" plus
// plan_permission "requested" — the exact episode 128 end state — returns
// false here and always will.
export function runManifestAuthorizesImplementation(manifest: RunManifest): boolean {
  return (
    manifest.axes.implementation_authorization === "authorized" &&
    isNonEmptyString(manifest.axes.authorization_scope)
  )
}

// ---------------------------------------------------------------------------
// Legacy mapping — explicit, evidence-retaining, never silent.

export type LegacyMapOptions = {
  /** SHA-256 of the exact legacy manifest bytes; retained as evidence. */
  legacy_sha256: string
}

export type LegacyMapResult = {
  manifest: RunManifest
  warnings: string[]
}

type LegacyRecord = Record<string, any>

// Map Episode 128's `miette.exit-plan-run/v1` into the canonical contract.
// Identity, axes, redacted argv, declared side effects, and the verified
// perspective map over; external chart/trace/memory references arrive as
// "unverified" because the episode never re-queried them independently.
export function mapLegacyExitPlanRun(
  legacy: unknown,
  options: LegacyMapOptions,
): LegacyMapResult {
  if (typeof legacy !== "object" || legacy === null) {
    throw new RunContractError("legacy manifest must be an object")
  }
  const record = legacy as LegacyRecord
  if (record.schema !== LEGACY_EXIT_PLAN_RUN_SCHEMA) {
    throw new RunContractError(
      `legacy mapper accepts only "${LEGACY_EXIT_PLAN_RUN_SCHEMA}", got "${String(
        record.schema,
      )}"`,
    )
  }
  if (!SHA256_RE.test(options.legacy_sha256)) {
    throw new RunContractError(
      "legacy_sha256 (hash of the exact legacy manifest bytes) is required evidence",
    )
  }

  const warnings: string[] = []
  const status: LegacyRecord = record.status ?? {}
  const producer: LegacyRecord = record.producer ?? {}
  const supervision: LegacyRecord = producer.supervision ?? {}
  const outputs: LegacyRecord = record.outputs ?? {}
  const review: LegacyRecord = record.review ?? {}

  const artifacts: RunManifest["artifacts"] = {}
  const perspective = outputs.perspective
  if (perspective && typeof perspective === "object") {
    artifacts.perspective = {
      state: SHA256_RE.test(perspective.sha256 ?? "") ? "verified" : "unverified",
      path: perspective.path,
      sha256: perspective.sha256,
      bytes: perspective.bytes,
    }
  }
  // The real episode 128 manifest stores external artifacts as an array of
  // { kind, id, verification_state } entries.
  const EXTERNAL_KIND_MAP: Record<string, RunArtifactKind> = {
    "langfuse-trace": "trace",
    "structural-tension-chart": "chart",
    "tash-key": "memory",
  }
  const external = outputs.external_artifacts
  if (Array.isArray(external)) {
    for (const entry of external as LegacyRecord[]) {
      const kind = EXTERNAL_KIND_MAP[entry?.kind]
      if (!kind || artifacts[kind]) continue
      artifacts[kind] = {
        state: "unverified",
        external_id: typeof entry.id === "string" ? entry.id : undefined,
        note:
          typeof entry.verification_state === "string"
            ? entry.verification_state
            : "reported by the producer; not independently re-queried",
      }
    }
  }

  const deliveries = review.telegram_audio
  const delivered = Array.isArray(deliveries) && deliveries.length > 0
  if (delivered) {
    artifacts.audio = {
      state: "verified",
      note: "per-message receipts remain in the retained legacy manifest",
    }
  }

  if (producer.launch_argv_redacted && !producer.launch_argv_sha256) {
    warnings.push(
      "legacy manifest carries launch_argv_redacted without a sealed exact-argv artifact; canonical runs record launch_argv_sha256 when the exact argv is sealed",
    )
  }

  let launch: SupervisedLaunch | undefined
  if (Object.keys(supervision).length > 0) {
    launch = {
      producer_session_id: producer.producer_claude_session_id ?? "",
      session_id_generated_before_launch: false,
      launcher: supervision.launcher ?? "unknown",
      process_ref: supervision.process_ref,
      descriptors_detached:
        typeof supervision.descriptors_detached === "boolean"
          ? supervision.descriptors_detached
          : "unknown",
      stdout_log: supervision.stdout_log ?? null,
      stderr_log: supervision.stderr_log ?? null,
      launched_at: supervision.launched_at,
      child_finished_at: supervision.child_finished_at,
      attempt: typeof supervision.attempt === "number" ? supervision.attempt : 1,
    }
    warnings.push(
      "legacy supervision cannot prove pre-launch producer identity; session_id_generated_before_launch recorded as false",
    )
  }

  const manifest: RunManifest = {
    schema: RUN_MANIFEST_SCHEMA,
    run_id: record.run_id ?? "",
    source: {
      main_session_id: record.source?.main_claude_session_id ?? "",
      prompt_id: record.source?.prompt_id,
      tool_use_id: record.source?.tool_use_id,
      plan_source_sha256: record.plan?.source_sha256 ?? "",
      plan_artifact_sha256: record.plan?.artifact_sha256,
      captured_at: record.source?.captured_at ?? "",
    },
    producer: {
      producer_session_id: producer.producer_claude_session_id ?? "",
      launch,
      launch_argv_redacted: producer.launch_argv_redacted,
      declared_side_effects: producer.declared_side_effects,
    },
    axes: {
      producer_phase: includes(PRODUCER_PHASES, status.phase) ? status.phase : "captured",
      plan_permission: includes(PLAN_PERMISSION_VALUES, status.permission_state)
        ? status.permission_state
        : "unknown",
      review_delivery: delivered ? "delivered" : "not_requested",
      implementation_authorization:
        status.implementation_authorized === true ? "authorized" : "unauthorized",
    },
    artifacts,
    evidence: [
      {
        schema: LEGACY_EXIT_PLAN_RUN_SCHEMA,
        sha256: options.legacy_sha256,
        note: "original episode 128 manifest retained verbatim as evidence",
      },
    ],
  }

  return { manifest, warnings }
}

// ---------------------------------------------------------------------------
// Contribution receipts — episode 128's live Salix→Chronicle lane, typed.
// The package validates receipts; it never writes or commits Chronicle files.

export const CONTRIBUTION_RECEIPT_SCHEMA = "miadi.contribution-receipt/v1"

export const CONTRIBUTION_DROP_STATES = [
  "draft",
  "ready",
  "superseded",
  "witnessed",
] as const
export type ContributionDropState = (typeof CONTRIBUTION_DROP_STATES)[number]

export type ContributionReceipt = {
  schema: typeof CONTRIBUTION_RECEIPT_SCHEMA
  /** Declared contributor, e.g. "Salix". */
  contributor: string
  /** Declared relationship, e.g. "Jerry's agent". */
  relationship: string
  /** Episode identity, e.g. the chronicle directory slug. */
  episode: string
  /** Episode-relative artifact path in the writer lane. */
  path: string
  artifact_sha256: string
  artifact_bytes: number
  drop_state: ContributionDropState
  run_id?: string
  /** Witness commit hash — required once drop_state is "witnessed". */
  witness_commit?: string
  witnessed_by?: string
}

export type ContributionReceiptValidation = {
  valid: boolean
  errors: string[]
}

export function validateContributionReceipt(
  value: unknown,
): ContributionReceiptValidation {
  const errors: string[] = []
  if (typeof value !== "object" || value === null) {
    return { valid: false, errors: ["contribution receipt must be an object"] }
  }
  const receipt = value as Partial<ContributionReceipt> & { schema?: unknown }
  if (receipt.schema !== CONTRIBUTION_RECEIPT_SCHEMA) {
    return {
      valid: false,
      errors: [
        `schema/version mismatch: expected "${CONTRIBUTION_RECEIPT_SCHEMA}", got "${String(
          receipt.schema,
        )}"`,
      ],
    }
  }
  for (const field of ["contributor", "relationship", "episode", "path"] as const) {
    if (!isNonEmptyString(receipt[field])) {
      errors.push(`${field} is required`)
    }
  }
  if (!SHA256_RE.test(receipt.artifact_sha256 ?? "")) {
    errors.push("artifact_sha256 must be a sha256 hex digest")
  }
  if (
    typeof receipt.artifact_bytes !== "number" ||
    !Number.isInteger(receipt.artifact_bytes) ||
    receipt.artifact_bytes < 0
  ) {
    errors.push("artifact_bytes must be a non-negative integer")
  }
  if (!includes(CONTRIBUTION_DROP_STATES, receipt.drop_state)) {
    errors.push(
      `drop_state must be one of ${CONTRIBUTION_DROP_STATES.join("|")}`,
    )
  }
  if (receipt.drop_state === "witnessed" && !isNonEmptyString(receipt.witness_commit)) {
    errors.push('drop_state "witnessed" requires witness_commit')
  }
  return { valid: errors.length === 0, errors }
}

/** Run/artifact identity — duplicate receipts converge on this key. */
export function contributionReceiptIdentity(receipt: ContributionReceipt): string {
  return [receipt.run_id ?? "", receipt.episode, receipt.path, receipt.artifact_sha256].join(":")
}

const DROP_STATE_RANK: Record<ContributionDropState, number> = {
  draft: 0,
  ready: 1,
  superseded: 2,
  witnessed: 3,
}

// Converge duplicates by identity, keeping the most advanced drop state; a
// later equal-rank receipt never displaces an earlier one.
export function mergeContributionReceipts(
  receipts: ContributionReceipt[],
): ContributionReceipt[] {
  const byIdentity = new Map<string, ContributionReceipt>()
  for (const receipt of receipts) {
    const identity = contributionReceiptIdentity(receipt)
    const existing = byIdentity.get(identity)
    if (!existing || DROP_STATE_RANK[receipt.drop_state] > DROP_STATE_RANK[existing.drop_state]) {
      byIdentity.set(identity, receipt)
    }
  }
  return [...byIdentity.values()]
}
