import assert from "node:assert/strict"
import { test } from "node:test"

import { segmentTranscription } from "../dist/segment.js"

/**
 * A real excerpt: one unbroken line of French speech with an English aside,
 * exactly as Whisper returns it and as the corpus stores it. Taken from
 * ep135-routing-ep128-ep090-ep092-with-jerry.
 */
const REAL_BLOB =
  " Puis j'aimerais ça que tu me partages ton short cut. Moi j'avais fait des recherches, on peut ajouter un utilisateur à TallyScale et j'avais ajouté Mia. Si tu regardes dans les courriels électroniques probablement que c'est là. Sinon je regarderai quand je pourrais ajouter quelqu'un. Je pense que ça crée comme un lien. Ce lien-là je te le mettrai dans une une simple note, je vais essayer de faire ça même si je travaille cet après-midi. Bonne journée. Aho! Aho! That's interesting. parfait alors je suis en train de m'enregistrer une petite capsule qui va faire le suivi de ça qui est l'épisode 90 d'avoir un réseautage adéquat et puis oui je vais partager mon shortcut il faut que je m'en fasse deux au fond il y en a un quand je suis connecté ici localement et quand je suis surconnecté sur mon wifi réseau. Alors, à suivre, je vais regarder des tokens pour plus tard."

test("empty content yields no segments rather than an error", () => {
  for (const empty of [undefined, null, "", "    "]) {
    assert.deepEqual(segmentTranscription(empty), [])
  }
})

test("segments reconstruct the source exactly — nothing added, nothing dropped", () => {
  const segments = segmentTranscription(REAL_BLOB)
  assert.ok(segments.length > 0)
  assert.equal(segments.map((segment) => segment.text).join(""), REAL_BLOB)
})

test("offsets index the original string", () => {
  const segments = segmentTranscription(REAL_BLOB)
  for (const segment of segments) {
    assert.equal(REAL_BLOB.slice(segment.charStart, segment.charEnd), segment.text)
  }
  assert.equal(segments[0].charStart, 0)
  assert.equal(segments.at(-1).charEnd, REAL_BLOB.length)
})

test("segments are contiguous and ordered", () => {
  const segments = segmentTranscription(REAL_BLOB)
  for (let index = 1; index < segments.length; index += 1) {
    assert.equal(segments[index].charStart, segments[index - 1].charEnd)
    assert.equal(segments[index].index, index)
  }
})

test("a single-line 20k blob still divides into addressable units", () => {
  // The corpus reality: one line, no paragraphs. Segmentation must not depend
  // on newlines existing.
  const long = Array.from(
    { length: 60 },
    (_, i) => `Alors je continue avec le point numéro ${i} et je développe cette idée un peu plus longuement ici.`,
  ).join(" ")
  assert.equal(long.split("\n").length, 1)

  const segments = segmentTranscription(long)
  assert.ok(segments.length > 3, `expected several segments, got ${segments.length}`)
  assert.equal(segments.map((segment) => segment.text).join(""), long)
})

test("discourse markers open segments and are recorded as the seam's evidence", () => {
  const segments = segmentTranscription(REAL_BLOB)
  const withMarkers = segments.filter((segment) => segment.markers.length > 0)
  assert.ok(withMarkers.length > 0, "expected at least one marker-opened segment")
})

test("decimals and abbreviations do not split a sentence", () => {
  const text =
    "Le fichier est encodé en AAC à 44.1 kHz dans un conteneur m4a etc. et il reste lisible partout. C'est un point important pour la suite du travail que nous faisons ensemble ici."
  const segments = segmentTranscription(text, { minWords: 1 })
  assert.equal(segments.map((segment) => segment.text).join(""), text)
  assert.ok(
    segments.every((segment) => !segment.text.trim().startsWith("1 kHz")),
    "44.1 must not be split",
  )
})

test("an asking segment is detected as a request move", () => {
  const segments = segmentTranscription(REAL_BLOB)
  assert.ok(
    segments.some((segment) => segment.move === "ask"),
    `expected an 'ask' move, got ${segments.map((s) => s.move).join(", ")}`,
  )
})

test("every segment carries a gist short enough to print", () => {
  for (const segment of segmentTranscription(REAL_BLOB)) {
    assert.ok(segment.gist.length <= 91, segment.gist)
    assert.ok(segment.gist.length > 0)
  }
})

test("word and sentence counts are populated", () => {
  for (const segment of segmentTranscription(REAL_BLOB)) {
    assert.ok(segment.wordCount > 0)
    assert.ok(segment.sentenceCount > 0)
    assert.ok(segment.moveConfidence > 0 && segment.moveConfidence <= 1)
  }
})
