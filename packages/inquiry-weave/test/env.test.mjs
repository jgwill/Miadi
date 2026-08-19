import { test } from "node:test"
import assert from "node:assert/strict"
import {
  DEFAULT_CHRONICLE_ROOT,
  DEFAULT_INQUIRY_REPO,
  DEFAULT_INQUIRY_ROOT,
  resolveEnv,
} from "../dist/index.js"

test("defaults apply with empty environment", () => {
  const env = resolveEnv({}, {})
  assert.equal(env.inquiryRoot, DEFAULT_INQUIRY_ROOT)
  assert.equal(env.chronicleRoot, DEFAULT_CHRONICLE_ROOT)
  assert.equal(env.repo, DEFAULT_INQUIRY_REPO)
})

test("MIADI_INQUIRY_DIR wins over root aliases", () => {
  const env = resolveEnv({}, {
    MIADI_INQUIRY_DIR: "/dir",
    MIADI_INQUIRY_ROOT: "/miadi",
    INQUIRY_ROOT: "/legacy",
  })
  assert.equal(env.inquiryRoot, "/dir")
})

test("MIADI_INQUIRY_ROOT wins over legacy INQUIRY_ROOT", () => {
  const env = resolveEnv({}, { MIADI_INQUIRY_ROOT: "/miadi", INQUIRY_ROOT: "/legacy" })
  assert.equal(env.inquiryRoot, "/miadi")
})

test("MIADI_INQUIRY_GITHUB_REPO wins over the legacy repo name", () => {
  const env = resolveEnv({}, {
    MIADI_INQUIRY_GITHUB_REPO: "new/repo",
    MIADI_INQUIRY_REPO: "old/repo",
  })
  assert.equal(env.repo, "new/repo")
})

test("legacy INQUIRY_ROOT is honored when MIADI_INQUIRY_ROOT is absent", () => {
  const env = resolveEnv({}, { INQUIRY_ROOT: "/legacy" })
  assert.equal(env.inquiryRoot, "/legacy")
})

test("explicit options (flags) win over environment", () => {
  const env = resolveEnv(
    { inquiryRoot: "/flag", chronicleRoot: "/flag-chronicle", repo: "o/r" },
    { MIADI_INQUIRY_ROOT: "/env", MIADI_CHRONICLE_ROOT: "/env-c", MIADI_INQUIRY_REPO: "x/y" },
  )
  assert.equal(env.inquiryRoot, "/flag")
  assert.equal(env.chronicleRoot, "/flag-chronicle")
  assert.equal(env.repo, "o/r")
})

test("empty-string env values are treated as absent", () => {
  const env = resolveEnv({}, { MIADI_INQUIRY_ROOT: "", INQUIRY_ROOT: "  " })
  assert.equal(env.inquiryRoot, DEFAULT_INQUIRY_ROOT)
})
