// Lockstep guard between schema/tide-api.schema.json and src/index.ts.
//
// Asserts that BOTH pane-target formats — tmux ("%76" / "76") and herdr
// ("w1:p2" live 0.7 form, "1-2" legacy) — pass the JSON-schema patterns, and that the discriminator and
// agent-status enums in the schema match the hand-written TypeScript unions.
// The typed fixtures below are compile-time checks: if src/index.ts drifts
// from the shapes asserted here, `npm test` fails to compile.
//
// Run:  cd packages/tide-contract && npm test
// The compiled tests run from a mktemp dir, so the schema is located via
// TIDE_CONTRACT_SCHEMA_PATH or process.cwd() (npm leaves cwd at the package
// root) — never relative to the compiled file.

import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import type {
  Multiplexer,
  TideAgentStatus,
  TideSendKeysResult,
  TideTmuxSendKeysResult,
  TideHerdrSendKeysResult,
  TideHerdrInventory,
  EpisodeLane,
} from "../src/index"

const schemaPath =
  process.env.TIDE_CONTRACT_SCHEMA_PATH ??
  join(process.cwd(), "schema", "tide-api.schema.json")

interface SchemaNode {
  pattern?: string
  enum?: string[]
  const?: string
  required?: string[]
  properties?: Record<string, SchemaNode>
  $ref?: string
}

const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as {
  $defs: Record<string, SchemaNode>
}

function propertyOf(def: string, prop: string): SchemaNode {
  const node = schema.$defs[def]?.properties?.[prop]
  assert.ok(node, `schema $defs.${def}.properties.${prop} is missing`)
  return node
}

function patternOf(def: string, prop: string): RegExp {
  const node = propertyOf(def, prop)
  assert.ok(node.pattern, `schema $defs.${def}.properties.${prop} has no pattern`)
  return new RegExp(node.pattern as string)
}

const TMUX_TARGETS = ["%76", "76", "%0", "142"]
// "w1:p2" is the live herdr 0.7 format (EP137 smoke); segments are
// alphanumeric — pane suffixes go "w2:pE" past p9 (live inventory,
// 2026-07-18). "1-2" is the legacy form.
const HERDR_TARGETS = ["w1:p2", "w12:p34", "w0:p0", "w2:pE", "w2:pJ", "1-2", "12-34", "0-0"]
const INVALID_TARGETS = ["", "%", "abc", "1-", "-2", "%1-2", "1-2-3", "1:2", "1 2", "w1:t1", "w1p2", "w1:", ":p2"]

test("widened pane-target patterns accept both tmux and herdr formats", () => {
  for (const [def, prop] of [
    ["episodeLane", "pane_target"],
    ["terminalContext", "tmux_pane"],
    ["terminalTarget", "pane_id"],
  ] as const) {
    const re = patternOf(def, prop)
    for (const target of [...TMUX_TARGETS, ...HERDR_TARGETS]) {
      assert.match(target, re, `${def}.${prop}: "${target}" should match ${re}`)
    }
    for (const target of INVALID_TARGETS) {
      assert.doesNotMatch(target, re, `${def}.${prop}: "${target}" should NOT match ${re}`)
    }
  }
})

test("send-keys union variants keep their per-multiplexer target patterns", () => {
  const tmuxRe = patternOf("tmuxSendKeysResult", "target")
  for (const target of TMUX_TARGETS) assert.match(target, tmuxRe)
  for (const target of HERDR_TARGETS) assert.doesNotMatch(target, tmuxRe)

  const herdrRe = patternOf("herdrSendKeysResult", "target")
  for (const target of HERDR_TARGETS) assert.match(target, herdrRe)
  for (const target of TMUX_TARGETS) assert.doesNotMatch(target, herdrRe)
})

test("multiplexer and agent-status enums match the TypeScript unions", () => {
  // Compile-time: every listed value must inhabit the TS union.
  const multiplexers: Multiplexer[] = ["tmux", "herdr"]
  const statuses: TideAgentStatus[] = ["idle", "working", "blocked", "done", "unknown"]

  assert.deepEqual(schema.$defs.multiplexer?.enum, multiplexers)
  assert.deepEqual(schema.$defs.agentStatus?.enum, statuses)

  assert.equal(propertyOf("episodeLane", "agent_status").$ref, "#/$defs/agentStatus")
  assert.equal(propertyOf("tidePendingApproval", "agent_status").$ref, "#/$defs/agentStatus")
  assert.equal(propertyOf("terminalContext", "multiplexer").$ref, "#/$defs/multiplexer")
  assert.equal(propertyOf("terminalTarget", "multiplexer").$ref, "#/$defs/multiplexer")
})

test("typed fixtures satisfy the schema variants they discriminate to", () => {
  // Pre-0.2.0 shape: no `multiplexer` key at all — must still typecheck as the
  // union AND carry every key the tmux schema variant requires.
  const tmuxResult: TideSendKeysResult = {
    target: "%56",
    message: "deploy now",
    submitted: true,
    literal_command: ["send-keys", "-l", "-t", "%56", "deploy now"],
    submit_command: ["send-keys", "-t", "%56", "C-m"],
  }
  const tmuxRequired = schema.$defs.tmuxSendKeysResult?.required ?? []
  for (const key of tmuxRequired) {
    assert.ok(key in tmuxResult, `tmux fixture missing schema-required key "${key}"`)
  }
  assert.match(tmuxResult.target, patternOf("tmuxSendKeysResult", "target"))

  const herdrResult: TideSendKeysResult = {
    multiplexer: "herdr",
    target: "w1:p2",
    pane_label: "tide-lane",
    message: "deploy now",
    submitted: true,
    literal_command: ["pane", "send-text", "w1:p2", "deploy now"],
    submit_command: ["pane", "send-keys", "w1:p2", "Enter"],
  }
  const herdrRequired = schema.$defs.herdrSendKeysResult?.required ?? []
  for (const key of herdrRequired) {
    assert.ok(key in herdrResult, `herdr fixture missing schema-required key "${key}"`)
  }
  assert.match(herdrResult.target, patternOf("herdrSendKeysResult", "target"))

  // Compile-time narrowing: the union discriminates on `multiplexer`, and the
  // absent-discriminator default is the tmux variant.
  function argvOf(result: TideSendKeysResult): string[] {
    if (result.multiplexer === "herdr") {
      const herdr: TideHerdrSendKeysResult = result
      return herdr.literal_command
    }
    const tmux: TideTmuxSendKeysResult = result
    return tmux.literal_command
  }
  assert.deepEqual(argvOf(tmuxResult), tmuxResult.literal_command)
  assert.deepEqual(argvOf(herdrResult), herdrResult.literal_command)
})

test("herdr inventory fixture carries every schema-required key", () => {
  const inventory: TideHerdrInventory = {
    multiplexer: "herdr",
    captured_at: "2026-07-18T00:00:00.000Z",
    workspaces: [{ workspace_id: "w1", label: "mightyeagle" }],
    panes: [{ pane_id: "w1:p2", label: "tide-lane", agent_status: "working" }],
    tabs: [{ tab_id: "w1:t1", label: "main", workspace_id: "w1" }],
  }
  const required = schema.$defs.herdrInventory?.required ?? []
  assert.ok(required.length >= 4, "herdrInventory must declare required keys")
  for (const key of required) {
    assert.ok(key in inventory, `inventory fixture missing schema-required key "${key}"`)
  }
})

test("episode lanes accept herdr pane targets with labels and agent status", () => {
  const lane: EpisodeLane = {
    episode_id: "miadi-episode-137",
    lane_id: "tide",
    lane_role: "implementation",
    pane_target: "w1:p2",
    pane_label: "tide-lane",
    agent_status: "working",
    verification_state: "unverified",
    domain_id: null,
    safe_to_close: false,
    continuation_note: null,
    posture: "observer",
  }
  assert.match(lane.pane_target as string, patternOf("episodeLane", "pane_target"))
})
