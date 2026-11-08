/**
 * Containment tests for readSessionContext — jgwill/Miadi#607 finding 1.
 *
 * Proves the hole is closed: `session_folder` is an attacker-influenced field on
 * a reader-tier POST, and it used to reach fs.readFile with no containment. These
 * tests assert that a folder outside the sessiondata root reads nothing, that a
 * symlink planted inside the root but pointing out is refused, and that the
 * POST-time gate (isAcceptableSessionFolder) accepts only absolute paths inside
 * the root while still admitting a not-yet-created folder that is lexically inside.
 *
 * Run:
 *   node --experimental-transform-types --test lib/plan-insight/readSessionContext.test.ts
 */

import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { promises as fs } from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

import {
  readSessionContext,
  isAcceptableSessionFolder,
  containedSessionFolderRealPath,
} from "./readSessionContext.ts"

// Realpath the temp dirs so the module's realpath containment compares like
// against like (os.tmpdir() can itself be a symlink on some hosts).
let root: string // the sessiondata root
let outside: string // a sibling tree that is NOT under the root
let insideSession: string // a legitimate session folder inside the root

before(async () => {
  const base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "plan-insight-containment-")))
  root = path.join(base, "_sessiondata")
  outside = path.join(base, "outside")
  insideSession = path.join(root, "sess-abc")

  await fs.mkdir(insideSession, { recursive: true })
  await fs.mkdir(outside, { recursive: true })

  // A legitimate context file inside the root.
  await fs.writeFile(
    path.join(insideSession, "_claude_user_inputs.jsonl"),
    '{"input":"legitimate in-root line"}\n',
    "utf8",
  )
  // A sensitive file OUTSIDE the root, named like a context file.
  await fs.writeFile(
    path.join(outside, "_claude_user_inputs.jsonl"),
    '{"secret":"another session\'s private prompt"}\n',
    "utf8",
  )

  // Point the module's containment at our hermetic temp root.
  process.env.MIADI_SESSIONDATA_ROOT = root
})

after(async () => {
  delete process.env.MIADI_SESSIONDATA_ROOT
})

test("reads context files that genuinely live inside the sessiondata root", async () => {
  const ctx = await readSessionContext(insideSession)
  assert.ok(ctx.filesRead.includes("_claude_user_inputs.jsonl"))
  assert.equal(ctx.userInputs.length, 1)
  assert.match(ctx.userInputs[0]!, /legitimate in-root line/)
})

test("refuses a folder OUTSIDE the root — reads nothing, leaks nothing", async () => {
  const ctx = await readSessionContext(outside)
  assert.deepEqual(ctx.userInputs, [])
  assert.deepEqual(ctx.hookLines, [])
  assert.equal(ctx.totalLines, 0)
  assert.equal(ctx.filesRead.length, 0)
  // Every candidate file is accounted for as skipped, none read.
  assert.ok(ctx.filesSkipped.includes("_claude_user_inputs.jsonl"))
})

test("refuses a symlink planted inside the root that points OUT of it", async () => {
  const sneaky = path.join(root, "sess-sneaky")
  await fs.mkdir(sneaky, { recursive: true })
  // hooks.jsonl inside the (contained) session dir is a link to the outside secret.
  await fs.symlink(
    path.join(outside, "_claude_user_inputs.jsonl"),
    path.join(sneaky, "hooks.jsonl"),
  )
  const ctx = await readSessionContext(sneaky)
  // The folder is inside the root, but the symlinked file resolves out — skipped.
  assert.ok(!ctx.filesRead.includes("hooks.jsonl"))
  assert.ok(ctx.filesSkipped.includes("hooks.jsonl"))
  assert.equal(ctx.hookLines.length, 0)
})

test("refuses a session folder that is itself a symlink pointing OUT", async () => {
  const linkFolder = path.join(root, "sess-linked")
  await fs.symlink(outside, linkFolder)
  const ctx = await readSessionContext(linkFolder)
  assert.deepEqual(ctx.userInputs, [])
  assert.equal(ctx.filesRead.length, 0)
  assert.equal(await containedSessionFolderRealPath(linkFolder), null)
})

test("isAcceptableSessionFolder — the POST-time 400 gate", async () => {
  // Accept: an absolute path that really lives inside the root.
  assert.equal(await isAcceptableSessionFolder(insideSession), true)
  // Accept: a not-yet-created folder that is lexically inside the root
  // (serverless / folder created after the POST). readSessionContext re-checks
  // with realpath before any read, so this admits scheduling, not reading.
  assert.equal(await isAcceptableSessionFolder(path.join(root, "not-created-yet")), true)

  // Refuse: an absolute path outside the root.
  assert.equal(await isAcceptableSessionFolder(outside), false)
  assert.equal(await isAcceptableSessionFolder("/etc"), false)
  // Refuse: traversal that climbs out of the root.
  assert.equal(await isAcceptableSessionFolder(path.join(root, "..", "outside")), false)
  // Refuse: non-absolute, empty, and non-string.
  assert.equal(await isAcceptableSessionFolder("relative/path"), false)
  assert.equal(await isAcceptableSessionFolder(""), false)
  assert.equal(await isAcceptableSessionFolder(undefined), false)
  assert.equal(await isAcceptableSessionFolder(12345 as unknown), false)
})
