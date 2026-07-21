import { test } from "node:test"
import assert from "node:assert/strict"
import {
  formatIssueRef,
  issueRefFromUrl,
  parseIssueRef,
  readLegacyHch,
} from "../dist/index.js"
import { makeArtefact, makeRoots, EP126_ENV } from "./fixtures.mjs"

test("issue ref parse/format roundtrip and url parsing", () => {
  const ref = parseIssueRef("miadisabelle/Etuaptmumk-RSM#245")
  assert.deepEqual(ref, { owner: "miadisabelle", repo: "Etuaptmumk-RSM", number: 245 })
  assert.equal(formatIssueRef(ref), "miadisabelle/Etuaptmumk-RSM#245")
  assert.equal(parseIssueRef("nonsense"), undefined)
  assert.deepEqual(issueRefFromUrl("https://github.com/o/r/issues/12"), {
    owner: "o",
    repo: "r",
    number: 12,
  })
})

test("correct issue_<N>.env shape yields the full reference", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const dir = await makeArtefact(roots.inquiryRoot, "a1", { hch: { "issue_245.env": EP126_ENV } })
  const seed = await readLegacyHch(dir)
  assert.equal(seed.issue, "miadisabelle/Etuaptmumk-RSM#245")
  assert.equal(seed.issue_url, "https://github.com/miadisabelle/Etuaptmumk-RSM/issues/245")
})

test("V2-era bug shape (issue_.env, no url) falls back to the configured repo", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const dir = await makeArtefact(roots.inquiryRoot, "a2", {
    hch: { "issue_.env": 'issue_id=245\nissue_title="whatever"\n' },
  })
  const seed = await readLegacyHch(dir, "miadisabelle/Etuaptmumk-RSM")
  assert.equal(seed.issue, "miadisabelle/Etuaptmumk-RSM#245")
  assert.ok(seed.diagnostics.some((d) => d.includes("assumed from configuration")))
})

test("issue_add__*.json fallback recovers the identity", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const dir = await makeArtefact(roots.inquiryRoot, "a3", {
    hch: {
      "issue_.env": "issue_id=245\n",
      "issue_add__2607131348.json": JSON.stringify({
        number: 245,
        url: "https://github.com/miadisabelle/Etuaptmumk-RSM/issues/245",
      }),
    },
  })
  const seed = await readLegacyHch(dir)
  assert.equal(seed.issue, "miadisabelle/Etuaptmumk-RSM#245")
})

test("no .hch directory yields undefined", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const dir = await makeArtefact(roots.inquiryRoot, "a4", { files: { "notes.md": "hi" } })
  assert.equal(await readLegacyHch(dir), undefined)
})
