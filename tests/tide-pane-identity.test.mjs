/**
 * Unit tests for lib/tide-pane-identity.ts — the rules that decide what a tide
 * cockpit pane is CALLED and how it is found.
 *
 * No test framework in this repo — same pattern as tests/nav-keys.test.mjs:
 * plain node + assert, compiling the single dependency-free TS file with the
 * repo's tsc and importing the emitted ESM.
 *
 *   node tests/tide-pane-identity.test.mjs
 *
 * Ref: jgwill/Miadi#300
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-tide-pane-identity-test-"))

// tsc 6 refuses a file on the command line while a tsconfig.json sits beside it
// unless told to ignore it; tsc 5 has no such flag. Try the modern form first so
// this keeps compiling on whichever the repo is pinned to today.
const tscArgs = `lib/tide-pane-identity.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`
try {
  execSync(`npx tsc --ignoreConfig ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
} catch {
  execSync(`npx tsc ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
}
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))

const { paneTitle, paneSearchText, herdrPaneSearchText, withPaneTitles, isGroupVisible, dayStamp } = await import(
  pathToFileURL(join(outDir, "tide-pane-identity.js")).href
)

let passed = 0
let failed = 0

function test(name, fn) {
  try {
    fn()
    passed += 1
    console.log(`  ok  ${name}`)
  } catch (err) {
    failed += 1
    console.error(`  FAIL ${name}`)
    console.error(`       ${err.message}`)
  }
}

/** A tmux pane as the cockpit holds it, with only the fields under test varied. */
function pane(overrides = {}) {
  return {
    tmux_pane: "%22",
    pid: 4321,
    cwd: "/a/src/Miadi-18",
    domain_id: "miadi",
    domain_confidence: 70,
    is_active: true,
    recent_commands: [],
    captured_at: "2026-09-13T00:00:00Z",
    ...overrides,
  }
}

console.log("\npaneTitle")

test("joins session and window with a colon, as tmux names them", () => {
  assert.equal(paneTitle({ session_name: "ironsilk", window_name: "cockpit" }), "ironsilk:cockpit")
})

test("falls back to whichever half is known", () => {
  assert.equal(paneTitle({ session_name: "ironsilk" }), "ironsilk")
  assert.equal(paneTitle({ window_name: "cockpit" }), "cockpit")
})

test("returns null — never '' — when nothing is known", () => {
  // The card branches on this. An empty string would render a blank lead slot
  // and silently rebuild the wall of identical rows.
  assert.equal(paneTitle({}), null)
  assert.equal(paneTitle({ session_name: "", window_name: "" }), null)
  assert.equal(paneTitle({ session_name: "   " }), null)
})

test("trims, so a padded tmux field does not render as padding", () => {
  assert.equal(paneTitle({ session_name: " ironsilk ", window_name: " cockpit " }), "ironsilk:cockpit")
})

console.log("\npaneSearchText")

test("matches the title a person now reads off the card", () => {
  const text = paneSearchText(pane({ session_name: "ironsilk", window_name: "cockpit" }))
  assert.ok(text.includes("ironsilk"))
  assert.ok(text.includes("cockpit"))
})

test("keeps the habits that predate titles — pane id, path, domain, command", () => {
  const text = paneSearchText(
    pane({ recent_commands: ["pnpm dev"], session_name: "ironsilk" }),
  )
  for (const needle of ["%22", "/a/src/miadi-18", "miadi", "pnpm dev"]) {
    assert.ok(text.includes(needle), `expected ${needle} in ${text}`)
  }
})

test("is lowercased once, so the caller compares a lowercased needle", () => {
  const text = paneSearchText(pane({ session_name: "IronSilk", cwd: "/A/SRC" }))
  assert.equal(text, text.toLowerCase())
  assert.ok(text.includes("ironsilk"))
})

test("finds a pane by the account its card names, and a pane with no account by everything else", () => {
  assert.ok(paneSearchText(pane({ account: { host: "gaia", user: "guillaume" } })).includes("guillaume@gaia"))
  assert.ok(!paneSearchText(pane()).includes("@"))
})

test("finds one account's session by its key, and not the session of that name in another account", () => {
  const key = "guillaume@gaia/l5-m3a"
  assert.ok(paneSearchText(pane({ session_name: "l5-m3a", account: { host: "gaia", user: "guillaume" } })).includes(key))
  assert.ok(!paneSearchText(pane({ session_name: "l5-m3a", account: { host: "gaia", user: "mia" } })).includes(key))
})

test("survives a pane with no domain and no commands", () => {
  assert.doesNotThrow(() =>
    paneSearchText(pane({ domain_id: null, recent_commands: [] })),
  )
})

console.log("\nherdrPaneSearchText")

test("matches a herdr pane by its durable label", () => {
  const text = herdrPaneSearchText({ pane_id: "w1:p2", label: "reviewer", agent_status: "working" })
  assert.ok(text.includes("reviewer"))
  assert.ok(text.includes("w1:p2"))
  assert.ok(text.includes("working"))
})

test("tolerates a row carrying nothing but an id", () => {
  assert.equal(herdrPaneSearchText({ pane_id: "w1:p2" }), "w1:p2")
})

console.log("\nwithPaneTitles")

test("grafts names from the live inventory onto an untitled snapshot pane", () => {
  const [joined] = withPaneTitles(
    [pane({ tmux_pane: "%22" })],
    [{ pane_id: "%22", session_name: "ironsilk", window_name: "cockpit" }],
  )
  assert.equal(paneTitle(joined), "ironsilk:cockpit")
})

test("normalises the % on BOTH sides — the deep-link bug in miniature", () => {
  // "%118" === "118" is false, which is why every tmux deep link once missed.
  const [fromBare] = withPaneTitles(
    [pane({ tmux_pane: "%118" })],
    [{ pane_id: "118", session_name: "stcbot", window_name: "main" }],
  )
  assert.equal(paneTitle(fromBare), "stcbot:main")

  const [fromPrefixed] = withPaneTitles(
    [pane({ tmux_pane: "118" })],
    [{ pane_id: "%118", session_name: "stcbot", window_name: "main" }],
  )
  assert.equal(paneTitle(fromPrefixed), "stcbot:main")
})

test("the snapshot's own name wins — it was collected, not joined", () => {
  const [joined] = withPaneTitles(
    [pane({ tmux_pane: "%22", session_name: "collected", window_name: "byTheDaemon" })],
    [{ pane_id: "%22", session_name: "stale", window_name: "fromTheCache" }],
  )
  assert.equal(paneTitle(joined), "collected:byTheDaemon")
})

test("never invents identity for a pane the inventory does not know", () => {
  const [untouched] = withPaneTitles(
    [pane({ tmux_pane: "%99" })],
    [{ pane_id: "%22", session_name: "ironsilk", window_name: "cockpit" }],
  )
  assert.equal(paneTitle(untouched), null)
  assert.equal(untouched.tmux_pane, "%99")
})

test("is a no-op when the inventory is unavailable, empty, or null", () => {
  const input = [pane()]
  assert.equal(withPaneTitles(input, null), input)
  assert.equal(withPaneTitles(input, undefined), input)
  assert.equal(withPaneTitles(input, []), input)
})

test("does not mutate the panes it is given", () => {
  const original = pane({ tmux_pane: "%22" })
  const [joined] = withPaneTitles(
    [original],
    [{ pane_id: "%22", session_name: "ironsilk", window_name: "cockpit" }],
  )
  assert.equal(original.session_name, undefined)
  assert.notEqual(joined, original)
})

test("carries the rest of the pane through untouched", () => {
  const [joined] = withPaneTitles(
    [pane({ tmux_pane: "%22", drift: "moved" })],
    [{ pane_id: "%22", session_name: "ironsilk", window_name: "cockpit" }],
  )
  assert.equal(joined.drift, "moved")
  assert.equal(joined.cwd, "/a/src/Miadi-18")
  assert.equal(joined.domain_confidence, 70)
})

test("tolerates a live row that knows only the session", () => {
  const [joined] = withPaneTitles(
    [pane({ tmux_pane: "%22" })],
    [{ pane_id: "%22", session_name: "ironsilk" }],
  )
  assert.equal(paneTitle(joined), "ironsilk")
})

console.log("\nisGroupVisible")

const browsing = { showUnknown: false, domainFilter: null, needle: "" }

test("hides the unknown group while browsing, shows it when asked", () => {
  assert.equal(isGroupVisible("unknown", browsing), false)
  assert.equal(isGroupVisible("unknown", { ...browsing, showUnknown: true }), true)
  assert.equal(isGroupVisible("miadi", browsing), true)
})

test("a search reaches unknown-domain panes, so a pane that exists is not '0 matches'", () => {
  assert.equal(isGroupVisible("unknown", { ...browsing, needle: "ava-langchainjs" }), true)
})

test("a chosen domain chip still narrows the search, unknown included", () => {
  const narrowed = { ...browsing, domainFilter: "miadi", needle: "ep343" }
  assert.equal(isGroupVisible("miadi", narrowed), true)
  assert.equal(isGroupVisible("unknown", narrowed), false)
  assert.equal(isGroupVisible("gaia", narrowed), false)
})

console.log("\npaneSearchText with a team")

test("finds a pane by its team's id and name", () => {
  const text = paneSearchText(pane({ session_name: "mctgo-2611220428-x" }), { id: "T8", name: "Software development" })
  assert.ok(text.includes("t8"))
  assert.ok(text.includes("software development"))
})

test("an unassigned team adds no words", () => {
  assert.equal(
    paneSearchText(pane(), { id: "unassigned", name: null }),
    paneSearchText(pane()),
  )
})

console.log("\ndayStamp")

test("spells the day yyMMdd, the stamp session names start with", () => {
  assert.equal(dayStamp(new Date(2026, 10, 22, 4, 30)), "261122")
})

test("pads single-digit months and days", () => {
  assert.equal(dayStamp(new Date(2027, 0, 5)), "270105")
})

test("finds a session started that day through paneSearchText", () => {
  const p = pane({ session_name: "mctgo-2611220428-t8-miadi", window_name: "claude" })
  assert.ok(paneSearchText(p).includes(dayStamp(new Date(2026, 10, 22))))
})

console.log(`\n${passed} passed, ${failed} failed\n`)
process.exit(failed === 0 ? 0 : 1)
