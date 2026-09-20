// The rule this package rests on is that it knows no other narrative model.
// Stated in a README it is a convention; asserted here it is a property, and a
// future edit that imports a story schema fails the build instead of quietly
// making the belt a feature of the engine it was meant to stand beside.
//
// The check is on import specifiers, not on the text of the file. An earlier
// version searched for package names anywhere in the output and failed on this
// package's own header comment, which names the bridge in prose. Naming a
// sibling is not depending on one.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile, readdir } from 'node:fs/promises'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const manifest = require('../package.json')

const SPECIFIER = /(?:\bfrom\s*|\bimport\s*|\brequire\s*\(\s*)['"]([^'"]+)['"]/g

async function built(dir) {
  const found = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) found.push(...(await built(path)))
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.d.ts')) found.push(path)
  }
  return found
}

test('the built package imports nothing but its own files', async () => {
  const files = await built(new URL('../dist', import.meta.url).pathname)
  assert.ok(files.length > 0, 'expected a built dist to inspect')

  const foreign = []
  for (const file of files) {
    const source = await readFile(file, 'utf8')
    for (const [, specifier] of source.matchAll(SPECIFIER)) {
      const own = specifier.startsWith('./') || specifier.startsWith('../')
      if (!own) foreign.push(`${file.split('/dist/')[1]} imports "${specifier}"`)
    }
  }

  assert.deepEqual(
    foreign,
    [],
    'a peer engine imports only itself; anything else here is a dependency this package must not have',
  )
})

test('the package declares no dependencies of any kind', () => {
  // A bare import of a sibling resolves through workspace hoisting at build
  // time whether or not it is declared, so an absent dependencies key is not by
  // itself a guard — the import check above is. This is the half a consumer's
  // installer reads.
  for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
    assert.equal(
      manifest[field] === undefined || Object.keys(manifest[field]).length === 0,
      true,
      `${field} must stay empty: this package is a peer engine, not a layer on one`,
    )
  }
})

test('every exports target is a real file in the published set', async () => {
  assert.ok(manifest.files.includes('dist'))
  const targets = Object.values(manifest.exports)
    .flatMap((entry) => (typeof entry === 'string' ? [entry] : Object.values(entry)))
    .filter((path) => path.startsWith('./dist/'))
  assert.ok(targets.length > 0)
  for (const target of targets) {
    await readFile(new URL(`../${target}`, import.meta.url), 'utf8')
  }
})
