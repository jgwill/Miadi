export * from "./types"
export * from "./socket"
export * from "./client"
export * from "./herdr"
export * from "./annotate"
// steer-gate: explicit exports — trustSteerGateProbes/acceptGateOverrides are
// deliberately NOT on the package surface (W10a: the test seam must be a
// direct-module import, never a consumer API).
export {
  STEER_BOUNDARY,
  resolveNavigatorDir,
  readNavigatorPosture,
  evaluateSteerGate,
  requireSteerGate,
  // The narrow, named exception to the line above: an authenticated human's
  // presence answering the gate (William's ruling 2026-08-02). The raw
  // brander stays unexported.
  humanConsentSteerGate,
} from "./steer-gate"
export type {
  SteerPostureMode,
  SteerPosture,
  SteerGateOverrides,
  SteerGateInputs,
  SteerGateDecision,
} from "./steer-gate"
export type {
  EpisodeLaneTopology,
  TideLaneCheckpoint,
  TideResumeLink,
  TideAudioManifestLink,
  TidePendingApproval,
  ObserverControllerPosture,
  EpisodeLaneRole,
  EpisodeLaneVerificationState,
  EpisodeLane,
} from "@miadi/tide-contract"
