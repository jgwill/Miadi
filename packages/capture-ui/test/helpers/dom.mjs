/**
 * A jsdom window published onto `globalThis`, before React ever loads.
 *
 * Import this FIRST in a test file. ESM evaluates a module's imports depth-first
 * in source order, so `import './helpers/dom.mjs'` above
 * `import 'react-dom/client'` guarantees the DOM exists by the time react-dom
 * initialises.
 *
 * `node --test` runs each test file in its own process, so these globals never
 * leak between files. (Same bench as `packages/orpheus-react/test/helpers/dom.mjs`.)
 */

import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  pretendToBeVisual: true,
  url: 'http://localhost/',
})

export const win = dom.window

/** Node 24 defines `navigator` as a getter-only global, so plain assignment fails. */
function put(key, value) {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
}

put('window', win)
put('document', win.document)
put('navigator', win.navigator)

for (const key of [
  'HTMLElement',
  'HTMLButtonElement',
  'HTMLDivElement',
  'HTMLSelectElement',
  'HTMLOptionElement',
  'HTMLInputElement',
  'HTMLUListElement',
  'HTMLLIElement',
  'SVGElement',
  'Element',
  'Node',
  'Event',
  'MouseEvent',
  'CustomEvent',
  'DOMParser',
  'XMLSerializer',
  'MutationObserver',
  'NodeFilter',
  'getComputedStyle',
  'requestAnimationFrame',
  'cancelAnimationFrame',
]) {
  if (win[key] !== undefined) put(key, win[key])
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true
