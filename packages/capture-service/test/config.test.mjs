import test from "node:test"
import assert from "node:assert/strict"
import path from "node:path"
import {
  DEFAULT_PORT,
  FORBIDDEN_PORT,
  DEFAULT_MW_API_URL,
  MW_URL_ENV_VARS,
  ForbiddenPortError,
  mwUrlFromEnv,
  resolveConfig,
} from "../dist/index.js"

test("defaults: port 8770, file-import driver, wheel at 127.0.0.1:8040", () => {
  const config = resolveConfig({})
  assert.equal(config.port, DEFAULT_PORT)
  assert.equal(config.port, 8770)
  assert.equal(config.driver, "file-import")
  assert.equal(config.mwApiUrl, DEFAULT_MW_API_URL)
  assert.equal(config.extension, "m4a")
  assert.equal(config.language, "fr")
})

test("environment names the port, the driver, the wheel", () => {
  const config = resolveConfig({
    MIADI_CAPTURE_PORT: "9001",
    MIADI_CAPTURE_DRIVER: "termux",
    MW_API_URL: "http://ilex:8040/",
    MIADI_CAPTURE_DEVICE: "larix",
  })
  assert.equal(config.port, 9001)
  assert.equal(config.driver, "termux")
  assert.equal(config.mwApiUrl, "http://ilex:8040") // trailing slash trimmed
  assert.equal(config.device, "larix")
})

test("port 8768 is refused — it belongs to the pixel prototype", () => {
  assert.throws(() => resolveConfig({ MIADI_CAPTURE_PORT: "8768" }), ForbiddenPortError)
  assert.throws(() => resolveConfig({}, { port: FORBIDDEN_PORT }), ForbiddenPortError)
})

test("an unknown driver name refuses with the choices", () => {
  assert.throws(
    () => resolveConfig({ MIADI_CAPTURE_DRIVER: "sorcery" }),
    /file-import, termux/,
  )
})

test("inbox resolution: explicit env, then chronicle root, then home", () => {
  const explicit = resolveConfig({
    MIADI_CAPTURE_INBOX: "/data/inbox",
    MIADI_CHRONICLE_ROOT: "/srv/chronicle",
  })
  assert.equal(explicit.takesDir, "/data/inbox")

  const derived = resolveConfig({ MIADI_CHRONICLE_ROOT: "/srv/chronicle" })
  assert.equal(derived.takesDir, path.join("/srv/chronicle", "capture-inbox"))

  const fallback = resolveConfig({})
  assert.ok(fallback.takesDir.endsWith(path.join(".miadi", "capture-inbox")))
})

test("overrides win over environment", () => {
  const config = resolveConfig(
    { MIADI_CAPTURE_PORT: "9001", MIADI_CAPTURE_INBOX: "/env/inbox" },
    { port: 9002, takesDir: "/override/inbox", publicBaseUrl: "https://gaia:9002/" },
  )
  assert.equal(config.port, 9002)
  assert.equal(config.takesDir, "/override/inbox")
  assert.equal(config.publicBaseUrl, "https://gaia:9002")
})

test("public base URL defaults to a reachable self-description", () => {
  const config = resolveConfig({}, { port: 9100 })
  assert.match(config.publicBaseUrl, /^http:\/\/.+:9100$/)
})

test("MIADI_CHRONICLE_MW_URL is the first wheel variable read", () => {
  assert.deepEqual([...MW_URL_ENV_VARS], [
    "MIADI_CHRONICLE_MW_URL",
    "MW_API_URL_OVERRIDE",
    "MW_API_URL",
  ])
  const config = resolveConfig({
    MIADI_CHRONICLE_MW_URL: "http://record.example/",
    MW_API_URL_OVERRIDE: "http://override.example",
    MW_API_URL: "http://legacy.example",
  })
  assert.equal(config.mwApiUrl, "http://record.example")
})

test("the legacy wheel variables still answer when the record one is unset", () => {
  assert.equal(
    resolveConfig({ MW_API_URL_OVERRIDE: "http://override.example", MW_API_URL: "http://legacy.example" })
      .mwApiUrl,
    "http://override.example",
  )
  assert.equal(mwUrlFromEnv({ MIADI_CHRONICLE_MW_URL: "  " }), undefined)
  assert.equal(mwUrlFromEnv({}), undefined)
})

test("an explicit override still wins over every wheel variable", () => {
  const config = resolveConfig(
    { MIADI_CHRONICLE_MW_URL: "http://record.example" },
    { mwApiUrl: "http://flag.example" },
  )
  assert.equal(config.mwApiUrl, "http://flag.example")
})
