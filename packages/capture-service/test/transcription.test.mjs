import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import {
  GROQ_MODEL,
  GROQ_TRANSCRIPTIONS_URL,
  GROQ_TRANSLATIONS_URL,
  GroqTranscriber,
  TranscriptionUnavailableError,
  buildSidecar,
  parseEnvFile,
  readGroqKey,
  transcriptionSidecarPath,
} from "../dist/index.js"

async function freshDir() {
  return mkdtemp(path.join(tmpdir(), "capture-service-tx-"))
}

// ── ~/.env parsing — where the key lives per the contract ───────────────────

test("parseEnvFile reads KEY=VALUE, export prefixes, quotes, comments", () => {
  const parsed = parseEnvFile(
    [
      "# groq",
      "GROQ_API_KEY=gsk_plain",
      'OTHER="double quoted"',
      "export EXPORTED='single quoted'",
      "not a pair",
      "",
    ].join("\n"),
  )
  assert.equal(parsed.GROQ_API_KEY, "gsk_plain")
  assert.equal(parsed.OTHER, "double quoted")
  assert.equal(parsed.EXPORTED, "single quoted")
  assert.equal("not" in parsed, false)
})

test("readGroqKey: process env wins, env file answers, absence is null", async () => {
  const dir = await freshDir()
  try {
    const envFile = path.join(dir, ".env")
    await writeFile(envFile, "GROQ_API_KEY=gsk_from_file\n")
    assert.equal(
      await readGroqKey({ env: { GROQ_API_KEY: "gsk_from_env" }, envFilePath: envFile }),
      "gsk_from_env",
    )
    assert.equal(await readGroqKey({ env: {}, envFilePath: envFile }), "gsk_from_file")
    assert.equal(
      await readGroqKey({ env: {}, envFilePath: path.join(dir, "absent.env") }),
      null,
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

// ── The sidecar — name load-bearing, ancestor keys kept ─────────────────────

test("sidecar path replaces the extension: <stem>.json beside the take", () => {
  assert.equal(
    transcriptionSidecarPath("/takes/260809120000.m4a"),
    "/takes/260809120000.json",
  )
})

test("buildSidecar keeps the ancestor's french/english keys for fr takes", () => {
  const sidecar = buildSidecar(
    "260809120000.m4a",
    { transcription: "bonjour", translation: "hello", model: GROQ_MODEL, language: "fr" },
    new Date("2026-08-09T12:01:00.000Z"),
  )
  assert.equal(sidecar.french, "bonjour")
  assert.equal(sidecar.english, "hello")
  assert.equal(sidecar.transcription, "bonjour")
  assert.equal(sidecar.translation, "hello")
  assert.equal(sidecar.timestamp, "2026-08-09T12:01:00.000Z")
})

test("buildSidecar: a non-fr take carries english but no french key", () => {
  const sidecar = buildSidecar("x.m4a", {
    transcription: "hola",
    translation: "hello",
    model: GROQ_MODEL,
    language: "es",
  })
  assert.equal("french" in sidecar, false)
  assert.equal(sidecar.english, "hello")
  assert.equal(sidecar.language, "es")
})

// ── The Groq transcriber — two calls, never live in tests ───────────────────

test("GroqTranscriber makes the contract's two calls with bearer auth", async () => {
  const dir = await freshDir()
  try {
    const filepath = path.join(dir, "260809120000.m4a")
    await writeFile(filepath, "audio-bytes")
    const calls = []
    const transcriber = new GroqTranscriber({
      keyProvider: async () => "gsk_test",
      fetchImpl: async (url, init) => {
        calls.push({ url: String(url), init })
        return {
          ok: true,
          status: 200,
          json: async () => ({ text: calls.length === 1 ? "bonjour" : "hello" }),
          text: async () => "",
        }
      },
    })
    const result = await transcriber.transcribe(filepath, "260809120000.m4a", {
      language: "fr",
    })
    assert.equal(calls.length, 2)
    assert.equal(calls[0].url, GROQ_TRANSCRIPTIONS_URL)
    assert.equal(calls[1].url, GROQ_TRANSLATIONS_URL)
    assert.equal(calls[0].init.headers.authorization, "Bearer gsk_test")
    // Call 1 names the language; call 2 (translation) never does.
    assert.equal(calls[0].init.body.get("language"), "fr")
    assert.equal(calls[0].init.body.get("model"), GROQ_MODEL)
    assert.equal(calls[1].init.body.get("language"), null)
    assert.equal(result.transcription, "bonjour")
    assert.equal(result.translation, "hello")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("no key → the verb refuses with a plain message; nothing is sent", async () => {
  let fetched = 0
  const transcriber = new GroqTranscriber({
    keyProvider: async () => null,
    fetchImpl: async () => {
      fetched += 1
      throw new Error("must not be called")
    },
  })
  await assert.rejects(
    () => transcriber.transcribe("/takes/x.m4a", "x.m4a"),
    TranscriptionUnavailableError,
  )
  assert.equal(fetched, 0)
})

test("a Groq refusal surfaces with the service's own words", async () => {
  const dir = await freshDir()
  try {
    const filepath = path.join(dir, "x.m4a")
    await writeFile(filepath, "bytes")
    const transcriber = new GroqTranscriber({
      keyProvider: async () => "gsk_test",
      fetchImpl: async () => ({
        ok: false,
        status: 429,
        json: async () => ({}),
        text: async () => "rate limited",
      }),
    })
    await assert.rejects(
      () => transcriber.transcribe(filepath, "x.m4a"),
      /Groq refused \(429\): rate limited/,
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
