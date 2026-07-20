import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFile } from "node:fs/promises"
import test from "node:test"

import {
  CompositionReadError,
  classifyComposition,
  readComposition,
  suggestedEpisodeNumber,
} from "../dist/index.js"

import { editorManifest, makeComposition, makeRoots } from "./fixtures.mjs"

test("reads a materialized composition and hashes the manifest bytes", async () => {
  const { compositionsRoot } = await makeRoots()
  const dir = await makeComposition(
    compositionsRoot,
    "ep250-routing-ep255-ep256",
    editorManifest("ep250-routing-ep255-ep256"),
  )

  const source = await readComposition(dir)
  const bytes = await readFile(source.manifestPath, "utf8")

  assert.equal(source.state, "materialized")
  assert.equal(source.slug, "ep250-routing-ep255-ep256")
  assert.equal(source.manifestSha256, createHash("sha256").update(bytes, "utf8").digest("hex"))
  assert.equal(source.manifestBytes, Buffer.byteLength(bytes, "utf8"))
})

test("observes with a mount-independent relative path", async () => {
  const a = await makeRoots()
  const b = await makeRoots()
  const manifest = editorManifest("ep250-routing-ep255-ep256")

  const first = await readComposition(
    await makeComposition(a.compositionsRoot, "ep250-routing-ep255-ep256", manifest),
  )
  const second = await readComposition(
    await makeComposition(b.compositionsRoot, "ep250-routing-ep255-ep256", manifest),
  )

  // The same composition read from two mounts must observe identically.
  assert.deepEqual(first.observation, second.observation)
  assert.equal(
    first.observation.sourceDocuments[0].relativePath,
    "ep250-routing-ep255-ep256/composition.json",
  )
})

test("treats a folder with no manifest as a valid virtual composition", async () => {
  const { compositionsRoot } = await makeRoots()
  const dir = await makeComposition(compositionsRoot, "ep122-chronicle-runtime", null)

  const source = await readComposition(dir)

  assert.equal(source.state, "virtual")
  assert.equal(source.manifest, undefined)
  assert.equal(source.manifestSha256, undefined)
  assert.ok(source.observation.diagnostics.some((d) => d.code === "composition.virtual"))
  assert.equal(classifyComposition(source).classification, "compatible-legacy")
})

test("refuses an unreadable manifest rather than guessing at its content", async () => {
  const { compositionsRoot } = await makeRoots()
  const dir = await makeComposition(compositionsRoot, "ep300-broken", null)
  const { writeFile } = await import("node:fs/promises")
  const { join } = await import("node:path")
  await writeFile(join(dir, "composition.json"), "{ not json", "utf8")

  await assert.rejects(() => readComposition(dir), CompositionReadError)
})

test("never mutates the composition it reads", async () => {
  const { compositionsRoot } = await makeRoots()
  const manifest = editorManifest("ep250-routing-ep255-ep256")
  const dir = await makeComposition(compositionsRoot, "ep250-routing-ep255-ep256", manifest)
  const before = await readFile(`${dir}/composition.json`, "utf8")

  const source = await readComposition(dir)
  classifyComposition(source)

  assert.equal(await readFile(`${dir}/composition.json`, "utf8"), before)
})

test("offers an episode number as a candidate, never as a claim", async () => {
  const { compositionsRoot } = await makeRoots()

  const prefixed = await readComposition(
    await makeComposition(compositionsRoot, "ep097-ceremony-agent-skills", editorManifest("ep097-ceremony-agent-skills")),
  )
  const bare = await readComposition(
    await makeComposition(compositionsRoot, "guillaume-journal-personnel", editorManifest("guillaume-journal-personnel")),
  )

  assert.equal(suggestedEpisodeNumber(prefixed), 97)
  assert.equal(suggestedEpisodeNumber(bare), undefined)
})
