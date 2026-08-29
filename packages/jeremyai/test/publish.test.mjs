/**
 * What must stay true about the manifest and the README.
 *
 * Two of these are not style. `@miadi/ava8@0.1.0` never published because of
 * one string in its README: the Cloudflare WAF in front of the registry matches
 * a path-traversal signature in the plaintext README sent in the publish body,
 * and returns a bare 403 that names nothing. And a relative markdown link 404s
 * on the package page, because the repository behind it is private.
 *
 * And one is not a publish concern at all, but the most important line here:
 * `private: true` STAYS. Removing it publishes a package under a person's name.
 * That is that person's word to give, not an agent's, so it is a test.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { test } from 'node:test'

const require = createRequire(import.meta.url)
const pkg = require('../package.json')
const here = dirname(fileURLToPath(import.meta.url))
const readReadme = () => readFile(resolve(here, '..', 'README.md'), 'utf8')

test('private: true STAYS — publishing is a consent-holder decision, not an agent one', () => {
  assert.equal(pkg.private, true, 'removing this line publishes a package under a person name')
})

test('the version moved to 0.2.0 — the seat is filled', () => {
  assert.equal(pkg.version, '0.2.0')
})

test('the README carries no path-traversal string', async () => {
  const readme = await readReadme()
  for (const needle of ['etc/pass' + 'wd', '../../../']) {
    assert.equal(
      readme.includes(needle),
      false,
      'this kind of string cost @miadi/ava8@0.1.0 its publish, with a 403 that named nothing',
    )
  }
})

test('the README carries no relative markdown link', async () => {
  const readme = await readReadme()
  const relative = [...readme.matchAll(/\]\(([^)]+)\)/g)]
    .map((match) => match[1])
    .filter((href) => !/^(https?:|mailto:|#)/.test(href))
  assert.deepEqual(relative, [], 'a relative link 404s on the package page; the repo is private')
})

test('every export names its types first, and package.json is reachable', () => {
  for (const [subpath, entry] of Object.entries(pkg.exports)) {
    if (subpath === './package.json') continue
    assert.equal(Object.keys(entry)[0], 'types', `${subpath} must resolve types before import`)
    assert.ok(entry.import, `${subpath} has no import condition`)
  }
  assert.equal(pkg.exports['./package.json'], './package.json')
})

test('the built entry points exist where the manifest says', async () => {
  for (const entry of Object.values(pkg.exports)) {
    if (typeof entry === 'string') continue
    for (const target of [entry.types, entry.import]) {
      await readFile(resolve(here, '..', target), 'utf8')
    }
  }
})

test('no dependency comes from npm — only workspace siblings', () => {
  for (const [name, range] of Object.entries(pkg.dependencies ?? {})) {
    assert.ok(
      String(range).startsWith('workspace:') || name.startsWith('@miadi/'),
      `${name} is not a workspace sibling`,
    )
  }
})

test('the contract subpath imports with NO node builtin, so ./render stays portable', async () => {
  const source = await readFile(resolve(here, '..', 'src', 'render.ts'), 'utf8')
  assert.equal(
    /\bfrom\s*["']node:/.test(source),
    false,
    './render is the declaration; the binaries live behind ./toolchain and ./adapter',
  )
  // and it really loads on its own
  const contract = await import('../dist/render.js')
  assert.ok(contract.CAPABILITY_EDGES)
  assert.ok(contract.IN_PROCESS_LOSS)
})
