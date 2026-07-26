import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import * as ava8React from '../dist/index.js'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const dist = join(root, 'dist')
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

const distFiles = readdirSync(dist)
const jsFiles = distFiles.filter((name) => name.endsWith('.js'))

test('the frozen contract surface is exactly what this package exports at runtime', () => {
  assert.deepEqual(Object.keys(ava8React).sort(), [
    'AbcPlayer',
    'AbcScore',
    'Ava8Provider',
    'useAbcPlayer',
    'useAbcScore',
    'useAva8',
    'useGlyphs',
  ])

  for (const name of Object.keys(ava8React)) {
    assert.equal(typeof ava8React[name], 'function', `${name} is callable`)
  }
})

test('the emitted types declare the contracted signatures', () => {
  const declaration = (file) => readFileSync(join(dist, file), 'utf8')

  assert.match(
    declaration('use-abc-score.d.ts'),
    /export declare function useAbcScore\(ref: RefObject<HTMLElement \| null>, abc: string, opts\?: RenderOptions\): UseAbcScoreResult;/,
  )
  assert.match(
    declaration('use-abc-player.d.ts'),
    /export declare function useAbcPlayer\(abc: string, opts\?: PlayerOptions\): UseAbcPlayerResult;/,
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
    '@miadi/ava8-abcjs',
    '@miadi/ava8-core',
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
    '@miadi/ava8-abcjs',
    '@miadi/ava8-core',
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

test('react is a peer dependency, never a dependency', () => {
  assert.deepEqual(Object.keys(manifest.dependencies).sort(), [
    '@miadi/ava8-abcjs',
    '@miadi/ava8-core',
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
