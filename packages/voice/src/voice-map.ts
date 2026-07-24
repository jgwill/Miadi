// Ported verbatim from source-specs/resources/config/voice-map.json
// (data unchanged; typed as VoiceMap). persona→lang, persona→voice, defaults.
import type { VoiceLang, VoiceMap } from "./types";

export const VOICE_MAP: VoiceMap = {
  persona_to_lang: {
    aureon: "fr",
    salix: "fr",
    nyro: "en",
    jamai: "en",
    synth: "en",
    jerry: "en",
    ava: "en",
    tushell: "en",
  },
  persona_to_voice: {
    aureon: "fr-FR-DeniseNeural",
    salix: "fr-FR-HenriNeural",
    nyro: "en-US-AriaNeural",
    jamai: "en-US-AndrewNeural",
    synth: "en-US-GuyNeural",
    jerry: "en-US-GuyNeural",
    ava: "en-US-AvaNeural",
    tushell: "en-GB-RyanNeural",
  },
  default_voices: {
    fr: "fr-FR-DeniseNeural",
    en: "en-US-AriaNeural",
  },
  default_persona_by_lang: {
    fr: "aureon",
    en: "nyro",
  },
};

/** A persona the producer/engine actually accepts (has a voice mapping). Used
 *  by routes to reject an unknown persona at the 400 boundary rather than
 *  silently falling back to the language default. */
export function isKnownPersona(persona: string): boolean {
  return Object.prototype.hasOwnProperty.call(VOICE_MAP.persona_to_lang, persona);
}

/**
 * Resolve (lang, persona, voice) the same way tts-generate.py does:
 *   lang    = explicit lang | persona's default lang | "fr"
 *   persona = explicit-and-known persona | default_persona_by_lang[lang]
 *   voice   = persona_to_voice[persona] | default_voices[lang]
 * This mirrors the Python resolution so the Node producer and the engine agree.
 * An unknown persona is normalized to the language default so the returned
 * persona always has a real voice — the ledgered record then names the persona
 * that actually spoke, not one the engine silently discarded.
 */
export function resolveVoice(opts: {
  persona?: string;
  lang?: VoiceLang;
}): { lang: VoiceLang; persona: string; voice: string } {
  const lang: VoiceLang =
    opts.lang ??
    (opts.persona ? VOICE_MAP.persona_to_lang[opts.persona] : undefined) ??
    "fr";
  const persona =
    opts.persona && isKnownPersona(opts.persona)
      ? opts.persona
      : VOICE_MAP.default_persona_by_lang[lang];
  const voice =
    VOICE_MAP.persona_to_voice[persona] ?? VOICE_MAP.default_voices[lang];
  return { lang, persona, voice };
}
