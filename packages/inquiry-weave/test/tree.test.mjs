import { test } from "node:test"
import assert from "node:assert/strict"
import { hashTree } from "../dist/index.js"
import { makeArtefact, makeRoots } from "./fixtures.mjs"

test("hashTree is deterministic and content-addressed", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const a = await makeArtefact(roots.inquiryRoot, "a", {
    files: { "z.md": "zed", "sub/b.md": "bee" },
    hch: { "issue_1.env": "issue_id=1\n" },
  })
  const b = await makeArtefact(roots.inquiryRoot, "b", {
    hch: { "issue_1.env": "issue_id=1\n" },
    files: { "sub/b.md": "bee", "z.md": "zed" },
  })
  const [manifestA, manifestB] = [await hashTree(a), await hashTree(b)]
  assert.equal(manifestA.tree_sha256, manifestB.tree_sha256)
  assert.equal(manifestA.file_count, 3)
  assert.equal(
    manifestA.bytes_total,
    "zed".length + "bee".length + "issue_id=1\n".length,
  )
})

test("hashTree changes when content changes", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const a = await makeArtefact(roots.inquiryRoot, "a", { files: { "x.md": "one" } })
  const before = (await hashTree(a)).tree_sha256
  const changed = await makeArtefact(roots.inquiryRoot, "a", { files: { "x.md": "two" } })
  const after = (await hashTree(changed)).tree_sha256
  assert.notEqual(before, after)
})
