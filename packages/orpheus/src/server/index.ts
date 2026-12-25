/**
 * `@miadi/orpheus/server` — the standalone symphony server and its storage layer.
 *
 * Node-only, behind its own subpath so a browser bundle of `@miadi/orpheus` never
 * pulls `node:http` or `node:fs` in. Nothing here is required to use the
 * library: it exists so that a tune can be saved and heard without cloning a
 * Next.js app first.
 */

export { Ava8ServerError, InvalidMelodyError, MissingUpstashError } from './errors.js'

export type { Melody, MelodyStore, MelodyStoreKind, UpstashClientLike, UpstashStoreOptions } from './store.js'
export { memoryStore, fileStore, upstashStore, normalizeMelody, melodyFileName } from './store.js'

export { glyphSeedMelodies, seedIfEmpty } from './seed.js'

export { playerPage } from './page.js'

export type { Ava8Server, Ava8ServerOptions } from './server.js'
export { createAva8Server, resolveMelodyStore, defaultAva8Port, defaultAva8Host } from './server.js'
