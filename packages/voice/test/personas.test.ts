// Persona identities. The consistency test is the regression guard for the
// salix gap: every persona the engine can voice (VOICE_MAP.persona_to_voice)
// MUST have a display identity in ASSEMBLY_PERSONAS, or the portal renders a
// nameless fallback card for it.
// Run: cd packages/voice && npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import { ASSEMBLY_PERSONAS, PERSONA_IDS, getPersona } from "../src/personas";
import { VOICE_MAP } from "../src/voice-map";

test("every producible persona has a display identity (salix-gap regression)", () => {
  for (const id of Object.keys(VOICE_MAP.persona_to_voice)) {
    const p = ASSEMBLY_PERSONAS[id];
    assert.ok(p, `persona "${id}" is voiceable but has no ASSEMBLY_PERSONAS identity`);
    assert.equal(p.id, id);
    assert.ok(p.name && p.symbol && p.role, `persona "${id}" missing name/symbol/role`);
  }
});

test("salix resolves to its own identity, not the fallback", () => {
  const salix = getPersona("salix");
  assert.ok(salix);
  assert.equal(salix?.name, "Salix");
  assert.equal(salix?.symbol, "🌿");
});

test("PERSONA_IDS and getPersona stay in sync with the map", () => {
  assert.deepEqual(PERSONA_IDS, Object.keys(ASSEMBLY_PERSONAS));
  assert.equal(getPersona("nyro")?.name, "Nyro");
  assert.equal(getPersona("ghost"), undefined);
});
