import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import test, { after, before } from 'node:test'

import { packageRoot, removeDir, tempDir } from './helpers/cli.mjs'

/**
 * The examples are consumers, so they are run as consumers: a child process, the
 * package resolved by name, and assertions on the files that land on disk.
 */

let dir

before(async () => {
  dir = await tempDir('example')
})

after(async () => {
  await removeDir(dir)
})

function runNode(script, args = []) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [script, ...args], { cwd: packageRoot })
    const out = []
    const err = []
    child.stdout.on('data', (c) => out.push(c))
    child.stderr.on('data', (c) => err.push(c))
    child.on('error', reject)
    child.on('close', (code) =>
      resolvePromise({ code, text: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(err).toString('utf8') }),
    )
  })
}

test('example/node/compose.mjs composes a cosmology that is not Chaosophia', async () => {
  const outDir = join(dir, 'harbour')
  const result = await runNode(resolve(packageRoot, 'example/node/compose.mjs'), [outDir])

  assert.equal(result.code, 0, `compose.mjs failed:\n${result.stderr}`)
  assert.match(result.text, /cosmology\s+lantern, tideline, kestrel/)
  assert.match(result.text, /symphony\s+3 movements, 20 beats/)

  const files = (await readdir(outDir)).sort()
  assert.deepEqual(files, ['harbour-cycle.abc', 'harbour-cycle.mid', 'harbour-cycle.svg'])

  const abc = await readFile(join(outDir, 'harbour-cycle.abc'), 'utf8')
  assert.match(abc, /^X:1$/m)
  assert.match(abc, /^X:2$/m)
  assert.match(abc, /^X:3$/m)
  assert.match(abc, /^T:The Harbour Cycle — The Lantern Keeps Watch$/m)
  assert.match(abc, /^T:The Harbour Cycle — The Tideline Answers$/m)
  assert.match(abc, /^T:The Harbour Cycle — The Kestrel Circles$/m)
  assert.doesNotMatch(abc, /Spiral|Puzzle|Feather|Crystal/, 'no Ava8 glyph leaked into an unrelated composition')

  const midi = await readFile(join(outDir, 'harbour-cycle.mid'))
  assert.equal(midi.subarray(0, 4).toString('latin1'), 'MThd', 'the written file is a real Standard MIDI File')
  assert.deepEqual(
    [...midi.subarray(4, 10)],
    [0x00, 0x00, 0x00, 0x06, 0x00, 0x00],
    'a six-byte header chunk declaring format 0',
  )
  assert.ok(midi.includes(Buffer.from('MTrk', 'latin1')), 'and it carries a track chunk')
  assert.ok(midi.byteLength > 100, `only ${midi.byteLength} bytes for 20 notes`)

  const svg = await readFile(join(outDir, 'harbour-cycle.svg'), 'utf8')
  assert.ok(svg.startsWith('<svg'))
  assert.match(svg, /Sheet Music for &quot;The Lantern Keeps Watch&quot;/)
  assert.equal((svg.match(/class="abcjs-notehead"/g) ?? []).length, 6, 'the lantern tune is six noteheads')
})

test('example/node/compose.mjs writes each melody once and awaits the async MIDI call', async () => {
  const source = await readFile(resolve(packageRoot, 'example/node/compose.mjs'), 'utf8')

  // The point of `abcBodyToNotes`: the cosmology declares each tune as ABC and
  // nothing else. A hand-written `notes:` array beside it is the second copy
  // that nothing checks.
  assert.match(source, /abcBodyToNotes/, 'the example must derive its notes from the ABC')
  assert.doesNotMatch(source, /^\s*notes: \[/m, 'a hand-written notes array is the drift this closes')

  // 0.2.0: forgetting the await writes a Promise to disk and reports success.
  assert.match(source, /await notesToMidiBytes\(/)
  assert.doesNotMatch(source, /[^a-z]const \w+ = notesToMidiBytes\(/, 'an un-awaited call must not survive')

  // And the derivation really does reproduce the melody the example used to
  // spell out by hand — otherwise this refactor changed the music.
  const { abcBodyToNotes } = await import('@miadi/ava8')
  const declared = {
    'The Lantern Keeps Watch': ['F4', 'A4', 'C5', 'A4', 'F4', 'C4'],
    'The Tideline Answers': ['Bb3', 'D4', 'F4', 'Bb4', 'F4', 'D4', 'Bb3'],
    'The Kestrel Circles': ['E4', 'G4', 'B4', 'E5', 'B4', 'G4', 'E4'],
  }
  for (const match of source.matchAll(/abcNotation: '((?:[^'\\]|\\.)*)'/g)) {
    const abc = match[1].replace(/\\n/g, '\n')
    const title = /^T:(.+)$/m.exec(abc)?.[1]
    const notes = abcBodyToNotes(abc).map((spec) => spec.pitch)
    assert.deepEqual(notes, declared[title], `${title} transcribes to a different melody than the example shipped`)
  }
})

test('example/node/compose.mjs fails loudly when it cannot write', async () => {
  // A path under a regular file cannot become a directory.
  const blocked = join(packageRoot, 'package.json', 'out')
  const result = await runNode(resolve(packageRoot, 'example/node/compose.mjs'), [blocked])
  assert.notEqual(result.code, 0, 'a failed write must not be reported as success')
})

test('example/vanilla/index.html maps every bare specifier it needs', async () => {
  const html = await readFile(resolve(packageRoot, 'example/vanilla/index.html'), 'utf8')

  const map = /<script type="importmap">([\s\S]*?)<\/script>/.exec(html)
  assert.ok(map, 'the page must carry an import map')
  const imports = JSON.parse(map[1]).imports

  assert.deepEqual(Object.keys(imports).sort(), [
    '@miadi/ava8',
    '@miadi/ava8-abcjs',
    '@miadi/ava8-core',
    'midi-writer-js',
  ])

  // Every mapped target must exist relative to the page.
  for (const target of Object.values(imports)) {
    const file = resolve(packageRoot, 'example/vanilla', target)
    const bytes = await readFile(file)
    assert.ok(bytes.byteLength > 0, `${target} resolves to an empty file`)
  }

  assert.match(html, /<script type="module">/)
  assert.match(html, /from '@miadi\/ava8'/, 'the page consumes the package by name')
  assert.match(html, /setDefaultAbcjsSource\(\{ strategy: 'cdn' \}\)/, 'abcjs arrives through the package loader')
  assert.doesNotMatch(html, /require\(|<script src="\.\.\//, 'no build step, no bundle')
})

test('example/vanilla/index.html demonstrates the transport, the cursor and the MIDI path', async () => {
  const html = await readFile(resolve(packageRoot, 'example/vanilla', 'index.html'), 'utf8')

  for (const id of ['play', 'pause', 'stop', 'seek', 'volume', 'clock', 'midi']) {
    assert.match(html, new RegExp(`id="${id}"`), `the page has no #${id} control`)
  }

  // The 0.2.0 player surface, actually exercised rather than merely available.
  for (const call of ['player.pause()', 'player.resume()', 'player?.seek(', 'player?.setVolume(']) {
    assert.ok(html.includes(call), `the page never calls ${call}`)
  }

  // The cursor only lands on the visible score when the engraved tune is reused.
  assert.match(html, /const \{ svg, visualObj, warnings \} = await renderScore\(/)
  assert.match(html, /\bvisualObj,/, 'createPlayer must be handed the engraved tune')
  assert.match(html, /onEvent:/)
  assert.match(html, /classList\.add\('ava8-playing'\)/)
  assert.match(html, /\.ava8-playing/, 'the cursor class needs a rule or nothing is visible')

  // The proof that core's CommonJS dependency now loads in a browser: this
  // page could not run *at all* before 0.2.0, and this button is the path that
  // reaches `midi-writer-js` through a dynamic import.
  assert.match(html, /notesToMidiBytes\(abcBodyToNotes\(/)
  const imports = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)[1]).imports
  assert.ok(imports['midi-writer-js'], 'the dynamic import still needs a mapping in a no-bundler page')
})

test('example/react/App.tsx uses the 0.2.0 React surface through the ./react subpath', async () => {
  const source = await readFile(resolve(packageRoot, 'example/react/App.tsx'), 'utf8')

  assert.match(source, /from '@miadi\/ava8\/react'/)
  assert.match(source, /<Ava8Provider/)
  assert.match(source, /<AbcPlayer/)
  assert.match(source, /useGlyphs\(\)/)
  // Imports only — the prose above the code is allowed to name what it left behind.
  const imports = [...source.matchAll(/^import[^\n]*?from '([^']+)'/gm)].map((m) => m[1])
  assert.deepEqual(imports.sort(), ['@miadi/ava8/react', 'react'])
  assert.ok(
    !imports.some((specifier) => /^(next\/|@radix-ui|tailwindcss|lucide-react)/.test(specifier)),
    'the React example inherits none of the prototype UI kit',
  )

  // 0.2.0 renamed `duration` and grew the transport. The example must not still
  // be written against the surface that no longer exists.
  assert.match(source, /durationSeconds/)
  assert.doesNotMatch(source, /\bduration\.toFixed\b/, '`duration` was renamed in 0.2.0')
  assert.match(source, /highlightClassName/, 'the cursor is the visible half of the release')

  // Every name the example destructures out of the render prop has to be one
  // the built @miadi/ava8-react really declares — this is the check that would
  // have caught `duration` surviving the rename.
  const declared = await readFile(resolve(packageRoot, '../ava8-react/dist/use-abc-player.d.ts'), 'utf8')
  const destructured = /\{\(\{([^}]*)\}\) =>/.exec(source)?.[1] ?? ''
  const used = destructured.split(',').map((name) => name.trim()).filter(Boolean)
  assert.ok(used.length >= 8, `expected the example to exercise the transport, it destructures ${used.length} names`)
  for (const name of used) {
    assert.match(declared, new RegExp(`\\b${name}\\b`), `UseAbcPlayerResult has no ${name}`)
  }

  const index = await readFile(resolve(packageRoot, '../ava8-react/dist/index.d.ts'), 'utf8')
  for (const name of ['Ava8Provider', 'AbcPlayer', 'useGlyphs']) {
    assert.match(index, new RegExp(`\\b${name}\\b`), `@miadi/ava8-react does not export ${name}`)
  }
  assert.match(
    await readFile(resolve(packageRoot, '../ava8-react/dist/abc-player.d.ts'), 'utf8'),
    /highlightClassName/,
    'AbcPlayer must really take the prop the example passes',
  )
})
