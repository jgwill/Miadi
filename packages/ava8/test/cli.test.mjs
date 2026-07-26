import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import test, { after, before } from 'node:test'

import { removeDir, runAva8, tempDir } from './helpers/cli.mjs'

/**
 * The CLI is tested the way a user meets it: a real child process, real stdio,
 * real exit codes. Nothing here reaches into the module — if the shebang, the
 * exports map or the argument reader breaks, these fail.
 */

const require = createRequire(import.meta.url)
const pkg = require('../package.json')

const TUNE = 'X:1\nT:Command Line Tune\nM:4/4\nL:1/8\nQ:96\nK:Cmin\nC2E2G2c2|G2E2C4|\n'
const BROKEN = 'T:No Index And No Key\nCDEF|GABc|\n'

let dir
let tunePath
let brokenPath

before(async () => {
  dir = await tempDir('cli')
  tunePath = join(dir, 'tune.abc')
  brokenPath = join(dir, 'broken.abc')
  await writeFile(tunePath, TUNE, 'utf8')
  await writeFile(brokenPath, BROKEN, 'utf8')
})

after(async () => {
  await removeDir(dir)
})

test('--version prints exactly the version in package.json', async () => {
  const result = await runAva8(['--version'])
  assert.equal(result.code, 0)
  assert.equal(result.text.trim(), pkg.version)
  assert.equal(result.stderr, '')
})

test('--help names every verb the contract froze', async () => {
  const result = await runAva8(['--help'])
  assert.equal(result.code, 0)
  for (const verb of ['glyphs', 'render', 'midi', 'export', 'symphony', 'serve', 'init', 'info']) {
    assert.match(result.text, new RegExp(`\\b${verb}\\b`), `--help does not document ${verb}`)
  }
})

test('glyphs lists the loaded cosmology', async () => {
  const result = await runAva8(['glyphs'])
  assert.equal(result.code, 0)
  for (const id of ['spiral', 'puzzle', 'feather', 'crystal']) {
    assert.match(result.text, new RegExp(`^${id}\\s`, 'm'))
  }
  assert.match(result.text, /The Spiral Awakens/)
  assert.match(result.text, /4 glyphs/)
})

test('glyphs --json emits the cosmology as data', async () => {
  const result = await runAva8(['glyphs', '--json'])
  assert.equal(result.code, 0)
  const cosmology = JSON.parse(result.text)
  assert.deepEqual(Object.keys(cosmology), ['spiral', 'puzzle', 'feather', 'crystal'])
  assert.equal(cosmology.spiral.notes.length, 7)
  assert.match(cosmology.spiral.abcNotation, /^X:1/)
})

test('render writes real engraved SVG to stdout', async () => {
  const result = await runAva8(['render', tunePath])
  assert.equal(result.code, 0, result.stderr)
  assert.ok(result.text.startsWith('<svg'), `expected an <svg> root, got ${result.text.slice(0, 60)}`)
  assert.match(result.text, /Sheet Music for &quot;Command Line Tune&quot;/)
  assert.match(result.text, /class="abcjs-staff/)

  // The tune is seven notes; abcjs draws one notehead each.
  assert.equal((result.text.match(/class="abcjs-notehead"/g) ?? []).length, 7)
  assert.ok((result.text.match(/<path/g) ?? []).length >= 20, 'a drawn score, not an empty box')
  assert.ok(result.text.trimEnd().endsWith('</svg>'))
})

test('render reads stdin when the file argument is "-"', async () => {
  const result = await runAva8(['render', '-'], { input: TUNE })
  assert.equal(result.code, 0, result.stderr)
  assert.ok(result.text.startsWith('<svg'))
  assert.equal((result.text.match(/class="abcjs-notehead"/g) ?? []).length, 7)
})

test('render -o writes the SVG to a file and says where', async () => {
  const target = join(dir, 'tune.svg')
  const result = await runAva8(['render', tunePath, '-o', target])
  assert.equal(result.code, 0, result.stderr)
  assert.equal(result.text, '', 'with -o nothing goes to stdout')
  assert.match(result.stderr, /Wrote .*tune\.svg/)

  const svg = await readFile(target, 'utf8')
  assert.ok(svg.startsWith('<svg'))
  assert.match(svg, /class="abcjs-notehead"/)
})

test('midi writes Standard MIDI File bytes to stdout', async () => {
  const result = await runAva8(['midi', tunePath])
  assert.equal(result.code, 0, result.stderr)
  assert.equal(result.stdout.subarray(0, 4).toString('latin1'), 'MThd')
  assert.ok(result.stdout.byteLength > 40, `only ${result.stdout.byteLength} bytes`)
  assert.ok(result.stdout.includes(Buffer.from('MTrk', 'latin1')), 'a MIDI file needs a track chunk')
})

test('midi -o writes a MIDI file to disk', async () => {
  const target = join(dir, 'tune.mid')
  const result = await runAva8(['midi', tunePath, '-o', target])
  assert.equal(result.code, 0, result.stderr)

  const bytes = await readFile(target)
  assert.equal(bytes.subarray(0, 4).toString('latin1'), 'MThd')
})

test('export turns a glyph melody into MIDI', async () => {
  const target = join(dir, 'spiral.mid')
  const result = await runAva8(['export', 'spiral', '--tempo', '132', '--instrument', 'triangle', '-o', target])
  assert.equal(result.code, 0, result.stderr)

  const bytes = await readFile(target)
  assert.equal(bytes.subarray(0, 4).toString('latin1'), 'MThd')
  // GM program 73 (flute) is what `triangle` maps to; a ProgramChange carries it.
  assert.ok(bytes.includes(Buffer.from([0xc0, 73])), 'the instrument reached the MIDI program change')
})

test('export on an unknown glyph exits non-zero and names the ones that exist', async () => {
  const result = await runAva8(['export', 'nonesuch'])
  assert.notEqual(result.code, 0)
  assert.equal(result.stdout.byteLength, 0)
  assert.match(result.stderr, /UnknownGlyphError/)
  assert.match(result.stderr, /spiral, puzzle, feather, crystal/)
})

test('symphony composes a multi-tune score with renumbered X: headers', async () => {
  const result = await runAva8(['symphony', '--glyphs', 'spiral,puzzle', '--tempo', '120', '--title', 'Probe'])
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.text, /^X:1$/m)
  assert.match(result.text, /^X:2$/m)
  assert.doesNotMatch(result.text, /^X:3$/m)
  assert.match(result.text, /^T:Probe — The Spiral Awakens$/m)
  assert.match(result.text, /^T:Probe — The Puzzle Connects$/m)
  assert.match(result.text, /^Q:120$/m)
  assert.match(result.stderr, /2 movements, 14 beats/)
})

test('info reports the parsed headers and a clean verdict', async () => {
  const result = await runAva8(['info', tunePath])
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.text, /^Title:\s+Command Line Tune$/m)
  assert.match(result.text, /^Meter:\s+4\/4$/m)
  assert.match(result.text, /^Unit note length:\s+1\/8$/m)
  assert.match(result.text, /^Key:\s+Cmin$/m)
  assert.match(result.text, /^Tempo:\s+96 \(Andante\)$/m)
  assert.match(result.text, /^Tunes:\s+1$/m)
  assert.match(result.text, /^Valid:\s+yes$/m)
})

test('info --json is machine-readable and info on broken ABC exits non-zero', async () => {
  const json = await runAva8(['info', tunePath, '--json'])
  assert.equal(json.code, 0)
  const parsed = JSON.parse(json.text)
  assert.equal(parsed.headers.title, 'Command Line Tune')
  assert.equal(parsed.valid, true)
  assert.equal(parsed.tunes, 1)

  const broken = await runAva8(['info', brokenPath])
  assert.equal(broken.code, 1)
  assert.match(broken.text, /^Valid:\s+no$/m)
  assert.match(broken.text, /error:\s+Missing X: reference number header/)
})

test('render refuses invalid ABC with the reason on stderr', async () => {
  const result = await runAva8(['render', brokenPath])
  assert.notEqual(result.code, 0)
  assert.equal(result.stdout.byteLength, 0, 'nothing half-rendered reaches stdout')
  assert.match(result.stderr, /is not valid ABC/)
  assert.match(result.stderr, /Missing K: key header/)
})

test('a missing file argument and a missing file both fail cleanly', async () => {
  const noArg = await runAva8(['render'])
  assert.notEqual(noArg.code, 0)
  assert.match(noArg.stderr, /needs a file argument/)

  const missing = await runAva8(['midi', join(dir, 'nope.abc')])
  assert.notEqual(missing.code, 0)
  assert.match(missing.stderr, /Cannot read/)
})

test('an unknown verb exits non-zero with the usage on stderr', async () => {
  const result = await runAva8(['frobnicate'])
  assert.equal(result.code, 1)
  assert.match(result.stderr, /unknown verb "frobnicate"/)
  assert.match(result.stderr, /Usage: ava8/)
})

test('init writes music-data.json and refuses to overwrite it without --force', async () => {
  const target = join(dir, 'init')
  const first = await runAva8(['init', target, '--force'])
  assert.equal(first.code, 0, first.stderr)
  assert.match(first.text, /Music data written to/)

  const written = JSON.parse(await readFile(join(target, 'music-data.json'), 'utf8'))
  assert.deepEqual(Object.keys(written.glyphs), ['spiral', 'puzzle', 'feather', 'crystal'])
  assert.equal(written.glyphs.spiral.name, 'The Spiral Awakens')
  assert.ok(written.instruments.sine, 'the instruments travel with the cosmology')

  const again = await runAva8(['init', target])
  assert.notEqual(again.code, 0)
  assert.match(again.stderr, /already exists — pass --force/)

  const forced = await runAva8(['init', target, '--force'])
  assert.equal(forced.code, 0)
})

test('--music-data swaps the cosmology for every verb', async () => {
  const cosmology = {
    glyphs: {
      beacon: {
        id: 'beacon',
        name: 'The Beacon Turns',
        emoji: '🗼',
        color: '#123456',
        description: 'One glyph, entirely unrelated to Chaosophia.',
        notes: ['D4', 'A4', 'D5'],
        abcNotation: 'X:1\nT:The Beacon Turns\nM:4/4\nL:1/8\nK:D\nD2A2d4|',
      },
    },
    instruments: {
      lamp: {
        id: 'lamp',
        name: 'Lamp',
        icon: '💡',
        description: 'A test timbre.',
        oscillatorType: 'square',
        envelope: { attack: 0.01, decay: 0.1, sustain: 0.5, release: 0.2 },
      },
    },
    glyphInstrumentSettings: {},
  }
  const path = join(dir, 'beacon.json')
  await writeFile(path, JSON.stringify(cosmology), 'utf8')

  const listed = await runAva8(['glyphs', '--music-data', path])
  assert.equal(listed.code, 0, listed.stderr)
  assert.match(listed.text, /beacon/)
  assert.doesNotMatch(listed.text, /spiral/)
  assert.match(listed.text, /1 glyphs/)

  // The same swap through the environment variable `chaosophia.js` used.
  const composed = await runAva8(['symphony'], { env: { MUSIC_DATA_PATH: path } })
  assert.equal(composed.code, 0, composed.stderr)
  assert.match(composed.text, /T:CHAOSOPHIA Symphony — The Beacon Turns/)
  assert.doesNotMatch(composed.text, /Spiral/)
})

test('serve boots on an ephemeral port, answers, and stops on SIGTERM', async () => {
  const { spawn } = await import('node:child_process')
  const { binPath, packageRoot } = await import('./helpers/cli.mjs')

  const child = spawn(process.execPath, [binPath, 'serve', '--port', '0'], { cwd: packageRoot })
  try {
    const url = await new Promise((resolvePromise, reject) => {
      let buffered = ''
      const timer = setTimeout(() => reject(new Error(`serve printed no URL; saw ${JSON.stringify(buffered)}`)), 10_000)
      child.stdout.on('data', (chunk) => {
        buffered += chunk.toString('utf8')
        const found = /(http:\/\/127\.0\.0\.1:\d+)/.exec(buffered)
        if (found) {
          clearTimeout(timer)
          resolvePromise(found[1])
        }
      })
      child.on('error', reject)
    })

    const health = await fetch(`${url}/api/health`)
    assert.equal(health.status, 200)
    assert.deepEqual(await health.json(), { ok: true, store: 'memory', glyphs: 4 })

    const melodies = await (await fetch(`${url}/api/melodies`)).json()
    assert.equal(melodies.length, 4, 'the cosmology seeded itself on the first listing')
  } finally {
    const exited = new Promise((resolvePromise) => child.once('close', resolvePromise))
    child.kill('SIGTERM')
    await exited
  }
})
