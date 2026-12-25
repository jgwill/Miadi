import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  CAPABILITY_EDGES,
  IN_PROCESS,
  ENV_RENDER_BIN,
  ENV_SOUNDFONT_LEGACY,
} from '../dist/render.js'

import {
  CATALOG_FILENAME,
  CATALOG_SCHEMA_VERSION,
  MELODY_MIRRORS,
  NON_GOALS,
} from '../dist/index.js'

test('the capability chain closes: every edge but the first consumes a form some edge produces', () => {
  const produced = new Set(Object.values(CAPABILITY_EDGES).map((e) => e.to))
  // `midi` is produced OUTSIDE this seam — by @miadi/orpheus-abcjs — which is the
  // whole point of IN_PROCESS. Everything else must be produced within it.
  const externallyProvided = new Set(['midi'])
  for (const [name, edge] of Object.entries(CAPABILITY_EDGES)) {
    assert.ok(
      produced.has(edge.from) || externallyProvided.has(edge.from),
      `${name} consumes "${edge.from}", which nothing produces and nothing provides`,
    )
  }
})

test('the seam does NOT claim abc-to-midi or abc-to-score — Miadi already publishes both', () => {
  const capabilities = Object.keys(CAPABILITY_EDGES)
  assert.ok(!capabilities.includes('abc-to-midi'))
  assert.ok(!capabilities.includes('abc-to-score'))
  // and it says so out loud, so no future reader concludes Miadi lacks them
  assert.equal(IN_PROCESS['abc-to-midi'], '@miadi/orpheus-abcjs#abcToMidiBytes')
  assert.equal(IN_PROCESS['abc-to-score'], '@miadi/orpheus-abcjs#renderScoreToSvgString')
})

test('capability edges are invertible — no two capabilities collide on one output', () => {
  const outputs = Object.values(CAPABILITY_EDGES).map((e) => e.to)
  assert.equal(new Set(outputs).size, outputs.length)
})

test('the published constants are frozen, so a consumer cannot mutate the contract', () => {
  for (const frozen of [CAPABILITY_EDGES, IN_PROCESS, NON_GOALS]) {
    assert.ok(Object.isFrozen(frozen))
  }
})

test('the legacy env names are read-only compatibility, never the primary', () => {
  assert.equal(ENV_RENDER_BIN, 'MIADI_JEREMYAI_RENDER_BIN')
  assert.equal(ENV_SOUNDFONT_LEGACY, 'JAMAI_SOUNDFONT')
  assert.notEqual(ENV_RENDER_BIN, ENV_SOUNDFONT_LEGACY)
})

test('the mirrored orpheus record names its source and version', () => {
  assert.equal(MELODY_MIRRORS, '@miadi/ava8@0.3.1#server.Melody')
})

test('the catalog names the transition form filename and a comparable schema version', () => {
  assert.equal(CATALOG_FILENAME, 'melodies.json')
  assert.equal(typeof CATALOG_SCHEMA_VERSION, 'number')
})
