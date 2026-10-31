/**
 * Unit tests for lib/tide-drafts.ts — what GET /api/tide/drafts gives each reader
 * of a draft being prepared (Episode 548 S2, pre-session-draft-audience.md).
 *
 * The rule under test above all others: no `text` key, and none of a draft's
 * words, ever reaches the client, whoever asks.
 *
 *   node tests/tide-drafts.test.mjs
 *
 * Ref: jgwill/Miadi#691
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-tide-drafts-test-"))

const tscArgs = `lib/tide-drafts.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`
try {
  execSync(`npx tsc --ignoreConfig ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
} catch {
  execSync(`npx tsc ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
}
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))

const { projectDraft, projectDrafts, seatedAddresses, seatedTarget, changedAgo } = await import(
  pathToFileURL(join(outDir, "tide-drafts.js")).href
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

const WORDS = "please refactor app/tide and paste ghp_SECRET into the env"
const CEREMONY = "miadi-ceremony://2391ad4f-6dbb-4823-bcda-a784c3dae857"
const CIRCLE = "miadi-circle://circle:1791110394383:jj1ql8"

/** A row as `tide drafts list --json --text` would print it: the words included. */
const mctgo = (over = {}) => ({
  id: "815c1c5433c0",
  subject: "draft:815c1c5433c0",
  state: "parked",
  kind: "mctgo",
  pane: "mctgo-2610300833:0.0",
  team: "T5",
  target_session: "t5-tide-multi-user-support",
  session_id: "d7ffa698-340e-4ab0-b9cd-c70f87857486",
  labels: {
    paths: ["app/tide/", "/workspace/repos/jgwill/miadi-orchestration-kit/packages/miadi/deb/"],
    packages: ["@miadi/tide"],
    repositories: ["jgwill/miadi-orchestration-kit"],
    issues: ["jgwill/Miadi#691"],
    addresses: ["miadi-chronicle://548", "miadi-review://d04556fd-b698-447e-95d2-7db2d03a379d", CEREMONY, CIRCLE, "miadi-tracing://eng/prompt/x"],
    team: "T5",
  },
  version: 3,
  chars: 1470,
  in_view: false,
  reason: "out of view",
  opened_at: "2026-10-30T12:56:09.097891+00:00",
  changed_at: "2026-10-31T06:04:23.248066+00:00",
  closed_at: null,
  text: WORDS,
  words: WORDS,
  ...over,
})
const shell = (id, changed = "2026-10-31T05:00:00+00:00") => ({
  ...mctgo({ id, kind: "shell", team: null, target_session: null, session_id: null, labels: {} }),
  pane: "episode-339-mia-companion:0.0",
  changed_at: changed,
})

for (const reach of ["author", "observer"]) {
  test(`${reach}: no text key and none of the words reach the client`, () => {
    const listing = projectDrafts([mctgo(), shell("930bd3871d71")], { reach, shell: true, openable: new Set([CEREMONY, CIRCLE]) })
    const wire = JSON.stringify(listing)
    assert.equal(wire.includes(WORDS), false)
    assert.equal(wire.includes("ghp_SECRET"), false)
    for (const card of listing.drafts) {
      assert.equal("text" in card, false)
      assert.equal("words" in card, false)
      assert.equal("chars" in card, false)
      assert.equal("subject" in card, false)
    }
  })
}

test("author: pane, whole session id, reason and every label", () => {
  const card = projectDraft(mctgo(), "author")
  assert.equal(card.pane, "mctgo-2610300833:0.0")
  assert.equal(card.session_id, "d7ffa698-340e-4ab0-b9cd-c70f87857486")
  assert.equal(card.session_short, "d7ffa698")
  assert.equal(card.reason, "out of view")
  assert.deepEqual(card.labels.issues, ["jgwill/Miadi#691"])
  assert.deepEqual(card.labels.repositories, ["jgwill/miadi-orchestration-kit"])
  assert.equal(card.labels.paths.length, 2)
  assert.equal(card.labels.addresses.length, 5)
  assert.equal(card.version, 3)
})

test("observer: no pane, no whole session id, no reason; the short id stays", () => {
  const card = projectDraft(mctgo(), "observer")
  for (const key of ["pane", "session_id", "reason"]) assert.equal(key in card, false, key)
  assert.equal(card.session_short, "d7ffa698")
  assert.equal(card.team, "T5")
  assert.equal(card.target_session, "t5-tide-multi-user-support")
  assert.equal(card.state, "parked")
})

test("observer: labels filtered by reach (F4)", () => {
  const unseated = projectDraft(mctgo(), "observer").labels
  assert.deepEqual(unseated.addresses, ["miadi-chronicle://548", "miadi-review://d04556fd-b698-447e-95d2-7db2d03a379d"])
  assert.deepEqual(unseated.packages, ["@miadi/tide"])
  assert.equal(unseated.team, "T5")
  for (const kind of ["paths", "repositories", "issues"]) assert.equal(kind in unseated, false, kind)

  const seated = projectDraft(mctgo(), "observer", new Set([CIRCLE])).labels
  assert.deepEqual(seated.addresses, ["miadi-chronicle://548", "miadi-review://d04556fd-b698-447e-95d2-7db2d03a379d", CIRCLE])
})

test("shell drafts: behind the toggle, and for the author only", () => {
  const rows = [mctgo(), shell("930bd3871d71"), shell("8822f6dfb15a")]
  const plain = projectDrafts(rows, { reach: "author" })
  assert.deepEqual(plain.drafts.map((d) => d.id), ["815c1c5433c0"])
  assert.equal(plain.shell, false)
  assert.equal(plain.shell_count, 2)

  const withShell = projectDrafts(rows, { reach: "author", shell: true })
  assert.equal(withShell.drafts.length, 3)
  assert.equal(withShell.shell, true)

  const observer = projectDrafts(rows, { reach: "observer", shell: true })
  assert.deepEqual(observer.drafts.map((d) => d.id), ["815c1c5433c0"])
  assert.equal(observer.shell, false)
  assert.equal("shell_count" in observer, false)
})

test("most recently changed first; rows without a hex id are dropped", () => {
  const rows = [shell("aaaa1111", "2026-10-31T01:00:00+00:00"), shell("bbbb2222", "2026-10-31T07:00:00+00:00"), { kind: "shell", id: "../x" }, null, "x"]
  const listing = projectDrafts(rows, { reach: "author", shell: true })
  assert.deepEqual(listing.drafts.map((d) => d.id), ["bbbb2222", "aaaa1111"])
})

test("seatedAddresses and seatedTarget name what the route checks against seats", () => {
  assert.deepEqual(seatedAddresses([mctgo(), shell("930bd3871d71"), null]), [CEREMONY, CIRCLE])
  assert.deepEqual(seatedTarget(CEREMONY), { kind: "ceremony", id: "2391ad4f-6dbb-4823-bcda-a784c3dae857" })
  assert.deepEqual(seatedTarget(CIRCLE), { kind: "circle", id: "circle:1791110394383:jj1ql8" })
  assert.equal(seatedTarget("miadi-chronicle://548"), null)
})

test("changedAgo", () => {
  const now = Date.parse("2026-10-31T07:00:00Z")
  assert.equal(changedAgo("2026-10-31T06:59:30Z", now), "just now")
  assert.equal(changedAgo("2026-10-31T06:56:00Z", now), "4m ago")
  assert.equal(changedAgo("2026-10-31T04:00:00Z", now), "3h ago")
  assert.equal(changedAgo("2026-10-29T06:00:00Z", now), "2d ago")
  assert.equal(changedAgo(null, now), "")
})

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
