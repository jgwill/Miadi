import type { VoiceOrigin } from "./origin";

// Canonical shapes from source-specs/specs/data-api-contracts.md
// and resources/schemas/*.json. These are the contract types for the
// Assembly-Voice-into-Miadi absorption; do not drift from the schemas.

/** Message source classification (open-ended; the source app uses these values). */
export type VoiceSource =
  | "manual"
  | "agent"
  | "assemblynetwork"
  | "assemblylook"
  | "tts"
  | (string & {});

/** Supported languages for Edge-TTS voice mapping. */
export type VoiceLang = "fr" | "en";

/**
 * A single voice-ledger record.
 *
 * Required for source-compatible TTS messages: id, timestamp, text, lang,
 * persona, audio_file, listened. `audio_file` may be null for non-TTS
 * (append-only) integration messages. In the Miadi absorption `audio_file`
 * carries a Blob/R2 key or URL rather than a local `audio/…` path.
 */
export interface VoiceMessage {
  id: string;
  timestamp: string;
  text: string;
  lang: VoiceLang;
  persona: string;
  audio_file?: string | null;
  pwd?: string | null;
  listened: boolean;
  source?: VoiceSource;
  project_path?: string;
  /**
   * The return address: who published this and where they can be answered.
   * Added 2026-07-29. A top-level field rather than a metadata passenger because
   * voice-message.schema.json declares "additionalProperties": true and nothing
   * in this repo enforces the schema — checked, not assumed.
   */
  origin?: VoiceOrigin;
  metadata?: Record<string, unknown>;
}

export interface PersonaPersonality {
  style?: string;
  focus?: string;
  approach?: string;
  [k: string]: unknown;
}

export interface PersonaVoiceCharacteristics {
  tone?: string;
  tempo?: string;
  language?: string;
  [k: string]: unknown;
}

/** An Assembly persona identity. Shape from resources/schemas/persona.schema.json. */
export interface Persona {
  id: string;
  name: string;
  symbol: string;
  role: string;
  description: string;
  personality?: PersonaPersonality;
  specialties?: string[];
  voiceCharacteristics?: PersonaVoiceCharacteristics;
  [k: string]: unknown;
}

/** persona-id → Persona map, as returned by GET /api/voice/agents. */
export type PersonaMap = Record<string, Persona>;

/** Voice-map config: persona/lang → Edge-TTS voice resolution. */
export interface VoiceMap {
  persona_to_lang: Record<string, VoiceLang>;
  persona_to_voice: Record<string, string>;
  default_voices: Record<VoiceLang, string>;
  default_persona_by_lang: Record<VoiceLang, string>;
}
