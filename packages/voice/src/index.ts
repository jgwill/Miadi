// @miadi/voice — the reusable voice layer for the Assembly-Voice absorption.
export * from "./types";
export { ASSEMBLY_PERSONAS, PERSONA_IDS, getPersona } from "./personas";
export { VOICE_MAP, resolveVoice, isKnownPersona } from "./voice-map";
export {
  resolveOrigin,
  originTarget,
  sanitizeOriginToken,
  // The write-side gate. Readers use `resolveOrigin`; anything that appends to
  // the ledger uses these.
  requireOrigin,
  checkOriginInput,
  OriginDeclarationError,
  ORIGIN_CONTRACT,
  ORIGIN_CONTRACT_HELP,
} from "./origin";
export {
  probeOriginTarget,
  OriginUnverifiedError,
  type OriginProbeResult,
  type CommandRunner,
  type BindingRecord,
  type BindingReader,
} from "./origin-verify";
export type {
  VoiceOrigin,
  VoiceOriginInput,
  VoiceOriginTarget,
  VoiceOriginTmux,
  VoiceOriginHerdr,
  VoiceOriginNone,
  VoiceOriginReach,
} from "./origin";
export { posNum } from "./env";
export {
  type AudioStore,
  type AudioFetch,
  type PutResult,
  LocalAudioStore,
  BlobAudioStore,
  getAudioStore,
  assertSafeKey,
  contentTypeFor,
} from "./audio-store";
export {
  type VoiceLedger,
  type Manifest,
  KvVoiceLedger,
  getLedger,
} from "./ledger";
export {
  produce,
  sanitizePwd,
  MAX_TEXT_LENGTH,
  ttsBudgetMs,
  MAX_FIELD_LENGTH,
  type ProduceOptions,
  type ProduceDeps,
} from "./producer";
export {
  produceDialogue,
  runDialogue,
  DialogueInputError,
  DialoguePartialError,
  type ProduceDialogueOptions,
  type ProduceDialogueDeps,
  type DialogueResult,
  type ProduceOne,
  type RunDialogueDeps,
} from "./dialogue";
export {
  checkDialogueTurns,
  dialogueCast,
  dialogueText,
  joinArgs,
  DIALOGUE_PERSONA,
  MAX_DIALOGUE_TURNS,
  DEFAULT_TURN_GAP_MS,
  type DialogueTurn,
} from "./dialogue-plan";
export {
  AssemblyVoiceAdapter,
  getAssemblyVoiceAdapter,
  AUDIO_REVIEW_REQUESTED,
  ASSEMBLY_VOICE_READY,
  type ChannelAdapter,
  type AudioReviewRequest,
  type DeliveryManifest,
  type DeliveryReference,
  type AssemblyVoiceAdapterDeps,
} from "./adapter";
