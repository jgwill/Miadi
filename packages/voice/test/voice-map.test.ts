// Voice resolution — mirrors tts-generate.py's resolution order, and covers
// Copilot #4: an unknown persona must normalize to the language default so the
// ledgered persona names the voice that actually spoke.
// Run: cd packages/voice && npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { resolveVoice, isKnownPersona, VOICE_MAP } from "../src/voice-map";

test("resolveVoice resolves known personas to their voice + lang", () => {
  assert.deepEqual(resolveVoice({ persona: "nyro" }), {
    lang: "en",
    persona: "nyro",
    voice: "en-US-AriaNeural",
  });
  assert.deepEqual(resolveVoice({ persona: "aureon" }), {
    lang: "fr",
    persona: "aureon",
    voice: "fr-FR-DeniseNeural",
  });
  assert.deepEqual(resolveVoice({ persona: "salix" }), {
    lang: "fr",
    persona: "salix",
    voice: "fr-FR-HenriNeural",
  });
});

test("resolveVoice falls back to language defaults", () => {
  assert.deepEqual(resolveVoice({}), {
    lang: "fr",
    persona: "aureon",
    voice: "fr-FR-DeniseNeural",
  });
  assert.deepEqual(resolveVoice({ lang: "en" }), {
    lang: "en",
    persona: "nyro",
    voice: "en-US-AriaNeural",
  });
});

test("resolveVoice normalizes an unknown persona to the lang default (Copilot #4)", () => {
  // Unknown persona, no lang → default fr/aureon, never a persona with no voice.
  assert.deepEqual(resolveVoice({ persona: "ghost" }), {
    lang: "fr",
    persona: "aureon",
    voice: "fr-FR-DeniseNeural",
  });
  // Unknown persona but explicit lang → that lang's default persona/voice.
  assert.deepEqual(resolveVoice({ persona: "ghost", lang: "en" }), {
    lang: "en",
    persona: "nyro",
    voice: "en-US-AriaNeural",
  });
  // The returned persona always has a real voice mapping.
  const { persona } = resolveVoice({ persona: "ghost" });
  assert.ok(isKnownPersona(persona));
});

test("the Python engine speaks every persona of the voice map with the same voice", () => {
  const script = readFileSync(join(process.cwd(), "scripts/tts-generate.py"), "utf8");
  for (const [persona, voice] of Object.entries(VOICE_MAP.persona_to_voice)) {
    assert.ok(script.includes(`"${persona}": "${VOICE_MAP.persona_to_lang[persona]}"`), `${persona} has no language there`);
    assert.ok(script.includes(`"${persona}": "${voice}"`), `${persona} has another voice there`);
  }
});

test("a persona speaks another language with a voice of that language", () => {
  assert.equal(resolveVoice({ persona: "orpheus", lang: "fr" }).voice, "fr-CA-AntoineNeural");
  assert.equal(resolveVoice({ persona: "orpheus", lang: "en" }).voice, "en-US-BrianNeural");
  assert.equal(resolveVoice({ persona: "miette", lang: "fr" }).voice, "fr-FR-DeniseNeural");
  for (const persona of Object.keys(VOICE_MAP.persona_to_lang))
    for (const lang of ["fr", "en"] as const) assert.ok(resolveVoice({ persona, lang }).voice.startsWith(`${lang}-`), `${persona} in ${lang}`);
  const script = readFileSync(join(process.cwd(), "scripts/tts-generate.py"), "utf8");
  for (const [persona, voices] of Object.entries(VOICE_MAP.persona_to_other_voice)) {
    const own = Object.entries(voices).map(([lang, voice]) => `"${lang}": "${voice}"`).join(", ");
    assert.ok(script.includes(`"${persona}": {${own}}`), `${persona} has another voice there`);
  }
});

test("the Python engine names the same local voices", () => {
  const script = readFileSync(join(process.cwd(), "scripts/tts-generate.py"), "utf8");
  for (const [persona, voices] of Object.entries(VOICE_MAP.persona_to_local_voice)) {
    const own = Object.entries(voices).map(([lang, voice]) => `"${lang}": "${voice}"`).join(", ");
    assert.ok(script.includes(`"${persona}": {${own}}`), `${persona} has other local voices there`);
  }
});

test("isKnownPersona reflects the voice map", () => {
  assert.equal(isKnownPersona("nyro"), true);
  assert.equal(isKnownPersona("salix"), true);
  assert.equal(isKnownPersona("ghost"), false);
});
