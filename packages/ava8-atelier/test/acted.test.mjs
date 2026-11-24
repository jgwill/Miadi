import assert from "node:assert/strict"
import { test } from "node:test"

import {
  parseActedScript,
  refuseUnactedTags,
  voiceConsent,
  CHATTERBOX_TURBO_TAGS,
  ScriptRefused,
  TagRefused,
  ConsentRefused,
} from "../dist/acted.js"
import * as root from "../dist/index.js"

// --------------------------------------------------------------------------
// I1, reading: a tag is kept as a direction and never as a word
// --------------------------------------------------------------------------

test("a tagged script splits into what the engine gets and what a transcript shows", () => {
  const script = parseActedScript("[chuckle] Oh, you caught me. [sigh]")
  assert.equal(script.engineText, "[chuckle] Oh, you caught me. [sigh]")
  assert.equal(script.cleanText, "Oh, you caught me.")
  assert.deepEqual(script.tags, ["chuckle", "sigh"])
  assert.equal(script.raw, "[chuckle] Oh, you caught me. [sigh]")
})

test("a tag is normalised the way the engine normalises it", () => {
  // emotion_render/script.py: " ".join(tag.lower().split())
  const script = parseActedScript("[ Clear   Throat ] Right.")
  assert.deepEqual(script.tags, ["clear throat"])
  assert.equal(script.engineText, "[clear throat] Right.")
})

test("a tag used twice is two tags, in order", () => {
  const script = parseActedScript("[laugh] no [sigh] really [laugh]")
  assert.deepEqual(script.tags, ["laugh", "sigh", "laugh"])
})

test("a script with no tag is a script, with an empty tag list", () => {
  const script = parseActedScript("  Bon,   on continue.  ")
  assert.deepEqual(script.tags, [])
  assert.equal(script.cleanText, "Bon, on continue.")
})

// --------------------------------------------------------------------------
// I1, refusing: the three ways a direction reaches a listener as a word
// --------------------------------------------------------------------------

test("an empty script is refused", () => {
  assert.throws(() => parseActedScript(""), ScriptRefused)
  assert.throws(() => parseActedScript("   \n "), ScriptRefused)
  assert.throws(() => parseActedScript(undefined), ScriptRefused)
})

test("an empty tag is refused", () => {
  assert.throws(() => parseActedScript("Hello [] there"), /empty tag/)
  assert.throws(() => parseActedScript("Hello [   ] there"), /empty tag/)
})

test("a bracket that is not part of a whole tag is refused, because it would be read aloud", () => {
  for (const raw of ["Hello [sigh", "Hello sigh]", "[[laugh] hi", "[laugh]] hi"]) {
    assert.throws(() => parseActedScript(raw), ScriptRefused, raw)
  }
})

// --------------------------------------------------------------------------
// I1, the engine's vocabulary: no default, and an empty set means none
// --------------------------------------------------------------------------

test("a tag the engine acts out passes, and one it does not is named", () => {
  const ok = parseActedScript("[sigh] Hello.")
  assert.doesNotThrow(() => refuseUnactedTags(ok, CHATTERBOX_TURBO_TAGS, "turbo"))

  const bad = parseActedScript("Hello [whisper] and [sigh] and [whisper] and [shout]")
  assert.throws(
    () => refuseUnactedTags(bad, CHATTERBOX_TURBO_TAGS, "turbo"),
    (error) => {
      assert.ok(error instanceof TagRefused)
      assert.deepEqual(error.unknown, ["shout", "whisper"], "each unknown tag once, sorted")
      assert.match(error.message, /turbo does not act out \[shout\] \[whisper\]/)
      assert.match(error.message, /\[clear throat\]/, "the refusal lists what would be accepted")
      return true
    },
  )
})

test("an engine that takes no tags refuses every tagged script", () => {
  const tagged = parseActedScript("[sigh] Bon.")
  assert.throws(() => refuseUnactedTags(tagged, [], "multilingual"), /takes no tags/)
  assert.doesNotThrow(() => refuseUnactedTags(parseActedScript("Bon."), [], "multilingual"))
})

test("the allowed set is a required argument", () => {
  // No default: which tags a model acts out is a dated fact about one model.
  assert.throws(() => refuseUnactedTags(parseActedScript("[sigh] x")), TypeError)
})

test("the dated Turbo list is the nine tags the engine listed", () => {
  assert.deepEqual([...CHATTERBOX_TURBO_TAGS].sort(), [
    "chuckle", "clear throat", "cough", "gasp", "groan", "laugh", "shush", "sigh", "sniff",
  ])
})

// --------------------------------------------------------------------------
// I2: no cloned voice without the consent of the person whose voice it is
// --------------------------------------------------------------------------

const ada = { person: "Ada", given: "2026-11-23", scope: "my own projects" }

test("a voice with its person's consent returns that consent", () => {
  assert.deepEqual(voiceConsent({ person: "Ada", consent: ada }), ada)
})

test("the template's null consent is refused", () => {
  assert.throws(() => voiceConsent({ person: "Ada", consent: null }), ConsentRefused)
  assert.throws(() => voiceConsent({ person: "Ada" }), ConsentRefused)
})

test("a consent missing who, when or for what is refused", () => {
  for (const key of ["person", "given", "scope"]) {
    const partial = { ...ada, [key]: "" }
    assert.throws(() => voiceConsent({ person: "Ada", consent: partial }), ConsentRefused, key)
  }
})

test("a consent given by someone else is refused", () => {
  assert.throws(
    () => voiceConsent({ person: "Ada", consent: { ...ada, person: "Grace" } }),
    /given by Grace, but the voice is Ada's/,
  )
})

test("an entry that names nobody is refused before its consent is read", () => {
  assert.throws(() => voiceConsent({ consent: ada }), /does not name whose voice/)
})

// --------------------------------------------------------------------------
// the package surface
// --------------------------------------------------------------------------

test("the root export carries the acted-voice law", () => {
  for (const name of [
    "parseActedScript", "refuseUnactedTags", "voiceConsent", "CHATTERBOX_TURBO_TAGS",
    "ScriptRefused", "TagRefused", "ConsentRefused",
  ]) {
    assert.ok(name in root, `${name} is missing from the root export`)
  }
})
