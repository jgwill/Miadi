/**
 * An Android phone in Termux takes the stage as the movement sender — the
 * succession of the deprecated iOS MotionSender.
 *
 * Specification of record: `rispecs/movement-conductor/termux-motion.spec.md` in
 * miadisabelle/gmtermux.
 *
 * @packageDocumentation
 */

export { castRoles, sensorNames } from "./discover.js"
export type { SensorCasting, CastingOverrides } from "./discover.js"
export { createObjectAssembler } from "./object-stream.js"
export type { ObjectAssembler } from "./object-stream.js"
export {
  TermuxSensorSource,
  listSensors,
  defaultRunner,
  STANDARD_GRAVITY,
} from "./source.js"
export type { TermuxSensorSourceOptions, BridgeRunner } from "./source.js"
export { parseArgs, run, USAGE } from "./cli.js"
export type { CliOptions } from "./cli.js"
