import { test } from "node:test"
import assert from "node:assert/strict"
import {
  formatIssueRef,
  issueRefFromUrl,
  issueUrlFromRef,
  parseIssueRef,
} from "../dist/index.js"

test("issue reference parsing, formatting, and URL conversion", () => {
  const ref = parseIssueRef("miadisabelle/Etuaptmumk-RSM#245")
  assert.deepEqual(ref, { owner: "miadisabelle", repo: "Etuaptmumk-RSM", number: 245 })
  assert.equal(formatIssueRef(ref), "miadisabelle/Etuaptmumk-RSM#245")
  assert.equal(issueUrlFromRef(ref), "https://github.com/miadisabelle/Etuaptmumk-RSM/issues/245")
  assert.equal(parseIssueRef("nonsense"), undefined)
  assert.deepEqual(issueRefFromUrl("https://github.com/o/r/issues/12"), {
    owner: "o",
    repo: "r",
    number: 12,
  })
})
