/**
 * /pde reads the decompositions made in a git worktree of a configured workspace
 * (jgwill/Miadi#1150), against the real lib/pde/fs-store.ts and lib/pde/worktrees.ts:
 *
 *   - a decomposition only a worktree holds is listed, tagged with the workspace
 *     and the worktree's branch, and resolves by uuid;
 *   - one that a main checkout or an episode also holds is one decomposition,
 *     read from the main checkout or the episode;
 *   - one made after the last worktree pass resolves at once.
 *
 * Run:
 *   node --experimental-transform-types --test tests/pde-worktrees.test.mjs
 *
 * The repositories are real git repositories in a temp folder, with their own
 * config/stc-workspaces.json and chronicle root: nothing here reads the host's
 * workspaces, /srv/miadi or the network.
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { execFileSync } from "node:child_process"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({
  stubs: { "@/lib/tracer": "tracer.mjs", "@/lib/pde/tree-reader": "pde-tree-reader-none.mjs" },
})

const SHARED = "11111111-1111-4111-8111-111111111111" // committed: in the main checkout and in every worktree
const ONLY_WT = "22222222-2222-4222-8222-222222222222" // made in the feat/x worktree
const CHILD = "33333333-3333-4333-8333-333333333333" // made in the feat/x worktree, under the committed parent
const DETACHED = "44444444-4444-4444-8444-444444444444" // made in a detached worktree
const EPISODE_AND_WT = "55555555-5555-4555-8555-555555555555" // in an episode and in the feat/x worktree
const MONO_MAIN = "66666666-6666-4666-8666-666666666666" // workspace configured at a sub-folder of its repository
const MONO_WT = "77777777-7777-4777-8777-777777777777"
const LATER = "88888888-8888-4888-8888-888888888888" // made after the first worktree pass
const NOWHERE = "99999999-9999-4999-8999-999999999999"

const EPISODE = "2026-11-01-episode-900-worktree-fixture"

let tmp
let startCwd
let store
let worktrees
const paths = {}
const savedEnv = {}

function git(cwd, ...args) {
  return execFileSync(
    "git",
    ["-c", "user.name=pde-worktrees-test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "-c", "init.defaultBranch=main", ...args],
    { cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] },
  )
}

/** A decomposition folder in miaco's shape under `pdeRoot`. */
function decomposition(pdeRoot, stamp, uuid, { prompt = "a prompt", parent = null, under = null } = {}) {
  const dir = path.join(under ?? pdeRoot, `${stamp}--${uuid}`)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(
    path.join(dir, `pde-${uuid}.json`),
    JSON.stringify({ id: uuid, prompt, engine: "claude", result: { primary: { action: "read", target: "worktrees" }, secondary: [], ambiguities: [] } }),
  )
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify({ schema_version: 7, session_id: "s-" + uuid.slice(0, 8), parent_pde_id: parent }))
  return dir
}

before(async () => {
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "pde-worktrees-")))
  startCwd = process.cwd()
  for (const k of ["PDE_ROOTS", "PDE_SCAN_WORKTREES", "MIADI_CHRONICLE_ROOT"]) savedEnv[k] = process.env[k]
  delete process.env.PDE_ROOTS
  delete process.env.PDE_SCAN_WORKTREES

  // A repository whose root is the workspace, with two linked worktrees.
  paths.app = path.join(tmp, "app")
  fs.mkdirSync(paths.app)
  git(paths.app, "init", "-q")
  paths.sharedMain = decomposition(path.join(paths.app, ".pde"), "2611010101", SHARED, { prompt: "the main checkout's copy" })
  git(paths.app, "add", "-A")
  git(paths.app, "commit", "-q", "-m", "a committed decomposition")
  paths.feature = path.join(tmp, "wt", "app-feature")
  git(paths.app, "worktree", "add", "-q", "-b", "feat/x", paths.feature)
  paths.detached = path.join(tmp, "wt", "app-detached")
  git(paths.app, "worktree", "add", "-q", "--detach", paths.detached)

  const featurePde = path.join(paths.feature, ".pde")
  // The worktree's copy of the committed decomposition differs from the main checkout's.
  fs.writeFileSync(
    path.join(featurePde, `2611010101--${SHARED}`, `pde-${SHARED}.json`),
    JSON.stringify({ id: SHARED, prompt: "the worktree's copy", result: { primary: { action: "read", target: "worktrees" } } }),
  )
  decomposition(featurePde, "2611020202", ONLY_WT, { prompt: "made in the worktree" })
  decomposition(featurePde, "2611030303", CHILD, { parent: SHARED, under: path.join(featurePde, `2611010101--${SHARED}`) })
  decomposition(featurePde, "2611050505", EPISODE_AND_WT, { prompt: "the worktree's copy" })
  decomposition(path.join(paths.detached, ".pde"), "2611040404", DETACHED)

  // A repository whose workspace is one of its sub-folders.
  paths.mono = path.join(tmp, "mono")
  paths.docs = path.join(paths.mono, "docs")
  fs.mkdirSync(paths.docs, { recursive: true })
  git(paths.mono, "init", "-q")
  decomposition(path.join(paths.docs, ".pde"), "2611060606", MONO_MAIN)
  git(paths.mono, "add", "-A")
  git(paths.mono, "commit", "-q", "-m", "a committed decomposition")
  paths.monoB = path.join(tmp, "wt", "mono-b")
  git(paths.mono, "worktree", "add", "-q", "-b", "b", paths.monoB)
  decomposition(path.join(paths.monoB, "docs", ".pde"), "2611070707", MONO_WT)

  // A chronicle with one episode that holds a copy of a worktree's decomposition.
  paths.chronicle = path.join(tmp, "chronicle")
  decomposition(path.join(paths.chronicle, EPISODE, ".pde"), "2611050505", EPISODE_AND_WT, { prompt: "the episode's copy" })
  process.env.MIADI_CHRONICLE_ROOT = paths.chronicle

  // The host: its config names the two workspaces. workspace-resolver reads
  // <cwd>/config/stc-workspaces.json when it is loaded, so the cwd moves first.
  paths.host = path.join(tmp, "host")
  fs.mkdirSync(path.join(paths.host, "config"), { recursive: true })
  const workspace = (id, repository, localPath) => ({
    id, repository, localPath,
    stcFiles: { enabled: false, files: [], autoCreate: false },
    bots: {}, createdAt: "2026-11-30T00:00:00.000Z", updatedAt: "2026-11-30T00:00:00.000Z",
  })
  fs.writeFileSync(
    path.join(paths.host, "config", "stc-workspaces.json"),
    JSON.stringify({ version: "1.0.0", workspaces: [workspace("acme-app", "acme/app", paths.app), workspace("acme-docs", "acme/mono", paths.docs)], defaults: {} }),
  )
  process.chdir(paths.host)

  store = await importRoute("lib/pde/fs-store.ts")
  worktrees = await importRoute("lib/pde/worktrees.ts")
})

after(() => {
  process.chdir(startCwd)
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k]
    else process.env[k] = v
  }
  fs.rmSync(tmp, { recursive: true, force: true })
})

const byId = (items, id) => items.find((i) => i.id === id)

test("parseWorktreeList reads a main checkout, a branch, a detached, a bare and a prunable entry", () => {
  const list = worktrees.parseWorktreeList(
    [
      "worktree /repo", "HEAD 1111111111111111111111111111111111111111", "branch refs/heads/main", "",
      "worktree /ws/feature", "HEAD 2222222222222222222222222222222222222222", "branch refs/heads/feat/1150-worktrees", "",
      "worktree /ws/detached", "HEAD 3333333333333333333333333333333333333333", "detached", "",
      "worktree /ws/gone", "HEAD 4444444444444444444444444444444444444444", "branch refs/heads/old", "prunable gitdir file points to non-existent location", "",
      "worktree /srv/bare.git", "bare", "",
    ].join("\n"),
  )
  assert.deepEqual(list.map((w) => [w.path, w.branch, w.detached, w.bare, w.prunable]), [
    ["/repo", "main", false, false, false],
    ["/ws/feature", "feat/1150-worktrees", false, false, false],
    ["/ws/detached", null, true, false, false],
    ["/ws/gone", "old", false, false, true],
    ["/srv/bare.git", null, false, true, false],
  ])
  assert.equal(list[1].head, "2222222222222222222222222222222222222222")
  assert.deepEqual(worktrees.parseWorktreeList(""), [])
})

test("worktreePdeRoots gives the .pde of every other worktree, with its branch", () => {
  const fromMain = worktrees.worktreePdeRoots(paths.app)
  assert.deepEqual(
    fromMain.map((r) => [r.root, r.branch, r.worktree]).sort(),
    [
      [path.join(paths.detached, ".pde"), null, paths.detached],
      [path.join(paths.feature, ".pde"), "feat/x", paths.feature],
    ].sort(),
  )
  // Asked from a linked worktree, the main checkout is one of the others and the asker is left out.
  const fromFeature = worktrees.worktreePdeRoots(paths.feature).map((r) => r.root)
  assert.ok(fromFeature.includes(path.join(paths.app, ".pde")))
  assert.ok(!fromFeature.includes(path.join(paths.feature, ".pde")))
})

test("a workspace configured at a sub-folder is read at the same sub-folder of each worktree", () => {
  assert.deepEqual(
    worktrees.worktreePdeRoots(paths.docs).map((r) => [r.root, r.branch]),
    [[path.join(paths.monoB, "docs", ".pde"), "b"]],
  )
})

test("a folder that is not a git checkout has no worktree", () => {
  assert.deepEqual(worktrees.listGitWorktrees(paths.host), [])
  assert.deepEqual(worktrees.worktreePdeRoots(path.join(tmp, "absent")), [])
})

test("the roots: main checkouts, then the episodes, then the worktrees with workspace and branch", () => {
  const specs = store
    .pdeRootSpecs()
    .map((s) => [path.relative(tmp, s.root), s.workspace, s.branch, s.worktree && path.relative(tmp, s.worktree)])
  assert.deepEqual(specs.slice(0, 3), [
    ["app/.pde", "acme-app", null, null],
    ["mono/docs/.pde", "acme-docs", null, null],
    [`chronicle/${EPISODE}/.pde`, "miadi-chronicle", null, null],
  ])
  // Git lists a repository's worktrees in its own order: only their place after the others is fixed.
  assert.deepEqual(specs.slice(3).sort(), [
    ["wt/app-detached/.pde", "acme-app", null, "wt/app-detached"],
    ["wt/app-feature/.pde", "acme-app", "feat/x", "wt/app-feature"],
    ["wt/mono-b/docs/.pde", "acme-docs", "b", "wt/mono-b"],
  ])
})

test("a decomposition only a worktree holds is listed with its workspace and its branch", async () => {
  const items = await store.listFsDecompositions({ limit: 100 })
  const only = byId(items, ONLY_WT)
  assert.ok(only, "the worktree's decomposition is listed")
  assert.equal(only.workspace, "acme-app")
  assert.equal(only.branch, "feat/x")
  assert.equal(only.worktree, paths.feature)
  assert.equal(only.folderPath, path.join(paths.feature, ".pde", `2611020202--${ONLY_WT}`))

  const mono = byId(items, MONO_WT)
  assert.deepEqual([mono.workspace, mono.branch, mono.worktree], ["acme-docs", "b", paths.monoB])

  const detached = byId(items, DETACHED)
  assert.deepEqual([detached.workspace, detached.branch, detached.worktree], ["acme-app", null, paths.detached])
})

test("a uuid in the main checkout and in its worktrees is one decomposition, read from the main checkout", async () => {
  const items = await store.listFsDecompositions({ limit: 100 })
  const shared = items.filter((i) => i.id === SHARED)
  assert.equal(shared.length, 1)
  assert.equal(shared[0].folderPath, paths.sharedMain)
  assert.equal(shared[0].promptExcerpt, "the main checkout's copy")
  assert.equal(shared[0].branch, null)
  assert.equal(shared[0].worktree, null)
  assert.equal(new Set(items.map((i) => i.id)).size, items.length, "no uuid is listed twice")
})

test("a child made in a worktree under a committed parent is listed", async () => {
  const items = await store.listFsDecompositions({ limit: 100 })
  const child = byId(items, CHILD)
  assert.ok(child, "the child is listed although its parent's folder was read from the main checkout")
  assert.deepEqual([child.workspace, child.branch, child.parentPdeId], ["acme-app", "feat/x", SHARED])
})

test("an episode's copy is read before a worktree's", async () => {
  const items = await store.listFsDecompositions({ limit: 100 })
  const both = items.filter((i) => i.id === EPISODE_AND_WT)
  assert.equal(both.length, 1)
  assert.deepEqual([both[0].workspace, both[0].episode, both[0].worktree], ["miadi-chronicle", EPISODE, null])
  assert.equal(both[0].promptExcerpt, "the episode's copy")
})

test("the roster counts a worktree's decompositions under their workspace, and the filter returns them", async () => {
  const roster = Object.fromEntries(store.listFsWorkspaces().map((w) => [w.id, w]))
  assert.equal(roster["acme-app"].count, 4) // SHARED, ONLY_WT, CHILD, DETACHED
  assert.equal(roster["acme-app"].path, path.join(paths.app, ".pde"))
  assert.equal(roster["acme-docs"].count, 2)
  assert.equal(roster["miadi-chronicle"].count, 1)
  const app = await store.listFsDecompositions({ limit: 100, workspace: "acme-app" })
  assert.deepEqual(app.map((i) => i.id).sort(), [SHARED, ONLY_WT, CHILD, DETACHED].sort())
})

test("getFsDecomposition resolves a worktree's decomposition with its tags", async () => {
  const found = await store.getFsDecomposition(ONLY_WT)
  assert.ok(found)
  assert.deepEqual([found.workspace, found.branch, found.worktree], ["acme-app", "feat/x", paths.feature])
  assert.equal(found.event.decomposition.prompt, "made in the worktree")
  const shared = await store.getFsDecomposition(SHARED)
  assert.deepEqual([shared.folderPath, shared.branch, shared.worktree], [paths.sharedMain, null, null])
})

test("a decomposition made in a worktree after the last pass resolves at once", async () => {
  await store.listFsDecompositions({ limit: 100 }) // the worktree pass has run and is kept
  decomposition(path.join(paths.feature, ".pde"), "2611080808", LATER, { prompt: "made a moment ago" })
  const found = await store.getFsDecomposition(LATER)
  assert.ok(found, "a uuid that is not found reads the worktrees again before answering")
  assert.deepEqual([found.workspace, found.branch], ["acme-app", "feat/x"])
  assert.equal(await store.getFsDecomposition(NOWHERE), null)
})

test("PDE_SCAN_WORKTREES=off leaves the worktrees out", async () => {
  process.env.PDE_SCAN_WORKTREES = "off"
  try {
    assert.ok(store.pdeRootSpecs().every((s) => s.worktree === null))
    const items = await store.listFsDecompositions({ limit: 100 })
    assert.equal(byId(items, ONLY_WT), undefined)
    assert.ok(byId(items, SHARED))
  } finally {
    delete process.env.PDE_SCAN_WORKTREES
  }
})

test("PDE_ROOTS still means those roots only", async () => {
  process.env.PDE_ROOTS = path.join(paths.app, ".pde")
  try {
    assert.deepEqual(store.pdeRootSpecs().map((s) => [s.root, s.workspace, s.worktree]), [[path.join(paths.app, ".pde"), "acme-app", null]])
    const items = await store.listFsDecompositions({ limit: 100 })
    assert.deepEqual(items.map((i) => i.id), [SHARED])
  } finally {
    delete process.env.PDE_ROOTS
  }
})

test("a server running from a worktree tags its own .pde with the workspace and the branch", () => {
  process.chdir(paths.feature)
  try {
    const specs = store.pdeRootSpecs()
    const own = specs.find((s) => s.root === path.join(paths.feature, ".pde"))
    assert.deepEqual([own.workspace, own.branch, own.worktree], ["acme-app", "feat/x", paths.feature])
    assert.ok(!specs.some((s) => s.workspace === "cwd"))
  } finally {
    process.chdir(paths.host)
  }
})
