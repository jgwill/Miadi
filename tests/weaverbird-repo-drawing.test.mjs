/**
 * Weaverbird's repository drawing reader (rispecs/weaverbird/SPEC.md, lib/weaverbird/repo-drawing.ts).
 *
 * The claims: a drawing's rise:// address is read at the branch, pull request or commit it pins,
 * or where it lives now when it pins none; every answer carries the commit it read; only the
 * listed repositories and only drawing files are read; the GitHub token goes to GitHub and
 * nowhere else. GitHub is a fake (tests/helpers/fake-github.mjs).
 *
 * Run: node --experimental-transform-types --test tests/weaverbird-repo-drawing.test.mjs
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"
import { fakeGithub, ERD, ERD_PATH, FORK_SHA, MAIN_SHA, SHA } from "./helpers/fake-github.mjs"

registerRouteTestHooks()
const lib = await importRoute("lib/weaverbird/repo-drawing.ts")

const BASE = `rise://jgwill/Miadi/${ERD_PATH}`
const TOKEN = "test-gh-token-weaverbird"
const read = async (address, github = fakeGithub(), options = {}) => {
  const parsed = lib.parseDrawingAddress(address)
  assert.ok(parsed.ok, address)
  return { result: await lib.readRepoDrawing(parsed.value, { token: TOKEN, fetchImpl: github.impl, repositories: ["jgwill/Miadi"], ...options }), github }
}

test("an address pins a branch, a pull request, a commit, or nothing", () => {
  assert.deepEqual(lib.parseDrawingAddress(`${BASE}@feature/shorts-registration-spec`).value.ref, { kind: "ref", name: "feature/shorts-registration-spec" })
  assert.deepEqual(lib.parseDrawingAddress(`${BASE}@pull/1195`).value.ref, { kind: "pull", number: 1195 })
  assert.deepEqual(lib.parseDrawingAddress(`${BASE}@${SHA}`).value.ref, { kind: "ref", name: SHA })
  assert.deepEqual(lib.parseDrawingAddress(BASE).value.ref, { kind: "where-it-lives" })
  const v = lib.parseDrawingAddress(`${BASE}@pull/1195`).value
  assert.equal(v.repository, "jgwill/Miadi")
  assert.equal(v.path, ERD_PATH)
  assert.equal(v.kind, "erd")
})

test("only drawings, only rise:// addresses, no traversal", () => {
  for (const bad of ["https://github.com/jgwill/Miadi/blob/main/x.erdf.json", "rise://jgwill/Miadi/rispecs/AGENTS.md", "rise://jgwill/Miadi/rispecs/../x.erdf.json", `${BASE}@a/../b`, `${BASE}@.hidden`]) {
    const r = lib.parseDrawingAddress(bad)
    assert.equal(r.ok, false, bad)
    assert.equal(r.status, 400, bad)
  }
  assert.deepEqual(["a.smdf.json", "a.erdf.json", "a.sqdf.json", "a.dmdf.json", "a.sysdf.json", "a.json"].map(lib.weaverbirdKind), ["machine", "erd", "sequence", "decision", "system", null])
})

test("the repositories come from WEAVERBIRD_REPOSITORIES, else jgwill/Miadi; the token is the factory's first", () => {
  assert.deepEqual(lib.weaverbirdRepositories({}), ["jgwill/miadi"])
  assert.deepEqual(lib.weaverbirdRepositories({ WEAVERBIRD_REPOSITORIES: "jgwill/Miadi, jgwill/smcraft jgwill/Miadi" }), ["jgwill/miadi", "jgwill/smcraft"])
  assert.equal(lib.weaverbirdGithubToken({ GITHUB_TOKEN: "b", MIADI_FACTORY_GITHUB_TOKEN: "a" }), "a")
  assert.equal(lib.weaverbirdGithubToken({ GITHUB_PERSONAL_ACCESS_TOKEN: "c" }), "c")
  assert.equal(lib.weaverbirdGithubToken({}), undefined)
})

test("at a branch: the drawing, pinned to the commit the branch names, with the token sent to GitHub only", async () => {
  const { result, github } = await read(`${BASE}@feature/shorts-registration-spec`)
  assert.equal(result.ok, true)
  const d = result.drawing
  assert.equal(d.kind, "erd")
  assert.equal(d.name, "ShortsRegistration")
  assert.deepEqual(d.definition, ERD)
  assert.equal(d.source.commit, SHA)
  assert.equal(d.source.ref, "feature/shorts-registration-spec")
  assert.equal(d.source.found, "asked")
  assert.equal(d.source.url, `https://github.com/jgwill/Miadi/blob/${SHA}/${ERD_PATH}`)
  assert.ok(github.calls.length > 0)
  assert.ok(github.calls.every((c) => c.authorization === `Bearer ${TOKEN}`))
  assert.ok(!JSON.stringify(result).includes(TOKEN))
})

test("at pull/<n>: the pull request's head, in its fork when it comes from one", async () => {
  const own = (await read(`${BASE}@pull/1195`)).result
  assert.equal(own.drawing.source.found, "pull-request")
  assert.equal(own.drawing.source.commit, SHA)
  assert.equal(own.drawing.source.pull.number, 1195)
  const fork = (await read(`${BASE}@pull/1200`)).result
  assert.equal(fork.drawing.source.repository, "gerico/Miadi")
  assert.equal(fork.drawing.source.commit, FORK_SHA)
  assert.equal(fork.drawing.name, "FromTheFork")
  const none = (await read(`${BASE}@pull/9`)).result
  assert.equal(none.status, 404)
  assert.match(none.error, /No such pull request/)
})

test("with no pin: where it lives now, the default branch first, then an open pull request", async () => {
  const onBranch = (await read(BASE)).result
  assert.equal(onBranch.ok, true)
  assert.equal(onBranch.drawing.source.found, "pull-request")
  assert.equal(onBranch.drawing.source.ref, "feature/shorts-registration-spec")
  assert.equal(onBranch.drawing.source.commit, SHA)
  const merged = fakeGithub({ files: { [`jgwill/Miadi@${MAIN_SHA}:${ERD_PATH}`]: JSON.stringify(ERD) } })
  const onMain = (await read(BASE, merged)).result
  assert.equal(onMain.drawing.source.found, "default-branch")
  assert.equal(onMain.drawing.source.commit, MAIN_SHA)
  const nowhere = (await read("rise://jgwill/Miadi/rispecs/none/none.erdf.json")).result
  assert.equal(nowhere.status, 404)
  assert.ok(nowhere.checked.length >= 2)
})

test("a repository outside the list answers as one that does not exist, and GitHub is not asked", async () => {
  const github = fakeGithub()
  const parsed = lib.parseDrawingAddress("rise://someone/private/x.erdf.json@main")
  const result = await lib.readRepoDrawing(parsed.value, { token: TOKEN, fetchImpl: github.impl, repositories: ["jgwill/Miadi"] })
  assert.equal(result.status, 404)
  assert.equal(result.error, "No such drawing")
  assert.equal(github.calls.length, 0)
})

test("a missing ref or file is 404, a file over 1.5 MB 413, a file that is not JSON 422, GitHub down 502", async () => {
  assert.equal((await read(`${BASE}@no-such-branch`)).result.status, 404)
  assert.equal((await read(`rise://jgwill/Miadi/rispecs/x/none.erdf.json@main`)).result.status, 404)
  const big = fakeGithub({ files: { [`jgwill/Miadi@${SHA}:${ERD_PATH}`]: JSON.stringify({ pad: "x".repeat(1_600_000) }) } })
  assert.equal((await read(`${BASE}@${SHA}`, big)).result.status, 413)
  const broken = fakeGithub({ files: { [`jgwill/Miadi@${SHA}:${ERD_PATH}`]: "{ not json" } })
  assert.equal((await read(`${BASE}@${SHA}`, broken)).result.status, 422)
  const down = (await read(`${BASE}@main`, fakeGithub({ down: true }))).result
  assert.equal(down.status, 502)
  assert.equal(down.error, "GitHub not reached")
})

test("a state machine written wrapped is drawn as the machine itself", async () => {
  const path = "rispecs/x/wave.smdf.json"
  const machine = { settings: { name: "Wave" }, state: { name: "root", states: [] } }
  const github = fakeGithub({ files: { [`jgwill/Miadi@${MAIN_SHA}:${path}`]: JSON.stringify({ stateMachine: machine }) } })
  const { result } = await read(`rise://jgwill/Miadi/${path}@main`, github)
  assert.equal(result.drawing.kind, "machine")
  assert.deepEqual(result.drawing.definition, machine)
  assert.equal(result.drawing.name, "Wave")
})
