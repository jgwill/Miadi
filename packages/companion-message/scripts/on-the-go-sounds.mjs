#!/usr/bin/env node
/**
 * The sound files of the On-the-go mode, made once and kept in `sounds/`. The voice is recorded by Miadi's voice layer,
 * through the tool `voice_publish_dialogue` of the miadi-voice MCP server, and never by a phone or a shell.
 *
 *   node scripts/on-the-go-sounds.mjs turns en            the turns to give the tool, at most 40 a call
 *   node scripts/on-the-go-sounds.mjs take <answer.json>… what the tool answered, into sounds/
 *   node scripts/on-the-go-sounds.mjs notes               the two short notes
 *   node scripts/on-the-go-sounds.mjs check               every file is there, and says what the code says
 *
 * A voice belongs to no companion, so nobody takes the page for the one they speak with. `sounds/sounds.json` keeps what
 * each file says: a sentence changed in the code is found by `check` until it is recorded again. Needs ffmpeg for `take`.
 */
import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { soundFiles } from "../dist/on-the-go-state.js"

/** Tushell and Salix are two people of the assembly. No companion's page speaks with their voices. */
const VOICES = { en: { persona: "tushell", voice: "en-GB-RyanNeural" }, fr: { persona: "salix", voice: "fr-FR-HenriNeural" } }
const SOUNDS = join(import.meta.dirname, "../sounds"), LIST = join(SOUNDS, "sounds.json")
const spoken = soundFiles().filter((one) => one.lang)
const said = () => (existsSync(LIST) ? JSON.parse(readFileSync(LIST, "utf8")) : {})
const [verb, ...rest] = process.argv.slice(2)

/** The seconds of silence before the first word and after the last one. */
function silence(path) {
  const pcm = execFileSync("ffmpeg", ["-v", "error", "-i", path, "-f", "s16le", "-ac", "1", "-ar", "8000", "-"], { maxBuffer: 1 << 28 })
  const loud = (n) => Math.abs(pcm.readInt16LE(n * 2)) > 260, count = pcm.length >> 1
  let first = 0, last = count - 1
  while (first < count && !loud(first)) first += 1
  while (last > first && !loud(last)) last -= 1
  return { first: first / 8000, last: last / 8000 }
}

if (verb === "turns") {
  const lang = rest[0] === "fr" ? "fr" : "en"
  console.log(JSON.stringify(spoken.filter((one) => one.lang === lang).map((one) => ({ persona: VOICES[lang].persona, lang, text: one.says })), null, 1))
} else if (verb === "take") {
  const takes = new Map(), list = said()
  for (const answer of rest) {
    const { turns, voices } = JSON.parse(readFileSync(answer, "utf8"))
    for (const one of turns ?? voices ?? []) if (one.persona === VOICES[one.lang]?.persona) takes.set(`${one.lang} ${one.text}`, one.path)
  }
  let missing = 0
  for (const { file, lang, says } of spoken) {
    const from = takes.get(`${lang} ${says}`)
    if (!from) { missing += 1; console.error(`no recording of ${file}: ${says}`); continue }
    // The silence around the words is cut between two frames, so the voice is not encoded a second time.
    const { first, last } = silence(from), begin = Math.max(0, first - 0.06)
    mkdirSync(dirname(join(SOUNDS, file)), { recursive: true })
    execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(begin), "-i", from, "-t", String(last - begin + 0.16), "-c", "copy", "-map_metadata", "-1", "-id3v2_version", "0", "-write_xing", "0", join(SOUNDS, file)])
    list[file] = { says, voice: VOICES[lang].voice }
  }
  writeFileSync(LIST, `${JSON.stringify(Object.fromEntries(Object.entries(list).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`)
  console.log(`${spoken.length - missing} files, ${missing} missing`)
  process.exitCode = missing ? 1 : 0
} else if (verb === "notes") {
  // Two soft tones, a fifth apart: rising before the recorder begins, falling after it stopped.
  const rate = 24000, tone = (hz, seconds) => Array.from({ length: Math.round(rate * seconds) }, (_, n) => {
    const at = n / rate, edge = Math.min(1, at / 0.008, (seconds - at) / 0.03)
    return (Math.sin(2 * Math.PI * hz * at) + 0.25 * Math.sin(4 * Math.PI * hz * at)) * 0.42 * Math.max(0, edge)
  })
  for (const [name, tones] of [["up", [440, 660]], ["down", [660, 440]]]) {
    const samples = tones.flatMap((hz) => tone(hz, 0.1)), wav = Buffer.alloc(44 + samples.length * 2)
    wav.write("RIFF", 0); wav.writeUInt32LE(36 + samples.length * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22)
    wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(samples.length * 2, 40)
    samples.forEach((value, n) => wav.writeInt16LE(Math.round(value * 32767), 44 + n * 2))
    mkdirSync(SOUNDS, { recursive: true })
    writeFileSync(join(SOUNDS, `${name}.wav`), wav)
  }
  console.log("up.wav and down.wav")
} else if (verb === "check") {
  const list = said(), wrong = soundFiles().filter(({ file, says }) => !existsSync(join(SOUNDS, file)) || (says && list[file]?.says !== says)).map((one) => one.file)
  console.log(wrong.length ? `to record again: ${wrong.join(", ")}` : `${soundFiles().length} files say what the code says`)
  process.exitCode = wrong.length ? 1 : 0
} else {
  console.error("usage: on-the-go-sounds.mjs turns <en|fr> | take <answer.json>… | notes | check")
  process.exitCode = 2
}
