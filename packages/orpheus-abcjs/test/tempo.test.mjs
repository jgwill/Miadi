import assert from "node:assert/strict"
import test from "node:test"

import abcjs from "abcjs"

import { abcToMidiBytes, createPlayer, scoreTimings } from "../dist/index.js"

/**
 * One bar, the tempo a composer wrote, and how many seconds that bar lasts.
 * The number of `Q:` counts the note it names: `Q:1/2=60` is sixty half notes a minute.
 */
const BARS = [
  ["4/4", "CDEF", "Q:1/4=120", 2],
  ["4/4", "CDEF", "Q:1/2=60", 2],
  ["2/2", "CDEF", "Q:1/2=60", 2],
  ["2/2", "CDEF", "Q:1/4=120", 2],
  ["C|", "CDEF", "Q:1/2=60", 2],
  ["4/4", "CDEF", "Q:1/8=120", 4],
  ["4/4", "CDEF", "Q:1/8=125", 3.84],
  ["3/4", "CDE", "Q:3/4=40", 1.5],
  ["6/8", "C3/2D3/2", "Q:3/8=60", 2],
  ["6/8", "C3/2D3/2", "Q:1/8=180", 2],
  ["5/8", "CDE/", "Q:1/8=200", 1.5],
]
const tune = (meter, music, tempo) => `X:1\nT:One bar\nM:${meter}\nL:1/4\n${tempo ? `${tempo}\n` : ""}K:C\n${music}|]\n`

/** Seconds from the first tick to the last note, for a file with one tempo. */
function midiSeconds(bytes) {
  const division = (bytes[12] << 8) | bytes[13]
  let usecPerQuarter = 500000
  let last = 0
  let p = 14
  while (p < bytes.length) {
    const end = p + 8 + ((bytes[p + 4] << 24) | (bytes[p + 5] << 16) | (bytes[p + 6] << 8) | bytes[p + 7])
    p += 8
    let tick = 0
    let status = 0
    const varlen = () => {
      let v = 0
      for (;;) {
        const b = bytes[p++]
        v = v * 128 + (b & 0x7f)
        if (!(b & 0x80)) return v
      }
    }
    while (p < end) {
      tick += varlen()
      if (bytes[p] & 0x80) status = bytes[p++]
      if (status === 0xff) {
        const type = bytes[p++]
        const length = varlen()
        if (type === 0x51) usecPerQuarter = (bytes[p] << 16) | (bytes[p + 1] << 8) | bytes[p + 2]
        p += length
        continue
      }
      const kind = status & 0xf0
      if (kind === 0x80 || (kind === 0x90 && bytes[p + 1] === 0)) last = Math.max(last, tick)
      p += kind === 0xc0 || kind === 0xd0 ? 1 : 2
    }
    p = end
  }
  return (last / division) * (usecPerQuarter / 1e6)
}

const near = (actual, expected, what) =>
  assert.ok(Math.abs(actual - expected) < 0.03, `${what}: ${actual.toFixed(3)} s, expected ${expected} s`)

test("the MIDI file lasts what the tempo of the tune says, whatever note Q: names", async () => {
  for (const [meter, music, tempo, seconds] of BARS) {
    near(midiSeconds(await abcToMidiBytes(tune(meter, music, tempo))), seconds, `${meter} ${tempo}`)
  }
})

test("the file and the cursor agree, with a tempo, a number alone, a word, none, and one that is asked for", async () => {
  const end = (timeline) => (timeline.at(-1).startMs + timeline.at(-1).durationMs) / 1000
  for (const [meter, music] of [["4/4", "CDEF"], ["2/2", "CDEF"], ["6/8", "C3/2D3/2"], ["6/16", "C3/4D3/4"]]) {
    for (const [tempo, asked] of [["Q:1/2=60"], ["Q:90"], ['Q:"Allegro"'], ['Q:"Doucement"'], [""], ["Q:1/4=120", 90]]) {
      const abc = tune(meter, `${music}|${music}`, tempo)
      const options = asked ? { tempo: asked } : {}
      const what = `${meter} ${tempo || "no Q:"}${asked ? ` played at ${asked}` : ""}`
      near(midiSeconds(await abcToMidiBytes(abc, options)), end(await scoreTimings(abc, options)), what)
    }
  }
})

test("the player gives abcjs the tempo of the tune in beats of the meter", async () => {
  for (const [meter, music, tempo, seconds] of BARS) {
    const inits = []
    class CreateSynth {
      init(params) {
        inits.push(params.options)
      }
      prime() {}
      start() {}
      stop() {}
    }
    const source = { strategy: "inject", abcjs: { ...abcjs, synth: { ...abcjs.synth, CreateSynth } } }
    const player = await createPlayer(tune(meter, music, tempo), { source })
    near(player.durationSeconds, seconds, `${meter} ${tempo}, the length the player announces`)
    await player.play()
    const { qpm } = inits[0]
    if (qpm !== undefined) near((abcjs.parseOnly(tune(meter, music, tempo))[0].getBeatsPerMeasure() * 60) / qpm, seconds, `${meter} ${tempo}, the length it plays`)
    player.destroy()
  }
})
