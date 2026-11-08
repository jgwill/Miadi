/**
 * Containment tests for lib/plan-insight/readSessionContext.ts —
 * jgwill/Miadi#607 finding 1 (unvalidated arbitrary-path filesystem read).
 *
 * Proves, against real temp filesystems:
 *   - `..` traversal out of the sessiondata root is refused
 *   - absolute paths outside the root are refused
 *   - a symlinked folder inside the root pointing outside is refused
 *   - a symlinked context FILE pointing outside is skipped, not read
 *   - legitimate folders inside the root still read exactly as before
 *   - a not-yet-created folder lexically inside the root stays acceptable
 *     (the serverless / graceful-fallback contract), and reads nothing
 *
 * Run:
 *   node --experimental-transform-types --test tests/plan-insight-session-folder-containment.test.mjs
 */

import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { pathToFileURL } from "node:url"

const MODULE_PATH = path.resolve(
  path.dirname(new URL(import.meta.url).pathname),
  "../lib/plan-insight/readSessionContext.ts",
)

const CANARY = "CANARY-DO-NOT-LEAK-607"

let mod
let root // sessiondata root for these tests
let outside // directory outside the root
let savedRootEnv

before(async () => {
  savedRootEnv = process.env.MIADI_SESSIONDATA_ROOT

  root = await fs.mkdtemp(path.join(os.tmpdir(), "miadi607-root-"))
  outside = await fs.mkdtemp(path.join(os.tmpdir(), "miadi607-outside-"))
  process.env.MIADI_SESSIONDATA_ROOT = root

  // Legit session folder with a context file.
  await fs.mkdir(path.join(root, "sess-legit"))
  await fs.writeFile(
    path.join(root, "sess-legit", "_claude_user_inputs.jsonl"),
    '{"line":1}\n{"line":2}\n{"line":3}\n',
  )

  // Outside content that must never be readable through the API surface.
  await fs.writeFile(path.join(outside, "_claude_user_inputs.jsonl"), `{"secret":"${CANARY}"}\n`)

  // Symlinked FOLDER inside the root escaping outside.
  await fs.symlink(outside, path.join(root, "sess-evil-link"))

  // Folder inside the root whose context FILE is a symlink escaping outside.
  await fs.mkdir(path.join(root, "sess-file-link"))
  await fs.symlink(
    path.join(outside, "_claude_user_inputs.jsonl"),
    path.join(root, "sess-file-link", "_claude_user_inputs.jsonl"),
  )

  mod = await import(pathToFileURL(MODULE_PATH).href)
})

after(async () => {
  if (savedRootEnv === undefined) delete process.env.MIADI_SESSIONDATA_ROOT
  else process.env.MIADI_SESSIONDATA_ROOT = savedRootEnv
  await fs.rm(root, { recursive: true, force: true })
  await fs.rm(outside, { recursive: true, force: true })
})

test("legitimate folder inside the root reads context unchanged", async () => {
  const ctx = await mod.readSessionContext(path.join(root, "sess-legit"))
  assert.deepEqual(ctx.filesRead, ["_claude_user_inputs.jsonl"])
  assert.equal(ctx.userInputs.length, 3)
  assert.equal(ctx.totalLines, 3)
})

test("`..` traversal escaping the root is refused", async () => {
  const traversal = path.join(root, "sess-legit", "..", "..", "..", "etc")
  assert.equal(await mod.isAcceptableSessionFolder(traversal), false)
  const ctx = await mod.readSessionContext(traversal)
  assert.deepEqual(ctx.filesRead, [])
  assert.equal(ctx.totalLines, 0)
  assert.equal(ctx.filesSkipped.length, 3)
})

test("absolute path outside the root is refused", async () => {
  assert.equal(await mod.isAcceptableSessionFolder(outside), false)
  assert.equal(await mod.isAcceptableSessionFolder("/etc"), false)
  const ctx = await mod.readSessionContext(outside)
  assert.deepEqual(ctx.filesRead, [])
  assert.equal(JSON.stringify(ctx).includes(CANARY), false)
})

test("relative and empty paths are refused", async () => {
  assert.equal(await mod.isAcceptableSessionFolder("./sess-legit"), false)
  assert.equal(await mod.isAcceptableSessionFolder(""), false)
  assert.equal(await mod.isAcceptableSessionFolder(undefined), false)
})

test("symlinked folder inside the root pointing outside is refused (realpath, not string prefix)", async () => {
  const evil = path.join(root, "sess-evil-link")
  assert.equal(await mod.isAcceptableSessionFolder(evil), false)
  const ctx = await mod.readSessionContext(evil)
  assert.deepEqual(ctx.filesRead, [])
  assert.equal(JSON.stringify(ctx).includes(CANARY), false)
})

test("symlinked context FILE escaping the root is skipped, not read", async () => {
  const folder = path.join(root, "sess-file-link")
  // The folder itself is genuinely inside the root…
  assert.equal(await mod.isAcceptableSessionFolder(folder), true)
  // …but the escaping file must not be read.
  const ctx = await mod.readSessionContext(folder)
  assert.ok(ctx.filesSkipped.includes("_claude_user_inputs.jsonl"))
  assert.equal(JSON.stringify(ctx).includes(CANARY), false)
})

test("not-yet-created folder lexically inside the root stays acceptable and reads nothing", async () => {
  const future = path.join(root, "sess-not-yet-created")
  assert.equal(await mod.isAcceptableSessionFolder(future), true)
  const ctx = await mod.readSessionContext(future)
  assert.deepEqual(ctx.filesRead, [])
  assert.equal(ctx.filesSkipped.length, 3)
})

test("root reached through a symlink is honored (the /src -> /a/src reality)", async () => {
  const rootLink = path.join(os.tmpdir(), `miadi607-rootlink-${process.pid}`)
  await fs.symlink(root, rootLink)
  const saved = process.env.MIADI_SESSIONDATA_ROOT
  try {
    process.env.MIADI_SESSIONDATA_ROOT = rootLink
    // Folder addressed through the symlinked spelling of the root.
    assert.equal(
      await mod.isAcceptableSessionFolder(path.join(rootLink, "sess-legit")),
      true,
    )
    // Folder addressed through the real spelling, root configured as symlink.
    assert.equal(
      await mod.isAcceptableSessionFolder(path.join(root, "sess-legit")),
      true,
    )
    const ctx = await mod.readSessionContext(path.join(rootLink, "sess-legit"))
    assert.equal(ctx.userInputs.length, 3)
  } finally {
    process.env.MIADI_SESSIONDATA_ROOT = saved
    await fs.rm(rootLink, { force: true })
  }
})

test("sibling directory whose name merely begins with the root's name is refused", async () => {
  const sibling = `${root}-evil`
  await fs.mkdir(sibling, { recursive: true })
  try {
    assert.equal(await mod.isAcceptableSessionFolder(sibling), false)
  } finally {
    await fs.rm(sibling, { recursive: true, force: true })
  }
})
