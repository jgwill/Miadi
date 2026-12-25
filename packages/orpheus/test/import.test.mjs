import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import test from 'node:test'

import { packageRoot } from './helpers/cli.mjs'

/**
 * The root export has to load in a bare node with no DOM and no React. That is
 * the whole reason `./react` and `./server` are separate subpaths, so it is
 * asserted rather than assumed.
 */

const require = createRequire(import.meta.url)
const pkg = require('../package.json')

test('the package imports itself by name through its exports map', async () => {
  const orpheus = await import('@miadi/orpheus')

  const expected = [
    // orpheus-core
    'buildSymphony', 'symphonyToAbc', 'symphonyDurationBeats',
    'glyphs', 'getGlyph', 'glyphIds', 'nextGlyph', 'glyphInstrumentSettings',
    'instruments', 'getInstrumentById', 'instrumentMidiProgram',
    'notesToMidiBytes', 'noteToMidiNumber', 'midiNumberToNote', 'noteToFrequency', 'transposeNote',
    'parseAbcHeaders', 'abcTitle', 'setAbcHeader', 'normalizeAbc', 'validateAbc', 'splitAbcTunes', 'joinAbcTunes',
    'tempoName', 'clampTempo', 'tempoLimits',
    'ava8Config', 'loadMusicData', 'resetMusicData', 'defaultMusicData',
    'Ava8Error', 'InvalidNoteError', 'UnknownGlyphError', 'InvalidMusicDataError',
    // orpheus-core, new in 0.2.0
    'abcBodyToNotes', 'abcKeyAccidentals', 'UnsupportedAbcError',
    // orpheus-abcjs
    'loadAbcjs', 'setDefaultAbcjsSource', 'getDefaultAbcjsSource', 'resetAbcjsCache',
    'renderScore', 'renderScoreToSvgString', 'abcjsRenderParams',
    'createPlayer', 'stopAllAudio', 'defaultSoundFontUrl',
    'abcToMidiBytes', 'abcToMidiBlob',
    'getAudioContext', 'unlockAudio', 'isIOSDevice',
    'abcjsPinnedVersion', 'defaultAbcjsCdnUrl',
    'Ava8AbcjsError', 'AbcjsLoadError', 'MissingDomError',
    // orpheus-abcjs, new in 0.2.0
    'renderTunebook', 'renderTunebookToSvgStrings', 'releaseScoreContainer', 'clampVolume',
    // the two reading layers, new in 0.4.0 — namespaces, not flattened. See below.
    'atelier', 'measure',
  ]

  const missing = expected.filter((name) => orpheus[name] === undefined)
  assert.deepEqual(missing, [], 'the umbrella must re-export both layers whole')

  // Not just present — usable.
  assert.equal(orpheus.getGlyph('spiral').name, 'The Spiral Awakens')
  assert.equal(orpheus.abcjsPinnedVersion, '6.6.4')
  assert.equal(orpheus.instrumentMidiProgram('triangle'), 73)
})

test('the atelier and the measure layer keep their surnames, because they collide', async () => {
  const orpheus = await import('@miadi/orpheus')

  for (const name of ['RegisterPlan', 'parseMode', 'STRIDENCE', 'stridenceVerdict', 'provenance', 'readLedger']) {
    assert.notEqual(orpheus.atelier[name], undefined, `@miadi/orpheus-atelier is missing ${name} through the umbrella`)
  }
  for (const name of ['verify', 'formatVerdict', 'midi', 'movement', 'audio', 'fft']) {
    assert.notEqual(orpheus.measure[name], undefined, `@miadi/orpheus-measure is missing ${name} through the umbrella`)
  }

  // Why they are namespaces and not two more `export *` clauses: core and the
  // atelier both export these four names and DISAGREE about two of them. A name
  // exported by two star clauses is ambiguous, and an ambiguous star export is
  // silently unreachable — so flattening would have turned a disagreement about
  // which channel the drums are on into a coin toss with no error message.
  const core = await import('@miadi/orpheus-core')
  const atelier = await import('@miadi/orpheus-atelier')
  const collisions = Object.keys(core).filter((name) => name in atelier)
  assert.deepEqual(
    collisions.sort(),
    ['BandsOverlap', 'DRUM_CHANNEL', 'GM_DRUMS', 'WindowTooNarrow'],
    'the collision set changed — re-read why these two vocabularies are kept apart',
  )
  assert.equal(core.DRUM_CHANNEL, 10, 'core names the channel the way a musician writes it in ABC')
  assert.equal(atelier.DRUM_CHANNEL, 9, 'the atelier names the nibble a parser reads off the wire')

  // The root export keeps core's spelling, unshadowed, exactly as before 0.4.0.
  assert.equal(orpheus.DRUM_CHANNEL, 10)
  assert.equal(orpheus.atelier.DRUM_CHANNEL, 9)

  // Usable through the umbrella alone, with no second import.
  const bytes = await orpheus.notesToMidiBytes(['C5', 'D5', 'E5', 'F5'], { tempo: 96 })
  const verdict = orpheus.measure.verify(bytes, { mode: 'cmajor', noteCount: 4 }, orpheus.atelier.parseMode)
  assert.equal(verdict.ok, true)
  assert.deepEqual(verdict.checked, ['mode', 'noteCount'])
  assert.match(orpheus.measure.formatVerdict(verdict), /all 2 claim\(s\) held/)
})

test('notesToMidiBytes is async through the umbrella, and there is no sync twin', async () => {
  const { notesToMidiBytes, abcBodyToNotes, getGlyph } = await import('@miadi/orpheus')

  // 0.2.0 moved midi-writer-js behind a dynamic import(); the return value is a
  // promise, and a caller that forgets to await gets an object, not bytes.
  const pending = notesToMidiBytes(['C4', 'E4', 'G4'], { tempo: 96 })
  assert.ok(pending instanceof Promise, 'notesToMidiBytes must return a promise')

  const bytes = await pending
  assert.ok(bytes instanceof Uint8Array)
  assert.equal(Buffer.from(bytes.subarray(0, 4)).toString('latin1'), 'MThd')

  const orpheus = await import('@miadi/orpheus')
  assert.equal(orpheus.notesToMidiBytesSync, undefined, 'a sync path would need the import that broke the browser')

  // The transcription path, and the drift it exists to expose.
  //
  // `spiral` is `K:Cmin`, and the shipped `notes` array spells its thirds `E4`
  // — a natural, under a key signature with three flats. The two
  // representations of this melody have disagreed since the prototype, and
  // nothing could see it until there was a function that read both.
  const spiral = getGlyph('spiral')

  assert.deepEqual(
    abcBodyToNotes(spiral.abcNotation, { applyKeySignature: false }).map((s) => s.pitch),
    spiral.notes,
    'letter-for-letter, the ABC transcribes to exactly the notes array',
  )
  assert.deepEqual(
    abcBodyToNotes(spiral.abcNotation).map((s) => s.pitch),
    ['C4', 'Eb4', 'G4', 'C5', 'G4', 'Eb4', 'C4'],
    'and read as notation — which is what K:Cmin means — the thirds are flat',
  )

  const fromAbc = await notesToMidiBytes(abcBodyToNotes(spiral.abcNotation), { tempo: 108 })
  assert.equal(Buffer.from(fromAbc.subarray(0, 4)).toString('latin1'), 'MThd')
})

test('importing the root export installs no DOM globals and pulls in no React', async () => {
  await import('@miadi/orpheus')

  assert.equal(globalThis.document, undefined, 'no jsdom is built at import time')
  assert.equal(globalThis.window, undefined)
  assert.equal(globalThis.React, undefined)
})

/** Static (eager) specifiers only — a dynamic `import(x)` is not part of the load graph. */
function staticSpecifiers(source) {
  const found = new Set()
  const fromClause = /(?:^|\n)\s*(?:import|export)[^'"\n]*\bfrom\s*['"]([^'"]+)['"]/g
  const bareImport = /(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g
  for (const pattern of [fromClause, bareImport]) {
    let match
    while ((match = pattern.exec(source)) !== null) found.add(match[1])
  }
  return [...found]
}

/** Walk the eager graph of one entry, returning the files seen and the bare specifiers reached. */
async function walkEagerGraph(entry) {
  const entries = {
    '@miadi/orpheus-core': resolve(packageRoot, '../orpheus-core/dist/index.js'),
    '@miadi/orpheus-abcjs': resolve(packageRoot, '../orpheus-abcjs/dist/index.js'),
    '@miadi/orpheus-atelier': resolve(packageRoot, '../orpheus-atelier/dist/index.js'),
    '@miadi/orpheus-measure': resolve(packageRoot, '../orpheus-measure/dist/index.js'),
  }

  const seen = new Set()
  const bare = new Set()
  const sources = []
  const queue = [entry]

  while (queue.length > 0) {
    const file = queue.pop()
    if (seen.has(file)) continue
    seen.add(file)

    const source = await readFile(file, 'utf8')
    sources.push(source)
    for (const specifier of staticSpecifiers(source)) {
      if (specifier.startsWith('.')) {
        queue.push(resolve(dirname(file), specifier))
        continue
      }
      bare.add(specifier)
      if (entries[specifier]) queue.push(entries[specifier])
    }
  }

  return { seen, bare, sources }
}

test('nothing in the eager module graph of "." reaches for react, react-dom or jsdom', async () => {
  const { seen, bare } = await walkEagerGraph(resolve(packageRoot, 'dist/index.js'))

  assert.ok(seen.size > 10, `the walk should have visited the whole graph, it saw ${seen.size} files`)

  // 0.2.0: `midi-writer-js` left this list. It is pure CommonJS, and a *static*
  // import of it made evaluating the whole graph fail in a browser and in an
  // ESM-first bundler, taking every unrelated export down with it.
  //
  // 0.4.0: the atelier and the measure layer joined it. They are allowed in for
  // the same reason core is: both are zero-dependency, DOM-free and node-free,
  // so nothing the forbidden list below protects is given up by admitting them.
  // The list is exhaustive on purpose — a fifth name appearing here is a new
  // dependency in the browser-facing entry, and it should have to be argued for.
  assert.deepEqual(
    [...bare].sort(),
    ['@miadi/orpheus-abcjs', '@miadi/orpheus-atelier', '@miadi/orpheus-core', '@miadi/orpheus-measure'],
    'the browser-facing entry may depend on exactly these four',
  )
  for (const forbidden of ['react', 'react-dom', 'jsdom', 'next', 'abcjs', '@upstash/redis', 'node:http', 'node:fs']) {
    assert.ok(!bare.has(forbidden), `"${forbidden}" must not be an eager dependency of the root export`)
  }
})

test('midi-writer-js is still reachable — through a dynamic import, in exactly one place', async () => {
  const { sources } = await walkEagerGraph(resolve(packageRoot, 'dist/index.js'))

  const dynamic = sources.flatMap((source) => [
    ...source.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g),
  ].map((m) => m[1]))

  assert.deepEqual(
    dynamic.filter((s) => s === 'midi-writer-js').length,
    1,
    'the CommonJS dependency belongs behind one dynamic import, not none and not several',
  )
})

test('the server subpath loads on its own and exports the storage layer', async () => {
  const server = await import('@miadi/orpheus/server')

  for (const name of [
    'createAva8Server', 'resolveMelodyStore', 'defaultAva8Port', 'defaultAva8Host',
    'memoryStore', 'fileStore', 'upstashStore', 'normalizeMelody', 'melodyFileName',
    'glyphSeedMelodies', 'seedIfEmpty', 'playerPage',
    'Ava8ServerError', 'InvalidMelodyError', 'MissingUpstashError',
  ]) {
    assert.equal(typeof server[name] !== 'undefined', true, `@miadi/orpheus/server is missing ${name}`)
  }

  assert.equal(server.defaultAva8Port, 8480)
  assert.equal(server.defaultAva8Host, '127.0.0.1')
  assert.deepEqual(server.glyphSeedMelodies().map((m) => m.name), [
    'The Spiral Awakens',
    'The Puzzle Connects',
    'The Feather Flies',
    'The Crystal Preserves',
  ])
})

test('the react subpath re-exports @miadi/orpheus-react whole', async () => {
  const react = await import('@miadi/orpheus/react')
  const declared = await import('@miadi/orpheus-react')

  // The umbrella adds nothing and hides nothing: whatever the React package
  // exports today is what `@miadi/orpheus/react` hands on.
  assert.deepEqual(Object.keys(react).sort(), Object.keys(declared).sort())

  for (const name of ['AbcScore', 'AbcPlayer', 'useAbcScore', 'useAbcPlayer', 'useGlyphs', 'Ava8Provider', 'useAva8']) {
    assert.equal(typeof react[name], 'function', `${name} should be a component or a hook`)
  }

  // Reaching `./react` is what pulls React in; the root export above did not.
  const root = await import('@miadi/orpheus')
  assert.equal(root.AbcPlayer, undefined, 'React must not leak into the root export')
})

test('the manifest declares the subpaths and the binary the contract froze', () => {
  assert.deepEqual(Object.keys(pkg.exports), ['.', './react', './server', './package.json'])
  assert.equal(pkg.exports['.'].import, './dist/index.js')
  assert.equal(pkg.exports['./react'].import, './dist/react.js')
  assert.equal(pkg.exports['./server'].import, './dist/server/index.js')
  assert.equal(pkg.bin.orpheus, 'dist/bin.js')
  assert.equal(pkg.type, 'module')

  // React is optional, so a node consumer never installs it.
  assert.equal(pkg.peerDependenciesMeta.react.optional, true)
  assert.equal(pkg.peerDependenciesMeta['react-dom'].optional, true)
  assert.ok(pkg.optionalDependencies['@upstash/redis'], '@upstash/redis is optional, not required')
  assert.equal(pkg.dependencies.react, undefined)
})

test('dist/bin.js is a node program with a shebang', async () => {
  const source = await readFile(resolve(packageRoot, 'dist/bin.js'), 'utf8')
  assert.ok(source.startsWith('#!/usr/bin/env node\n'), 'the shebang must survive compilation')
})
