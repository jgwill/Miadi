// EP152 gate G6 — the node half of the tmux inventory covenant.
//
// test/fixtures/terminals.fixture.json is a frozen live capture of
// `tide operator terminals --format json` (gaia, tmux 3.4, ironsilk 0.9.30).
// These assertions pin the TideTerminalTarget field set, the tmux id shapes
// ($N/@N/%N), and the operator command strings, so a runtime or contract change
// that reshapes the inventory fails here first. The python half asserts the
// _TMUX_PANE_FORMAT field order against the same fixture.
//
// Fixture paths resolve from process.cwd() — `npm test` runs with the package
// directory as cwd (see the "test" script in package.json).

import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import type { TideTerminalTarget } from "../src/types"

const fixture = JSON.parse(
  readFileSync(join(process.cwd(), "test", "fixtures", "terminals.fixture.json"), "utf8"),
) as {
  tmux_pane_format_fields: string[]
  required_fields: string[]
  sample: TideTerminalTarget[]
}

const CANONICAL_PANE_FORMAT_FIELDS = [
  "session_id",
  "session_name",
  "window_id",
  "window_name",
  "pane_id",
  "pane_current_path",
  "pane_active",
  "session_attached",
  "pane_pid",
  "pane_current_command",
]

test("G6: fixture pane-format fields are the canonical 10, in order", () => {
  assert.deepEqual(fixture.tmux_pane_format_fields, CANONICAL_PANE_FORMAT_FIELDS)
})

test("G6: every sample entry carries exactly the covenanted field set", () => {
  for (const entry of fixture.sample) {
    assert.deepEqual(
      Object.keys(entry).sort(),
      [...fixture.required_fields].sort(),
      `field set for ${entry.pane_id}`,
    )
  }
})

test("G6: tmux id shapes and value types hold for every sample entry", () => {
  for (const entry of fixture.sample) {
    assert.match(entry.session_id, /^\$[0-9]+$/)
    assert.match(entry.window_id, /^@[0-9]+$/)
    assert.match(entry.pane_id, /^%[0-9]+$/)
    assert.equal(typeof entry.session_name, "string")
    assert.equal(typeof entry.cwd, "string")
    assert.equal(typeof entry.pane_active, "boolean")
    assert.equal(typeof entry.session_attached, "number")
    assert.equal(typeof entry.pid, "number")
    assert.equal(typeof entry.command, "string")
    assert.equal(typeof entry.domain_confidence, "number")
    assert.ok(entry.domain_id === null || typeof entry.domain_id === "string")
  }
})

test("G6: operator command strings derive from session/pane ids exactly", () => {
  for (const entry of fixture.sample) {
    assert.equal(entry.attach_command, `tmux attach -t ${entry.session_name}`)
    assert.equal(entry.switch_command, `tmux switch-client -t ${entry.session_name}`)
    assert.equal(entry.select_pane_command, `tmux select-pane -t ${entry.pane_id}`)
  }
})
