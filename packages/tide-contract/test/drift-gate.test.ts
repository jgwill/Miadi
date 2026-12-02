// Deterministic schema→TypeScript drift gate (jgwill/Miadi#378).
//
// Two layers, both riding the existing `npm test` — with DISTINCT claims
// (EP152 W11 adversarial review):
//
// 1. Runtime byte-check — THE schema-movement tripwire. It spawns
//    `scripts/generate-schema-reference.mjs --check`, which regenerates the
//    reference from schema/tide-api.schema.json in memory and byte-compares
//    it with the committed test/schema-reference.generated.ts. Any schema
//    edit without regeneration fails here — including constraint-only edits
//    (pattern/bounds), which are emitted into the SCHEMA_CONSTRAINTS
//    manifest precisely so they reach the byte layer. Reviewers must treat
//    a .generated.ts diff as the schema-change signal and eye it in review.
//
// 2. Compile-time Exact<> assertions — hand-written-parity proof at
//    ASSIGNABILITY granularity. They compare every public export in
//    src/index.ts against its generated reference type; either side
//    drifting fails `tsc -p tsconfig.test.json` (first half of `npm test`).
//    Known blind spot, by TS assignability rules: an optional property
//    added over a loose shape's `unknown` index signature does not break
//    exactness — such additions are caught by layer 1, not layer 2.
//
// Pre-existing divergences are quarantined in the WAIVER sections: each waiver
// asserts the actual relationship (whichever side is stricter) AND pins
// exactness to false, so the waiver line itself fails to compile the moment the
// divergence is reconciled — waivers cannot rot silently.
//
// The public API is untouched: src/index.ts stays hand-written, and the
// generated reference lives under test/ (not shipped, not exported).
//
// Run:  cd packages/tide-contract && npm test
// The compiled tests run from a mktemp dir, so the package root is located via
// TIDE_CONTRACT_PKG_ROOT or process.cwd() (npm leaves cwd at the package root).

import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  TIDE_API_SCHEMA_ID,
  TIDE_CLI_COMMAND,
  TIDE_STATE_ROOT_ENV,
  TIDE_DEFAULT_STATE_ROOT,
  TIDE_DAEMON_CONTRACT_VERSION,
} from "../src/index"
import type {
  Multiplexer,
  TideAgentStatus,
  ObserverControllerPosture,
  EpisodeLaneRole,
  EpisodeLaneVerificationState,
  EpisodeLane,
  EpisodeLaneTopology,
  TideLaneCheckpoint,
  TideResumeLink,
  TideAudioManifestLink,
  TidePendingApproval,
  TidePaneAgentState,
  TidePaneAgent,
  TideAccount,
  TerminalContext,
  WindowEvent,
  ContextSnapshot,
  TideHealthResult,
  TideTerminalTarget,
  TideTerminalsResult,
  TideDetectMatch,
  TideDetectResult,
  TidePeekResult,
  TideSteerResult,
  TideSendResult,
  TideTmuxSendKeysResult,
  TideHerdrSendKeysResult,
  TideSendKeysResult,
  TideTmuxPeekResult,
  TideHerdrPeekResult,
  TideHerdrPaneInfo,
  TideHerdrWorkspaceInfo,
  TideHerdrTabInfo,
  TideHerdrInventory,
  TideHerdrWaitOutputResult,
  TideHerdrAgentStatusEvent,
} from "../src/index"
import type * as gen from "./schema-reference.generated"
import { SCHEMA_CONSTRAINTS } from "./schema-reference.generated"

const pkgRoot = process.env.TIDE_CONTRACT_PKG_ROOT ?? process.cwd()

test("generated reference is fresh: regeneration is byte-identical to the committed file", () => {
  const script = join(pkgRoot, "scripts", "generate-schema-reference.mjs")
  const out = execFileSync(process.execPath, [script, "--check"], { encoding: "utf8" })
  assert.match(out, /matches the schema/)
})

test("constraint manifest covers the pane-id pattern family", () => {
  // The W11 red item: a pattern-only schema change must reach the byte-check.
  // These four sites are the family that actually moved in 0.2.3.
  for (const site of [
    "#/$defs/episodeLane/properties/pane_target",
    "#/$defs/terminalContext/properties/tmux_pane",
    "#/$defs/terminalTarget/properties/pane_id",
    "#/$defs/herdrSendKeysResult/properties/target",
  ]) {
    assert.ok(site in SCHEMA_CONSTRAINTS, `constraint manifest is missing ${site}`)
    assert.ok(
      "pattern" in SCHEMA_CONSTRAINTS[site as keyof typeof SCHEMA_CONSTRAINTS],
      `${site} lost its pattern constraint`,
    )
  }
})

test("x-tide identity constants match the schema metadata", () => {
  const schemaPath =
    process.env.TIDE_CONTRACT_SCHEMA_PATH ?? join(pkgRoot, "schema", "tide-api.schema.json")
  const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as {
    $id: string
    "x-tide": Record<string, string>
  }
  assert.equal(schema.$id, TIDE_API_SCHEMA_ID)
  assert.equal(schema["x-tide"].cliCommand, TIDE_CLI_COMMAND)
  assert.equal(schema["x-tide"].stateRootEnv, TIDE_STATE_ROOT_ENV)
  assert.equal(schema["x-tide"].defaultStateRoot, TIDE_DEFAULT_STATE_ROOT)
  assert.equal(schema["x-tide"].daemonContractVersion, TIDE_DAEMON_CONTRACT_VERSION)
})

// ── Type-level gate ─────────────────────────────────────────────────────────

type Extends<A, B> = [A] extends [B] ? true : false
type Exact<A, B> = Extends<A, B> extends true ? Extends<B, A> : false
type Expect<T extends true> = T
type ExpectFalse<T extends false> = T

// Exact: these public exports must stay mutually assignable with the schema.

export type _multiplexer = Expect<Exact<Multiplexer, gen.Multiplexer>>
export type _agentStatus = Expect<Exact<TideAgentStatus, gen.AgentStatus>>
export type _posture = Expect<Exact<ObserverControllerPosture, gen.ObserverControllerPosture>>
export type _laneRole = Expect<Exact<EpisodeLaneRole, gen.EpisodeLaneRole>>
export type _laneVerification = Expect<
  Exact<EpisodeLaneVerificationState, gen.EpisodeLaneVerificationState>
>
export type _paneAgentState = Expect<Exact<TidePaneAgentState, gen.PaneAgentState>>
export type _account = Expect<Exact<TideAccount, gen.Account>>
export type _paneAgent = Expect<Exact<TidePaneAgent, gen.PaneAgent>>
export type _terminalContext = Expect<Exact<TerminalContext, gen.TerminalContext>>
export type _windowEvent = Expect<Exact<WindowEvent, gen.WindowEvent>>
export type _contextSnapshot = Expect<Exact<ContextSnapshot, gen.ContextSnapshot>>
export type _health = Expect<Exact<TideHealthResult, gen.HealthResult>>
export type _terminalTarget = Expect<Exact<TideTerminalTarget, gen.TerminalTarget>>
export type _terminalsResult = Expect<Exact<TideTerminalsResult, gen.TerminalsResult>>
export type _detectMatch = Expect<Exact<TideDetectMatch, gen.DetectMatch>>
export type _detectResult = Expect<Exact<TideDetectResult, gen.DetectResult>>
export type _steerResult = Expect<Exact<TideSteerResult, gen.LooseOperatorResult>>
export type _sendResult = Expect<Exact<TideSendResult, gen.LooseOperatorResult>>
export type _tmuxPeek = Expect<Exact<TideTmuxPeekResult, gen.TmuxPeekResult>>
export type _herdrPeek = Expect<Exact<TideHerdrPeekResult, gen.HerdrPeekResult>>
export type _peekUnion = Expect<Exact<TidePeekResult, gen.PeekResult>>
export type _herdrWorkspaceInfo = Expect<Exact<TideHerdrWorkspaceInfo, gen.HerdrWorkspaceInfo>>
export type _herdrTabInfo = Expect<Exact<TideHerdrTabInfo, gen.HerdrTabInfo>>
export type _herdrWaitOutput = Expect<Exact<TideHerdrWaitOutputResult, gen.HerdrWaitOutputResult>>
export type _tmuxSendKeys = Expect<Exact<TideTmuxSendKeysResult, gen.TmuxSendKeysResult>>
export type _herdrSendKeys = Expect<Exact<TideHerdrSendKeysResult, gen.HerdrSendKeysResult>>
export type _sendKeysUnion = Expect<Exact<TideSendKeysResult, gen.SendKeysResult>>

// ── WAIVERS (pre-existing drift, jgwill/Miadi#378) ──────────────────────────
// Hand-written types mark several schema-optional keys as required (stricter on
// the producer side, still schema-valid), so exactness fails today. Each waiver
// asserts compatibility in the strict direction and pins exactness to false:
// reconcile schema and src/index.ts, and the pin forces this waiver's removal.

// EpisodeLane: pane_target / domain_id / continuation_note required in TS, optional in schema.
export type _laneCompat = Expect<Extends<EpisodeLane, gen.EpisodeLane>>
export type _lanePin = ExpectFalse<Exact<EpisodeLane, gen.EpisodeLane>>

// EpisodeLaneTopology: inherits the EpisodeLane divergence through `lanes`.
export type _topologyCompat = Expect<Extends<EpisodeLaneTopology, gen.EpisodeLaneTopology>>
export type _topologyPin = ExpectFalse<Exact<EpisodeLaneTopology, gen.EpisodeLaneTopology>>

// TideLaneCheckpoint: pane_target / continuation_note / artifact_paths / checkpoint_path.
export type _checkpointCompat = Expect<Extends<TideLaneCheckpoint, gen.TideLaneCheckpoint>>
export type _checkpointPin = ExpectFalse<Exact<TideLaneCheckpoint, gen.TideLaneCheckpoint>>

// TideResumeLink: summary_excerpt / commit_sha / produced_at.
export type _resumeCompat = Expect<Extends<TideResumeLink, gen.TideResumeLink>>
export type _resumePin = ExpectFalse<Exact<TideResumeLink, gen.TideResumeLink>>

// TideAudioManifestLink: last_mp3_path / last_telegram_message_id / updated_at.
export type _audioCompat = Expect<Extends<TideAudioManifestLink, gen.TideAudioManifestLink>>
export type _audioPin = ExpectFalse<Exact<TideAudioManifestLink, gen.TideAudioManifestLink>>

// TidePendingApproval: lane_id / pane_target / proposal_text.
export type _approvalCompat = Expect<Extends<TidePendingApproval, gen.TidePendingApproval>>
export type _approvalPin = ExpectFalse<Exact<TidePendingApproval, gen.TidePendingApproval>>

// ── WAIVERS in the opposite direction (0.2.2/0.2.3 lineage) ─────────────────
// The hand-written herdr envelopes type `agent_status` as `TideAgentStatus |
// string` (herdr owns the shape and may emit statuses beyond the enum), but
// the schema $refs the strict agentStatus enum — schema STRICTER than TS here.
// Asserted consumer-safe: every schema-valid payload inhabits the TS type.

// TideHerdrPaneInfo: agent_status widened to `| string` in TS only.
export type _paneInfoCompat = Expect<Extends<gen.HerdrPaneInfo, TideHerdrPaneInfo>>
export type _paneInfoPin = ExpectFalse<Exact<TideHerdrPaneInfo, gen.HerdrPaneInfo>>

// TideHerdrInventory: inherits the TideHerdrPaneInfo divergence through `panes`.
export type _inventoryCompat = Expect<Extends<gen.HerdrInventory, TideHerdrInventory>>
export type _inventoryPin = ExpectFalse<Exact<TideHerdrInventory, gen.HerdrInventory>>

// TideHerdrAgentStatusEvent: data.agent_status widened to `| string` in TS only.
export type _statusEventCompat = Expect<Extends<gen.HerdrAgentStatusEvent, TideHerdrAgentStatusEvent>>
export type _statusEventPin = ExpectFalse<Exact<TideHerdrAgentStatusEvent, gen.HerdrAgentStatusEvent>>
