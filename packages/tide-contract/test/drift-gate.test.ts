// Deterministic schema→TypeScript drift gate (jgwill/Miadi#378).
//
// Two layers, both riding the existing `npm test`:
//
// 1. Runtime: spawns `scripts/generate-schema-reference.mjs --check`, which
//    regenerates the reference types from schema/tide-api.schema.json in memory
//    and byte-compares them with the committed test/schema-reference.generated.ts.
//    A schema edit without regeneration — or a hand-edit of the generated file —
//    fails here.
//
// 2. Compile time: the Exact<> assertions below compare every public export in
//    src/index.ts against its generated reference type. If either side drifts,
//    `tsc -p tsconfig.test.json` (the first half of `npm test`) fails to compile.
//
// Pre-existing divergences are quarantined in the WAIVER section: each waiver
// asserts the actual relationship (hand-written stricter than schema) AND pins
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
} from "../src/index"
import type * as gen from "./schema-reference.generated"

const pkgRoot = process.env.TIDE_CONTRACT_PKG_ROOT ?? process.cwd()

test("generated reference is fresh: regeneration is byte-identical to the committed file", () => {
  const script = join(pkgRoot, "scripts", "generate-schema-reference.mjs")
  const out = execFileSync(process.execPath, [script, "--check"], { encoding: "utf8" })
  assert.match(out, /matches the schema/)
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
// TidePeekResult's pane?/lines? refinements are invisible to assignability
// (optional props over an unknown index signature), so this holds as exact.
export type _peekResult = Expect<Exact<TidePeekResult, gen.LooseOperatorResult>>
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
