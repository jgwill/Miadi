import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { issueBodyFromArtefact } from "../dist/index.js"
import { makeArtefact, makeRoots } from "./fixtures.mjs"

test("one artefact document becomes the issue body", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const dir = await makeArtefact(roots.inquiryRoot, "one", {
    files: { "inquiry.md": "# The inquiry\n\nIts full substance.\n" },
  })
  await writeFile(join(dir, ".weave.yaml"), "ignored")
  await writeFile(join(dir, "AGENTS.md"), "ignored")
  const body = await issueBodyFromArtefact(dir, "episode-one")
  assert.match(body, /# The inquiry\n\nIts full substance\./)
  assert.match(body, /Chronicle episode: `episode-one`/)
  assert.doesNotMatch(body, /ignored/)
})

test("several artefact documents are labeled by relative path", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const dir = await makeArtefact(roots.inquiryRoot, "many", {
    files: { "one.md": "One", "nested/two.txt": "Two" },
  })
  await mkdir(join(dir, ".private"))
  await writeFile(join(dir, ".private", "skip.md"), "Secret")
  const body = await issueBodyFromArtefact(dir, "episode-many")
  assert.match(body, /## one\.md\n\nOne/)
  assert.match(body, /## nested\/two\.txt\n\nTwo/)
  assert.doesNotMatch(body, /Secret/)
})
