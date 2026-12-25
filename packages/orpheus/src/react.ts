/**
 * `@miadi/orpheus/react` — the React layer, behind its own subpath.
 *
 * React is a **peer** dependency of `@miadi/orpheus-react` and is declared optional
 * here, so a node-only consumer of `@miadi/orpheus` never installs it. Reaching
 * this module is the moment a consumer opts in to React; the root export never
 * pulls it in.
 */

export * from '@miadi/orpheus-react'
