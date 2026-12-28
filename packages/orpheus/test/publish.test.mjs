import assert from 'node:assert/strict'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import test, { after, before } from 'node:test'

import { packageRoot, removeDir, tempDir } from './helpers/cli.mjs'

/**
 * What has to be true before `npm publish` can succeed at all.
 *
 * `@miadi/ava8@0.1.0` never published. Not because of a version conflict, an
 * auth failure or a bad manifest — because of one string in this README. The
 * whole of that diagnosis is encoded here so nobody has to repeat it.
 */

const require = createRequire(import.meta.url)
const pkg = require('../package.json')

const readReadme = () => readFile(resolve(packageRoot, 'README.md'), 'utf8')

let layoutDir

before(async () => {
  layoutDir = await tempDir('layout')
})

after(async () => {
  await removeDir(layoutDir)
})

/**
 * The two `node_modules` shapes a consumer can end up with, as URL paths under
 * the directory they serve. `@miadi/ava8@0.2.0` shipped an example that only
 * knew the second one, because the second one is what this worktree has.
 */
const LAYOUTS = {
  'npm/yarn hoisted': [
    'node_modules/@miadi/orpheus/dist/index.js',
    'node_modules/@miadi/orpheus-core/dist/index.js',
    'node_modules/@miadi/orpheus-abcjs/dist/index.js',
    'node_modules/@miadi/orpheus-atelier/dist/index.js',
    'node_modules/@miadi/orpheus-measure/dist/index.js',
    'node_modules/midi-writer-js/build/index.browser.js',
  ],
  'pnpm nested': [
    'node_modules/@miadi/orpheus/dist/index.js',
    'node_modules/@miadi/orpheus/node_modules/@miadi/orpheus-core/dist/index.js',
    'node_modules/@miadi/orpheus/node_modules/@miadi/orpheus-abcjs/dist/index.js',
    'node_modules/@miadi/orpheus/node_modules/@miadi/orpheus-atelier/dist/index.js',
    'node_modules/@miadi/orpheus/node_modules/@miadi/orpheus-measure/dist/index.js',
    'node_modules/@miadi/orpheus/node_modules/@miadi/orpheus-core/node_modules/midi-writer-js/build/index.browser.js',
  ],
}

/** Where the page ends up in every layout, and the URL a browser would load it from. */
const PAGE_URL = 'http://127.0.0.1:8081/node_modules/@miadi/orpheus/example/vanilla/index.html'

/** Every package a browser has to find before it runs one line of `@miadi/orpheus`. An `import()` waits until it is called. */
async function loadedPackages() {
  const found = new Set(['@miadi/orpheus'])
  const read = new Set()
  const follow = async (file) => {
    if (read.has(file)) return
    read.add(file)
    const code = (await readFile(file, 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '')
    for (const [, specifier] of code.matchAll(/^\s*(?:(?:import|export)\b[^;'"(=]*?\bfrom|import)\s*['"]([^'"]+)['"]/gm)) {
      if (specifier.startsWith('.')) await follow(resolve(dirname(file), specifier))
      else {
        found.add(specifier)
        await follow(resolve(packageRoot, 'node_modules', specifier, 'dist/index.js'))
      }
    }
  }
  await follow(resolve(packageRoot, 'dist/index.js'))
  return [...found].sort()
}

/** An installed tree with nothing in the files — only their paths are under test. */
async function plantLayout(root, paths) {
  for (const path of paths) {
    const file = join(root, path)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, '// planted\n')
  }
}

/** The page's candidate list, exactly as its bootstrap reads it. */
async function importCandidates() {
  const html = await readFile(resolve(packageRoot, 'example/vanilla/index.html'), 'utf8')
  const block = /<script type="application\/json" id="ava8-import-candidates">([\s\S]*?)<\/script>/.exec(html)
  assert.ok(block, 'the page must carry the candidate paths its bootstrap probes')
  return JSON.parse(block[1])
}

/**
 * What the browser does: resolve each candidate against the page's URL, ask the
 * server for it, take the first one that answers. An absolute URL is the
 * declared last resort and is never a claim about the consumer's node_modules.
 */
async function resolveAgainst(root, candidates) {
  const chosen = {}

  for (const [specifier, paths] of Object.entries(candidates)) {
    for (const path of paths) {
      if (/^https?:\/\//i.test(path)) { chosen[specifier] = { path, served: path }; break }
      const served = new URL(path, PAGE_URL).pathname
      const onDisk = join(root, served)
      const found = await stat(onDisk).then((s) => s.isFile(), () => false)
      if (found) { chosen[specifier] = { path, served }; break }
    }
  }

  return chosen
}

test('the README carries no path-traversal string — the one that blocks npm publish', async () => {
  const readme = await readReadme()

  // npm sends the README as *plaintext* in the publish PUT body. Cloudflare's
  // WAF in front of registry.npmjs.org matches a path-traversal signature there
  // and blocks at the edge: a bare 403 with an HTML body, never reaching npm,
  // naming nothing. Proven by bisected unauthenticated PUTs — with the string,
  // Cloudflare's 403 HTML; with it replaced and the manifest and tarball
  // byte-identical, npm's own 404 JSON.
  //
  // The tarball is gzipped and opaque to the WAF, so the same string in a test
  // file or a spec is harmless. The README is not.
  assert.equal(
    readme.includes('etc/passwd'),
    false,
    'this exact string cost `@miadi/ava8@0.1.0` its publish, with a 403 that named nothing',
  )
  assert.equal(
    /(?:\.\.|%2e%2e)(?:\/|%2f)(?:\.\.|%2e%2e)?(?:\/|%2f)?(?:etc|proc|sys|root|windows|winnt)\b/i.test(readme),
    false,
    'a path-traversal sequence into a system directory is the shape the WAF matches',
  )

  // The sentence the string was documenting still has to be there: `fileStore`
  // sanitising a melody name is a real behaviour, and the README must say so.
  assert.match(readme, /never lets a melody name become a path/)
  assert.match(readme, /`\.\.\/\.\.\/secrets\.txt` lands inside the data directory/)
})

test('the README states the ESM-only constraint and links absolutely', async () => {
  const readme = await readReadme()

  assert.match(readme, /^## 0\.2\.0$/m, 'the breaking changes are recorded at the top')
  assert.match(readme, /ESM only/i)
  assert.match(readme, /ERR_PACKAGE_PATH_NOT_EXPORTED/, 'a CommonJS consumer deserves the error name in advance')
  assert.match(readme, /npm i @miadi\/orpheus\b/, 'npm users should not have to translate a pnpm command')

  // npmjs.com resolves a relative link against the *repository*, and
  // `jgwill/Miadi` is private — it 404s anonymously. So every link must be
  // absolute or an anchor; in-repo documents are named as code, not linked.
  const links = [...readme.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1])
  const relative = links.filter((href) => !href.startsWith('https:') && !href.startsWith('#'))
  assert.deepEqual(relative, [], 'a relative link 404s on npmjs.com')

  for (const sibling of ['orpheus-core', 'orpheus-abcjs', 'orpheus-react']) {
    assert.ok(
      links.includes(`https://www.npmjs.com/package/@miadi/${sibling}`),
      `the README must point at @miadi/${sibling} on npm`,
    )
  }
})

test('the README documents the breaking changes a 0.1.0 consumer will hit', async () => {
  const readme = await readReadme()

  assert.match(readme, /await notesToMidiBytes/, 'the async MIDI call is shown awaited')
  assert.doesNotMatch(
    readme,
    /^const bytes = notesToMidiBytes\(/m,
    'no un-awaited call may survive in the prose',
  )
  assert.match(readme, /durationSeconds/, 'the renamed React field is named')
  assert.match(readme, /\borpheus tunebook\b/, 'the new verb is documented')
  for (const flag of ['--scale', '--staff-width', '--responsive', '--padding', '--print', '--no-standalone', '--tune-index', '--selection-color']) {
    assert.match(readme, new RegExp(`\\${flag}\\b`), `${flag} is not documented`)
  }
})

test('the manifest carries the metadata a consumer looks for on the npm page', () => {
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/, 'a released version, not a literal this test must chase')
  assert.equal(pkg.sideEffects, false, 'nothing here runs on import, so a bundler may drop what is unused')

  assert.equal(typeof pkg.homepage, 'string')
  assert.ok(pkg.homepage.startsWith('https://'), `homepage must be absolute, got ${pkg.homepage}`)
  assert.equal(typeof pkg.bugs?.url, 'string')
  assert.ok(pkg.bugs.url.startsWith('https://'), `bugs.url must be absolute, got ${pkg.bugs.url}`)
  assert.equal(typeof pkg.engines?.node, 'string', 'an ESM-only package has to state its node floor')
  // `render`, `tunebook` and `frames` run in jsdom. A wider range here names a Node on which they fail.
  assert.equal(pkg.engines.node, require('jsdom/package.json').engines.node, 'the range is the one jsdom works on')
  assert.ok(pkg.description.includes('ESM only'), 'the CommonJS wall belongs in the one line npm shows first')

  // `jgwill/Miadi` is the true source of record and is private. It stays.
  assert.equal(pkg.repository.url, 'git+https://github.com/jgwill/Miadi.git')
  assert.equal(pkg.repository.directory, 'packages/orpheus')
})

test('the tarball carries the documents the README names', async () => {
  // rispecs/ stays in the repo since jgwill/Miadi#685; the README names only what ships.
  assert.deepEqual(pkg.files, ['dist', 'example', 'README.md'])

  const readme = await readReadme()
  assert.doesNotMatch(readme, /\brispecs\//, 'the README names no document the tarball leaves out')
  for (const doc of [
    'example/README.md',
    'example/vanilla/index.html',
    'example/react/App.tsx',
  ]) {
    assert.match(readme, new RegExp(doc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `the README does not name ${doc}`)
    const bytes = await readFile(resolve(packageRoot, doc))
    assert.ok(bytes.byteLength > 0, `${doc} is named in the README but is not on disk`)
  }
})

test('the import map in the README names every package a browser has to find', async () => {
  const readme = await readFile(resolve(packageRoot, 'README.md'), 'utf8')
  const map = /<script type="importmap">\s*(\{[\s\S]*?\})\s*<\/script>/.exec(readme)
  assert.ok(map, 'the README shows an import map')
  const { imports } = JSON.parse(map[1])
  assert.deepEqual(Object.keys(imports).filter((one) => one !== 'midi-writer-js').sort(), await loadedPackages())
})

test('the vanilla example resolves under a hoisted node_modules, not only under this pnpm worktree', async () => {
  // The defect this test exists for: `example/vanilla/index.html` shipped an
  // import map holding `../../node_modules/@miadi/orpheus-core/dist/index.js`.
  // That path is right in this repo, because pnpm nests. npm and yarn hoist, so
  // for everyone who ran `npm i @miadi/orpheus` both sibling packages 404ed, the
  // page fell through to a CDN copy of abcjs, and the score on screen looked
  // like proof that the package worked.
  //
  // Nothing here reads this worktree's node_modules. Each layout is planted as
  // empty files, and each candidate is resolved the way a browser resolves it:
  // against the page's URL, under the directory being served.
  const candidates = await importCandidates()
  const specifiers = Object.keys(candidates).sort()
  // From 0.4.0 to 0.6.0 the package imported two more siblings than the page
  // mapped, and a browser refused all of it. The list is read from the code now.
  assert.deepEqual(specifiers, [...(await loadedPackages()), 'midi-writer-js'].sort())

  const winners = {}
  for (const [name, paths] of Object.entries(LAYOUTS)) {
    const root = join(layoutDir, name.replace(/[^a-z]+/gi, '-'))
    await plantLayout(root, paths)
    const chosen = await resolveAgainst(root, candidates)

    assert.deepEqual(
      Object.keys(chosen).sort(),
      specifiers,
      `under a ${name} layout the page resolves ${Object.keys(chosen).length} of ${specifiers.length} specifiers` +
        ` — the page would fall back to a CDN and the consumer would never know`,
    )
    winners[name] = chosen
  }

  // The umbrella lives inside the package the page ships with, so one path is
  // correct everywhere and it must be the one in use.
  for (const layout of Object.keys(LAYOUTS)) {
    assert.equal(winners[layout]['@miadi/orpheus'].path, '../../dist/index.js')
  }

  // Where the *siblings* land is the installer's decision, so no single path can
  // serve both layouts. If these ever agree, the candidate list has been
  // collapsed back to one hard-coded layout and this suite is lying again.
  for (const specifier of specifiers.filter((one) => one.startsWith('@miadi/orpheus-'))) {
    assert.notEqual(
      winners['npm/yarn hoisted'][specifier].path,
      winners['pnpm nested'][specifier].path,
      `${specifier} resolves through the same hard-coded path in both layouts — one of them cannot be real`,
    )
    assert.ok(
      candidates[specifier].length >= 2,
      `${specifier} offers one candidate, so it can only be right under one installer`,
    )
  }

  // And the hoisted winners are the real npm locations, spelled out.
  assert.equal(
    winners['npm/yarn hoisted']['@miadi/orpheus-core'].served,
    '/node_modules/@miadi/orpheus-core/dist/index.js',
  )
  assert.equal(
    winners['npm/yarn hoisted']['@miadi/orpheus-abcjs'].served,
    '/node_modules/@miadi/orpheus-abcjs/dist/index.js',
  )
  assert.equal(
    winners['npm/yarn hoisted']['midi-writer-js'].served,
    '/node_modules/midi-writer-js/build/index.browser.js',
  )

  // A static map is single-layout by construction: it is resolved before
  // anything can know which installer ran.
  const html = await readFile(resolve(packageRoot, 'example/vanilla/index.html'), 'utf8')
  assert.doesNotMatch(
    html,
    /<script type="importmap">/,
    'a written-out import map can only be right for one node_modules layout',
  )
  assert.match(html, /map\.type = 'importmap'/, 'the candidates must actually become an import map')
  assert.match(html, /ava8-import-candidates/, 'the bootstrap must read the candidates this test asserts on')

  // The documented no-bundler mapping, verbatim, as the declared last resort.
  assert.equal(
    candidates['midi-writer-js'].at(-1),
    'https://cdn.jsdelivr.net/npm/midi-writer-js@3.2.1/+esm',
  )
})

test('the absorption contract describes the 0.2.0 surface, not the 0.1.0 one', async () => {
  const contract = await readFile(resolve(packageRoot, 'rispecs/ABSORPTION-CONTRACT.md'), 'utf8')

  assert.match(contract, /notesToMidiBytes\(notes: NoteSpec\[\], opts\?: MidiRenderOptions\): Promise<Uint8Array>/)
  assert.doesNotMatch(
    contract,
    /notesToMidiBytes\(notes: string\[\], opts\?: MidiRenderOptions\): Uint8Array/,
    'the sync signature is the one 0.2.0 broke; the contract must not still declare it',
  )
  assert.match(contract, /renderTunebookToSvgStrings/)
  assert.match(contract, /SvgExportOptions/)
  assert.match(contract, /durationSeconds/)
  assert.match(contract, /ava8 tunebook/)
  assert.match(contract, /An unknown flag must be an error/)
})
