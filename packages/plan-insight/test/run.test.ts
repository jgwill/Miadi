import assert from "node:assert/strict"
import { test } from "node:test"

import {
  CONTRIBUTION_RECEIPT_SCHEMA,
  LEGACY_EXIT_PLAN_RUN_SCHEMA,
  RUN_MANIFEST_SCHEMA,
  RunContractError,
  contributionReceiptIdentity,
  mapLegacyExitPlanRun,
  mergeContributionReceipts,
  runManifestAuthorizesImplementation,
  validateContributionReceipt,
  validateRunManifest,
  type ContributionReceipt,
  type RunManifest,
} from "../src/run"

// Episode 128 identities, verbatim from the witnessed chronicle packet.
const MAIN_SESSION = "64b9cf04-e592-46a4-aaf5-defe5beff4d7"
const PRODUCER_SESSION = "c438041f-5846-475d-8182-5b9de28b1101"
const RUN_ID = "epm-0ff9c704d25b756881e235616bb3ff2a39ef9a121b723237cae311e66f364fda"
const PLAN_SOURCE_SHA = "b0a0cd1db586c91d31aced204d2ff2e45d31de32bfb16c9a1884dfcc1f7e6af6"
const PLAN_ARTIFACT_SHA = "40c6d7e4079514e6d2588e18a59e4a369ed1fed59b03109d7d06087db42772f1"
const PERSPECTIVE_SHA = "fc1da3472b531ffe8bd5d754c92a5897fcc4bc6412cc435438f7f661e4d6a90d"
const LEGACY_MANIFEST_SHA = "d".repeat(64)

function canonicalFixture(): RunManifest {
  return {
    schema: RUN_MANIFEST_SCHEMA,
    run_id: RUN_ID,
    source: {
      main_session_id: MAIN_SESSION,
      plan_source_sha256: PLAN_SOURCE_SHA,
      plan_artifact_sha256: PLAN_ARTIFACT_SHA,
      captured_at: "2026-07-13T12:18:33-04:00",
    },
    producer: {
      producer_session_id: PRODUCER_SESSION,
      declared_side_effects: ["local file writes", "Bash commands"],
    },
    axes: {
      producer_phase: "completed",
      plan_permission: "requested",
      review_delivery: "delivered",
      implementation_authorization: "unauthorized",
    },
    artifacts: {
      perspective: { state: "verified", sha256: PERSPECTIVE_SHA, bytes: 3683 },
      trace: { state: "unverified", external_id: MAIN_SESSION },
    },
  }
}

// The episode 128 legacy manifest, reduced to the fields the mapper reads.
function legacyFixture(): Record<string, unknown> {
  return {
    schema: LEGACY_EXIT_PLAN_RUN_SCHEMA,
    run_id: RUN_ID,
    source: {
      main_claude_session_id: MAIN_SESSION,
      prompt_id: "prompt-2607131218",
      tool_use_id: "toolu_ep128",
      captured_at: "2026-07-13T12:18:33-04:00",
    },
    plan: {
      source_sha256: PLAN_SOURCE_SHA,
      artifact_sha256: PLAN_ARTIFACT_SHA,
      artifact_bytes: 11014,
    },
    producer: {
      producer_claude_session_id: PRODUCER_SESSION,
      launch_argv_redacted: [
        "claude",
        "--session-id",
        PRODUCER_SESSION,
        "--dangerously-skip-permissions",
        "-p",
        "<exact prompt stored in producer_prompt artifact>",
      ],
      declared_side_effects: [
        "local file writes",
        "COAIA/Langfuse trace operations",
        "memory git commit/push attempt",
      ],
      supervision: {
        attempt: 1,
        launcher: "legacy PreToolUse background shell; later rehydrated in Herdr w4:pD",
        process_ref: "rehydrated PID 1513374 observed",
        descriptors_detached: false,
        stdout_log: null,
        stderr_log: null,
        launched_at: "2026-07-13T12:18:33-04:00",
      },
    },
    status: {
      phase: "completed",
      permission_state: "requested",
      implementation_authorized: false,
    },
    outputs: {
      perspective: {
        path: "plans/miette_perspective.md",
        sha256: PERSPECTIVE_SHA,
        bytes: 3683,
      },
      external_artifacts: [
        {
          kind: "langfuse-trace",
          id: MAIN_SESSION,
          verification_state: "reported-not-independently-queried",
        },
        {
          kind: "structural-tension-chart",
          id: "chart_1783959733869",
          related_id: "chart_1782065169643",
          verification_state: "reported-not-independently-queried",
        },
        {
          kind: "tash-key",
          id: `${MAIN_SESSION}:plan:2607131218:miette_perspective`,
          verification_state: "reported-not-independently-queried",
        },
      ],
    },
    review: {
      telegram_audio: [{ message_id: 6245 }, { message_id: 6247 }],
    },
  }
}

test("the canonical episode 128 shape validates", () => {
  const result = validateRunManifest(canonicalFixture())
  assert.deepEqual(result.errors, [])
  assert.equal(result.valid, true)
})

test("the two episode 128 session ids must remain distinct", () => {
  const manifest = canonicalFixture()
  manifest.producer.producer_session_id = MAIN_SESSION
  const result = validateRunManifest(manifest)
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((e) => e.includes("distinct")))
})

test("producer completed + permission requested is valid and authorizes nothing", () => {
  const manifest = canonicalFixture()
  assert.equal(validateRunManifest(manifest).valid, true)
  assert.equal(runManifestAuthorizesImplementation(manifest), false)
})

test("perspective verified while trace unverified is representable", () => {
  const manifest = canonicalFixture()
  assert.equal(manifest.artifacts.perspective?.state, "verified")
  assert.equal(manifest.artifacts.trace?.state, "unverified")
  assert.equal(validateRunManifest(manifest).valid, true)
})

test("authorized implementation requires a bounded scope", () => {
  const manifest = canonicalFixture()
  manifest.axes.implementation_authorization = "authorized"
  assert.equal(validateRunManifest(manifest).valid, false)
  manifest.axes.authorization_scope = "branch 141-r2-integration, phases 0-2 only"
  assert.equal(validateRunManifest(manifest).valid, true)
  assert.equal(runManifestAuthorizesImplementation(manifest), true)
})

test("a legacy manifest fails direct validation with a schema/version error", () => {
  const result = validateRunManifest(legacyFixture())
  assert.equal(result.valid, false)
  assert.equal(result.errors.length, 1)
  assert.ok(result.errors[0].includes("schema/version mismatch"))
  assert.ok(result.errors[0].includes(LEGACY_EXIT_PLAN_RUN_SCHEMA))
})

test("the explicit legacy mapper produces a valid manifest and retains evidence", () => {
  const { manifest, warnings } = mapLegacyExitPlanRun(legacyFixture(), {
    legacy_sha256: LEGACY_MANIFEST_SHA,
  })
  const result = validateRunManifest(manifest)
  assert.deepEqual(result.errors, [])

  assert.equal(manifest.run_id, RUN_ID)
  assert.equal(manifest.source.main_session_id, MAIN_SESSION)
  assert.equal(manifest.producer.producer_session_id, PRODUCER_SESSION)
  assert.equal(manifest.axes.producer_phase, "completed")
  assert.equal(manifest.axes.plan_permission, "requested")
  assert.equal(manifest.axes.review_delivery, "delivered")
  assert.equal(manifest.axes.implementation_authorization, "unauthorized")
  assert.equal(runManifestAuthorizesImplementation(manifest), false)

  // Partial outcomes, truthfully: the perspective was hash-verified; the
  // producer-reported chart/trace were never independently re-queried.
  assert.equal(manifest.artifacts.perspective?.state, "verified")
  assert.equal(manifest.artifacts.chart?.state, "unverified")
  assert.equal(manifest.artifacts.chart?.external_id, "chart_1783959733869")
  assert.equal(manifest.artifacts.trace?.state, "unverified")
  assert.equal(manifest.artifacts.memory?.state, "unverified")

  assert.equal(manifest.evidence?.[0]?.schema, LEGACY_EXIT_PLAN_RUN_SCHEMA)
  assert.equal(manifest.evidence?.[0]?.sha256, LEGACY_MANIFEST_SHA)

  assert.ok(warnings.some((w) => w.includes("launch_argv_redacted")))
  assert.ok(warnings.some((w) => w.includes("pre-launch producer identity")))
  assert.equal(manifest.producer.launch?.descriptors_detached, false)
})

test("the mapper rejects non-legacy schemas instead of silently accepting", () => {
  assert.throws(
    () =>
      mapLegacyExitPlanRun(
        { schema: "something.else/v9" },
        { legacy_sha256: LEGACY_MANIFEST_SHA },
      ),
    RunContractError,
  )
  assert.throws(
    () => mapLegacyExitPlanRun(legacyFixture(), { legacy_sha256: "not-a-hash" }),
    RunContractError,
  )
})

// --- Contribution receipts -------------------------------------------------

function receiptFixture(overrides: Partial<ContributionReceipt> = {}): ContributionReceipt {
  return {
    schema: CONTRIBUTION_RECEIPT_SCHEMA,
    contributor: "Salix",
    relationship: "Jerry's agent",
    episode: "2026-07-13-episode-128-gmtermux-cloudflare-r2-jerry-miette-plan-insight",
    path: "salix/process-v2-proposal.md",
    artifact_sha256: "e".repeat(64),
    artifact_bytes: 12345,
    drop_state: "ready",
    run_id: RUN_ID,
    ...overrides,
  }
}

test("a live-drop receipt validates; witnessed requires the witness commit", () => {
  assert.equal(validateContributionReceipt(receiptFixture()).valid, true)
  const witnessed = receiptFixture({ drop_state: "witnessed" })
  const invalid = validateContributionReceipt(witnessed)
  assert.equal(invalid.valid, false)
  assert.ok(invalid.errors.some((e) => e.includes("witness_commit")))
  witnessed.witness_commit = "18fc652"
  assert.equal(validateContributionReceipt(witnessed).valid, true)
})

test("duplicate receipts converge by run/artifact identity", () => {
  const draft = receiptFixture({ drop_state: "draft" })
  const ready = receiptFixture({ drop_state: "ready" })
  const witnessed = receiptFixture({ drop_state: "witnessed", witness_commit: "18fc652" })
  const other = receiptFixture({ path: "salix/cycle-closure-review.md" })

  assert.equal(
    contributionReceiptIdentity(draft),
    contributionReceiptIdentity(witnessed),
  )
  const merged = mergeContributionReceipts([draft, ready, witnessed, other])
  assert.equal(merged.length, 2)
  const converged = merged.find((r) => r.path === draft.path)
  assert.equal(converged?.drop_state, "witnessed")
})
