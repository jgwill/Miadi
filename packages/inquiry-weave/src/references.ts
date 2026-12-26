/**
 * `@miadi/inquiry-weave/references` — the address layer alone: parse, scan and
 * fold `miadi-chronicle:`, `miadi-ceremony:`, `miadi-circle:`,
 * `miadi-foundation:`, the artefact, capability, tmux, person and `rise://` references. Pure — no fs, no fetch, no React — so a
 * browser bundle or another platform's renderer can take it without the
 * episode door, the wheel client or the CLI (jgwill/Miadi#713).
 */

export * from "./chronicle-dsl.js"
export * from "./foundation-dsl.js"
export * from "./artefact-dsl.js"
export * from "./capability-dsl.js"
export * from "./feature-dsl.js"
export * from "./universe-dsl.js"
export * from "./tmux-dsl.js"
export * from "./person-dsl.js"
export * from "./rise-dsl.js"
export * from "./text-references.js"
export * from "./markdown-directives.js"
