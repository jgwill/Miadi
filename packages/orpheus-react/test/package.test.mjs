import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import * as orpheusReact from '../dist/index.js'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const dist = join(root, 'dist')
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const readme = readFileSync(join(root, 'README.md'), 'utf8')
const require = createRequire(import.meta.url)

const distFiles = readdirSync(dist)
const jsFiles = distFiles.filter((name) => name.endsWith('.js'))

test('the frozen contract surface is exactly what this package exports at runtime', () => {
  assert.deepEqual(Object.keys(orpheusReact).sort(), [
    'AbcPlayer',
    'AbcScore',
    'Ava8Provider',
    'defaultCursorClassName',
    'useAbcCursor',
    'useAbcExport',
    'useAbcPlayer',
    'useAbcScore',
    'useAva8',
    'useGlyphs',
  ])

  for (const name of Object.keys(orpheusReact)) {
    if (name === 'defaultCursorClassName') continue
    assert.equal(typeof orpheusReact[name], 'function', `${name} is callable`)
  }

  // The one value export, and the one class name this package ever writes.
  assert.equal(orpheusReact.defaultCursorClassName, 'ava8-cursor')
})

test('the emitted types declare the contracted signatures', () => {
  const declaration = (file) => readFileSync(join(dist, file), 'utf8')

  assert.match(
    declaration('use-abc-score.d.ts'),
    /export declare function useAbcScore\(ref: RefObject<HTMLElement \| null>, abc: string, opts\?: UseAbcScoreOptions\): UseAbcScoreResult;/,
  )
  assert.match(
    declaration('use-abc-player.d.ts'),
    /export declare function useAbcPlayer\(abc: string, opts\?: UseAbcPlayerOptions\): UseAbcPlayerResult;/,
  )
  assert.match(
    declaration('use-abc-cursor.d.ts'),
    /export declare function useAbcCursor\(player: UseAbcPlayerResult, opts\?: UseAbcCursorOptions\): void;/,
  )
  assert.match(
    declaration('use-abc-export.d.ts'),
    /export declare function useAbcExport\(result: RenderResult \| null\): UseAbcExportResult;/,
  )
  assert.match(
    declaration('use-glyphs.d.ts'),
    /export declare function useGlyphs\(initial\?: string\): UseGlyphsResult;/,
  )
  assert.match(
    declaration('abc-score.d.ts'),
    /export declare function AbcScore\(props: AbcScoreProps\): JSX\.Element;/,
  )
  assert.match(
    declaration('abc-player.d.ts'),
    /export declare function AbcPlayer\(props: AbcPlayerProps\): JSX\.Element;/,
  )
  assert.match(declaration('context.d.ts'), /export declare function useAva8\(\): Ava8ContextValue;/)
  assert.match(
    declaration('context.d.ts'),
    /export declare function Ava8Provider\(\{ source, soundFontUrl, musicData, children, \}: Ava8ProviderProps\): JSX\.Element;/,
  )

  // The render-prop transport really is typed over the player state.
  assert.match(
    declaration('abc-player.d.ts'),
    /children\?: \(state: UseAbcPlayerResult\) => ReactNode;/,
  )
})

test('every emitted module opens with "use client"', () => {
  assert.ok(jsFiles.length >= 7, `expected the whole package to be emitted, saw ${jsFiles.length}`)
  for (const name of jsFiles) {
    const first = readFileSync(join(dist, name), 'utf8').split('\n')[0].trim()
    assert.equal(first, "'use client';", `${name} must be a client module for Next.js App Router`)
  }
})

test('the build imports nothing beyond react and the two sibling packages', () => {
  const allowed = new Set([
    'react',
    'react/jsx-runtime',
    '@miadi/orpheus-abcjs',
    '@miadi/orpheus-core',
  ])

  // Statement-level only: a specifier quoted inside a doc comment is prose
  // about the prototype, not a dependency of the build.
  const patterns = [
    /^\s*import\s+.*?\bfrom\s+["']([^"']+)["']/,
    /^\s*import\s+["']([^"']+)["']/,
    /^\s*export\s+.*?\bfrom\s+["']([^"']+)["']/,
    /\bimport\(\s*["']([^"']+)["']\s*\)/,
    /\brequire\(\s*["']([^"']+)["']\s*\)/,
  ]

  const specifiers = new Set()
  for (const name of jsFiles) {
    for (const line of readFileSync(join(dist, name), 'utf8').split('\n')) {
      if (/^\s*(\*|\/\/)/.test(line)) continue
      for (const pattern of patterns) {
        const match = pattern.exec(line)
        if (match && !match[1].startsWith('.')) specifiers.add(match[1])
      }
    }
  }

  assert.ok(specifiers.size > 0, 'the scan found imports at all')
  for (const specifier of specifiers) {
    assert.ok(
      allowed.has(specifier),
      `${specifier} must not be imported — no next/*, no radix, no icon or toast library`,
    )
  }
  assert.deepEqual([...specifiers].sort(), [
    '@miadi/orpheus-abcjs',
    '@miadi/orpheus-core',
    'react',
    'react/jsx-runtime',
  ])
})

test('this package ships no CSS', () => {
  const styles = distFiles.filter((name) => /\.(css|scss|sass|less)$/.test(name))
  assert.deepEqual(styles, [], 'the host app owns every pixel')
  assert.equal(manifest.style, undefined)
  assert.equal(manifest.exports['./styles.css'], undefined)
})

test('the transport is named exactly as the layer below names it', () => {
  // The failure this guards against is a real one: a reviewer moving between
  // `@miadi/orpheus-abcjs` and this package wrote `duration`, `glyphs`, `current`
  // and `abcjsSource`, and four of four typechecks failed — because this layer
  // had quietly renamed things on the way up.
  const player = readFileSync(
    require.resolve('@miadi/orpheus-abcjs/package.json').replace(/package\.json$/, 'dist/player.d.ts'),
    'utf8',
  )
  const block = player.slice(
    player.indexOf('export interface Ava8Player {'),
    player.indexOf('\n}', player.indexOf('export interface Ava8Player {')),
  )
  const below = new Set([...block.matchAll(/^ {4}(?:readonly )?(\w+)[(?:]/gm)].map((m) => m[1]))

  const result = readFileSync(join(dist, 'use-abc-player.d.ts'), 'utf8')
  const resultBlock = result.slice(
    result.indexOf('export interface UseAbcPlayerResult {'),
    result.indexOf('\n}', result.indexOf('export interface UseAbcPlayerResult {')),
  )
  const above = [...resultBlock.matchAll(/^ {4}(\w+)[(?:]/gm)].map((m) => m[1])

  for (const shared of ['play', 'stop', 'pause', 'resume', 'seek', 'setVolume']) {
    assert.ok(below.has(shared), `Ava8Player.${shared} is the name being mirrored`)
    assert.ok(above.includes(shared), `UseAbcPlayerResult must call it ${shared} too`)
  }
  for (const shared of ['isPlaying', 'durationSeconds', 'currentMs', 'volume']) {
    assert.ok(below.has(shared), `Ava8Player.${shared} is the name being mirrored`)
    assert.ok(above.includes(shared), `UseAbcPlayerResult must call it ${shared} too`)
  }

  assert.equal(above.includes('duration'), false, 'renamed in 0.2.0; the abcjs layer never said it')
  assert.equal(above.includes('current'), false)
  assert.equal(above.includes('abcjsSource'), false)
})

test('the manifest carries what npm shows on a package page', () => {
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/, 'a released version, not a literal this test must chase')
  assert.equal(manifest.type, 'module')
  assert.equal(manifest.sideEffects, false, 'a bundler may drop what a host does not import')
  assert.equal(manifest.homepage, 'https://www.npmjs.com/package/@miadi/orpheus-react')
  assert.equal(manifest.bugs.url, 'https://github.com/jgwill/Miadi/issues')
  assert.ok(manifest.engines.node, 'the node floor is stated, not guessed at install time')

  // The repository is private, so it 404s anonymously — that is still the true
  // source of record and must not be swapped for an invented public one.
  assert.equal(manifest.repository.url, 'git+https://github.com/jgwill/Miadi.git')
  assert.equal(manifest.repository.directory, 'packages/orpheus-react')

  // ESM only: one condition, no `require`, no `main` pointing at CJS.
  assert.deepEqual(Object.keys(manifest.exports['.']), ['types', 'import'])
  assert.equal(manifest.exports['.'].require, undefined)
})

test('README.md is publishable and its links survive leaving the repository', () => {
  // Cloudflare's WAF matches this string in the plaintext README npm sends in
  // the publish body and answers with a bare 403. It has happened.
  assert.equal(
    readme.includes('etc/passwd'),
    false,
    'this string blocks `npm publish` with a bare 403',
  )

  // Relative links are resolved against registry.npmjs.com, where they 404.
  const relative = [...readme.matchAll(/\]\((\.[^)]*)\)/g)].map((match) => match[1])
  assert.deepEqual(relative, [], 'every link must be absolute — npmjs.com is not this repo')

  for (const sibling of ['orpheus-core', 'orpheus-abcjs']) {
    assert.ok(
      readme.includes(`https://www.npmjs.com/package/@miadi/${sibling}`),
      `${sibling} is linked where a reader can actually follow it`,
    )
  }

  assert.match(readme, /\*\*ESM only\.\*\*/, 'the module system is stated, not discovered')
  assert.match(readme, /npm i @miadi\/orpheus-react/)
  assert.match(readme, /^## 0\.2\.0$/m, 'the release notes name the breaking change')
  assert.match(readme, /`duration` → `durationSeconds`/)
})

test('react is a peer dependency, never a dependency', () => {
  assert.deepEqual(Object.keys(manifest.dependencies).sort(), [
    '@miadi/orpheus-abcjs',
    '@miadi/orpheus-core',
  ])
  assert.deepEqual(Object.keys(manifest.peerDependencies).sort(), ['react', 'react-dom'])
  assert.equal(manifest.peerDependencies.react, '>=18')
  assert.equal(manifest.peerDependencies['react-dom'], '>=18')
  assert.equal(manifest.dependencies.react, undefined)

  // And no import of react-dom anywhere in the built library: rendering is the
  // host's job, this package only supplies components and hooks.
  for (const name of jsFiles) {
    const body = readFileSync(join(dist, name), 'utf8')
    assert.equal(body.includes("from 'react-dom'"), false, `${name} imports react-dom`)
    assert.equal(body.includes('from "react-dom"'), false, `${name} imports react-dom`)
  }
})
