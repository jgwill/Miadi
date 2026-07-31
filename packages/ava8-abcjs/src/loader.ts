import { AbcjsLoadError } from './errors.js'
import { getDocument, getWindow } from './env.js'
import type { AbcjsModule } from './types.js'
import { defaultAbcjsCdnUrl } from './version.js'

export type AbcjsStrategy = 'module' | 'global' | 'cdn' | 'inject'

/**
 * The four ways abcjs can arrive.
 *
 * The prototype had two of these, hard-coded in two different components:
 * `music-notation.tsx` did `import("abcjs")` (now `'module'`, the default) and
 * `abc-notation-renderer.tsx` injected a jsdelivr `<Script>` (now `'cdn'`).
 * `'global'` and `'inject'` are what make the reconciliation testable and
 * SSR-safe.
 */
export type AbcjsSource =
  | { strategy: 'module' }
  | { strategy: 'global' }
  | { strategy: 'cdn'; url?: string }
  | { strategy: 'inject'; abcjs: unknown }

let defaultSource: AbcjsSource = { strategy: 'module' }

/** Change what a `loadAbcjs()` with no argument means, process-wide. */
export function setDefaultAbcjsSource(source: AbcjsSource): void {
  defaultSource = source
}

/** The source `loadAbcjs()` uses when called with no argument. */
export function getDefaultAbcjsSource(): AbcjsSource {
  return defaultSource
}

const settled = new Map<string, AbcjsModule>()
const pending = new Map<string, Promise<AbcjsModule>>()

const injectedKeys = new WeakMap<object, string>()
let injectedCounter = 0

function sourceKey(source: AbcjsSource): string {
  switch (source.strategy) {
    case 'cdn':
      return `cdn:${source.url ?? defaultAbcjsCdnUrl}`
    case 'inject': {
      const target = source.abcjs
      if (typeof target !== 'object' && typeof target !== 'function') return 'inject:non-object'
      const existing = injectedKeys.get(target as object)
      if (existing) return existing
      injectedCounter += 1
      const key = `inject:${injectedCounter}`
      injectedKeys.set(target as object, key)
      return key
    }
    default:
      return source.strategy
  }
}

function isAbcjsModule(value: unknown): value is AbcjsModule {
  if (typeof value !== 'object' && typeof value !== 'function') return false
  if (value === null) return false
  return typeof (value as { renderAbc?: unknown }).renderAbc === 'function'
}

function asAbcjsModule(value: unknown, strategy: AbcjsStrategy, detail: string): AbcjsModule {
  if (isAbcjsModule(value)) return value
  throw new AbcjsLoadError(strategy, `${detail} — no callable \`renderAbc\` was found.`)
}

async function loadFromModule(): Promise<AbcjsModule> {
  let namespace: unknown
  try {
    namespace = await import('abcjs')
  } catch (err) {
    throw new AbcjsLoadError('module', 'import("abcjs") failed.', { cause: err })
  }
  // abcjs is CommonJS: the ESM namespace carries the real module under `default`.
  const candidate = (namespace as { default?: unknown })?.default ?? namespace
  return asAbcjsModule(candidate, 'module', 'import("abcjs") resolved to an unusable value')
}

function loadFromGlobal(): AbcjsModule {
  const win = getWindow()
  if (!win) {
    throw new AbcjsLoadError('global', 'There is no `window` in this runtime.')
  }
  const found = (win as unknown as { ABCJS?: unknown }).ABCJS
  return asAbcjsModule(found, 'global', '`window.ABCJS` is not an abcjs build')
}

async function loadFromCdn(url: string): Promise<AbcjsModule> {
  const doc = getDocument()
  const win = getWindow()
  if (!doc || !win) {
    throw new AbcjsLoadError('cdn', 'Injecting a <script> needs a `document`; this runtime has none.')
  }

  const already = (win as unknown as { ABCJS?: unknown }).ABCJS
  if (isAbcjsModule(already)) return already

  await new Promise<void>((resolve, reject) => {
    const script = doc.createElement('script')
    const cleanup = (): void => {
      script.removeEventListener('load', onLoad)
      script.removeEventListener('error', onError)
    }
    const onLoad = (): void => {
      cleanup()
      resolve()
    }
    const onError = (): void => {
      cleanup()
      reject(new AbcjsLoadError('cdn', `Failed to load abcjs from ${url}.`))
    }
    script.addEventListener('load', onLoad)
    script.addEventListener('error', onError)
    script.src = url
    script.async = true
    const host = doc.head ?? doc.body ?? doc.documentElement
    host.appendChild(script)
  })

  const loaded = (win as unknown as { ABCJS?: unknown }).ABCJS
  return asAbcjsModule(loaded, 'cdn', `${url} loaded but left no usable \`window.ABCJS\``)
}

function load(source: AbcjsSource): Promise<AbcjsModule> {
  switch (source.strategy) {
    case 'module':
      return loadFromModule()
    case 'global':
      return Promise.resolve().then(loadFromGlobal)
    case 'cdn':
      return loadFromCdn(source.url ?? defaultAbcjsCdnUrl)
    case 'inject':
      return Promise.resolve().then(() =>
        asAbcjsModule(source.abcjs, 'inject', 'The injected value is not an abcjs build'),
      )
  }
}

/**
 * Resolve abcjs once per source.
 *
 * Concurrent calls share one in-flight promise, so two components mounting in
 * the same tick inject one `<script>`, not two. A *rejected* load is evicted
 * from the cache as it rejects — a failed CDN fetch must not poison the process,
 * a later call retries from scratch.
 */
export function loadAbcjs(source: AbcjsSource = defaultSource): Promise<AbcjsModule> {
  const key = sourceKey(source)

  const done = settled.get(key)
  if (done) return Promise.resolve(done)

  const inFlight = pending.get(key)
  if (inFlight) return inFlight

  const promise = load(source).then(
    (module) => {
      settled.set(key, module)
      pending.delete(key)
      return module
    },
    (err: unknown) => {
      pending.delete(key)
      throw err
    },
  )

  pending.set(key, promise)
  return promise
}

/**
 * Forget every resolved and in-flight module.
 *
 * Additive to the absorption contract: test files need a clean loader between
 * cases, and a browser consumer swapping a CDN URL at runtime needs the same.
 */
export function resetAbcjsCache(): void {
  settled.clear()
  pending.clear()
}

/** Every abcjs already resolved — what `stopAllAudio()` can reach synchronously. */
export function loadedAbcjsModules(): AbcjsModule[] {
  return [...settled.values()]
}
