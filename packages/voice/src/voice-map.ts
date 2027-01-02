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
    mia: "en",
    miette: "en",
    orpheus: "en",
    // Steering voices. Distinct from the assembly personas on purpose: a
    // listener must be able to tell triage from conversation without reading
    // metadata. See jgwill/Miadi#556 and the STC ceremony (#549).
    mino: "en",
    atlas: "en",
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
    mia: "en-US-EmmaNeural",
    // Miette, the narrative sprite — bright and warm, unmistakable beside
    // mia (Emma) and ava (Ava). She spoke through ava until she had this seat.
    miette: "en-US-JennyNeural",
    // Orpheus, the companion for music (jgwill/miadi-orchestration-kit claude/orpheus-companion).
    orpheus: "en-US-BrianNeural",
    // Canadian English for the steering seat — the ground this ceremony stands
    // on, and unmistakable against the eight voices above.
    mino: "en-CA-LiamNeural",
    atlas: "en-US-ChristopherNeural",
  },
  // The voice of a persona in a language that is not its own. Without one, the language's default voice speaks: a voice
  // reads only its own language well (Guillaume heard Orpheus's French read by an English voice, January 1, 2027).
  persona_to_other_voice: {
    orpheus: { fr: "fr-CA-AntoineNeural" },
  },
  // Spoken on the host first, and by the voice above when the host cannot. Mia keeps the voice
  // she has been heard with since 2026-10-10 (jgwill/Miadi#1410).
  persona_to_local_voice: {
    mia: { en: "en_US-amy-medium", fr: "fr_FR-siwis-medium" },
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
 *   voice   = persona_to_voice[persona] when lang is the persona's own,
 *             else persona_to_other_voice[persona][lang] | default_voices[lang]
 * This mirrors the Python resolution so the Node producer and the engine agree.
 * The voice is the one asked of Edge-TTS. The engine speaks another when the persona names a
 * local voice or Edge-TTS is refused, and says which in its entry (`metadata.voice`).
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
    (VOICE_MAP.persona_to_lang[persona] === lang
      ? VOICE_MAP.persona_to_voice[persona]
      : VOICE_MAP.persona_to_other_voice[persona]?.[lang]) ?? VOICE_MAP.default_voices[lang];
  return { lang, persona, voice };
}
