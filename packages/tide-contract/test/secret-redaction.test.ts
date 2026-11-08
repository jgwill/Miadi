// Credential redaction for pane captures (jgwill/Miadi#745).
//
// Holds src/secret-redaction.ts equal to schema/secret-redaction.json, and
// checks what a redacted capture looks like. Samples are split so this file
// never holds a whole credential.
//
// Run:  cd packages/tide-contract && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { TIDE_SECRET_RULES, sanitizeSecrets, redactSecretValue } from "../src/index"

const rulesPath = join(process.cwd(), "schema", "secret-redaction.json")

const samples = {
  openai: "sk-b45abcDEF1234567890" + "XYZ",
  anthropic: "sk-ant-api03-ABCDEFGHIJKLM" + "NOPQRSTUVWX",
  github: "ghp_ABCDefgh1234" + "IJKLmnop5678QRSTuvwx9012",
  aws: "AKIAIOSFODNN7" + "EXAMPLE",
  slack: "xoxb-1234567890-" + "abcdefghijklmno",
  google: "AIzaSyA1234567890abcde" + "fghijklmnopqrstuvw",
  hf: "hf_ABCDEFGHIJKLMNO" + "PQRSTUVWXYZ123456",
  npm: "npm_abcdefghijklmnop" + "qrstuvwxyz1234567890",
  stripe: "sk_live_abcdefghijklm" + "nopqrstuvwxyz",
  mwt: "mwt_Qn5pB2ctOgl0-xY_" + "abcdefghijklmnopqrstuvwxyz0",
  mr: "mr_ABCDEFGHIJKLMNOPQRST" + "abcdefghijklmnopqrst",
  jwt: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9" + ".eyJzdWIiOiIxMjM0NQ.SflKxwRJSMeKKF2QT4fwpMeJ",
}

test("TIDE_SECRET_RULES equals schema/secret-redaction.json", () => {
  const schema = JSON.parse(readFileSync(rulesPath, "utf8"))
  assert.deepEqual(TIDE_SECRET_RULES, schema.rules)
})

test("every known token keeps its prefix and loses the rest", () => {
  const pane = Object.entries(samples).map(([name, value]) => `${name}: ${value}`).join("\n")
  const out = sanitizeSecrets(pane)
  for (const value of Object.values(samples)) {
    assert.ok(!out.includes(value), `raw secret remained: ${value.slice(0, 8)}`)
  }
  assert.match(out, /mwt_Qn\*\*\*/)
  assert.match(out, /mr_ABC\*\*\*/)
  assert.match(out, /sk-ant\*\*\*/)
  assert.match(out, /ghp_AB\*\*\*/)
})

test("an assignment keeps its name and a Bearer header keeps its scheme", () => {
  const out = sanitizeSecrets(
    "export MIADI_API_TOKEN_READER=" + "abc123def456ghi789\n" + "Authorization: Bearer " + "abcdefghijklmnopqrstuvwxyz",
  )
  assert.equal(out, "export MIADI_API_TOKEN_READER=abc123***\nAuthorization: Bearer abcdef***")
})

test("a private key block is replaced whole", () => {
  const key = "-----BEGIN OPENSSH PRIVATE KEY-----\nsecret-material\n-----END OPENSSH " + "PRIVATE KEY-----"
  assert.equal(sanitizeSecrets(`before\n${key}\nafter`), "before\n-----BEGIN PRIVATE KEY-----***-----END PRIVATE KEY-----\nafter")
})

test("words that only contain a token prefix are left alone", () => {
  const text = "git switch task-notification-handler-x && cat disk-usage-report-for-gaia.txt"
  assert.equal(sanitizeSecrets(text), text)
})

test("redacting twice changes nothing", () => {
  const once = sanitizeSecrets(Object.values(samples).join(" ") + " DATABASE_PASSWORD=" + "s3cr3tP4ssw0rdValue")
  assert.equal(sanitizeSecrets(once), once)
})

test("redactSecretValue keeps 6, then 4 characters", () => {
  assert.equal(redactSecretValue("abcdefgh"), "abcdef***")
  assert.equal(redactSecretValue("abcde"), "abcd***")
})
