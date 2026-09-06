import { test } from "node:test"
import assert from "node:assert/strict"
import {
  DEFAULT_CHRONICLE_ROOT,
  DEFAULT_INQUIRY_REPO,
  DEFAULT_INQUIRY_ROOT,
  DEFAULT_MW_URL,
  MW_URL_ENV_VARS,
  hasMwUrlEnv,
  mwUrlFromEnv,
  resolveEnv,
  resolveMwUrl,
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

// --- the wheel variable of record ------------------------------------------

test("MIADI_CHRONICLE_MW_URL is the first wheel variable read", () => {
  assert.deepEqual([...MW_URL_ENV_VARS], [
    "MIADI_CHRONICLE_MW_URL",
    "MW_API_URL_OVERRIDE",
    "MW_API_URL",
  ])
  const env = {
    MIADI_CHRONICLE_MW_URL: "http://record.example",
    MW_API_URL_OVERRIDE: "http://override.example",
    MW_API_URL: "http://legacy.example",
  }
  assert.equal(resolveMwUrl(env), "http://record.example")
  assert.equal(resolveEnv({}, env).mwUrl, "http://record.example")
})

test("the legacy wheel variables still answer when the record one is unset", () => {
  assert.equal(
    resolveMwUrl({ MW_API_URL_OVERRIDE: "http://override.example", MW_API_URL: "http://legacy.example" }),
    "http://override.example",
  )
  assert.equal(resolveMwUrl({ MW_API_URL: "http://legacy.example" }), "http://legacy.example")
  assert.equal(resolveMwUrl({}), DEFAULT_MW_URL)
})

test("wheel urls are trimmed of whitespace and trailing slashes", () => {
  assert.equal(resolveMwUrl({ MIADI_CHRONICLE_MW_URL: " http://wheel.example/// " }), "http://wheel.example")
  assert.equal(mwUrlFromEnv({ MIADI_CHRONICLE_MW_URL: "  " }), undefined)
})

test("hasMwUrlEnv answers for any of the three, and for none", () => {
  assert.equal(hasMwUrlEnv({}), false)
  assert.equal(hasMwUrlEnv({ MW_API_URL: "" }), false)
  for (const name of MW_URL_ENV_VARS) {
    assert.equal(hasMwUrlEnv({ [name]: "http://wheel.example" }), true, name)
  }
})

test("--mw-url still wins over every environment variable", () => {
  const env = resolveEnv(
    { mwUrl: "http://flag.example" },
    { MIADI_CHRONICLE_MW_URL: "http://record.example" },
  )
  assert.equal(env.mwUrl, "http://flag.example")
})
