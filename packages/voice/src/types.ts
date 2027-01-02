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
 * How a voice came to belong to an episode. The six-member vocabulary and the
 * order the resolvers are consulted in are owned by
 * `rispecs/voice-episode-binding/voice-episode-binding.spec.md`
 * (§ Discovery resolution order); this type only carries it.
 */
export type EpisodeResolutionMethod =
  | "explicit-ref"
  | "voice-record-binding"
  | "session-origin"
  | "cwd"
  | "wheel-search"
  | "unresolved";

/**
 * The episode this voice belongs to — the binding record ruled by
 * `voice-episode-binding.spec.md` § The Binding Record. A top-level field on
 * `VoiceMessage`, not an entry in `metadata`, following ep302's ruling
 * verbatim: `metadata` is a caller-influenced bag, and the
 * `{ voice, ...opts.metadata }` spread lets caller metadata override stamped
 * fields. A binding that decides where a voice lives must not be overridable
 * by its own publisher.
 *
 * Wire field snake_case, block interior camelCase, `schemaVersion` a numeric
 * literal — conventions inherited from `origin`, not invented here.
 */
export interface EpisodeBinding {
  schemaVersion: 1;
  /** Chronicle folder name — `YYYY-MM-DD-episode-NNN-slug`. The true key.
   *  Never the number: five numbers collide in the live corpus. */
  episode: string;
  /** `chronicle:<episode>`. Stamped by the server, never caller-supplied. */
  nodeId: string;
  /** How this voice came to belong here. Never omitted. */
  method: EpisodeResolutionMethod;
  /** What was actually matched, in words a human can check. Never omitted. */
  reason: string;
  /** Who decided. Server's verdict, not the publisher's claim. */
  attested: "declared" | "resolved" | "created";
  /** When the binding was made. Distinct from the record's `timestamp`. */
  boundAt: string;
  /** Segment stem when the voice belongs to a part of the episode rather than
   *  the whole: `chapter-01`, `part-2a`, `interlude-01`. Grammar owned by
   *  `segment-grammar.ts`; this field only carries it. */
  segment?: string;
}

/**
 * The binding `produce()` stamps for a caller-declared episode, or the
 * explicit `null` when no episode was named — `episode_binding: null` is
 * written, not omitted (spec § The Binding Record: absence and "this voice
 * belongs to no episode" are different facts, and the negative is recorded).
 *
 * Pure so the CJS test harness can exercise it without pulling producer.ts's
 * import.meta/TTS graph; producer.ts calls this, never restates it. Today the
 * only path in is a caller-named, route-validated folder (enforcement table
 * row 1: `method: explicit-ref`, `attested: declared`); the ranked resolvers
 * land with the enforcement ladder, in their own issue.
 */
export function episodeBindingFor(
  episode: string | null | undefined,
  boundAt: string = new Date().toISOString(),
): EpisodeBinding | null {
  const folder = episode?.trim();
  if (!folder) return null;
  return {
    schemaVersion: 1,
    episode: folder,
    nodeId: `chronicle:${folder}`,
    method: "explicit-ref",
    reason: `caller named episode "${folder}" at publish; folder shape validated by the route`,
    attested: "declared",
    boundAt,
  };
}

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
  /**
   * The episode this voice belongs to. Added 2026-08-13 (jgwill/Miadi#604).
   * Permitted by voice-message.schema.json's own additionalProperties:true;
   * documented in the schema file so it does not become invisible. Written as
   * an explicit `null` when unbound; absent only on records that predate the
   * field — `metadata.episode` (41 live records) stays the backfill-read.
   */
  episode_binding?: EpisodeBinding | null;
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
  /** The voice of a persona in a language that is not its own. */
  persona_to_other_voice: Record<string, Partial<Record<VoiceLang, string>>>;
  /** Personas spoken on the host first, by the local voice they name for a language. */
  persona_to_local_voice: Record<string, Partial<Record<VoiceLang, string>>>;
  default_voices: Record<VoiceLang, string>;
  default_persona_by_lang: Record<VoiceLang, string>;
}
