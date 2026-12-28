/**
 * The four traps, and the shape of everything built on them.
 *
 * Every golden number below was obtained by RUNNING the program this module
 * ports — `atelier_audio.py` under numpy 2.4.4 — against the exact bytes these
 * helpers build. None of them was recalled or derived by hand. The signals are
 * integer square waves on purpose: they are byte-identical in any language, so
 * a golden here compares two implementations and not two sine functions.
 *
 * No recording is read. Every sample in this file is synthesised from a
 * counter.
 */

import assert from "node:assert/strict"
import { test } from "node:test"

import {
  decodeWav,
  UnsupportedWav,
  hann,
  spectrum,
  bandShare,
  stridence,
  stridenceVerdict,
  STRIDENCE,
  f0Track,
  medianSmooth,
  foldOctaves,
  octaveErrorCheck,
  heldNotes,
  motifs,
  intervalCells,
  seams,
  pyRound,
} from "../dist/audio.js"
import { fft, rfft, irfft, rfftfreq } from "../dist/fft.js"
import { STRIDENCE as ATELIER_STRIDENCE, stridenceVerdict as atelierVerdict } from "@miadi/orpheus-atelier"

// --------------------------------------------------------------------------
// signal helpers — integers only, so the bytes are the same everywhere
// --------------------------------------------------------------------------

function wavBytes(samples, { rate = 44100, channels = 1, width = 2 } = {}) {
  const n = samples.length
  const bytes = n * width
  const b = new Uint8Array(44 + bytes)
  const v = new DataView(b.buffer)
  const tag = (o, s) => {
    for (let i = 0; i < 4; i += 1) v.setUint8(o + i, s.charCodeAt(i))
  }
  tag(0, "RIFF")
  v.setUint32(4, 36 + bytes, true)
  tag(8, "WAVE")
  tag(12, "fmt ")
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true) // WAVE_FORMAT_PCM
  v.setUint16(22, channels, true)
  v.setUint32(24, rate, true)
  v.setUint32(28, rate * channels * width, true)
  v.setUint16(32, channels * width, true)
  v.setUint16(34, width * 8, true)
  tag(36, "data")
  v.setUint32(40, bytes, true)
  for (let i = 0; i < n; i += 1) {
    if (width === 2) v.setInt16(44 + 2 * i, samples[i], true)
    else if (width === 1) v.setUint8(44 + i, samples[i])
    else if (width === 4) v.setInt32(44 + 4 * i, samples[i], true)
    else {
      const x = samples[i] < 0 ? samples[i] + 0x1000000 : samples[i]
      v.setUint8(44 + 3 * i, x & 0xff)
      v.setUint8(45 + 3 * i, (x >> 8) & 0xff)
      v.setUint8(46 + 3 * i, (x >> 16) & 0xff)
    }
  }
  return b
}

/** A square wave of `period` samples, `n` samples long. 44100/period Hz. */
function square(n, period, amp = 16000) {
  const s = new Int16Array(n)
  for (let i = 0; i < n; i += 1) s[i] = i % period < period / 2 ? amp : -amp
  return s
}

// 2205 Hz — one second. Its fundamental sits inside the 2-5 kHz band.
const SQUARE = decodeWav(wavBytes(square(44100, 20)))
// 220.5 Hz for half a second, then silence.
const HALF_SILENT = (() => {
  const s = new Int16Array(44100)
  for (let i = 0; i < 22050; i += 1) s[i] = i % 200 < 100 ? 16000 : -16000
  return decodeWav(wavBytes(s))
})()

// --------------------------------------------------------------------------
// TRAP 1 — np.hanning is the SYMMETRIC window
// --------------------------------------------------------------------------

test("hann(8) is np.hanning(8) to 1e-15, not the periodic window", () => {
  // Printed by numpy 2.4.4: `for v in np.hanning(8): print(repr(float(v)))`
  const NUMPY_HANNING_8 = [
    0.0, 0.18825509907063326, 0.6112604669781572, 0.9504844339512095, 0.9504844339512095,
    0.6112604669781572, 0.18825509907063326, 0.0,
  ]
  const w = hann(8)
  assert.equal(w.length, 8)
  for (let i = 0; i < 8; i += 1) {
    assert.ok(
      Math.abs(w[i] - NUMPY_HANNING_8[i]) <= 1e-15,
      `hann(8)[${i}] = ${w[i]}, numpy says ${NUMPY_HANNING_8[i]}`,
    )
  }
  // and in fact bit for bit, because it is written the way numpy writes it
  assert.deepEqual([...w], NUMPY_HANNING_8)
})

test("the periodic Hann window is a DIFFERENT window, and is not what we use", () => {
  // 0.5 - 0.5·cos(2πi/n) — denominator n, the form most DSP writing means
  const periodic = Array.from({ length: 8 }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 8))
  const w = hann(8)
  assert.equal(periodic[4], 1.0, "the periodic window peaks at exactly 1 at n/2")
  assert.notEqual(w[4], 1.0, "the symmetric window does not")
  let maxDiff = 0
  for (let i = 0; i < 8; i += 1) maxDiff = Math.max(maxDiff, Math.abs(w[i] - periodic[i]))
  assert.ok(maxDiff > 0.09, `the two windows differ by ${maxDiff}, which is not a rounding matter`)
})

test("hann handles the degenerate lengths as numpy does", () => {
  assert.deepEqual([...hann(0)], [])
  assert.deepEqual([...hann(1)], [1.0]) // np.hanning(1) is ones(1), not zeros
  assert.deepEqual([...hann(2)], [0.0, 0.0]) // np.hanning(2) is both zero
})

// --------------------------------------------------------------------------
// TRAP 2 — bandShare sums MAGNITUDE, not power
// --------------------------------------------------------------------------

test("bandShare's default is magnitude, and power is a different number", () => {
  // both from atelier_audio.py on these exact bytes
  const PY_MAGNITUDE = 0.5320790621923485
  const PY_POWER = 0.8172690596549309

  const mag = stridence(SQUARE)
  const pow = stridence(SQUARE, { weight: "power" })
  assert.ok(Math.abs(mag - PY_MAGNITUDE) / PY_MAGNITUDE < 1e-9, `magnitude ${mag}`)
  assert.ok(Math.abs(pow - PY_POWER) / PY_POWER < 1e-9, `power ${pow}`)

  assert.notEqual(mag, pow)
  assert.ok(
    Math.abs(mag - pow) > 0.2,
    `magnitude ${mag} and power ${pow} are not near each other — never compare the two`,
  )
  assert.equal(stridence(SQUARE, { weight: "magnitude" }), mag, "magnitude is the default")
})

test("power weighting would push a real broadband piece under the reject line", () => {
  // 30 samples per period = 1470 Hz, so most energy sits below the band
  const wide = decodeWav(wavBytes(square(44100, 30)))
  const mag = stridence(wide)
  const pow = stridence(wide, { weight: "power" })
  assert.ok(pow < mag, `power ${pow} reads lower than magnitude ${mag}`)
  assert.equal(stridenceVerdict(mag), "rejected")
  assert.notEqual(
    stridenceVerdict(pow),
    stridenceVerdict(mag),
    "the two weights do not even land on the same verdict",
  )
})

// --------------------------------------------------------------------------
// TRAP 3 — an even-length median averages the two middle values
// --------------------------------------------------------------------------

test("medianSmooth averages the two middle values of an even window", () => {
  // window 4 at index 1 covers indices 0..2 (3 values, odd) — force an even
  // window by putting a NaN in a 5-wide one, leaving 4 real values
  const out = medianSmooth([10, 20, NaN, 30, 40], 5)
  // index 2's window is the whole series; NaN dropped leaves [10,20,30,40]
  assert.equal(out[2], 25, "an even survivor count averages 20 and 30")
})

test("medianSmooth drops NaN BEFORE the median, and keeps an all-NaN window NaN", () => {
  const out = medianSmooth([1, NaN, 3, NaN, 5], 5)
  assert.equal(out[2], 3, "the median of [1,3,5], not of a NaN-poisoned window")
  assert.ok(out.every((v) => !Number.isNaN(v)), "no NaN survives where real values exist")

  const allNaN = medianSmooth([NaN, NaN, NaN], 3)
  assert.ok([...allNaN].every(Number.isNaN), "a window with nothing in it stays NaN")

  const mixed = medianSmooth([NaN, NaN, NaN, NaN, NaN, 7, NaN, NaN, NaN, NaN, NaN], 3)
  assert.ok(Number.isNaN(mixed[0]))
  assert.equal(mixed[5], 7)
  assert.equal(mixed[4], 7, "a neighbour reaches into the one real frame")
  assert.ok(Number.isNaN(mixed[8]), "two frames away, still nothing")
})

test("medianSmooth reads the original series, never its own output", () => {
  // if it smoothed in place, the spike would drag the frames after it
  const out = medianSmooth([0, 0, 100, 0, 0], 3)
  assert.deepEqual([...out], [0, 0, 0, 0, 0])
})

// --------------------------------------------------------------------------
// TRAP 4 — the band mask is half-open
// --------------------------------------------------------------------------

test("the band mask is half-open: adjacent bands partition without double counting", () => {
  const f = rfftfreq(2048, 1.0 / 44100)
  assert.equal(f[93], 2002.587890625, "bin 93 lands exactly where numpy's rfftfreq puts it")

  const lower = bandShare(SQUARE, f[92], f[93])
  const upper = bandShare(SQUARE, f[93], f[94])
  const whole = bandShare(SQUARE, f[92], f[94])

  // from atelier_audio.py on these exact bytes
  assert.ok(Math.abs(lower - 6.801280825805589e-5) / 6.801280825805589e-5 < 1e-9)
  assert.ok(Math.abs(upper - 9.235165195451476e-5) / 9.235165195451476e-5 < 1e-9)

  assert.ok(
    Math.abs(lower + upper - whole) < 1e-18,
    `${lower} + ${upper} must equal ${whole}: bin 93 belongs to the upper band only`,
  )
})

test("a band whose edges coincide is empty, because the top edge is exclusive", () => {
  const f = rfftfreq(2048, 1.0 / 44100)
  assert.equal(bandShare(SQUARE, f[93], f[93]), 0.0)
  // a closed mask would have counted bin 93 here; a half-open one cannot
  assert.ok(bandShare(SQUARE, f[93], f[94]) > 0, "the same bin is counted by its lower edge")
})

test("the lower edge is inclusive", () => {
  const f = rfftfreq(2048, 1.0 / 44100)
  const withBin = bandShare(SQUARE, f[93], f[95])
  const withoutBin = bandShare(SQUARE, f[94], f[95])
  assert.ok(withBin > withoutBin, "starting a band exactly on a bin includes that bin")
})

// --------------------------------------------------------------------------
// NaN is load-bearing
// --------------------------------------------------------------------------

test("f0Track returns a Float64Array with NaN for unvoiced frames", () => {
  const t = f0Track(HALF_SILENT)
  assert.ok(t.midi instanceof Float64Array, "midi is a Float64Array, not (number | null)[]")
  assert.ok(t.hz instanceof Float64Array)

  assert.equal(t.times.length, 49) // atelier_audio.py: 49 frames
  let voiced = 0
  for (const m of t.midi) if (!Number.isNaN(m)) voiced += 1
  assert.equal(voiced, 27, "atelier_audio.py voices exactly 27 of them")

  for (let i = 0; i < t.midi.length; i += 1) {
    assert.equal(
      Number.isNaN(t.midi[i]),
      Number.isNaN(t.hz[i]),
      `frame ${i}: midi and hz must be unvoiced together`,
    )
  }
  assert.ok(Number.isNaN(t.midi[t.midi.length - 1]), "the silent tail is NaN, not a pitch")
})

test("NaN survives foldOctaves rather than folding into a number", () => {
  const folded = foldOctaves([Number.NaN, 81, 69, Number.NaN, 93], 72)
  assert.ok(Number.isNaN(folded[0]))
  assert.ok(Number.isNaN(folded[3]))
  assert.equal(folded[1], 69, "81 folds once")
  assert.equal(folded[2], 69, "69 is already under the ceiling")
  assert.equal(folded[4], 69, "93 folds twice")
  assert.ok(folded instanceof Float64Array)
})

test("foldOctaves lifts to a floor as well, and leaves the input alone", () => {
  const src = [40, 100, Number.NaN]
  const out = foldOctaves(src, 72, 60)
  assert.equal(out[0], 64, "40 rises by two octaves to clear the floor")
  assert.equal(out[1], 64, "100 falls by three to clear the ceiling")
  assert.ok(Number.isNaN(out[2]))
  assert.deepEqual(src, [40, 100, Number.NaN], "the caller's array is untouched")
})

test("a NaN frame ends a held note instead of being bridged", () => {
  const track = {
    times: Float64Array.from([0.0, 0.02, 0.04, 0.06, 0.08, 0.1]),
    midi: Float64Array.from([60, 60, Number.NaN, 60, 60, 60]),
    rms: Float64Array.from([0.5, 0.5, 0.0, 0.5, 0.5, 0.5]),
    hopS: 0.02,
  }
  const notes = heldNotes(track, { minMs: 40 })
  assert.equal(notes.length, 2, "the NaN splits one run into two notes")
  assert.equal(notes[0].start, 0.0)
  assert.equal(notes[1].start, 0.06)

  const unbroken = heldNotes(
    { ...track, midi: Float64Array.from([60, 60, 60, 60, 60, 60]) },
    { minMs: 40 },
  )
  assert.equal(unbroken.length, 1, "without the NaN it is one note")
})

// --------------------------------------------------------------------------
// the FFT
// --------------------------------------------------------------------------

function pseudoRandom(n, seed = 12345) {
  const x = new Float64Array(n)
  let s = seed >>> 0
  for (let i = 0; i < n; i += 1) {
    s = (s * 1664525 + 1013904223) >>> 0
    x[i] = s / 4294967296 - 0.5
  }
  return x
}

test("irfft(rfft(x)) === x to 1e-12", () => {
  for (const n of [2, 4, 8, 64, 1024, 2048, 4096]) {
    const x = pseudoRandom(n)
    const back = irfft(rfft(x, n), n)
    let worst = 0
    for (let i = 0; i < n; i += 1) worst = Math.max(worst, Math.abs(back[i] - x[i]))
    assert.ok(worst < 1e-12, `n=${n}: round trip drifted by ${worst}`)
  }
})

test("rfft matches a naive DFT", () => {
  const n = 32
  const x = pseudoRandom(n, 777)
  const got = rfft(x, n)
  for (let k = 0; k <= n / 2; k += 1) {
    let re = 0
    let im = 0
    for (let j = 0; j < n; j += 1) {
      const a = (-2 * Math.PI * k * j) / n
      re += x[j] * Math.cos(a)
      im += x[j] * Math.sin(a)
    }
    assert.ok(Math.abs(got.re[k] - re) < 1e-12, `bin ${k} real: ${got.re[k]} vs ${re}`)
    assert.ok(Math.abs(got.im[k] - im) < 1e-12, `bin ${k} imag: ${got.im[k]} vs ${im}`)
  }
})

test("rfft leaves DC and Nyquist exactly real", () => {
  const x = pseudoRandom(256, 4242)
  const s = rfft(x, 256)
  assert.equal(s.im[0], 0, "DC has no imaginary part at all, not merely 1e-17 of one")
  assert.equal(s.im[128], 0)
  let sum = 0
  for (const v of x) sum += v
  assert.ok(Math.abs(s.re[0] - sum) < 1e-12, "DC is the sum of the samples")
})

test("rfft zero-pads to n, exactly as np.fft.rfft(x, n) does", () => {
  const x = pseudoRandom(100)
  const padded = new Float64Array(256)
  padded.set(x)
  const a = rfft(x, 256)
  const b = rfft(padded, 256)
  for (let k = 0; k < a.re.length; k += 1) {
    assert.equal(a.re[k], b.re[k])
    assert.equal(a.im[k], b.im[k])
  }
})

test("rfftfreq is numpy's, computed as k * (1/(n*d))", () => {
  const f = rfftfreq(2048, 1.0 / 44100)
  assert.equal(f.length, 1025)
  assert.equal(f[0], 0)
  assert.equal(f[93], 2002.587890625) // np.fft.rfftfreq(2048, 1/44100)[93]
  assert.equal(f[1024], 22050)
  assert.deepEqual([...rfftfreq(8, 1.0)], [0, 0.125, 0.25, 0.375, 0.5])
})

test("the complex fft inverts itself", () => {
  const re = pseudoRandom(64, 5)
  const im = pseudoRandom(64, 6)
  const re0 = Float64Array.from(re)
  const im0 = Float64Array.from(im)
  fft(re, im, false)
  fft(re, im, true)
  for (let i = 0; i < 64; i += 1) {
    assert.ok(Math.abs(re[i] - re0[i]) < 1e-12)
    assert.ok(Math.abs(im[i] - im0[i]) < 1e-12)
  }
})

test("a non-power-of-two length is refused, not silently padded", () => {
  assert.throws(() => rfft(new Float64Array(100), 100), RangeError)
  assert.throws(() => irfft({ re: new Float64Array(4), im: new Float64Array(4) }, 6), RangeError)
})

// --------------------------------------------------------------------------
// decoding — bytes in, never a path
// --------------------------------------------------------------------------

test("decodeWav reads 8, 16, 24 and 32-bit PCM, and mixes to mono", () => {
  const n = 22050
  const s8 = new Uint8Array(n)
  const s16 = new Int16Array(n)
  const s24 = new Int32Array(n)
  const s32 = new Int32Array(n)
  for (let i = 0; i < n; i += 1) {
    const hi = i % 200 < 100
    s8[i] = hi ? 228 : 28
    s16[i] = hi ? 16000 : -16000
    s24[i] = hi ? 4000000 : -4000000
    s32[i] = hi ? 1000000007 : -1000000007
  }
  for (const [bytes, width] of [
    [wavBytes(s8, { width: 1 }), 1],
    [wavBytes(s16, { width: 2 }), 2],
    [wavBytes(s24, { width: 3 }), 3],
    [wavBytes(s32, { width: 4 }), 4],
  ]) {
    const a = decodeWav(bytes)
    assert.equal(a.samples.length, n, `${width}-byte width`)
    assert.equal(a.rate, 44100)
    assert.equal(a.channels, 1)
    assert.ok(a.samples[0] > 0 && a.samples[0] <= 1)
  }

  // from atelier_audio.py on these exact bytes
  assert.equal(decodeWav(wavBytes(s8, { width: 1 })).samples[0], 0.78125)
  assert.equal(decodeWav(wavBytes(s32, { width: 4 })).samples[0], 0.46566128730773926)
})

test("32-bit rounds through float32, exactly as the numpy original does", () => {
  const s = Int32Array.from([1000000007])
  const a = decodeWav(wavBytes(s, { width: 4 }))
  assert.equal(a.samples[0], 0.46566128730773926, "numpy's value")
  assert.notEqual(
    a.samples[0],
    1000000007 / 2147483648,
    "a straight float64 divide would give a different, un-numpy number",
  )
})

test("a stereo file is mixed down to mono", () => {
  const n = 22050
  const st = new Int32Array(2 * n)
  for (let i = 0; i < n; i += 1) {
    st[2 * i] = i % 200 < 100 ? 4000000 : -4000000
    st[2 * i + 1] = i % 20 < 10 ? 2000000 : -2000000
  }
  const a = decodeWav(wavBytes(st, { channels: 2, width: 3 }))
  assert.equal(a.channels, 2, "the source channel count is reported")
  assert.equal(a.samples.length, n, "but the samples are mono")
  // from atelier_audio.py on these exact bytes
  assert.equal(a.samples[0], 0.35762786865234375)
  const PY_STRIDENCE = 0.23431654305165464
  assert.ok(Math.abs(stridence(a) - PY_STRIDENCE) / PY_STRIDENCE < 1e-9)
})

test("decodeWav refuses what it cannot decode, out loud", () => {
  const good = wavBytes(square(1024, 20))
  const float = Uint8Array.from(good)
  new DataView(float.buffer).setUint16(20, 3, true) // WAVE_FORMAT_IEEE_FLOAT
  assert.throws(() => decodeWav(float), UnsupportedWav)
  assert.throws(() => decodeWav(float), /IEEE float/)
  assert.throws(() => decodeWav(float), /does not decompress/)

  const adpcm = Uint8Array.from(good)
  new DataView(adpcm.buffer).setUint16(20, 0x0011, true)
  assert.throws(() => decodeWav(adpcm), /0x11/)

  assert.throws(() => decodeWav(new Uint8Array(4)), /too short/)
  assert.throws(() => decodeWav(new Uint8Array(64)), /RIFF/)
})

test("a WAV cut in the middle is read, and says how long it was meant to be", () => {
  const whole = wavBytes(square(44100, 20))
  const half = decodeWav(whole.slice(0, 44 + 44100))
  assert.equal(half.samples.length, 22050)
  assert.equal(half.announcedSeconds, 1)
  assert.equal("announcedSeconds" in decodeWav(whole), false, "a whole file has nothing to say")

  // A program that writes to a pipe does not know the length yet, and says so with a number that is none.
  for (const unknown of [0xffffffff, 0x7ffff000]) {
    const piped = whole.slice()
    new DataView(piped.buffer).setUint32(40, unknown, true)
    assert.equal(decodeWav(piped).samples.length, 44100)
    assert.equal(decodeWav(piped).announcedSeconds, undefined, unknown.toString(16))
  }
})

test("decodeWav reads a Uint8Array with a byte offset", () => {
  const good = wavBytes(square(2048, 20))
  const padded = new Uint8Array(good.length + 7)
  padded.set(good, 7)
  const view = padded.subarray(7)
  assert.deepEqual([...decodeWav(view).samples.slice(0, 4)], [...decodeWav(good).samples.slice(0, 4)])
})

// --------------------------------------------------------------------------
// spectrum, f0, notes, gestures, seams
// --------------------------------------------------------------------------

test("spectrum returns one bin per rfftfreq entry and averages over frames", () => {
  const { freqs, power } = spectrum(SQUARE)
  assert.equal(freqs.length, 1025)
  assert.equal(power.length, 1025)
  let peak = 0
  for (let k = 1; k < power.length; k += 1) if (power[k] > power[peak]) peak = k
  assert.ok(Math.abs(freqs[peak] - 2205) < 25, `the 2205 Hz square peaks at ${freqs[peak]} Hz`)
})

test("a file shorter than one frame is zero-padded rather than refused", () => {
  const tiny = decodeWav(wavBytes(square(500, 20)))
  const { power } = spectrum(tiny)
  assert.equal(power.length, 1025)
  assert.ok(power.some((v) => v > 0))
})

test("f0Track agrees with atelier_audio.py on a square wave", () => {
  const t = f0Track(SQUARE)
  const voiced = [...t.hz].filter((v) => !Number.isNaN(v)).sort((a, b) => a - b)
  const med = voiced[voiced.length >> 1]
  const PY = 735.0179097931235 // atelier_audio.py, same bytes
  assert.ok(Math.abs(med - PY) / PY < 1e-9, `${med} vs ${PY}`)
})

test("heldNotes agrees with atelier_audio.py, note for note", () => {
  const t = f0Track(HALF_SILENT)
  const notes = heldNotes(t)
  assert.equal(notes.length, 1)
  assert.equal(notes[0].start, 0.02)
  assert.equal(notes[0].end, 0.56)
  assert.ok(Math.abs(notes[0].midi - 57.04070993676349) < 1e-9)
  assert.ok(Math.abs(notes[0].duration - 0.54) < 1e-12, "duration is end minus start, both rounded")
})

test("a run shorter than 200 ms is not a note", () => {
  const track = {
    times: Float64Array.from([0.0, 0.02, 0.04]),
    midi: Float64Array.from([60, 60, 60]),
    rms: Float64Array.from([0.5, 0.5, 0.5]),
    hopS: 0.02,
  }
  assert.equal(heldNotes(track).length, 0, "60 ms is speech, not singing")
  assert.equal(heldNotes(track, { minMs: 50 }).length, 1)
})

test("a run that wanders past a semitone is cut in two", () => {
  const track = {
    times: Float64Array.from([0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.12, 0.14, 0.16, 0.18, 0.2, 0.22]),
    midi: Float64Array.from([60, 60, 60, 60, 60, 60, 65, 65, 65, 65, 65, 65]),
    rms: new Float64Array(12).fill(0.5),
    hopS: 0.02,
  }
  const notes = heldNotes(track, { minMs: 100 })
  assert.equal(notes.length, 2)
  assert.ok(Math.abs(notes[0].midi - 60) < 1e-12)
  assert.ok(Math.abs(notes[1].midi - 65) < 1e-12)
})

test("motif is a rule, not an impression", () => {
  const note = (start, end, midi) => ({ start, end, midi, rms: 0.5, duration: end - start })
  const three = motifs([note(0, 0.4, 52), note(0.4, 0.8, 55), note(0.8, 1.2, 47)])
  assert.equal(three.length, 1)
  assert.equal(three[0].kind, "motif")
  assert.deepEqual(three[0].pitches, [52, 55, 47])
  assert.deepEqual(three[0].intervals, [3, -8])
  assert.equal(three[0].span, 8)
  assert.equal(three[0].distinct, 3)

  // three notes, but only two distinct pitches — a drone
  const twoPitches = motifs([note(0, 0.4, 52), note(0.4, 0.8, 55), note(0.8, 1.2, 52)])
  assert.equal(twoPitches[0].kind, "drone", "3 notes but 2 distinct pitches is not a motif")

  // three distinct pitches inside two semitones — a drone
  const narrow = motifs([note(0, 0.4, 52), note(0.4, 0.8, 53), note(0.8, 1.2, 54)])
  assert.equal(narrow[0].kind, "drone", "a span of 2 semitones is not a motif")

  // two notes, however far apart
  const two = motifs([note(0, 0.4, 40), note(0.4, 0.8, 70)])
  assert.equal(two[0].kind, "drone")
})

test("a silence longer than the gap splits one gesture into two", () => {
  const note = (start, end, midi) => ({ start, end, midi, rms: 0.5, duration: end - start })
  const notes = [note(0, 0.4, 52), note(0.4, 0.8, 55), note(2.0, 2.4, 47)]
  assert.equal(motifs(notes).length, 2)
  assert.equal(motifs(notes, { gapS: 2.0 }).length, 1)
})

test("motif pitches round half to EVEN, as Python does", () => {
  assert.equal(pyRound(2.5, 0), 2, "Python's round(2.5) is 2; JavaScript's Math.round is 3")
  assert.equal(pyRound(3.5, 0), 4)
  assert.equal(pyRound(-0.5, 0), 0, "and round(-0.5) is 0, not -1")
  assert.equal(pyRound(-2.5, 0), -2)
  assert.equal(pyRound(2.675, 2), 2.67, "2.675 is really 2.67499999999999982 — Python says 2.67")
  assert.equal(pyRound(0.03125, 4), 0.0312, "an exact tie breaks to even")
  assert.equal(Number((2.675).toFixed(2)), 2.67)
  assert.equal(Math.round(2.5), 3, "and this is the trap being avoided")
  const note = (midi) => ({ start: 0, end: 0.4, midi, rms: 0.5, duration: 0.4 })
  assert.deepEqual(motifs([note(60.5), note(61.5)])[0].pitches, [60, 62])
})

test("intervalCells finds a repeated cell and times every hit", () => {
  const note = (start, midi) => ({ start, end: start + 0.4, midi, rms: 0.5, duration: 0.4 })
  const notes = [
    note(0.0, 52), note(0.4, 55), note(0.8, 47),
    note(2.0, 57), note(2.4, 60), note(2.8, 52),
  ]
  const cells = intervalCells(motifs(notes))
  assert.equal(cells.length, 1)
  assert.deepEqual(cells[0].cell, [3, -8], "the same shape at two heights is one cell")
  assert.equal(cells[0].count, 2)
  assert.deepEqual(cells[0].times, [0.0, 2.0])
  assert.deepEqual(cells[0].gestures, [0, 1])
})

test("intervalCells skips drones unless told not to", () => {
  const note = (start, midi) => ({ start, end: start + 0.4, midi, rms: 0.5, duration: 0.4 })
  const drone = motifs([note(0, 52), note(0.4, 53), note(0.8, 52)])
  assert.equal(drone[0].kind, "drone")
  assert.equal(intervalCells(drone).length, 0)
  assert.ok(intervalCells(drone, { motifsOnly: false }).length > 0)
})

test("seams names a hole and reports the jump in dB", () => {
  const s = new Int16Array(44100)
  for (let i = 0; i < 22050; i += 1) s[i] = i % 200 < 100 ? 16000 : -16000
  // second half is silence: the seam at 0.5 s runs into a hole
  const a = decodeWav(wavBytes(s))
  const rows = seams(a, [0.5], { windowS: 0.25 })
  assert.equal(rows.length, 1)
  assert.ok(rows[0].rmsBefore > 0)
  assert.equal(rows[0].rmsAfter, 0)
  assert.equal(rows[0].dbAfter, Number.NEGATIVE_INFINITY)
  assert.equal(rows[0].jumpDb, null, "a ratio into silence would excuse the hole")
  assert.equal(rows[0].silent, true)
  assert.equal(rows[0].dip, true, "and silence counts as a dip even without a ratio")
})

test("seams reports a level seam as neither silent nor a dip", () => {
  const rows = seams(SQUARE, [0.5], { windowS: 0.25 })
  assert.equal(rows[0].silent, false)
  assert.equal(rows[0].dip, false)
  assert.ok(Math.abs(rows[0].jumpDb) < 0.01, "a steady square wave does not jump")
})

test("octaveErrorCheck names an octave error when f/4 carries the energy", () => {
  // 2205 Hz square: the tracker follows 735 Hz, and f/4 is 183.75 Hz where a
  // square wave has no partial — so there is no octave error to report
  const t = f0Track(SQUARE)
  const oc = octaveErrorCheck(SQUARE, t)
  assert.ok(oc.frames > 0)
  assert.match(oc.verdict, /no octave error detected/)
  assert.ok(oc.medianRatio < 1)
})

test("octaveErrorCheck says so when nothing could be checked", () => {
  const silent = decodeWav(wavBytes(new Int16Array(44100)))
  const oc = octaveErrorCheck(silent, f0Track(silent))
  assert.equal(oc.frames, 0)
  assert.equal(oc.medianRatio, null)
  assert.equal(oc.verdict, "no voiced frame could be checked")
})

// --------------------------------------------------------------------------
// the thresholds are not ours, and the caveat travels with the code
// --------------------------------------------------------------------------

test("the thresholds come from @miadi/orpheus-atelier and are not redefined here", () => {
  assert.equal(STRIDENCE, ATELIER_STRIDENCE, "the very same object, not a copy")
  assert.equal(stridenceVerdict, atelierVerdict, "the very same function")
  assert.equal(STRIDENCE.reject, 0.1312)
  assert.equal(STRIDENCE.accept, 0.0598)
  assert.equal(STRIDENCE.soft, 0.03)
  assert.deepEqual([...STRIDENCE.bandHz], [2000, 5000])
})

test("stridence reads the 2-5 kHz band and nothing else", () => {
  assert.equal(stridence(SQUARE), bandShare(SQUARE, 2000, 5000))
})

test("the UNVERIFIED caveat ships with the published types", async () => {
  const { readFile } = await import("node:fs/promises")
  const dts = await readFile(new URL("../dist/audio.d.ts", import.meta.url), "utf8")
  assert.match(dts, /UNVERIFIED against the session's own figures/)
  assert.match(dts, /running 15-25 % low against/)
  assert.match(
    dts,
    /comparable to another number from this function/,
    "a number from this function must never be quoted as a figure from that day",
  )
})
