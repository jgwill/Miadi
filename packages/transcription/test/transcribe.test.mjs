import assert from "node:assert/strict"
import { test } from "node:test"

import { parseSidecar, sidecarPathFor, readSidecar } from "../dist/sidecar.js"
import { transcribeTake } from "../dist/transcribe.js"

const AUDIO = new Uint8Array([1, 2, 3, 4])

test("the credential gate declines cleanly rather than throwing", async () => {
  const outcome = await transcribeTake(AUDIO, "260715154139.m4a", { env: {} })
  assert.equal(outcome.ok, false)
  assert.equal(outcome.reason, "missing-credential")
  assert.match(outcome.message, /GROQ_API_KEY/)
  assert.match(outcome.message, /unchanged/)
})

test("both renderings are requested from the audio, not one from the other", async () => {
  const calls = []
  const fetchImpl = async (url) => {
    calls.push(String(url))
    return {
      ok: true,
      json: async () => ({ text: String(url).includes("translations") ? "English text" : "Texte français" }),
    }
  }

  const outcome = await transcribeTake(AUDIO, "take.m4a", { apiKey: "k", fetchImpl })
  assert.equal(outcome.ok, true)

  assert.equal(calls.length, 2)
  assert.ok(calls[0].endsWith("/audio/transcriptions"), calls[0])
  assert.ok(calls[1].endsWith("/audio/translations"), calls[1])

  assert.equal(outcome.sidecar.spoken, "Texte français")
  assert.equal(outcome.sidecar.english, "English text")
  assert.equal(outcome.sidecar.spokenLang, "fr")
})

test("the sidecar keeps the recorder's on-disk keys so the existing UI can still read it", async () => {
  const fetchImpl = async (url) => ({
    ok: true,
    json: async () => ({ text: String(url).includes("translations") ? "en" : "fr" }),
  })
  const outcome = await transcribeTake(AUDIO, "take.m4a", { apiKey: "k", fetchImpl })
  assert.equal(outcome.sidecar.raw.french, "fr")
  assert.equal(outcome.sidecar.raw.english, "en")
})

test("a service failure declines with the status, and does not throw", async () => {
  const fetchImpl = async () => ({ ok: false, status: 429, text: async () => "rate limited" })
  const outcome = await transcribeTake(AUDIO, "take.m4a", { apiKey: "k", fetchImpl })
  assert.equal(outcome.ok, false)
  assert.equal(outcome.reason, "service-error")
  assert.match(outcome.message, /429/)
})

test("empty audio declines rather than calling the service", async () => {
  let called = false
  const fetchImpl = async () => { called = true; return { ok: true, json: async () => ({ text: "" }) } }
  const outcome = await transcribeTake(new Uint8Array(), "take.m4a", { apiKey: "k", fetchImpl })
  assert.equal(outcome.ok, false)
  assert.equal(outcome.reason, "audio-unreadable")
  assert.equal(called, false)
})

test("the advisory rides along without altering the transcription text", async () => {
  const spoken = "on ajoute un utilisateur à TallyScale"
  const fetchImpl = async (url) => ({
    ok: true,
    json: async () => ({ text: String(url).includes("translations") ? "we add a user to TallyScale" : spoken }),
  })

  const outcome = await transcribeTake(AUDIO, "take.m4a", { apiKey: "k", fetchImpl })
  assert.equal(outcome.sidecar.spoken, spoken, "the transcription must be untouched")
  assert.ok(outcome.sidecar.corrections.some((c) => c.suggestion === "Tailscale"))
})

test("sidecarPathFor swaps the extension the way the recorder does", () => {
  assert.equal(sidecarPathFor("/lib/260715154139.m4a"), "/lib/260715154139.json")
  assert.equal(sidecarPathFor("/lib/take.mp4"), "/lib/take.json")
})

test("a take with no sidecar has no words — an absence, not an error", async () => {
  assert.equal(await readSidecar("/nonexistent/take.m4a"), undefined)
})

test("the recorder's on-disk shape reads into the neutral shape", () => {
  const sidecar = parseSidecar({
    filename: "260715154139.m4a",
    timestamp: "2026-07-15T21:27:15.000Z",
    french: "Texte français",
    english: "English text",
  })
  assert.equal(sidecar.spoken, "Texte français")
  assert.equal(sidecar.english, "English text")
  assert.equal(sidecar.spokenLang, "fr")
  assert.equal(sidecar.raw.french, "Texte français")
})

test("a forward-looking sidecar with an explicit spoken language also reads", () => {
  const sidecar = parseSidecar({
    filename: "t.m4a", timestamp: "x", spoken: "Hola", spokenLang: "es", english: "Hello",
  })
  assert.equal(sidecar.spoken, "Hola")
  assert.equal(sidecar.spokenLang, "es")
})

test("a malformed advisory is dropped rather than failing the whole read", () => {
  const sidecar = parseSidecar({
    filename: "t.m4a", timestamp: "x", french: "a", english: "b",
    corrections: [{ nope: true }, { term: "Niro", suggestion: "Nyro" }],
  })
  assert.equal(sidecar.corrections.length, 1)
  assert.equal(sidecar.corrections[0].suggestion, "Nyro")
})
