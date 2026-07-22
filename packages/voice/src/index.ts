// @miadi/voice — the reusable voice layer for the Assembly-Voice absorption.
// P0 surface: types, personas, voice-map. Producer/ledger/adapter land in
// P1/P5 once the audio storage backend (Blob/R2) is resolved.
export * from "./types";
export { ASSEMBLY_PERSONAS, PERSONA_IDS, getPersona } from "./personas";
export { VOICE_MAP, resolveVoice } from "./voice-map";
