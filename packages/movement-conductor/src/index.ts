/**
 * Movement conducted into musical expression — one source, many listeners.
 *
 * Specification of record: `rispecs/movement-conductor/movement-conductor.spec.md` in
 * miadisabelle/gmtermux. The practice it carries forward is Miadi Chronicle
 * Episode 083: body-worn device → `/wek/inputs` → Wekinator, 5–60 Hz, nine
 * channels — with the score kept as a take beside the audio takes.
 *
 * @example
 * ```ts
 * import { Conductor, WekinatorSink, ScoreRecorder, LiveTap } from "@miadi/movement-conductor"
 *
 * const conductor = new Conductor({
 *   source,                                       // any MovementSource
 *   sinks: [
 *     new WekinatorSink({ host: "gaia", port: 6448 }),
 *     new ScoreRecorder({ filepath: "260815203000.jsonl" }),
 *     new LiveTap((frame) => meters.update(frame.values)),
 *   ],
 *   fps: 10,
 * })
 * await conductor.start()
 * // ... the body moves ...
 * await conductor.stop()                          // score + summary finalized
 * ```
 *
 * Reading a score back is a separate import — `@miadi/movement-conductor/analysis`,
 * the adapter onto `@miadi/ava8-measure/movement`. It is kept off this entry
 * point on purpose: conducting a body does not need the measure set loaded.
 *
 * @packageDocumentation
 */

export {
  WEK_INPUTS_ADDRESS,
  WEKINATOR_INPUT_PORT,
  CHANNEL_COUNT,
  zeroFrame,
  frameFrom,
} from "./frame.js"
export type { MovementFrame, FrameBacking } from "./frame.js"
export type { MovementSource } from "./source.js"
export { WekinatorSink, LiveTap } from "./sink.js"
export type { MovementSink, WekinatorSinkOptions } from "./sink.js"
export { SummaryAccumulator } from "./summary.js"
export type { ScoreSummary, ChannelStats, SummaryEntry, SummaryMeta } from "./summary.js"
export { ScoreRecorder, summaryPathFor } from "./score.js"
export type { ScoreRecorderOptions } from "./score.js"
export { ScoreReplaySource } from "./replay.js"
export type { ScoreReplayOptions } from "./replay.js"
export { OscListenerSource } from "./osc-source.js"
export type { OscListenerSourceOptions } from "./osc-source.js"
export { Conductor } from "./conductor.js"
export type { ConductorOptions } from "./conductor.js"
export { MovementCaptureDriver } from "./driver.js"
export type { MovementCaptureDriverOptions } from "./driver.js"
export {
  WEK_OUTPUTS_ADDRESS,
  WEKINATOR_OUTPUT_PORT,
  HeldValueGate,
  WekinatorOutputListener,
  LiveInterpreter,
} from "./interpret.js"
export type {
  ModelOutput,
  WekinatorOutputListenerOptions,
  Interpretation,
  LiveInterpreterOptions,
} from "./interpret.js"
export { MovementStudio, movementTakeTlid } from "./studio.js"
export type {
  ListedTake,
  MovementStudioOptions,
  PerformOptions,
  ReplayOptions,
  StudioDetail,
  StudioState,
  StudioStatus,
  StudioTake,
} from "./studio.js"
// The take-naming rule, re-exported so a score can be named without knowing
// which package owns the words.
export { tlidOf, takeFilename } from "@miadi/capture"
