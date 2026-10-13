// The published types, checked the way a TypeScript consumer meets them: strict, through the
// package's own exports.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const tsc = fileURLToPath(new URL('../../../node_modules/.bin/tsc', import.meta.url))
const file = fileURLToPath(new URL('./types/quantise-interface.ts', import.meta.url))

test('quantiseNotes takes notes typed by an interface, as segmentNotes returns them', () => {
  let output = ''
  try {
    execFileSync(tsc, ['--noEmit', '--strict', '--module', 'NodeNext', '--moduleResolution', 'NodeNext', '--target', 'es2022', '--skipLibCheck', file], { encoding: 'utf8', stdio: 'pipe' })
  } catch (error) {
    output = `${error.stdout ?? ''}${error.stderr ?? ''}`
  }
  assert.equal(output, '')
})
