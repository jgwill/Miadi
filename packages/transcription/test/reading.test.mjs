import assert from "node:assert/strict"
import { test } from "node:test"

import { adviseCorrections, SEMANTIC_CORRECTIONS } from "../dist/corrections.js"
import { classifyFormat } from "../dist/format.js"
import { readCompositionTexts, readTranscriptionEntry } from "../dist/reading.js"

test("the advisory warns and never rewrites", async () => {
  const heard = "on peut ajouter un utilisateur à TallyScale et Niro va regarder ça"
  const corrections = adviseCorrections(heard, { lang: "fr" })

  assert.ok(corrections.length >= 2)
  const suggestions = corrections.map((c) => c.suggestion)
  assert.ok(suggestions.includes("Tailscale"))
  assert.ok(suggestions.includes("Nyro"))

  // The module must expose no way to apply what it flags.
  const module = await import("../dist/corrections.js")
  assert.ok(!("applyCorrections" in module))
  // And the input is untouched.
  assert.equal(heard, "on peut ajouter un utilisateur à TallyScale et Niro va regarder ça")
})

test("the advisory reports the offset so a reader can go look", () => {
  const text = "il faut mettre à jour la version Thermux avant de continuer"
  const [correction] = adviseCorrections(text)
  assert.equal(correction.suggestion, "Termux")
  assert.equal(text.slice(correction.at, correction.at + correction.term.length), "Thermux")
})

test("whole-word matching does not flag a substring", () => {
  // "Niro" inside a longer word is not the workspace name.
  assert.deepEqual(adviseCorrections("Nirovanaland is not a place"), [])
})

test("every table entry carries its provenance and a note", () => {
  for (const entry of SEMANTIC_CORRECTIONS) {
    assert.ok(entry.note.length > 0, entry.intended)
    assert.ok(["corpus", "spec"].includes(entry.source), entry.intended)
    assert.ok(entry.confidence > 0 && entry.confidence <= 1)
    assert.ok(entry.heard.length > 0)
  }
})

test("nothing flagged means nothing noticed, not an error", () => {
  assert.deepEqual(adviseCorrections("une phrase parfaitement ordinaire"), [])
  assert.deepEqual(adviseCorrections(""), [])
  assert.deepEqual(adviseCorrections(undefined), [])
})

test("a declared format is authoritative over inference", () => {
  const spoken = "je vais faire ceci puis cela ".repeat(40)
  const inferred = classifyFormat(spoken)
  const declared = classifyFormat(spoken, { declaredFormat: "dialogue" })

  assert.equal(declared.format, "dialogue")
  assert.equal(declared.confidence, 1)
  assert.equal(declared.declared, "dialogue")
  assert.notEqual(declared.format, inferred.format)
})

test("an unrecognized declared format degrades without erroring", () => {
  const assessment = classifyFormat("some words ".repeat(50), { declaredFormat: "chanson-de-marche" })
  assert.equal(assessment.declared, "chanson-de-marche")
  assert.ok(assessment.format.length > 0)
})

test("an entry with no content reads as empty and routes to none", () => {
  const reading = readTranscriptionEntry({ filename: "README.md", lang: "en", label: "EpisodeIndex", content: "" })
  assert.equal(reading.format.format, "empty")
  assert.deepEqual(reading.segments, [])
  assert.equal(reading.route.approach, "none")
  assert.equal(reading.mutated, false)
})

test("a request routes direct, a long monologue routes layered", () => {
  const request = readTranscriptionEntry({
    label: "RequestToJerryFromWilliam",
    lang: "fr",
    content: `J'aimerais ça que tu me partages ton shortcut. Peux-tu me l'envoyer aujourd'hui. ${"Je te demande de regarder ce point précis avec attention. ".repeat(12)}`,
  })
  assert.equal(request.route.approach, "direct")
  assert.equal(request.route.suggestedStrategy, "standard")

  const monologue = readTranscriptionEntry({
    label: "",
    lang: "fr",
    content: "Je marche et je réfléchis à cette question sans trancher pour le moment. ".repeat(60),
  })
  assert.equal(monologue.route.approach, "layered")
  assert.equal(monologue.route.suggestedStrategy, "iterative-refinement")
})

test("two named participants route to multi-voice", () => {
  const reading = readTranscriptionEntry({
    label: "JerryWilliam2",
    lang: "fr",
    content: "On discute ensemble de la suite du projet et de ce qui vient après. ".repeat(20),
  })
  assert.equal(reading.route.approach, "multi-voice")
  assert.equal(reading.route.suggestedStrategy, "adversarial-consensus")
})

test("a carried advisory is the author's and is not re-inferred", () => {
  const carried = [{ term: "X", suggestion: "Y", lang: "fr", confidence: 0.9 }]
  const reading = readTranscriptionEntry({
    label: "",
    lang: "fr",
    content: "il faut mettre à jour la version Thermux ".repeat(20),
    corrections: carried,
  })
  assert.equal(reading.correctionsFromEntry, true)
  assert.deepEqual(reading.corrections, carried)
  // Thermux is in the table, but the carried advisory wins.
  assert.ok(!reading.corrections.some((c) => c.suggestion === "Termux"))
})

test("readCompositionTexts tolerates a manifest with no texts collection", () => {
  assert.deepEqual(readCompositionTexts(undefined), [])
  assert.deepEqual(readCompositionTexts({}), [])
  assert.deepEqual(readCompositionTexts({ texts: "not an array" }), [])
  assert.deepEqual(readCompositionTexts({ texts: [null, 3, "x"] }), [])
})

test("reading a real corpus-shaped entry never mutates it", () => {
  const entry = {
    filename: "transcription_20260715212715_FR.txt",
    lang: "fr",
    label: "JerryMessageAudio2PlusWilliam01",
    source: "260715154139.m4a",
    content: "Puis j'aimerais ça que tu me partages ton short cut. ".repeat(30),
    addedAt: "2026-07-15T21:27:15.000Z",
  }
  const snapshot = JSON.stringify(entry)
  const reading = readTranscriptionEntry(entry)

  assert.equal(JSON.stringify(entry), snapshot, "the entry must be untouched")
  assert.equal(reading.mutated, false)
  assert.equal(reading.label, "JerryMessageAudio2PlusWilliam01")
  assert.equal(reading.source, "260715154139.m4a")
})
