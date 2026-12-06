// The account a terminal runs in (jgwill/Miadi#1162): its definition in the schema, its
// address, and a terminal record read through the contract's types with its account unchanged.
// The runtime half (ironsilk writing the account, validated against this schema) is
// runtime/tide-runtime/tests/test_account.py.
//
// Run:  cd packages/tide-contract && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  tideAccountAddress,
  type ContextSnapshot,
  type TideAccount,
  type TideDraftEvent,
  type TideTerminalsResult,
} from "../src/index"

const pkgRoot = process.env.TIDE_CONTRACT_PKG_ROOT ?? process.cwd()
const schema = JSON.parse(readFileSync(join(pkgRoot, "schema", "tide-api.schema.json"), "utf8"))
const defs = schema.$defs

test("the account is { host, user }, both required, nothing else", () => {
  assert.deepEqual(defs.account.required, ["host", "user"])
  assert.equal(defs.account.additionalProperties, false)
  assert.deepEqual(Object.keys(defs.account.properties), ["host", "user"])
})

test("a pane, a terminal row and an agent name the one account definition, optionally", () => {
  for (const def of ["terminalContext", "terminalTarget", "paneAgent"]) {
    assert.equal(defs[def].properties.account.$ref, "#/$defs/account", def)
    assert.ok(!(defs[def].required ?? []).includes("account"), `${def}: producers before the field omit it`)
  }
})

test("host and user refuse an @, a space and the empty string, so an address splits back into its pair", () => {
  for (const key of ["host", "user"]) {
    const re = new RegExp(defs.account.properties[key].pattern)
    assert.ok(re.test("gaia") && re.test("mia") && re.test("guillaume"))
    for (const bad of ["", "mia@gaia", "a b"]) assert.ok(!re.test(bad), `${key} accepted ${JSON.stringify(bad)}`)
  }
})

test("an account's address is the id a draft event's local-user actor carries", () => {
  const account: TideAccount = { host: "gaia", user: "mia" }
  const actor: TideDraftEvent["actor"] = { kind: "local-user", id: tideAccountAddress(account) }
  assert.equal(actor.id, "mia@gaia")
})

test("a terminal record keeps its account through JSON and the contract's types", () => {
  const account = { host: "gaia", user: "guillaume" }
  const wire = JSON.stringify({
    snapshot_id: "s1",
    timestamp: "2026-12-02T10:30:00+00:00",
    domain_summary: {},
    terminals: [{
      tmux_pane: "%3", session_name: "first", window_name: "bash", window_index: 0, pane_index: 0,
      agent: { kind: "claude", state: "running", session_id: "0b5c", account },
      account, pid: 4242, cwd: "/home/guillaume", domain_id: null, domain_confidence: 0,
      is_active: true, recent_commands: [], captured_at: "2026-12-02T10:30:00+00:00",
    }],
  })
  const snapshot: ContextSnapshot = JSON.parse(wire)
  const [pane] = snapshot.terminals
  assert.deepEqual(pane.account, account)
  assert.deepEqual(pane.agent?.account, account)
  assert.equal(pane.account && tideAccountAddress(pane.account), "guillaume@gaia")

  const rows: TideTerminalsResult = JSON.parse(JSON.stringify([{ ...pane, terminal_id: "first", account }]))
  assert.deepEqual(rows[0].account, account)
})

test("a record from a producer before the field has no account, and nothing breaks", () => {
  const snapshot: ContextSnapshot = JSON.parse(JSON.stringify({
    snapshot_id: "s0", timestamp: "t", domain_summary: {},
    terminals: [{ tmux_pane: "%1", pid: 1, cwd: "/", domain_id: null, domain_confidence: 0,
      is_active: false, recent_commands: [], captured_at: "t" }],
  }))
  assert.equal(snapshot.terminals[0].account, undefined)
})
