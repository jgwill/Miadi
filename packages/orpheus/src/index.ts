/**
 * `@miadi/orpheus` — one import for all of Miadi's music packages.
 *
 * This entry re-exports `@miadi/orpheus-core` (the headless music model) and
 * `@miadi/orpheus-abcjs` (rendering, playback, ABC→MIDI). It stays browser-safe:
 * nothing here reaches for `node:*`, for React, or for a DOM global at module
 * scope, so `import('@miadi/orpheus')` in bare node loads without a jsdom.
 *
 * The two node-shaped layers live behind their own subpaths, which is what
 * keeps them out of a browser bundle:
 *
 * - `@miadi/orpheus/react`  — the React components and hooks
 * - `@miadi/orpheus/server` — `createAva8Server`, `MelodyStore` and its three implementations
 *
 * The `orpheus` CLI is the same code with a command line in front of it.
 *
 * ## Why the two reading layers arrive as namespaces
 *
 * `@miadi/orpheus-atelier` and `@miadi/orpheus-measure` are re-exported here the same
 * way everything else is — from the root entry, browser-safe, no subpath — but
 * as `atelier` and `measure` rather than flattened into the top level. Not a
 * second convention: a collision.
 *
 * `@miadi/orpheus-core` and `@miadi/orpheus-atelier` both export `GM_DRUMS`,
 * `DRUM_CHANNEL`, `BandsOverlap` and `WindowTooNarrow`, and they **disagree** —
 * core's `DRUM_CHANNEL` is 10, the number a musician writes in ABC, and the
 * atelier's is 9, the nibble a parser reads off the wire. Two `export *`
 * clauses carrying the same name make that name ambiguous, and an ambiguous
 * star export is *silently* unreachable at runtime. Whichever of the two a
 * consumer got would be a coin toss between a working drum filter and one that
 * excludes the wrong channel — which is the exact defect the atelier's own
 * docstring says was found by porting rather than by any test.
 *
 * So the two disagreeing vocabularies keep their surnames:
 *
 * ```js
 * import { atelier, measure, getGlyph } from '@miadi/orpheus'
 *
 * const verdict = measure.verify(bytes, { mode: 'ddorian' }, atelier.parseMode)
 * console.log(measure.formatVerdict(verdict))
 * ```
 *
 * Both are zero-dependency and DOM-free, so this costs the root entry nothing
 * it was protecting: no `node:*`, no React, no jsdom joins the graph.
 */

export * from '@miadi/orpheus-core'
export * from '@miadi/orpheus-abcjs'

export * as atelier from '@miadi/orpheus-atelier'
export * as measure from '@miadi/orpheus-measure'
