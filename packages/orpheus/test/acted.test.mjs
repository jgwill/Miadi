import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import test, { after, before } from 'node:test'

import { removeDir, runAva8, tempDir } from './helpers/cli.mjs'

/**
 * `orpheus acted`, met the way a shell step meets it: a real child process, a wav
 * and its record on disk, and the exit code read.
 *
 * No person's voice is a fixture. The clip is a sine written here, and the
 * record is the shape `assembly-emotion-render` 0.1.0 writes beside a wav.
 */

const RATE = 24000

function wavBytes(seconds, amplitude = 0.3) {
  const n = Math.round(seconds * RATE)
  const data = Buffer.alloc(n * 2)
  for (let i = 0; i < n; i += 1) {
    data.writeInt16LE(Math.round(amplitude * Math.sin((2 * Math.PI * 220 * i) / RATE) * 32767), i * 2)
  }
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(RATE, 24)
  header.writeUInt32LE(RATE * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

const record = (over = {}) => ({
  ok: true,
  voice: 'ada-en',
  person: 'Ada',
  lang: 'en',
  engine: 'turbo',
  script: '[chuckle] Oh, you caught me.',
  engine_text: '[chuckle] Oh, you caught me.',
  clean_text: 'Oh, you caught me.',
  tags: ['chuckle'],
  audio_seconds: 2,
  consent: { person: 'Ada', given: '2026-11-23', scope: 'my own projects' },
  ...over,
})

let dir
let clip
let silent
let noConsent
let orphan

before(async () => {
  dir = await tempDir('acted')
  clip = join(dir, 'clip.wav')
  await writeFile(clip, wavBytes(2))
  await writeFile(join(dir, 'clip.json'), JSON.stringify(record()))

  silent = join(dir, 'silent.wav')
  await writeFile(silent, wavBytes(2, 0))
  await writeFile(join(dir, 'silent.json'), JSON.stringify(record()))

  noConsent = join(dir, 'no-consent.wav')
  await writeFile(noConsent, wavBytes(2))
  await writeFile(join(dir, 'no-consent.json'), JSON.stringify(record({ consent: null })))

  orphan = join(dir, 'orphan.wav')
  await writeFile(orphan, wavBytes(2))

  await writeFile(join(dir, 'take-7.json'), JSON.stringify(record()))
})

after(async () => {
  await removeDir(dir)
})

test('a clip that matches the record beside it exits 0', async () => {
  const run = await runAva8(['acted', clip])
  assert.equal(run.code, 0, run.stderr)
  assert.match(run.stdout.toString(), /all 4 claim\(s\) held/)
})

test('what was not checked is said on stderr, never left to read as a pass', async () => {
  const run = await runAva8(['acted', clip])
  assert.match(run.stderr, /tag set was not checked/)
  assert.match(run.stderr, /loudness was not checked/)

  const full = await runAva8(['acted', clip, '--tags', 'chuckle,sigh', '--min-rms-db', '-50'])
  assert.equal(full.code, 0, full.stderr)
  assert.equal(full.stderr, '')
  assert.match(full.stdout.toString(), /all 6 claim\(s\) held/)
})

test('a record with no consent exits 1', async () => {
  const run = await runAva8(['acted', noConsent])
  assert.equal(run.code, 1)
  assert.match(run.stdout.toString(), / FAIL  consent/)
})

test('a tag the named engine does not act out exits 1', async () => {
  const run = await runAva8(['acted', clip, '--tags', 'laugh,sigh'])
  assert.equal(run.code, 1)
  assert.match(run.stdout.toString(), /does not act out \[chuckle\]/)
})

test('--tags none is an engine that takes no tags', async () => {
  const run = await runAva8(['acted', clip, '--tags', 'none'])
  assert.equal(run.code, 1)
  assert.match(run.stdout.toString(), /takes no tags/)
})

test('a silent clip passes without a floor and exits 1 with one', async () => {
  const unasked = await runAva8(['acted', silent])
  assert.equal(unasked.code, 0, unasked.stderr)
  const asked = await runAva8(['acted', silent, '--min-rms-db', '-50'])
  assert.equal(asked.code, 1)
  assert.match(asked.stdout.toString(), /digital silence/)
})

test('a wav with no record beside it exits 2: there is nothing to hold it to', async () => {
  const run = await runAva8(['acted', orphan])
  assert.equal(run.code, 2)
  assert.match(run.stderr, /no record at .*orphan\.json/)
})

test('--record reads a record that lives elsewhere', async () => {
  const run = await runAva8(['acted', orphan, '--record', join(dir, 'take-7.json')])
  assert.equal(run.code, 0, run.stderr)
})

test('--json puts one JSON document on stdout and names what was not checked', async () => {
  const run = await runAva8(['acted', clip, '--json', '--tags', 'chuckle'])
  assert.equal(run.code, 0, run.stderr)
  const doc = JSON.parse(run.stdout.toString())
  assert.equal(doc.ok, true)
  assert.deepEqual(doc.checked, ['tags', 'cleanText', 'allowedTags', 'seconds', 'consent'])
  assert.deepEqual(doc.notChecked, ['audible'])
  assert.equal(doc.read.seconds, 2)
  assert.equal(doc.read.rate, RATE)
})

test('stdin is refused, because the record is looked up beside the file', async () => {
  const run = await runAva8(['acted', '-'])
  assert.equal(run.code, 2)
})

test('an unknown flag is an error', async () => {
  const run = await runAva8(['acted', clip, '--voice', 'ada-en'])
  assert.notEqual(run.code, 0)
})

test('the usage text lists the verb and says what no flag checks', async () => {
  const run = await runAva8(['--help'])
  const help = run.stdout.toString()
  assert.match(help, /acted {3}<clip\.wav>/)
  assert.match(help, /NO default list/)
  assert.match(help, /acted a tag out or said it aloud/)
})
