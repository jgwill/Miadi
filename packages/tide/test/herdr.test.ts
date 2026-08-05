// Verification for the @miadi/tide herdr transport (src/herdr.ts).
//
// Mock style follows hermes-conductor/test/mux.test.ts: an injected
// HerdrCommandRunner records every argv and serves canned JSON — no live
// herdr. Fixtures are TS modules (test/fixtures/herdr-cli.ts) because the
// mktemp-compile `npm test` pattern cannot read files relative to the
// compiled output.
//
// READINESS: live-verified — these tests prove argv shapes, dispatch, and
// label→id resolution against injected runners; the same paths were smoked
// live against herdr 0.7.4 (EP137 herdr-smoke lane, 2026-07-16), and the
// paneListLive074 fixture is that instance's verbatim envelope.
//
// Run:  cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"

import { sendKeys, buildSendKeysPlan, buildEpisodeSteerPlan, peek, TideError } from "../src/client"
import {
  buildHerdrSendKeysPlan,
  sendKeysViaHerdr,
  getHerdrInventory,
  listHerdrPanes,
  listHerdrWorkspaces,
  listHerdrTabs,
  renameHerdrPane,
  resolveHerdrPaneId,
  readHerdrPane,
  runInHerdrPane,
  waitForHerdrOutput,
  waitForHerdrAgentStatus,
  normalizeHerdrPaneTarget,
  getHerdrSnapshot,
  describeHerdrCapabilities,
} from "../src/herdr"
import type { HerdrCommandRunner } from "../src/herdr"
import { trustSteerGateProbes } from "../src/steer-gate"
import {
  paneList,
  paneListCompacted,
  paneListBareArray,
  paneListLive074,
  paneListDuplicateLabels,
  paneListTitleShadowsLabel,
  paneListDuplicates,
  workspaceList,
  tabList,
  waitOutput,
  waitAgentStatus,
  paneReadText,
  apiSnapshotLive074,
  apiSchemaLive074,
  json,
} from "./fixtures/herdr-cli"

/** Record every argv; answer each call from `respond(args)`. */
function recordingRunner(respond: (args: readonly string[]) => string): {
  calls: string[][]
  runner: HerdrCommandRunner
} {
  const calls: string[][] = []
  const runner: HerdrCommandRunner = async (executable, args) => {
    calls.push([executable, ...args])
    return { stdout: respond(args), stderr: "" }
  }
  return { calls, runner }
}

/**
 * Steer-gate probes answering yes to all three questions (EP152 wave-2 W1) —
 * these tests exercise the TRANSPORT; the gate has its own suite
 * (steer-gate.test.ts) plus refusal tests below. Branded via
 * trustSteerGateProbes (W10a): unbranded overrides are refused at the verbs.
 */
const openGate = trustSteerGateProbes({
  readPosture: () => ({ mode: "controller" as const, source: "test" }),
  isInteractive: () => true,
  resolveTarget: () => true,
  env: {},
})

test("normalizeHerdrPaneTarget accepts herdr ids and rejects tmux ids", () => {
  // live herdr 0.7 format — segments are alphanumeric (suffixes go w2:pE past p9)
  assert.equal(normalizeHerdrPaneTarget("w1:p2"), "w1:p2")
  assert.equal(normalizeHerdrPaneTarget("  w12:p34 "), "w12:p34")
  assert.equal(normalizeHerdrPaneTarget("w2:pE"), "w2:pE")
  assert.equal(normalizeHerdrPaneTarget("w2:pJ"), "w2:pJ")
  // legacy dashed format stays accepted
  assert.equal(normalizeHerdrPaneTarget("1-2"), "1-2")
  assert.equal(normalizeHerdrPaneTarget("  12-34 "), "12-34")
  // tmux ids, tab ids ("w1:t1"), and malformed ids all reject
  for (const bad of ["%56", "56", "", "1-", "1-2-3", "w1:t1", "w1p2", "w1:", ":p2"]) {
    assert.throws(() => normalizeHerdrPaneTarget(bad), TideError)
  }
})

test("buildHerdrSendKeysPlan: submit true yields send-text + send-keys Enter argv", () => {
  const plan = buildHerdrSendKeysPlan("1-2", "hello", true, "tide-lane")
  assert.equal(plan.multiplexer, "herdr")
  assert.equal(plan.target, "1-2")
  assert.equal(plan.pane_label, "tide-lane")
  assert.deepEqual(plan.literal_command, ["pane", "send-text", "1-2", "hello"])
  assert.deepEqual(plan.submit_command, ["pane", "send-keys", "1-2", "Enter"])
  assert.equal(plan.submitted, true)
})

test("buildHerdrSendKeysPlan: submit false has no submit command (text left unsent)", () => {
  const plan = buildHerdrSendKeysPlan("1-2", "hello", false)
  assert.deepEqual(plan.literal_command, ["pane", "send-text", "1-2", "hello"])
  assert.equal(plan.submit_command, null)
  assert.equal(plan.submitted, false)
  assert.equal("pane_label" in plan, false)
})

test("buildSendKeysPlan (tmux) stays byte-for-byte pre-0.2.0: no multiplexer key", () => {
  const plan = buildSendKeysPlan("56", "hello", true)
  assert.equal("multiplexer" in plan, false)
  assert.deepEqual(plan.literal_command, ["send-keys", "-l", "-t", "%56", "hello"])
})

test("sendKeys dispatches on multiplexer:'herdr' — send-text then send-keys Enter twice (paste-staging contract)", async () => {
  const { calls, runner } = recordingRunner(() => "")
  const result = await sendKeys("1-2", "deploy now", { multiplexer: "herdr", runner, gate: openGate })

  assert.equal(calls.length, 3)
  assert.deepEqual(calls[0], ["herdr", "pane", "send-text", "1-2", "deploy now"])
  assert.deepEqual(calls[1], ["herdr", "pane", "send-keys", "1-2", "Enter"])
  assert.deepEqual(calls[2], ["herdr", "pane", "send-keys", "1-2", "Enter"])
  assert.equal(result.multiplexer, "herdr")
  assert.equal(result.target, "1-2")
  assert.equal(result.submitted, true)
  assert.ok(result.sent_at)
})

test("sendKeys herdr with submit:false types the text but never sends Enter", async () => {
  const { calls, runner } = recordingRunner(() => "")
  const result = await sendKeys("1-2", "ls -la", { multiplexer: "herdr", submit: false, runner, gate: openGate })

  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0], ["herdr", "pane", "send-text", "1-2", "ls -la"])
  assert.equal(result.submitted, false)
  assert.equal(result.submit_command, null)
})

test("label→id resolution runs before EVERY action (herdr ids are session-scoped)", async () => {
  let inventory = paneList
  const { calls, runner } = recordingRunner((args) =>
    args[0] === "pane" && args[1] === "list" ? json(inventory) : "",
  )

  const first = await sendKeysViaHerdr("", "one", { paneLabel: "tide-lane", runner, gate: openGate })
  assert.equal(first.target, "1-2")
  assert.equal(first.pane_label, "tide-lane")

  // A herdr restart (or older-herdr compaction) gave "tide-lane" a new id.
  inventory = paneListCompacted
  const second = await sendKeysViaHerdr("", "two", { paneLabel: "tide-lane", runner, gate: openGate })
  assert.equal(second.target, "1-1")

  const listCalls = calls.filter((c) => c[1] === "pane" && c[2] === "list")
  assert.equal(listCalls.length, 2, "pane list must run once per action — no caching")
  assert.deepEqual(
    calls.filter((c) => c[2] === "send-text").map((c) => c[3]),
    ["1-2", "1-1"],
  )
})

test("resolveHerdrPaneId throws TideError for an unknown label", async () => {
  const { runner } = recordingRunner(() => json(paneList))
  await assert.rejects(
    () => resolveHerdrPaneId("no-such-lane", { runner }),
    (err: unknown) => err instanceof TideError && /no herdr pane labeled "no-such-lane"/.test(err.message),
  )
})

test("sendKeys herdr without label requires a valid herdr pane id", async () => {
  const { runner } = recordingRunner(() => "")
  await assert.rejects(
    () => sendKeys("%56", "x", { multiplexer: "herdr", runner }),
    (err: unknown) => err instanceof TideError && /invalid herdr pane id/.test(err.message),
  )
})

test("readHerdrPane reads recent-unwrapped text and returns it verbatim", async () => {
  const { calls, runner } = recordingRunner(() => paneReadText)
  const text = await readHerdrPane("1-2", 40, { runner })
  assert.deepEqual(calls[0], [
    "herdr", "pane", "read", "1-2", "--source", "recent-unwrapped", "--lines", "40",
  ])
  assert.equal(text, paneReadText)
})

test("runInHerdrPane sends the command via pane run", async () => {
  const { calls, runner } = recordingRunner(() => "")
  await runInHerdrPane("1-2", "echo hi", { runner, gate: openGate })
  assert.deepEqual(calls[0], ["herdr", "pane", "run", "1-2", "echo hi"])
})

test("runHerdr transport errors redact argument values", async () => {
  const runner: HerdrCommandRunner = async () => {
    throw new Error("cli failed")
  }
  await assert.rejects(
    () => runInHerdrPane("1-2", "echo secret-value", { runner, gate: openGate }),
    (err: unknown) =>
      err instanceof TideError &&
      err.message.includes("herdr pane run failed") &&
      !err.message.includes("echo secret-value"),
  )
})

// Live EP137 finding: node's execFile error message embeds the full command
// line, re-leaking the argv the message above redacts. The transport must
// prefer the child's stderr and strip any "Command failed: …" line.
test("execFile-shaped errors do not re-leak argv through the wrapped message", async () => {
  const execErr = Object.assign(
    new Error("Command failed: herdr pane run w1:p99 echo secret-value\nsome stderr tail"),
    { code: 1, stderr: '{"error":{"code":"pane_not_found","message":"pane w1:p99 not found"}}' },
  )
  const runner: HerdrCommandRunner = async () => {
    throw execErr
  }
  await assert.rejects(
    () => runInHerdrPane("w1:p99", "echo secret-value", { runner, gate: openGate }),
    (err: unknown) =>
      err instanceof TideError &&
      err.message.includes("pane_not_found") &&
      !err.message.includes("secret-value"),
  )
  // Same guarantee on the sendKeys literal step (its catch bypasses runHerdr).
  await assert.rejects(
    () => sendKeysViaHerdr("w1:p99", "echo secret-value", { runner, gate: openGate }),
    (err: unknown) =>
      err instanceof TideError &&
      /send-text to w1:p99 failed/.test(err.message) &&
      err.message.includes("pane_not_found") &&
      !err.message.includes("secret-value"),
  )
  // No stderr and no usable message → exit metadata, still no argv echo.
  const bareErr = Object.assign(new Error("Command failed: herdr pane run w1:p99 echo secret-value"), {
    code: 1,
    signal: null,
    stderr: "",
  })
  const bareRunner: HerdrCommandRunner = async () => {
    throw bareErr
  }
  await assert.rejects(
    () => runInHerdrPane("w1:p99", "echo secret-value", { runner: bareRunner, gate: openGate }),
    (err: unknown) =>
      err instanceof TideError && err.message.includes("exit code 1") && !err.message.includes("secret-value"),
  )
})

test("waitForHerdrOutput builds wait argv and parses the JSON result", async () => {
  const { calls, runner } = recordingRunner(() => json(waitOutput))
  const result = await waitForHerdrOutput("1-2", "ready on port 3000", {
    runner,
    waitTimeoutMs: 30_000,
  })
  assert.deepEqual(calls[0], [
    "herdr", "wait", "output", "1-2", "--match", "ready on port 3000", "--timeout", "30000",
  ])
  assert.deepEqual(result, waitOutput)
})

test("waitForHerdrOutput adds --regex when requested", async () => {
  const { calls, runner } = recordingRunner(() => json(waitOutput))
  await waitForHerdrOutput("1-2", "server.*ready", { runner, regex: true, waitTimeoutMs: 5_000 })
  assert.deepEqual(calls[0], [
    "herdr", "wait", "output", "1-2", "--match", "server.*ready", "--regex", "--timeout", "5000",
  ])
})

test("waitForHerdrAgentStatus builds wait argv and parses the live EVENT envelope", async () => {
  const { calls, runner } = recordingRunner(() => json(waitAgentStatus))
  const result = await waitForHerdrAgentStatus("1-1", "done", { runner, waitTimeoutMs: 60_000 })
  assert.deepEqual(calls[0], [
    "herdr", "wait", "agent-status", "1-1", "--status", "done", "--timeout", "60000",
  ])
  // Live 0.7.4 prints an event envelope, not a result envelope — pin that shape.
  assert.equal(result.event, "pane.agent_status_changed")
  assert.equal(result.data?.agent_status, "done")
  assert.equal(result.data?.pane_id, "w1:p2")
})

test("list verbs parse result-nested envelopes (hermes-conductor nesting)", async () => {
  const { calls, runner } = recordingRunner((args) => {
    if (args[0] === "pane") return json(paneList)
    if (args[0] === "workspace") return json(workspaceList)
    return json(tabList)
  })
  const panes = await listHerdrPanes({ runner })
  assert.equal(panes.length, 3)
  assert.equal(panes[1]?.agent_status, "idle")

  const workspaces = await listHerdrWorkspaces({ runner })
  assert.equal(workspaces[0]?.workspace_id, "1")

  const tabs = await listHerdrTabs("1", { runner })
  assert.equal(tabs[0]?.tab_id, "1:1")

  assert.deepEqual(calls[0], ["herdr", "pane", "list"])
  assert.deepEqual(calls[1], ["herdr", "workspace", "list"])
  assert.deepEqual(calls[2], ["herdr", "tab", "list", "--workspace", "1"])
})

test("listHerdrPanes tolerates a bare-array payload", async () => {
  const { runner } = recordingRunner(() => json(paneListBareArray))
  const panes = await listHerdrPanes({ runner })
  assert.equal(panes[0]?.pane_id, "3-1")
})

// Regression for the EP137 live smoke: herdr 0.7.4 ships "w<N>:p<M>" ids and
// a `label` field set only by `pane rename` — the shipped 0.2.0 pattern
// rejected the real ids even after a successful label→id resolution.
test("live 0.7.4 envelope: label resolves to a 'w1:p3' id and sendKeys accepts it", async () => {
  const { calls, runner } = recordingRunner((args) =>
    args[0] === "pane" && args[1] === "list" ? json(paneListLive074) : "",
  )

  const id = await resolveHerdrPaneId("ep137-smoke-target", { runner })
  assert.equal(id, "w1:p3")

  // posture + TTY injected, but NO resolveTarget override: label resolution
  // itself must count as live proof (herdr just returned the id).
  const result = await sendKeysViaHerdr("", "echo hi", {
    paneLabel: "ep137-smoke-target",
    runner,
    gate: trustSteerGateProbes({
      readPosture: openGate.readPosture,
      isInteractive: openGate.isInteractive,
      env: {},
    }),
  })
  assert.equal(result.target, "w1:p3")
  assert.deepEqual(
    calls.filter((c) => c[2] === "send-text").map((c) => c[3]),
    ["w1:p3"],
  )

  const plan = buildHerdrSendKeysPlan("w1:p3", "echo hi", true)
  assert.deepEqual(plan.literal_command, ["pane", "send-text", "w1:p3", "echo hi"])
  assert.deepEqual(plan.submit_command, ["pane", "send-keys", "w1:p3", "Enter"])
})

// Live EP152 finding: herdr 0.7.4 pane ids go alphanumeric past p9 ("w2:pE",
// "w2:pQ" observed in `pane list`); herdr's own API schema types pane_id as a
// plain string. The 0.2.1 digits-only pattern rejected real live ids. The
// accepted family is the ONE agreed with tide-contract 0.2.3 (EP152 wave-2):
// w[0-9A-Za-z]+:p[0-9A-Za-z]+ — both segments alphanumeric.
test("normalizeHerdrPaneTarget accepts the agreed 0.2.3 id family (w2:pE, wA:p2)", () => {
  assert.equal(normalizeHerdrPaneTarget("w2:pE"), "w2:pE")
  assert.equal(normalizeHerdrPaneTarget("  w12:pA3 "), "w12:pA3")
  assert.equal(normalizeHerdrPaneTarget("wA:p2"), "wA:p2")
  // still rejects tab ids, tmux ids, and malformed shapes
  for (const bad of ["w2:t1", "%56", "w2:", ":pE", "1-E"]) {
    assert.throws(() => normalizeHerdrPaneTarget(bad), TideError)
  }
})

// ── EP152 wave-2: steer gate (W1) + label/dispatch hardening (W2) ───────────

// W10a (W8 adversarial MEDIUM): the injectable probes were themselves a bypass
// channel — any caller answering all three questions affirmatively walked
// through. Overrides are only accepted when branded by trustSteerGateProbes()
// (module-private Symbol, not on the package surface, not JSON-encodable).
test("unbranded gate overrides are refused: the bypass channel is closed", async () => {
  const { calls, runner } = recordingRunner(() => "")
  // a full affirmative probe set — but unbranded (e.g. request-derived options)
  const forged = {
    readPosture: () => ({ mode: "controller" as const, source: "forged" }),
    isInteractive: () => true,
    resolveTarget: () => true,
    env: { TIDE_ALLOW_NON_INTERACTIVE_RUN: "1" },
  }
  for (const attempt of [
    () => sendKeysViaHerdr("1-2", "pwned", { runner, gate: forged }),
    () => runInHerdrPane("1-2", "pwned", { runner, gate: forged }),
  ]) {
    await assert.rejects(
      attempt,
      (err: unknown) =>
        err instanceof TideError && /not branded by trustSteerGateProbes/.test(err.message),
    )
  }
  // spreading a branded object DROPS the brand (non-enumerable) — re-trust or refuse
  await assert.rejects(
    () => sendKeysViaHerdr("1-2", "pwned", { runner, gate: { ...openGate } }),
    (err: unknown) => err instanceof TideError && /not branded/.test(err.message),
  )
  assert.equal(calls.length, 0, "no forged steer ever touched the multiplexer")
})

test("steer gate refuses by default posture: no herdr command runs, all reasons named", async () => {
  const { calls, runner } = recordingRunner(() => "")
  await assert.rejects(
    () =>
      sendKeysViaHerdr("1-2", "deploy now", {
        runner,
        gate: trustSteerGateProbes({
          readPosture: () => ({ mode: "observer" as const, source: "test" }),
          isInteractive: () => false,
          resolveTarget: () => true,
          env: {},
        }),
      }),
    (err: unknown) =>
      err instanceof TideError &&
      /steer gate refused/.test(err.message) &&
      /ACTIVE_CONTROLLER/.test(err.message) &&
      /interactive local terminal/.test(err.message),
  )
  assert.equal(calls.length, 0, "a refused steer must never touch the multiplexer")
})

test("raw-id steers verify liveness against `pane list`; a dead id is refused", async () => {
  const { calls, runner } = recordingRunner((args) =>
    args[0] === "pane" && args[1] === "list" ? json(paneListLive074) : "",
  )
  const posture = trustSteerGateProbes({
    readPosture: openGate.readPosture,
    isInteractive: openGate.isInteractive,
    env: {},
  })

  // w1:p1 is in the live inventory → gate passes, steer runs
  const ok = await sendKeysViaHerdr("w1:p1", "hello", { runner, gate: posture })
  assert.equal(ok.target, "w1:p1")
  assert.ok(calls.some((c) => c[1] === "pane" && c[2] === "list"), "liveness probe ran")

  // w9:p9 is not → refused before any send
  await assert.rejects(
    () => sendKeysViaHerdr("w9:p9", "hello", { runner, gate: posture }),
    (err: unknown) => err instanceof TideError && /not currently resolved/.test(err.message),
  )
  assert.equal(
    calls.filter((c) => c[2] === "send-text").map((c) => c[3]).join(","),
    "w1:p1",
    "only the live target was ever typed into",
  )
})

test("duplicate pane labels are a hard refusal; { workspace } scoping disambiguates", async () => {
  const { runner } = recordingRunner(() => json(paneListDuplicates))
  await assert.rejects(
    () => resolveHerdrPaneId("deploy-lane", { runner }),
    (err: unknown) =>
      err instanceof TideError &&
      /duplicate herdr pane label "deploy-lane"/.test(err.message) &&
      err.message.includes("w1:p2") &&
      err.message.includes("w3:p5"),
  )
  assert.equal(await resolveHerdrPaneId("deploy-lane", { runner, workspace: "w3" }), "w3:p5")
})

test("label matching is NFC-normalized (composed input finds the NFD-stored label)", async () => {
  const { runner } = recordingRunner(() => json(paneListDuplicates))
  // fixture stores "café-lane" (NFD); the caller types the composed form
  assert.equal(await resolveHerdrPaneId("café-lane", { runner }), "w2:p4")
})

test("the dead `title` fallback is gone: a title-only match no longer resolves", async () => {
  const { runner } = recordingRunner(() =>
    json({ result: { panes: [{ pane_id: "9-9", title: "ghost-lane" }], type: "pane_list" } }),
  )
  await assert.rejects(
    () => resolveHerdrPaneId("ghost-lane", { runner }),
    (err: unknown) => err instanceof TideError && /no herdr pane labeled "ghost-lane"/.test(err.message),
  )
})

test("ids returned by label resolution are NEVER re-normalized (future id shapes pass through)", async () => {
  const { calls, runner } = recordingRunner((args) =>
    args[0] === "pane" && args[1] === "list"
      ? json({ result: { panes: [{ pane_id: "future:shape:9", label: "future-lane" }], type: "pane_list" } })
      : "",
  )
  const result = await sendKeysViaHerdr("", "hello", {
    paneLabel: "future-lane",
    runner,
    gate: trustSteerGateProbes({
      readPosture: openGate.readPosture,
      isInteractive: openGate.isInteractive,
      env: {},
    }),
  })
  assert.equal(result.target, "future:shape:9")
  assert.deepEqual(
    calls.filter((c) => c[2] === "send-text").map((c) => c[3]),
    ["future:shape:9"],
  )
})

test("getHerdrSnapshot: one `api snapshot` call, result.snapshot unwrap, live shape", async () => {
  const { calls, runner } = recordingRunner(() => json(apiSnapshotLive074))
  const snap = await getHerdrSnapshot({ runner })

  assert.deepEqual(calls, [["herdr", "api", "snapshot"]])
  assert.equal(snap.version, "0.7.4")
  assert.equal(snap.protocol, 16)
  assert.equal(snap.focused_workspace_id, "w7")
  assert.equal(snap.focused_tab_id, "w7:t3")
  assert.equal(snap.focused_pane_id, "w7:p3")
  assert.equal(snap.workspaces?.length, 2)
  assert.equal(snap.workspaces?.[1]?.label, "tide-runtime-control-plane")
  assert.equal(snap.tabs?.[0]?.label, "multiplexers")
  // the letter-suffix pane id round-trips untouched
  const letterPane = snap.panes?.find((p) => p.pane_id === "w2:pE")
  assert.ok(letterPane, "letter-suffix pane id must survive the snapshot")
  // agents rows share the pane shape (minus scroll) and carry agent_status
  assert.equal(snap.agents?.[0]?.agent, "claude")
  assert.equal(snap.agents?.[0]?.agent_status, "working")
})

test("getHerdrSnapshot rejects an unexpected JSON shape", async () => {
  const { runner } = recordingRunner(() => json({ id: "cli:api:snapshot", result: {} }))
  await assert.rejects(
    () => getHerdrSnapshot({ runner }),
    (err: unknown) => err instanceof TideError && /unexpected JSON shape/.test(err.message),
  )
})

test("describeHerdrCapabilities derives protocol, methods, and flags from the live schema doc", async () => {
  const { calls, runner } = recordingRunner(() => json(apiSchemaLive074))
  const caps = await describeHerdrCapabilities({ runner })

  assert.deepEqual(calls, [["herdr", "api", "schema", "--json"]])
  assert.equal(caps.multiplexer, "herdr")
  assert.equal(caps.available, true)
  assert.equal(caps.protocol, 16)
  assert.equal(caps.schema_version, 1)
  // the fixture carries the COMPLETE live advertisement (85 methods), not a
  // subset curated around the flags (W10c) — the derivations run against the
  // same surface the real server presents.
  assert.equal(caps.methods.length, 85)
  assert.deepEqual([...caps.methods].sort(), caps.methods, "methods arrive sorted")
  assert.ok(caps.methods.includes("session.snapshot"))
  assert.ok(caps.methods.includes("worktree.remove"), "methods beyond the flag inputs survive extraction")
  // every derived MISSION-vocabulary flag is true against the live method set
  assert.equal(caps.inventory, true)
  assert.equal(caps.snapshot, true)
  assert.equal(caps.labels, true)
  assert.equal(caps.agents, true)
  assert.equal(caps.wait_output, true)
  assert.equal(caps.wait_events, true)
  // advertised ≠ authorized (W10b): the server advertises lifecycle methods
  // (incl. workspace.close) but this client is not authorized to drive them.
  assert.equal(caps.lifecycle_advertised, true)
  assert.equal(caps.lifecycle_authorized, false)
  assert.equal(caps.reason, undefined)
})

test("describeHerdrCapabilities flags drop when the advertised methods shrink", async () => {
  const reduced = {
    ...apiSchemaLive074,
    schemas: {
      request: {
        oneOf: [{ properties: { method: { const: "pane.list", type: "string" } }, type: "object" }],
      },
    },
  }
  const { runner } = recordingRunner(() => json(reduced))
  const caps = await describeHerdrCapabilities({ runner })
  assert.equal(caps.available, true)
  assert.deepEqual(caps.methods, ["pane.list"])
  assert.equal(caps.inventory, false, "pane.list alone is not full inventory")
  assert.equal(caps.snapshot, false)
  assert.equal(caps.lifecycle_advertised, false)
  assert.equal(caps.lifecycle_authorized, false)
})

test("describeHerdrCapabilities never throws: failed probe → available:false with reason", async () => {
  const enoent: HerdrCommandRunner = async () => {
    throw Object.assign(new Error("spawn herdr ENOENT"), { code: "ENOENT" })
  }
  const down = await describeHerdrCapabilities({ runner: enoent })
  assert.equal(down.available, false)
  assert.ok(down.reason && /ENOENT/.test(down.reason))
  assert.deepEqual(down.methods, [])
  assert.equal(down.snapshot, false)

  const garbage = await describeHerdrCapabilities({ runner: async () => ({ stdout: "not json", stderr: "" }) })
  assert.equal(garbage.available, false)
  assert.ok(garbage.reason && /non-JSON/.test(garbage.reason))
})

test("non-JSON output from a JSON verb raises TideError", async () => {
  const { runner } = recordingRunner(() => "not json at all")
  await assert.rejects(
    () => listHerdrPanes({ runner }),
    (err: unknown) => err instanceof TideError && /returned non-JSON output/.test(err.message),
  )
})

test("getHerdrInventory: one call → workspaces + panes; tabs only on request, annotated", async () => {
  const respond = (args: readonly string[]) => {
    if (args[0] === "workspace") return json(workspaceList)
    if (args[0] === "pane") return json(paneListLive074)
    return json(tabList)
  }

  const lean = recordingRunner(respond)
  const inventory = await getHerdrInventory({ runner: lean.runner })
  assert.equal(inventory.multiplexer, "herdr")
  assert.ok(inventory.captured_at)
  assert.equal(inventory.workspaces[0]?.workspace_id, "1")
  assert.equal(inventory.panes.length, 2)
  assert.equal(inventory.panes[1]?.label, "ep137-smoke-target")
  assert.equal(inventory.tabs, undefined, "tabs leg must not run unrequested")
  assert.deepEqual(
    lean.calls.map((c) => c.slice(1, 3)),
    [["workspace", "list"], ["pane", "list"]],
  )

  const full = recordingRunner(respond)
  const withTabs = await getHerdrInventory({ runner: full.runner, includeTabs: true })
  assert.equal(withTabs.tabs?.length, 1)
  assert.equal(withTabs.tabs?.[0]?.tab_id, "1:1")
  assert.equal(withTabs.tabs?.[0]?.workspace_id, "1", "tab rows are annotated with their workspace")
  assert.ok(full.calls.some((c) => c[1] === "tab" && c[2] === "list" && c[4] === "1"))
})

test("getHerdrInventory propagates a failing leg as TideError", async () => {
  const runner: HerdrCommandRunner = async (_bin, args) => {
    if (args[0] === "pane") throw new Error("socket gone")
    return { stdout: json(workspaceList), stderr: "" }
  }
  await assert.rejects(
    () => getHerdrInventory({ runner }),
    (err: unknown) => err instanceof TideError && /herdr pane list failed/.test(err.message),
  )
})

test("resolveHerdrPaneId refuses to guess between duplicate labels", async () => {
  const { runner } = recordingRunner(() => json(paneListDuplicateLabels))
  await assert.rejects(
    () => resolveHerdrPaneId("build", { runner }),
    (err: unknown) =>
      err instanceof TideError &&
      /duplicate herdr pane label "build"/.test(err.message) &&
      err.message.includes("w1:p1") &&
      err.message.includes("w1:p2"),
  )
})

test("an explicit pane-rename label beats an earlier pane's title coincidence", async () => {
  const { runner } = recordingRunner(() => json(paneListTitleShadowsLabel))
  assert.equal(await resolveHerdrPaneId("deploy", { runner }), "w1:p2")
})

test("buildEpisodeSteerPlan dispatches on the pane-target format", () => {
  // Contract-legal herdr lane target → herdr plan, not the mangled "%w1:p2".
  const herdrPlan = buildEpisodeSteerPlan("tide", "w1:p2", "go", true)
  assert.equal(herdrPlan.lane_id, "tide")
  assert.equal(herdrPlan.multiplexer, "herdr")
  assert.deepEqual(herdrPlan.literal_command, ["pane", "send-text", "w1:p2", "go"])

  const legacyHerdrPlan = buildEpisodeSteerPlan("tide", "1-2", "go", true)
  assert.equal(legacyHerdrPlan.multiplexer, "herdr")

  // tmux targets keep the historical path byte-for-byte.
  const tmuxPlan = buildEpisodeSteerPlan("lane", "56", "go", true)
  assert.equal("multiplexer" in tmuxPlan, false)
  assert.deepEqual(tmuxPlan.literal_command, ["send-keys", "-l", "-t", "%56", "go"])
})

test("sendKeys rejects herdr-only options on the tmux path (wrong-pane hazard)", async () => {
  await assert.rejects(
    () => sendKeys("56", "x", { paneLabel: "tide-lane" }),
    (err: unknown) => err instanceof TideError && /herdr-only options/.test(err.message),
  )
})

test("renameHerdrPane sends pane rename argv (and resolves labels first)", async () => {
  const { calls, runner } = recordingRunner((args) =>
    args[0] === "pane" && args[1] === "list" ? json(paneListLive074) : "",
  )
  await renameHerdrPane("w1:p2", "fresh-label", { runner })
  assert.deepEqual(calls[0], ["herdr", "pane", "rename", "w1:p2", "fresh-label"])

  await renameHerdrPane("", "renamed-again", { paneLabel: "ep137-smoke-target", runner })
  assert.deepEqual(calls.at(-1), ["herdr", "pane", "rename", "w1:p3", "renamed-again"])
})

test("peek dispatches on multiplexer:'herdr' and splits recent-unwrapped text", async () => {
  const { calls, runner } = recordingRunner(() => "line one\nline two")
  const result = await peek("w1:p2", 25, { multiplexer: "herdr", runner })
  assert.deepEqual(calls[0], [
    "herdr", "pane", "read", "w1:p2", "--source", "recent-unwrapped", "--lines", "25",
  ])
  assert.deepEqual(result.lines, ["line one", "line two"])
  assert.equal(result.multiplexer, "herdr")
})

test("label-targeted peek reports the RESOLVED pane id, not the raw argument", async () => {
  const { calls, runner } = recordingRunner((args) =>
    args[0] === "pane" && args[1] === "list" ? json(paneListLive074) : "scrollback",
  )
  const result = await peek("", 10, { multiplexer: "herdr", paneLabel: "ep137-smoke-target", runner })
  assert.equal(result.pane, "w1:p3")
  // One list (resolution) + one read against the resolved id — no re-resolution inside read.
  assert.deepEqual(
    calls.map((c) => c.slice(1, 3)),
    [["pane", "list"], ["pane", "read"]],
  )
  assert.equal(calls[1]?.[3], "w1:p3")
})

test("multi-line messages cannot re-leak argv through a Command failed message", async () => {
  const execErr = Object.assign(
    new Error("Command failed: herdr pane send-text w1:p2 line-one\nsecret-line-two\nsecret-line-three"),
    { code: 1, stderr: "" },
  )
  const runner: HerdrCommandRunner = async () => {
    throw execErr
  }
  await assert.rejects(
    () => sendKeysViaHerdr("w1:p2", "line-one\nsecret-line-two\nsecret-line-three", { runner, gate: openGate }),
    (err: unknown) =>
      err instanceof TideError &&
      err.message.includes("exit code 1") &&
      !err.message.includes("secret-line-two") &&
      !err.message.includes("secret-line-three"),
  )
})

test("a failing submit step names the step and leaves the literal text typed", async () => {
  let callCount = 0
  const runner: HerdrCommandRunner = async () => {
    callCount++
    if (callCount === 2) throw new Error("socket gone")
    return { stdout: "", stderr: "" }
  }
  await assert.rejects(
    () => sendKeysViaHerdr("1-2", "x", { runner, gate: openGate }),
    (err: unknown) =>
      err instanceof TideError &&
      /submitting Enter; literal text was typed but left unsubmitted/.test(err.message),
  )
})

// ── The session is part of the address (2026-08-05) ─────────────────────────
//
// Paid for by a live card. `cf66ab5d` was published from a herdr pane and the
// portal's Steer button answered "that pane is gone — nothing was typed" while
// the pane was alive and printing. Nothing was gone: every verb in this module
// invoked `herdr` bare, which reaches the `default` session and only that one,
// so a session-scoped id from anywhere else was asked of the wrong session.
//
// These tests pin the argv, because the argv IS the bug: a session carried in a
// field but not in the command line is a session that was never used.

test("a named session prefixes --session on BOTH send-keys legs", async () => {
  const { calls, runner } = recordingRunner(() => "")
  const result = await sendKeys("w1:p2", "deploy now", {
    multiplexer: "herdr",
    session: "stcbot",
    runner,
    gate: openGate,
  })

  assert.deepEqual(calls[0], ["herdr", "--session", "stcbot", "pane", "send-text", "w1:p2", "deploy now"])
  assert.deepEqual(calls[1], ["herdr", "--session", "stcbot", "pane", "send-keys", "w1:p2", "Enter"])
  assert.equal(result.multiplexer === "herdr" && result.session, "stcbot")
})

test("no session keeps the historical argv byte-for-byte (default session)", async () => {
  const { calls, runner } = recordingRunner(() => "")
  const result = await sendKeys("w1:p2", "hello", { multiplexer: "herdr", runner, gate: openGate })

  assert.deepEqual(calls[0], ["herdr", "pane", "send-text", "w1:p2", "hello"])
  assert.equal("session" in result, false)
})

test("the previewed argv and the executed argv carry the same session", async () => {
  // A plan that shows one command and runs another is how a human verifies the
  // wrong thing and concludes the right thing.
  const plan = buildHerdrSendKeysPlan("w1:p2", "hello", true, undefined, "stcbot")
  const { calls, runner } = recordingRunner(() => "")
  await sendKeys("w1:p2", "hello", { multiplexer: "herdr", session: "stcbot", runner, gate: openGate })

  assert.deepEqual(plan.literal_command, calls[0].slice(1))
  assert.deepEqual(plan.submit_command, calls[1].slice(1))
})

test("the liveness probe asks the SAME session the keys would go to", async () => {
  // The refusal William saw came from this probe. It must not ask `default`
  // about an id scoped elsewhere, or a live pane reports itself dead.
  const { calls, runner } = recordingRunner((args) =>
    args.includes("list") ? json(paneList) : "",
  )
  // Deliberately NOT `openGate`: that one answers the liveness question itself,
  // which is the question under test. This gate answers the other two and lets
  // the real `herdr pane list` probe run.
  const probingGate = trustSteerGateProbes({
    readPosture: () => ({ mode: "controller" as const, source: "test" }),
    isInteractive: () => true,
    env: {},
  })
  await sendKeysViaHerdr("1-2", "hello", { session: "stcbot", runner, gate: probingGate })
  const listCall = calls.find((c) => c.includes("list"))
  assert.deepEqual(listCall, ["herdr", "--session", "stcbot", "pane", "list"])
})

test("a herdr read is session-scoped too — a peek must not ask default", async () => {
  const { calls, runner } = recordingRunner(() => "screen text")
  await peek("w1:p2", 12, { multiplexer: "herdr", session: "stcbot", runner })
  assert.equal(calls[0][0], "herdr")
  assert.deepEqual(calls[0].slice(1, 3), ["--session", "stcbot"])
})

test('sendKeys refuses "session" on the tmux path rather than ignoring it', async () => {
  // tmux pane ids are server-global, so a session is not needed there — and
  // silently accepting one would be the same shape of lie this file just fixed.
  await assert.rejects(
    () => sendKeys("56", "hello", { session: "stcbot", gate: openGate }),
    (err: unknown) => err instanceof TideError && /herdr-only/.test((err as Error).message),
  )
})
