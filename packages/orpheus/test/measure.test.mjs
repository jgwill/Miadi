import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import test, { after, before } from 'node:test'

import { packageRoot, removeDir, runAva8, tempDir } from './helpers/cli.mjs'

/**
 * `orpheus measure` and `orpheus verify`, met the way a build script meets them: a
 * real child process, real bytes on disk, and the exit code read rather than
 * the prose.
 *
 * Four properties are load-bearing enough to be asserted separately from the
 * happy path:
 *
 * 1. dispatch is on the file's CONTENT — an extension that lies is an ordinary
 *    accident of a render pipeline, not an error case;
 * 2. a claim that fails exits non-zero, because that number is the entire
 *    product of a verifier;
 * 3. `--json` puts NOTHING but JSON on stdout, or every caller that pipes it
 *    breaks at parse time, far from the line that broke it;
 * 4. verifying nothing is not a pass, and there is no default register band.
 */

let dir
/** A real Standard MIDI file: 4 notes, pitches 72/74/76/77, one tempo of 96 bpm. */
let midiPath
let midiNamedJsonl
let wavPath
let wavNamedMid
let jsonlPath
let jsonlNamedWav
/** The same four notes again — the material a `--source` claim holds. */
let sameMidiPath
/** A different melody, so `--source` has something to fail against. */
let otherMidiPath

/** A canonical 44-byte-header mono 16-bit PCM WAV, written by hand. */
function wavBytes(rate, samples) {
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((s, i) => data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(s * 32767))), i * 2))
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20) // PCM
  header.writeUInt16LE(1, 22) // mono
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

/** One JSONL movement capture: nine channels a packet, one deliberate hold. */
function captureLines(count) {
  const lines = []
  for (let i = 0; i < count; i += 1) {
    const t = i / 20
    // Every fifth packet repeats its predecessor, so heldRatio is a real number
    // rather than a zero that would prove nothing.
    const k = i % 5 === 0 && i > 0 ? i - 1 : i
    const u = k / 20
    lines.push(
      JSON.stringify({
        t: Number(t.toFixed(3)),
        values: [
          Number(Math.sin(u).toFixed(4)), Number(Math.cos(u).toFixed(4)), 0.3,
          Number(Math.sin(u * 3).toFixed(4)), 0.1, 0.2,
          0, 0, Number(((u * 0.9) % 6.283).toFixed(4)),
        ],
      }),
    )
  }
  return `${lines.join('\n')}\n`
}

before(async () => {
  dir = await tempDir('measure')

  const { notesToMidiBytes } = await import('@miadi/orpheus')
  const probe = Buffer.from(await notesToMidiBytes(['C5', 'D5', 'E5', 'F5'], { tempo: 96 }))
  const other = Buffer.from(await notesToMidiBytes(['C5', 'D5', 'E5', 'G5'], { tempo: 96 }))

  const rate = 8000
  const wav = wavBytes(
    rate,
    Array.from({ length: rate }, (_, i) => 0.4 * Math.sin((2 * Math.PI * 220 * i) / rate)),
  )
  const capture = captureLines(200)

  midiPath = join(dir, 'probe.mid')
  midiNamedJsonl = join(dir, 'liar-midi.jsonl')
  wavPath = join(dir, 'probe.wav')
  wavNamedMid = join(dir, 'liar-wav.mid')
  jsonlPath = join(dir, 'take.jsonl')
  jsonlNamedWav = join(dir, 'liar-take.wav')
  sameMidiPath = join(dir, 'same.mid')
  otherMidiPath = join(dir, 'other.mid')

  await writeFile(midiPath, probe)
  await writeFile(midiNamedJsonl, probe)
  await writeFile(sameMidiPath, probe)
  await writeFile(otherMidiPath, other)
  await writeFile(wavPath, wav)
  await writeFile(wavNamedMid, wav)
  await writeFile(jsonlPath, capture, 'utf8')
  await writeFile(jsonlNamedWav, capture, 'utf8')
})

after(async () => {
  await removeDir(dir)
})

// --------------------------------------------------------------------------
// the dispatch
// --------------------------------------------------------------------------

test('measure reads a Standard MIDI file and reports what is in it', async () => {
  const result = await runAva8(['measure', midiPath])
  assert.equal(result.code, 0)
  assert.match(result.text, /^midi\s+format 0, 1 track\(s\)/m)
  assert.match(result.text, /^notes\s+4, 0 unclosed/m)
  assert.match(result.text, /96\.00 bpm/)
  assert.match(result.text, /C5 72 – F5 77/)
})

test('measure reads a WAV and names the stridence band it was read against', async () => {
  const result = await runAva8(['measure', wavPath])
  assert.equal(result.code, 0)
  assert.match(result.text, /^wav\s+8000 Hz, 1 channel\(s\) mixed to mono/m)
  assert.match(result.text, /^stridence\s+\d+\.\d\d % of spectral magnitude in 2000-5000 Hz — /m)
})

test('measure reads a JSONL movement capture and reports the held ratio first', async () => {
  const result = await runAva8(['measure', jsonlPath])
  assert.equal(result.code, 0)
  assert.match(result.text, /^movement\s+200 packet\(s\) from 200 line\(s\)/m)

  // A held value is the capture's UDP mitigation, not a sample of a body, and
  // every number under it is read through it — so it is above them on screen.
  const held = result.text.indexOf('held')
  const rates = result.text.indexOf('rates')
  const onsets = result.text.indexOf('onsets')
  assert.ok(held > -1 && held < rates && rates < onsets, 'held must be reported before what it qualifies')
  assert.match(result.text, /^held\s+19\.\d\d % of raw packets repeated the previous value/m)
})

test('the dispatch is on the header, not the extension — all three ways round', async () => {
  // A `.mid` that is really a WAV, and a `.wav` that is really JSONL, are what
  // a three-tool render pipeline produces on an ordinary bad day. The header is
  // the truth; the name is a habit.
  const asJsonl = await runAva8(['measure', midiNamedJsonl])
  assert.equal(asJsonl.code, 0)
  assert.match(asJsonl.text, /^midi\s+format 0/m, 'MIDI bytes named .jsonl must still read as MIDI')
  assert.match(asJsonl.stderr, /is named as a JSONL movement capture and is a Standard MIDI file/)

  const asMid = await runAva8(['measure', wavNamedMid])
  assert.equal(asMid.code, 0)
  assert.match(asMid.text, /^wav\s+8000 Hz/m, 'WAV bytes named .mid must still read as a WAV')
  assert.match(asMid.stderr, /is named as a Standard MIDI file and is a WAV file/)

  const asWav = await runAva8(['measure', jsonlNamedWav])
  assert.equal(asWav.code, 0)
  assert.match(asWav.text, /^movement\s+200 packet\(s\)/m, 'JSONL named .wav must still read as a capture')
  assert.match(asWav.stderr, /is named as a WAV file and is a JSONL movement capture/)

  // And a name that agrees says nothing, because there is nothing to report.
  const honest = await runAva8(['measure', midiPath])
  assert.equal(honest.stderr, '')
})

test('a file that is none of the three is refused by name, not guessed at', async () => {
  const junk = join(dir, 'notes.txt')
  await writeFile(junk, 'this is prose, not an artefact\n', 'utf8')

  const result = await runAva8(['measure', junk])
  assert.notEqual(result.code, 0)
  assert.match(result.stderr, /is not a readable artefact/)
  assert.match(result.stderr, /MThd/)
  assert.equal(result.text, '', 'a refusal writes nothing to stdout')
})

// --------------------------------------------------------------------------
// the exit code, which is the whole product
// --------------------------------------------------------------------------

test('verify exits 0 when every claim holds', async () => {
  const result = await runAva8([
    'verify', midiPath,
    '--empty', '90-100',
    '--mode', 'cmajor',
    '--tempo', '96',
    '--seconds', '2.5', '--tolerance', '0.1',
    '--notes', '4',
    '--source', sameMidiPath,
  ])
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.text, /all 6 claim\(s\) held/)
  assert.doesNotMatch(result.text, /FAIL/)
})

test('verify exits non-zero when a claim fails, and names which one', async () => {
  const result = await runAva8(['verify', midiPath, '--notes', '999'])
  assert.equal(result.code, 1)
  assert.match(result.text, /FAIL\s+noteCount/)
  assert.match(result.text, /999 notes claimed, 4 found/)
})

test('every claim flag can fail on its own — a verifier that only ever passes is furniture', async () => {
  const cases = [
    [['--empty', '70-80'], /FAIL\s+voidBand/],
    [['--mode', 'f#major'], /FAIL\s+mode/],
    [['--tempo', '120'], /FAIL\s+tempos/],
    [['--seconds', '99', '--tolerance', '0.1'], /FAIL\s+seconds/],
    [['--notes', '5'], /FAIL\s+noteCount/],
    [['--source', otherMidiPath], /FAIL\s+source/],
    [['--kick', '0,2,4,6'], /FAIL\s+kickPositions/],
  ]

  for (const [flags, pattern] of cases) {
    const result = await runAva8(['verify', midiPath, ...flags])
    assert.equal(result.code, 1, `${flags.join(' ')} should have failed: ${result.text}`)
    assert.match(result.text, pattern)
  }
})

test('--source compares the material, and --multiset forgives only the order', async () => {
  const identical = await runAva8(['verify', midiPath, '--source', sameMidiPath])
  assert.equal(identical.code, 0)
  assert.match(identical.text, /identical to the source in order and pitch/)

  const different = await runAva8(['verify', midiPath, '--source', otherMidiPath, '--multiset'])
  assert.equal(different.code, 1, 'a different pitch is a different multiset, reordered or not')
})

test('--keeps says whether the old notes are still there, and how many are new', async () => {
  const score = (body) => `X:1\nT:Continued\nM:4/4\nL:1/4\nQ:1/4=60\nK:C\n${body}\n`
  const paths = {}
  for (const [name, body] of Object.entries({
    old: 'CDEF|',
    continued: 'CDEF|GABc|]',
    changed: 'CD^DF|GABc|]',
  })) {
    paths[name] = join(dir, `keeps-${name}.mid`)
    const made = await runAva8(['midi', '-', '-o', paths[name]], { input: score(body) })
    assert.equal(made.code, 0, made.stderr)
  }

  const kept = await runAva8(['verify', paths.continued, '--keeps', paths.old])
  assert.equal(kept.code, 0, kept.text)
  assert.match(kept.text, /all 4 notes of the source are still there, and 4 are new/)

  const lost = await runAva8(['verify', paths.changed, '--keeps', paths.old, '--json'])
  assert.equal(lost.code, 1)
  const [finding] = JSON.parse(lost.text).findings
  assert.equal(finding.claim, 'keeps')
  assert.deepEqual(finding.found.missing, [{ pitch: 64, name: 'E4', beat: 2, bar: 1, beatInBar: 3 }])
  assert.equal(finding.found.added, 5)

  const notMidi = await runAva8(['verify', paths.continued, '--keeps', wavPath])
  assert.equal(notMidi.code, 2)
  assert.match(notMidi.stderr, /--keeps .* is not a Standard MIDI file/)
})

test('half a MIDI file is never measured or verified as a whole one, and the cut file is named', async () => {
  const whole = await readFile(midiPath)
  const half = join(dir, 'half.mid')
  await writeFile(half, whole.subarray(0, whole.length - 6))
  for (const args of [
    ['measure', half],
    ['verify', half, '--notes', '4'],
    ['verify', midiPath, '--keeps', half],
    ['verify', midiPath, '--source', half],
  ]) {
    const { code, text, stderr } = await runAva8(args)
    assert.equal(code, 1, `${args.join(' ')}: ${text}`)
    assert.match(stderr, /half\.mid: this MIDI file is cut short/, args.join(' '))
    assert.equal(text, '')
  }
})

test('a claim about a mode is checked against the atelier vocabulary, not guessed at', async () => {
  const held = await runAva8(['verify', midiPath, '--mode', 'ddorian', '--min-purity', '1'])
  assert.equal(held.code, 0)
  assert.match(held.text, /100\.00 % of duration is inside ddorian/)

  const unreadable = await runAva8(['verify', midiPath, '--mode', 'zzz'])
  assert.equal(unreadable.code, 2, 'an unreadable spelling is a usage error, never a silent pass')
  assert.match(unreadable.stderr, /--mode zzz/)
})

// --------------------------------------------------------------------------
// nothing checked is not everything passed
// --------------------------------------------------------------------------

test('verify with no claim flags refuses, and says so', async () => {
  const result = await runAva8(['verify', midiPath])

  // The whole reason this test exists: `Verdict.ok` from @miadi/orpheus-measure is
  // `true` here — no finding failed, because there were none — and reporting
  // that as an exit code would give a build script a green run that checked
  // nothing at all.
  assert.notEqual(result.code, 0, 'verifying nothing must never look like verifying everything')
  assert.equal(result.code, 2)
  assert.match(result.text, /nothing was claimed, so nothing was checked — this is not a pass/)
  assert.match(result.stderr, /nothing was claimed about it/)
})

test('there is no default register band, and its absence is stated out loud', async () => {
  const withoutBand = await runAva8(['verify', midiPath, '--notes', '4', '--json'])
  assert.equal(withoutBand.code, 0)

  const verdict = JSON.parse(withoutBand.text)
  assert.equal(verdict.registerBandChecked, false)
  assert.deepEqual(verdict.checked, ['noteCount'], 'no band may appear among the claims nobody made')

  // Stated, and on stderr — silence about an unchecked band reads as a pass.
  assert.match(withoutBand.stderr, /no register band was checked/)
  assert.match(withoutBand.stderr, /ships no default band/)

  const withBand = await runAva8(['verify', midiPath, '--empty', '90-100'])
  assert.equal(withBand.code, 0)
  assert.doesNotMatch(withBand.stderr, /no register band was checked/)
})

test('the compiled CLI carries no band literal — the tripwire, made mechanical', async () => {
  // A void band is a measurement of a living person's voice. Published under
  // @miadi it could not be unpublished after seventy-two hours, so the rule is
  // that the two numbers never get typed. `bandFlag` builds `{ lo, hi }` from
  // what the user passed, in shorthand, so a numeric `lo:` or `hi:` anywhere in
  // the built verb is a default that grew back.
  const built = await readFile(resolve(packageRoot, 'dist/cli/measure.js'), 'utf8')
  assert.doesNotMatch(built, /\blo:\s*\d/, 'a numeric low band edge is compiled into the CLI')
  assert.doesNotMatch(built, /\bhi:\s*\d/, 'a numeric high band edge is compiled into the CLI')
  assert.doesNotMatch(built, /voidBand\s*=\s*\{/, 'a void band must only ever come from --empty')
})

// --------------------------------------------------------------------------
// --json is a document, not a document with a sentence in it
// --------------------------------------------------------------------------

test('--json puts nothing but JSON on stdout, passing and failing alike', async () => {
  for (const [flags, expectOk, expectCode] of [
    [['--notes', '4'], true, 0],
    [['--notes', '999'], false, 1],
    [[], false, 2],
  ]) {
    const result = await runAva8(['verify', midiPath, '--json', ...flags])
    assert.equal(result.code, expectCode, `${flags.join(' ') || '(no claim)'}: ${result.stderr}`)

    // Parsed whole. A single human line anywhere in this stream — a notice, a
    // warning, a trailing summary — makes this throw, which is exactly what a
    // caller's `JSON.parse` would do at the far end of a pipe.
    const verdict = JSON.parse(result.text)
    assert.equal(verdict.ok, expectOk)
    assert.equal(verdict.file, midiPath)
    assert.equal(verdict.read.notes, 4)
  }
})

test('the notices --json suppresses from stdout are still delivered on stderr', async () => {
  const result = await runAva8(['verify', midiNamedJsonl, '--json', '--notes', '4'])
  assert.equal(result.code, 0)
  JSON.parse(result.text)
  assert.match(result.stderr, /is named as a JSONL movement capture and is a Standard MIDI file/)
  assert.match(result.stderr, /no register band was checked/)
})

test('a WAV cut in the middle is measured, and the answer says so', async () => {
  const whole = await readFile(wavPath)
  const cut = join(dir, 'cut.wav')
  await writeFile(cut, whole.subarray(0, 44 + (whole.length - 44) / 2))

  const said = await runAva8(['measure', cut])
  assert.equal(said.code, 0, said.stderr)
  assert.match(said.text, /^wav .* 0\.50 s$/m)
  assert.match(said.text, /^cut +the file ends before its own length: 0\.50 s of 1\.00 s are here$/m)
  assert.match(said.text, /^stridence /m, 'what is here is still measured')

  assert.deepEqual(JSON.parse((await runAva8(['measure', cut, '--json'])).text).cut, { announcedSeconds: 1 })
  assert.doesNotMatch((await runAva8(['measure', wavPath])).text, /^cut/m)
})

test('measure --json is a document too', async () => {
  for (const [path, kind] of [[midiPath, 'midi'], [wavPath, 'wav'], [jsonlPath, 'movement']]) {
    const result = await runAva8(['measure', path, '--json'])
    assert.equal(result.code, 0)
    const measured = JSON.parse(result.text)
    assert.equal(measured.kind, kind)
    assert.equal(measured.file, path)
  }
})

// --------------------------------------------------------------------------
// the command line itself
// --------------------------------------------------------------------------

test('an unknown flag on either verb is an error, not a silent no-op', async () => {
  for (const argv of [
    ['verify', midiPath, '--empty', '90-100', '--frobnicate'],
    ['measure', midiPath, '--frobnicate'],
  ]) {
    const result = await runAva8(argv)
    assert.equal(result.code, 2)
    assert.match(result.stderr, /does not take --frobnicate/)
  }
})

test('a claim flag that cannot be read is refused before the file is measured', async () => {
  const cases = [
    [['--empty', '90'], /--empty expects an inclusive MIDI band written LO-HI/],
    [['--empty', '100-90'], /the low note must not be above the high one/],
    [['--empty', '120-200'], /MIDI stops at 127/],
    [['--tempo', 'fast'], /--tempo expects numbers/],
    [['--min-purity', '0.9'], /--min-purity has nothing to be pure of without --mode/],
    [['--tolerance', '0.2'], /--tolerance applies to --seconds/],
    [['--multiset'], /--multiset says how --source is compared/],
    [['--notes', '2.5'], /--notes expects a whole count/],
  ]

  for (const [flags, pattern] of cases) {
    const result = await runAva8(['verify', midiPath, ...flags])
    assert.equal(result.code, 2, `${flags.join(' ')} should have been a usage error`)
    assert.match(result.stderr, pattern)
  }
})

test('verify refuses a WAV and a capture rather than reporting a pass it cannot make', async () => {
  for (const path of [wavPath, jsonlPath]) {
    const result = await runAva8(['verify', path, '--notes', '4'])
    assert.equal(result.code, 2)
    assert.match(result.stderr, /verify reads a Standard MIDI file/)
  }
})

test('both verbs read stdin through "-", bytes intact', async () => {
  const bytes = await readFile(midiPath)

  const measured = await runAva8(['measure', '-'], { input: bytes })
  assert.equal(measured.code, 0)
  assert.match(measured.text, /^notes\s+4, 0 unclosed/m, 'binary piped in must not be mangled by a text decode')

  const verified = await runAva8(['verify', '-', '--notes', '4'], { input: bytes })
  assert.equal(verified.code, 0)
})

test('--help documents the two reading verbs and every claim flag', async () => {
  const result = await runAva8(['--help'])
  assert.equal(result.code, 0)
  for (const verb of ['measure', 'verify']) {
    assert.match(result.text, new RegExp(`\\b${verb}\\b`), `--help does not document ${verb}`)
  }
  for (const flag of [
    '--empty', '--mode', '--min-purity', '--tempo-tolerance',
    '--kick', '--seconds', '--tolerance', '--source', '--multiset', '--keeps', '--notes',
  ]) {
    assert.match(result.text, new RegExp(`\\${flag}\\b`), `--help does not document ${flag}`)
  }

  // The three exit codes are the interface a script actually consumes.
  assert.match(result.text, /Nothing checked is not everything passed/)
  assert.match(result.text, /there is NO default band/i)
})
