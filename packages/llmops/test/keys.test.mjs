import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { domainKeyStates, initUserTracingEnv, langfuseEnvFor, loadTracingEnv, readEnvFile, tracingEnvFiles, userTracingEnvFile } from "../dist/keys.js"

const CLI = fileURLToPath(new URL("../dist/cli.js", import.meta.url))

function host() {
  const root = mkdtempSync(join(tmpdir(), "llmops-keys-"))
  const home = join(root, "home")
  const src = join(root, "src")
  mkdirSync(join(home, ".config", "miadi"), { recursive: true })
  mkdirSync(src)
  const env = { HOME: home, MIADI_SRC: src, PATH: process.env.PATH }
  return { root, home, src, env, done: () => rmSync(root, { recursive: true, force: true }) }
}

test("the files are read in order: $MIADI_TRACING_ENV, the user's tracing.env, then $MIADI_SRC/.env", () => {
  const h = host()
  const explicit = join(h.root, "explicit.env")
  assert.deepEqual(tracingEnvFiles({ ...h.env, MIADI_TRACING_ENV: explicit }), [explicit, join(h.home, ".config", "miadi", "tracing.env"), join(h.src, ".env")])
  assert.equal(userTracingEnvFile({ ...h.env, XDG_CONFIG_HOME: join(h.root, "xdg") }), join(h.root, "xdg", "miadi", "tracing.env"))
  h.done()
})

test("the environment wins, then the user file, then the repository .env; a file is read literally", () => {
  const h = host()
  writeFileSync(join(h.home, ".config", "miadi", "tracing.env"), "ENG_LANGFUSE_PUBLIC_KEY=pk-user\nENG_LANGFUSE_SECRET_KEY='sk-user'\nCEREMONY_LANGFUSE_PUBLIC_KEY=$(echo no)\n")
  writeFileSync(join(h.src, ".env"), "ENG_LANGFUSE_PUBLIC_KEY=pk-repo\nCEREMONY_LANGFUSE_SECRET_KEY=sk-repo\nexport CREATIVE_LANGFUSE_PUBLIC_KEY=\"pk-creative\"\n")
  const env = loadTracingEnv({ ...h.env, ENG_LANGFUSE_SECRET_KEY: "sk-env" })
  assert.equal(env.ENG_LANGFUSE_PUBLIC_KEY, "pk-user")
  assert.equal(env.ENG_LANGFUSE_SECRET_KEY, "sk-env")
  assert.equal(env.CEREMONY_LANGFUSE_PUBLIC_KEY, "$(echo no)", "never sourced")
  assert.equal(env.CEREMONY_LANGFUSE_SECRET_KEY, "sk-repo")
  assert.equal(env.CREATIVE_LANGFUSE_PUBLIC_KEY, "pk-creative")
  assert.equal(readEnvFile(join(h.root, "absent.env")).X, undefined)
  h.done()
})

test("a state names where each key came from and never a value", () => {
  const h = host()
  const userFile = join(h.home, ".config", "miadi", "tracing.env")
  writeFileSync(userFile, "ENG_LANGFUSE_PUBLIC_KEY=pk-user\nENG_LANGFUSE_SECRET_KEY=sk-user\n")
  const states = domainKeyStates({ ...h.env, CEREMONY_LANGFUSE_PUBLIC_KEY: "pk-env" })
  const eng = states.find((s) => s.domain === "eng")
  assert.equal(eng.configured, true)
  assert.deepEqual(eng.sources.ENG_LANGFUSE_PUBLIC_KEY, { kind: "file", file: userFile })
  assert.equal(eng.sources.ENG_LANGFUSE_BASE_URL, null)
  const ceremony = states.find((s) => s.domain === "ceremony")
  assert.equal(ceremony.configured, false, "a public key alone is not enough")
  assert.deepEqual(ceremony.sources.CEREMONY_LANGFUSE_PUBLIC_KEY, { kind: "environment" })
  assert.ok(!JSON.stringify(states).includes("pk-user") && !JSON.stringify(states).includes("pk-env"))
  h.done()
})

test("a domain's client environment carries its keys under the provider's own names", () => {
  const h = host()
  writeFileSync(join(h.src, ".env"), "CREATIVE_LANGFUSE_PUBLIC_KEY=pk-c\nCREATIVE_LANGFUSE_SECRET_KEY=sk-c\n")
  const env = langfuseEnvFor("creative", { ...h.env, LANGFUSE_HOST: "https://elsewhere", LANGFUSE_BASE_URL: "https://elsewhere" })
  assert.deepEqual([env.LANGFUSE_PUBLIC_KEY, env.LANGFUSE_SECRET_KEY, env.LANGFUSE_BASE_URL, env.LANGFUSE_HOST], ["pk-c", "sk-c", undefined, undefined])
  assert.equal(langfuseEnvFor("eng", h.env), null)
  h.done()
})

test("init writes the nine names with no value, mode 0600, and never overwrites", () => {
  const h = host()
  const first = initUserTracingEnv(h.env)
  assert.equal(first.written, true)
  assert.equal(statSync(first.file).mode & 0o777, 0o600)
  const text = readFileSync(first.file, "utf8")
  for (const d of ["CREATIVE", "CEREMONY", "ENG"]) for (const s of ["PUBLIC_KEY", "SECRET_KEY", "BASE_URL"]) assert.match(text, new RegExp(`^${d}_LANGFUSE_${s}=`, "m"))
  writeFileSync(first.file, "ENG_LANGFUSE_PUBLIC_KEY=kept\n")
  assert.equal(initUserTracingEnv(h.env).written, false)
  assert.equal(readFileSync(first.file, "utf8"), "ENG_LANGFUSE_PUBLIC_KEY=kept\n")
  h.done()
})

test("llmops domains prints one line per domain, no value, and exits 1 while a domain lacks keys", () => {
  const h = host()
  writeFileSync(join(h.home, ".config", "miadi", "tracing.env"), "ENG_LANGFUSE_PUBLIC_KEY=pk-secret-value\nENG_LANGFUSE_SECRET_KEY=sk-secret-value\n", { mode: 0o644 })
  const r = spawnSync(process.execPath, [CLI, "domains"], { env: h.env, encoding: "utf8" })
  assert.equal(r.status, 1)
  const lines = r.stdout.trim().split("\n").map((l) => JSON.parse(l))
  assert.deepEqual(lines.map((l) => [l.domain, l.configured]), [["ceremony", false], ["creative", false], ["eng", true]])
  assert.ok(!r.stdout.includes("secret-value") && !r.stderr.includes("secret-value"))
  assert.match(r.stderr, /can be read by others: chmod 600/)
  h.done()
})

test("llmops env runs a command as one domain's client and passes its exit status", () => {
  const h = host()
  writeFileSync(join(h.home, ".config", "miadi", "tracing.env"), "ENG_LANGFUSE_PUBLIC_KEY=pk-e\nENG_LANGFUSE_SECRET_KEY=sk-e\n")
  const probe = "process.stdout.write(String(process.env.LANGFUSE_PUBLIC_KEY === 'pk-e')); process.exit(3)"
  const r = spawnSync(process.execPath, [CLI, "env", "eng", "--", process.execPath, "-e", probe], { env: h.env, encoding: "utf8" })
  assert.equal(r.stdout, "true")
  assert.equal(r.status, 3)
  assert.equal(spawnSync(process.execPath, [CLI, "env", "ceremony", "--", "true"], { env: h.env }).status, 1)
  assert.equal(spawnSync(process.execPath, [CLI, "env", "story", "--", "true"], { env: h.env }).status, 2)
  h.done()
})
