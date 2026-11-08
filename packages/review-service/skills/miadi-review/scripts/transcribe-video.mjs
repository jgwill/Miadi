#!/usr/bin/env node
// Verbatim transcript of a YouTube video through Gemini, using the review
// service's own key and modules. It keeps the speaker's words, which a review
// does not, and it lists the silent ranges so a missing microphone shows up
// the day a screenwalk is uploaded. Token usage is printed on every call so
// the cost can be checked.
//
//   node transcribe-video.mjs <youtube-url> <out.txt> [--speaker "William"] [--model gemini-3.7-flash]
//
// Earned 2026-10-04 (Episode 550): five days of screenwalks were recorded with
// the microphone off. The reviews read like silence had content, and nobody
// listened back until a speaker's words were looked for and found absent.

import { createRequire } from "node:module"
import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const app = resolve(here, "../../../app")
const req = createRequire(resolve(app, "package.json"))
const { createGoogleGenerativeAI } = req("@ai-sdk/google")
const { generateText } = req("ai")

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = args.indexOf(name)
  return i >= 0 ? args.splice(i, 2)[1] : fallback
}
const speaker = flag("--speaker", "the person speaking in their own voice")
const model = flag("--model", "gemini-3.7-flash")
const [url, out] = args
if (!url || !out) {
  console.error('usage: transcribe-video.mjs <youtube-url> <out.txt> [--speaker "Name"] [--model id]')
  process.exit(2)
}

if (!process.env.GEMINI_API_KEY && existsSync(resolve(app, ".env.local"))) {
  for (const line of readFileSync(resolve(app, ".env.local"), "utf8").split("\n")) {
    const m = line.match(/^GEMINI_API_KEY=(.*)$/)
    if (m) process.env.GEMINI_API_KEY = m[1].replace(/^["']|["']$/g, "")
  }
}
if (!process.env.GEMINI_API_KEY) {
  console.error("GEMINI_API_KEY is not set, and app/.env.local does not carry it")
  process.exit(2)
}

const prompt = `Transcribe this video verbatim, from start to end. Some speech may be a synthetic voice reading a script; the person who matters is ${speaker}. Transcribe ${speaker}'s own words in full, exactly as said, in the language spoken. Do not summarise, do not smooth, do not correct, keep repetitions and hesitations. For a synthetic or read voice, write only "[script read: <first words>]". Put a [mm:ss] timestamp at the start of every speaker turn and at least every 30 seconds. Mark unclear words as [unclear]. Mark a stretch with no speech as [silence mm:ss-mm:ss]. Never write a timestamp past the end of the video.`

const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY })
const t0 = Date.now()
const res = await generateText({
  model: google(model),
  messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "file", mediaType: "video/mp4", data: url }] }],
  maxOutputTokens: 32000,
})
writeFileSync(out, res.text)

const silences = [...res.text.matchAll(/\[silence (\d+:\d+)-(\d+:\d+)\]/g)].map((m) => `${m[1]}-${m[2]}`)
const spoken = res.text.split("\n").filter((l) => l.trim() && !/\[(silence|script read)/.test(l)).length
console.log(
  JSON.stringify({ model, seconds: Math.round((Date.now() - t0) / 1000), out, spokenLines: spoken, silences, usage: res.usage }, null, 1),
)
if (spoken === 0) console.log(`WARNING: no words from ${speaker} were heard. Check that the recording captured the microphone.`)
