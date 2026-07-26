/**
 * `@miadi/ava8/react` — the React layer, behind its own subpath.
 *
 * React is a **peer** dependency of `@miadi/ava8-react` and is declared optional
 * here, so a node-only consumer of `@miadi/ava8` never installs it. Reaching
 * this module is the moment a consumer opts in to React; the root export never
 * pulls it in.
 */

export * from '@miadi/ava8-react'
