/**
 * Movement interpreted into musical action while the body moves.
 *
 * Specification of record: jgwill/miadi-orchestration-kit
 * `rispecs/orpheus-episode-companion/04-live-movement-interpretation.spec.md`.
 * Grounded in jgwill/Miadi `foundations/live-movement-interpretation/` and
 * `foundations/movement-capture-and-networked-musical-expression/`.
 *
 * @packageDocumentation
 */

export type { FrameLike, Example, GestureExample, Tier, Reading, Provider } from "./types.js"
export { KnnClassifier, KnnRegressor } from "./knn.js"
export type { KnnOptions, KnnRegressorOptions } from "./knn.js"
export { DtwRecognizer, dtwDistance } from "./dtw.js"
export type { DtwRecognizerOptions } from "./dtw.js"
export { FrameWindow } from "./window.js"
export { MappingEngine } from "./mapping.js"
export type { ActionKind, OutputRule, LabelRule, Rule, Mapping, MusicalAction } from "./mapping.js"
export { LiveInterpretation, DEFAULT_BUDGET_MS } from "./interpreter.js"
export type { LiveInterpretationOptions, WindowedTier, TierStats } from "./interpreter.js"
export { OutputsProvider } from "./outputs.js"
export type { OutputsProviderOptions } from "./outputs.js"
