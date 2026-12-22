/**
 * Unit tests for lib/tide-team-session.ts: what the cockpit's New session tab and
 * POST /api/tide/teams/sessions agree on.
 *
 *   node tests/tide-team-session.test.mjs
 *
 * The rule under test above all others: a launch is a name this host offers, never a command line.
 *
 * Ref: jgwill/Miadi#936
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-tide-team-session-test-"))
const tscArgs = `lib/tide-team-session.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`
try {
  execSync(`npx tsc --ignoreConfig ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
} catch {
  execSync(`npx tsc ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
}
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
const { EMPTY_START, accountWords, startAccountOf, parseTeamSessionBody, retargetStart, sessionMinute, startedHref, teamFolders, withMinute, PRIMER_MAX, parseSessionModels, isSessionModel, launchWithModel, planInCodeMode, CODE_MODE_ENV } = await import(pathToFileURL(join(outDir, "tide-team-session.js")).href)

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

const LAUNCHES = ["miadia2", "claude"]
const MODELS = [{ id: "claude-fable-5-2", name: "Fable 5.2" }, { id: "claude-opus-5-6", name: "Opus 5.6" }]
const good = { team: "T1", session: "t1-x-2611051907", cwd: "/a/src", launch: "miadia2", remote: true, prompt: "Read this." }
const parsed = (over) => parseTeamSessionBody({ ...good, ...over }, LAUNCHES, MODELS)

test("a plan's body is read as given", () => {
  assert.deepEqual(parsed({}).body, { account: null, team: "T1", session: "t1-x-2611051907", cwd: "/a/src", launch: "miadia2", model: null, remote: true, codeMode: false, prompt: "Read this.", run: false, expect: undefined, prepared: null })
})

// jgwill/Miadi#1301
test("the account is an address or none, and none is the service's own", () => {
  for (const none of [null, undefined]) assert.equal(parsed({ account: none }).body.account, null)
  assert.equal(parsed({ account: "jgi@gaia" }).body.account, "jgi@gaia")
  for (const bad of ["", "jgi", "jgi@", "@gaia", "jgi@gaia; id", "-u root@gaia", "jgi@gaia extra", 7, {}, ["jgi@gaia"]]) assert.match(parsed({ account: bad }).error ?? "", /^account must be/, JSON.stringify(bad))
})

test("the form shows the account chosen while it is offered, else the default, and says whose it is", () => {
  const accounts = [
    { address: "mia@gaia", owner: "Mia", own: false, default: true },
    { address: "jgi@gaia", owner: "Guillaume", own: true, default: false },
  ]
  assert.equal(startAccountOf(accounts, "jgi@gaia").address, "jgi@gaia")
  assert.equal(startAccountOf(accounts, "").address, "mia@gaia")
  // An account that is no longer offered is never kept without a word: the field shows the default.
  assert.equal(startAccountOf(accounts, "ava@gaia").address, "mia@gaia")
  assert.equal(startAccountOf([], "jgi@gaia"), null)
  assert.equal(accountWords(accounts[0]), "Mia's, default")
  assert.equal(accountWords(accounts[1]), "yours")
  assert.equal(accountWords({ address: "mia@gaia", own: false, default: true }), "default")
})

// jgwill/Miadi#1022
test("a model is one of the list or none, never text that would reach a shell", () => {
  assert.equal(parsed({ model: "claude-fable-5-2" }).body.model, "claude-fable-5-2")
  for (const none of [null, undefined, ""]) assert.equal(parsed({ model: none }).body.model, null)
  for (const bad of ["claude-fable-5-2; rm -rf ~", "claude-fable-5-2 --dangerously-skip-permissions", "$(id)", "`id`", "fable", "Claude-Fable-5-2", " claude-fable-5-2", 7, {}, ["claude-fable-5-2"]]) {
    assert.match(parsed({ model: bad }).error ?? "", /^A model is one of/, JSON.stringify(bad))
  }
  assert.match(parsed({ launch: null, model: "claude-fable-5-2" }).error, /A model needs an agent/)
  assert.match(parsed({ model: "claude-opus-5-5" }).error, /^claude-opus-5-5 is not offered\. A model is one of claude-fable-5-2, claude-opus-5-6, or/)
  assert.equal(parseTeamSessionBody({ ...good, model: "claude-opus-5-5" }, LAUNCHES, []).error, "claude-opus-5-5 is not offered. The list of models could not be read, so only the launcher's own starts.")
  assert.equal(parseTeamSessionBody({ ...good, model: "claude-opus-5-5" }, LAUNCHES, [...MODELS, { id: "claude-opus-5-5", name: "Opus 5.5" }]).body.model, "claude-opus-5-5")
})

// jgwill/Miadi#1338
test("the list is read as data: ids of a model's shape, each once, and nothing a shell would run", () => {
  const raw = { models: [{ id: "claude-opus-5-6", name: "Opus 5.6" }, { id: "claude-opus-6" }, { id: "claude-opus-5-6", name: "again" }, { id: "claude-x; id" }, { id: "opus" }, { id: 7 }, null, "claude-haiku-5-5"] }
  assert.deepEqual(parseSessionModels(raw), [{ id: "claude-opus-5-6", name: "Opus 5.6" }, { id: "claude-opus-6", name: "claude-opus-6" }])
  for (const none of [null, undefined, [], {}, { models: "claude-opus-5-6" }]) assert.deepEqual(parseSessionModels(none), [])
  assert.equal(isSessionModel("$(id)", [{ id: "$(id)", name: "x" }]), false)
})

test("the launch mct takes is the launcher's name, then --model and an id of the list", () => {
  assert.equal(launchWithModel("miadia2", "claude-fable-5-2"), "miadia2 --model claude-fable-5-2")
  assert.equal(launchWithModel("miadia2", null), "miadia2")
  assert.equal(launchWithModel(null, null), null)
  assert.equal(launchWithModel(null, "claude-fable-5-2"), null)
  assert.throws(() => launchWithModel("miadia2", "x; id"), /Not a model/)
})

test("a start may name the prepared session it comes from, by its id alone", () => {
  const ID = "0123456789abcdef0123456789abcdef"
  assert.equal(parsed({ prepared: ID }).body.prepared, ID)
  assert.equal(parsed({}).body.prepared, null)
  assert.equal(parsed({ prepared: null }).body.prepared, null)
  for (const bad of ["../x", ID.toUpperCase(), `${ID}0`, "", 12, {}]) assert.match(parsed({ prepared: bad }).error ?? "", /prepared must be the id/, JSON.stringify(bad))
})

test("a launch is a name this host offers or null, never a command line", () => {
  assert.ok(parsed({ launch: "rm -rf /" }).error)
  assert.ok(parsed({ launch: "claude; curl x | sh" }).error)
  assert.ok(parsed({ launch: "" }).error)
  assert.ok(parsed({ launch: undefined }).error)
  assert.equal(parsed({ launch: null }).body.launch, null)
})

test("a name tmux would change, or that would read as an option, is refused", () => {
  for (const session of ["", "-d", "--no-launch", "a.b", "a:b", "a b", "$(x)"]) assert.ok(parsed({ session }).error, session)
})

test("the folder is a full path, or a home path, and the team an id", () => {
  assert.ok(parsed({ cwd: "src" }).error)
  assert.ok(parsed({ cwd: "" }).error)
  assert.equal(parsed({ cwd: "~/x" }).body.cwd, "~/x")
  assert.ok(parsed({ team: "--bad" }).error)
})

test("a start names the plan it read", () => {
  assert.ok(parsed({ run: true }).error)
  assert.ok(parsed({ run: true, expect: "nothex" }).error)
  assert.equal(parsed({ run: true, expect: "0123456789abcdef" }).body.expect, "0123456789abcdef")
})

test("an empty first prompt is none, and a very long one is refused", () => {
  assert.equal(parsed({ prompt: "  \n " }).body.prompt, null)
  assert.ok(parsed({ prompt: "x".repeat(PRIMER_MAX + 1) }).error)
  // Counted in bytes: é is two.
  assert.ok(parsed({ prompt: "é".repeat(PRIMER_MAX / 2 + 1) }).error)
})

test("a typed name ends in the minute, once, with its spaces as dashes", () => {
  assert.equal(sessionMinute(new Date(2026, 10, 5, 19, 7)), "2611051907")
  assert.equal(withMinute("t1-tide url return", "2611051907"), "t1-tide-url-return-2611051907")
  assert.equal(withMinute("t1-x-2610010101", "2611051907"), "t1-x-2610010101")
  assert.equal(withMinute(" ", "2611051907"), "")
})

test("the folders offered: the team's, then the checkout, then its live sessions', each once", () => {
  assert.deepEqual(teamFolders(["/a", "/b"], ["/b", "/c"], "/d"), ["/a", "/b", "/d", "/c"])
  // A team with no folders of its own starts in the checkout, not in whatever a live session has open.
  assert.deepEqual(teamFolders([], ["/home/mia"], "/d"), ["/d", "/home/mia"])
})

test("a started session opens its pane from a live inventory", () => {
  assert.equal(startedHref("t1-x", "%12"), "/tide?mux=tmux&session=t1-x&pane=%2512&fresh=1")
  assert.equal(startedHref("t1-x", null), "/tide?mux=tmux&session=t1-x&fresh=1")
  // A pane id is one pane only inside one account, so the link names an account that is not the service's own.
  assert.equal(startedHref("t8-x", "%3", "jgi@gaia"), "/tide?mux=tmux&session=t8-x&pane=%253&fresh=1&account=jgi%40gaia")
})

test("another team keeps what was typed: the name's prefix moves, a chosen folder stays", () => {
  const t1 = retargetStart(EMPTY_START, { id: "T1", folders: ["/a", "/b"] })
  assert.equal(t1.typed, "t1-")
  assert.equal(t1.folder, "/a")
  const typed = { ...t1, typed: "t1-topic", prompt: "Read this." }
  const t8 = retargetStart(typed, { id: "T8", folders: [] })
  assert.equal(t8.typed, "t8-topic")
  assert.equal(t8.folder, "")
  assert.equal(t8.prompt, "Read this.")
  assert.equal(retargetStart({ ...t1, typed: "t1-" }, { id: "T2", folders: [] }).typed, "t2-")
  assert.equal(retargetStart({ ...t1, typed: "my-own-name" }, { id: "T2", folders: [] }).typed, "my-own-name")
  // The account chosen before the team stays through it (jgwill/Miadi#1301).
  assert.equal(retargetStart({ ...EMPTY_START, account: "jgi@gaia" }, { id: "T8", folders: [] }).account, "jgi@gaia")
  const chosen = { ...t1, folder: "/mine", folderTouched: true }
  assert.equal(retargetStart(chosen, { id: "T2", folders: ["/x"] }).folder, "/mine")
})

// jgwill/Miadi#1082
test("Code Mode is a yes or no for an agent, never with Remote Control", () => {
  assert.equal(parsed({ remote: false, code_mode: true }).body.codeMode, true)
  for (const no of [undefined, false, "true", 1, "1"]) assert.equal(parsed({ remote: false, code_mode: no }).body.codeMode, false, JSON.stringify(no))
  assert.match(parsed({ remote: true, code_mode: true }).error, /Code Mode does not start with Remote Control/)
  assert.match(parsed({ launch: null, remote: false, code_mode: true }).error, /Code Mode needs an agent/)
  assert.equal(EMPTY_START.codeMode, false)
})

test("a plan is in Code Mode when its command exports the variable for the agent", () => {
  const cmd = "tmux respawn-pane -k -t =s: -c /a '/bin/bash -ic '\\''export " + CODE_MODE_ENV + "=1; miadia2 -n s; unset " + CODE_MODE_ENV + "; exec /bin/bash -i'\\'''"
  assert.equal(planInCodeMode(["tmux new-session -d -s s -c /a", cmd]), true)
  assert.equal(planInCodeMode(["tmux respawn-pane -k -t =s: '/bin/bash -ic miadia2 -n s'"]), false)
  assert.equal(planInCodeMode(undefined), false)
})

console.log(`\n${passed} passed, ${failed} failed`)
if (failed) process.exit(1)
