import assert from "node:assert/strict"
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { after, before, test } from "node:test"

import {
  DEFAULT_STUDIO_ROOT,
  listStudio,
  resolveCompositionRef,
  resolveStudio,
  studioRelative,
  StudioResolutionError,
} from "../dist/studio.js"

let root
let studio

before(async () => {
  root = await mkdtemp(join(tmpdir(), "cte-studio-"))
  studio = join(root, "miadi-studio")
  for (const ref of [
    "aureon/ava002",
    "aureon/ava003",
    "nyro/ep069",
    "nyro/shared-name",
    "jamai/shared-name",
  ]) {
    await mkdir(join(studio, ref), { recursive: true })
  }
  // A dotted entry is not a shelf, and not a composition.
  await mkdir(join(studio, ".git"), { recursive: true })
  await mkdir(join(studio, "aureon", ".cache"), { recursive: true })
  await writeFile(join(studio, "aureon", "ava002", "composition.json"), "{}", "utf8")
})

after(async () => {
  await rm(root, { recursive: true, force: true })
})

test("the chain is option, then MIADI_STUDIO_DIR, then the default — in that order", () => {
  assert.equal(resolveStudio({}, {}).studioRoot, DEFAULT_STUDIO_ROOT)
  assert.equal(resolveStudio({}, {}).studioRootSource, "default")

  const fromEnv = resolveStudio({}, { MIADI_STUDIO_DIR: studio })
  assert.equal(fromEnv.studioRoot, studio)
  assert.equal(fromEnv.studioRootSource, "MIADI_STUDIO_DIR")

  // An option beats the environment; naming the source is what lets a diagnostic
  // say where a wrong root came from instead of guessing.
  const fromOption = resolveStudio({ studioRoot: studio }, { MIADI_STUDIO_DIR: "/nowhere" })
  assert.equal(fromOption.studioRoot, studio)
  assert.equal(fromOption.studioRootSource, "option")
})

test("an empty or whitespace value is not a setting", () => {
  assert.equal(resolveStudio({}, { MIADI_STUDIO_DIR: "   " }).studioRootSource, "default")
  assert.equal(resolveStudio({ studioRoot: "" }, {}).studioRootSource, "default")
})

test("agent/slug resolves, and carries the agent it came from", async () => {
  const ref = await resolveCompositionRef("aureon/ava002", { studioRoot: studio })
  assert.equal(ref.ref, "aureon/ava002")
  assert.equal(ref.agent, "aureon")
  assert.equal(ref.slug, "ava002")
  assert.equal(ref.inStudio, true)
  assert.equal(ref.dir, join(studio, "aureon", "ava002"))
})

test("a bare slug is searched across the shelves", async () => {
  const ref = await resolveCompositionRef("ep069", { studioRoot: studio })
  assert.equal(ref.ref, "nyro/ep069")
  assert.equal(ref.agent, "nyro")
})

test("an ambiguous slug is refused by name, never resolved by order", async () => {
  await assert.rejects(
    () => resolveCompositionRef("shared-name", { studioRoot: studio }),
    (error) => {
      assert.ok(error instanceof StudioResolutionError)
      assert.match(error.message, /names 2 compositions/)
      // Both candidates are named, so the human can qualify without searching.
      assert.match(error.message, /jamai\/shared-name/)
      assert.match(error.message, /nyro\/shared-name/)
      return true
    },
  )
})

test("a composition that does not exist says which studio it looked in", async () => {
  await assert.rejects(
    () => resolveCompositionRef("aureon/nope", { studioRoot: studio }),
    (error) => {
      assert.match(error.message, new RegExp(studio.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
      return true
    },
  )
})

test("an absolute path outside the studio resolves, and says it is outside", async () => {
  const outside = join(root, "elsewhere")
  await mkdir(outside, { recursive: true })
  const ref = await resolveCompositionRef(outside, { studioRoot: studio })
  assert.equal(ref.inStudio, false)
  assert.equal(ref.ref, outside)
  assert.equal(ref.agent, undefined)
})

test("listStudio walks shelves in order and skips dotted entries", async () => {
  const refs = await listStudio({ studioRoot: studio })
  assert.deepEqual(
    refs.map((r) => r.ref),
    [
      "aureon/ava002",
      "aureon/ava003",
      "jamai/shared-name",
      "nyro/ep069",
      "nyro/shared-name",
    ],
  )
  // `.git` at the root and `.cache` on a shelf are neither shelves nor compositions.
  assert.equal(refs.some((r) => r.ref.includes(".")), false)
})

test("a missing studio lists nothing rather than throwing", async () => {
  assert.deepEqual(await listStudio({ studioRoot: join(root, "absent") }), [])
})

test("studioRelative refuses a path that escapes the studio", () => {
  assert.equal(studioRelative(join(studio, "aureon", "ava002"), studio), "aureon/ava002")
  assert.equal(studioRelative("/data/data/com.termux/files/home/x", studio), undefined)
  assert.equal(studioRelative(studio, studio), undefined)
})
