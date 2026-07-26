/**
 * `@miadi/ava8` — one import for the whole Ava8 symphony.
 *
 * This entry re-exports `@miadi/ava8-core` (the headless music model) and
 * `@miadi/ava8-abcjs` (rendering, playback, ABC→MIDI). It stays browser-safe:
 * nothing here reaches for `node:*`, for React, or for a DOM global at module
 * scope, so `import('@miadi/ava8')` in bare node loads without a jsdom.
 *
 * The two node-shaped layers live behind their own subpaths, which is what
 * keeps them out of a browser bundle:
 *
 * - `@miadi/ava8/react`  — the React components and hooks
 * - `@miadi/ava8/server` — `createAva8Server`, `MelodyStore` and its three implementations
 *
 * The `ava8` CLI is the same code with a command line in front of it.
 */

export * from '@miadi/ava8-core'
export * from '@miadi/ava8-abcjs'
