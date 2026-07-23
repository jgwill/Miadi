// Voice resolution — mirrors tts-generate.py's resolution order, and covers
// Copilot #4: an unknown persona must normalize to the language default so the
// ledgered persona names the voice that actually spoke.
// Run: cd packages/voice && npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import { resolveVoice, isKnownPersona } from "../src/voice-map";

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

test("isKnownPersona reflects the voice map", () => {
  assert.equal(isKnownPersona("nyro"), true);
  assert.equal(isKnownPersona("salix"), true);
  assert.equal(isKnownPersona("ghost"), false);
});
