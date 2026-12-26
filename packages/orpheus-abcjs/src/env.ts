/**
 * Every `window` / `document` reach in this package goes through here.
 *
 * Importing `@miadi/orpheus-abcjs` in bare node must not throw, so nothing below
 * touches a DOM global at module scope — each access is a guarded property read
 * on `globalThis`, evaluated when a function is called.
 */

import { MissingDomError } from './errors.js'
import { measureTextIn } from './text-size.js'

interface GlobalLike {
  window?: (Window & typeof globalThis) | undefined
  document?: Document | undefined
  [key: string]: unknown
}

const globals = globalThis as unknown as GlobalLike

/** The DOM window, or `null` in bare node. Never throws. */
export function getWindow(): (Window & typeof globalThis) | null {
  const win = globals.window
  return win ?? null
}

/** The DOM document, or `null` in bare node. Never throws. */
export function getDocument(): Document | null {
  const doc = globals.document
  return doc ?? null
}

/** A `window`-shaped object: a real browser window, or a JSDOM one. */
export interface DomView {
  document: Document
  [key: string]: unknown
}

/**
 * abcjs reads the bare globals `document` / `window` rather than an element's
 * `ownerDocument`, so a node-side render has to publish a view onto `globalThis`
 * for the duration of the call. The previous descriptors are restored in a
 * `finally`, in reverse order, even when `fn` throws.
 */
const DOM_GLOBAL_KEYS = [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'SVGElement',
  'Element',
  'Node',
  'DOMParser',
  'XMLSerializer',
  'MutationObserver',
  'getComputedStyle',
  'requestAnimationFrame',
  'cancelAnimationFrame',
] as const

export function withDomGlobals<T>(view: DomView, fn: () => T): T {
  const target = globalThis as unknown as Record<string, unknown>
  const restore: Array<[string, PropertyDescriptor | undefined]> = []

  for (const key of DOM_GLOBAL_KEYS) {
    const value = key === 'window' ? view : (view as Record<string, unknown>)[key]
    if (value === undefined) continue
    const previous = Object.getOwnPropertyDescriptor(target, key)
    if (previous && previous.value === value) continue
    try {
      Object.defineProperty(target, key, { value, configurable: true, writable: true })
      restore.push([key, previous])
    } catch {
      // A non-configurable host global (node pins `navigator`) stays as it is.
    }
  }

  try {
    return fn()
  } finally {
    for (let i = restore.length - 1; i >= 0; i -= 1) {
      const entry = restore[i]
      if (!entry) continue
      const [key, previous] = entry
      try {
        if (previous) Object.defineProperty(target, key, previous)
        else delete target[key]
      } catch {
        // Same reason as above.
      }
    }
  }
}

interface JsdomConstructor {
  new (html?: string): { window: DomView }
}

let cachedJsdomView: DomView | null = null

/**
 * Build a JSDOM window on demand.
 *
 * The specifier is held in a variable so bundlers targeting a browser never
 * follow it, and so `jsdom` stays an *optional* dependency: a browser consumer
 * of this package never installs it, and only the node paths that genuinely
 * need a DOM ever ask for it.
 */
export async function createJsdomView(cause?: unknown): Promise<DomView> {
  if (cachedJsdomView) return cachedJsdomView
  const specifier = 'jsdom'
  let loaded: { JSDOM?: JsdomConstructor }
  try {
    loaded = (await import(specifier)) as { JSDOM?: JsdomConstructor }
  } catch (err) {
    // Installed and unable to load is another fault than not installed. jsdom
    // names the versions of node it works on, and an older node cannot load it.
    if ((err as { code?: unknown } | null)?.code !== 'ERR_MODULE_NOT_FOUND') {
      const node = (globals['process'] as { version?: string } | undefined)?.version
      throw new MissingDomError(
        `This call needs a DOM, and the installed \`jsdom\` does not load on this version of node${node ? ` (${node})` : ''}: ` +
          `${err instanceof Error ? err.message : String(err)}`,
        { cause: err },
      )
    }
    throw new MissingDomError(
      'This call needs a DOM. Run it in a browser, pass your own `document`, or install the optional `jsdom` dependency.',
      { cause: cause ?? err },
    )
  }
  const JSDOM = loaded.JSDOM
  if (typeof JSDOM !== 'function') {
    throw new MissingDomError('The installed `jsdom` does not export `JSDOM`.', { cause })
  }
  const view = new JSDOM('<!doctype html><html><body></body></html>').window
  measureTextIn(view)
  cachedJsdomView = view
  return view
}

function needsDom(err: unknown): boolean {
  return err instanceof ReferenceError && /\b(document|window|navigator)\b/.test(err.message)
}

/**
 * Run a DOM-dependent abcjs call.
 *
 * In a browser (or once globals are already published) `fn` runs directly. In
 * bare node it is attempted first — an injected fake needs no DOM at all, and
 * paying for a JSDOM there would be waste — and only a `ReferenceError` naming a
 * DOM global triggers the JSDOM retry. If `jsdom` is absent, `MissingDomError`
 * carries the original failure as its `cause`.
 */
export async function runWithDom<T>(fn: () => T): Promise<T> {
  if (getDocument()) return fn()
  try {
    return fn()
  } catch (err) {
    if (!needsDom(err)) throw err
    const view = await createJsdomView(err)
    return withDomGlobals(view, fn)
  }
}

/** The view owning an element, when it has one — how a detached jsdom node finds its window. */
export function ownerView(el: { ownerDocument?: Document | null }): DomView | null {
  const view = el.ownerDocument?.defaultView
  return (view as unknown as DomView | null | undefined) ?? null
}
