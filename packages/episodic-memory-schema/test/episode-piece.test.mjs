import { test } from "node:test"
import assert from "node:assert/strict"

import { mediaDigest, pieceOfFilm, piecesOfMedia, readEpisodePieces } from "../dist/index.js"

const A = "a".repeat(64)
const B = "b".repeat(64)
const C = "c".repeat(64)

// The shape of episode 583's record: v3 rendered and never stored, v4 stored and in force.
const film = {
  schema: "miadi.film.v1",
  name: "une-session-prend-sa-place",
  title: "Une session prend sa place",
  episode: 583,
  language: "fr",
  by: "a-session-name",
  in_force: { version: "v4" },
  inputs: [{ path: "cues/cues.json", source: "~someone/private/cues.json" }],
  versions: [
    { version: "v3", at: "2026-12-15T05:59:20-05:00", by: "a-session-name", render: "exports/v3.mp4", seconds: 202 },
    { version: "v4", at: "2026-12-15T08:33:56-05:00", by: "a-session-name", media: `miadi-media:${A}`, seconds: 202, watched_by: "Guillaume, who said it is great" },
  ],
}

test("a film's record gives its versions, the one in force first, and a version not stored has no address", () => {
  const piece = pieceOfFilm(film)
  assert.equal(piece.kind, "film")
  assert.equal(piece.title, "Une session prend sa place")
  assert.equal(piece.language, "fr")
  assert.deepEqual(piece.versions.map((v) => [v.version, v.inForce, v.address ?? null]), [["v4", true, `miadi-media:${A}`], ["v3", false, null]])
  assert.equal(piece.versions[0].watchedBy, "Guillaume", "the name, not what the person said")
})

test("a film keeps its short name when it has one of its own", () => {
  assert.equal(pieceOfFilm({ ...film, short: "une-session" }).shortName, "une-session")
  assert.equal(pieceOfFilm(film).shortName, undefined)
  assert.equal(pieceOfFilm({ ...film, short: film.name }).shortName, undefined)
})

test("a session's name, a source's path and a render's path never leave the record", () => {
  const said = JSON.stringify(pieceOfFilm(film))
  for (const word of ["a-session-name", "~someone", "exports/", "great"]) assert.ok(!said.includes(word), word)
  assert.equal(pieceOfFilm(film).madeBy, undefined, "`by` is a session, not a maker")
  assert.equal(pieceOfFilm({ ...film, made_by: "Team A6" }).madeBy, "Team A6")
})

test("what is not a film record gives none, and a damaged version is left out alone", () => {
  for (const raw of [null, "x", [], {}, { ...film, schema: "other" }, { ...film, name: undefined }, { ...film, versions: "v1" }]) assert.equal(pieceOfFilm(raw), null)
  assert.deepEqual(pieceOfFilm({ ...film, versions: [null, { media: `miadi-media:${B}` }, ...film.versions] }).versions.map((v) => v.version), ["v4", "v3"])
})

test("the word media: used for a map or a sentence gives no piece", () => {
  assert.deepEqual(piecesOfMedia({ preferred_delivery: "episode.mp3", mp3_duration_seconds: 285.576 }), [], "episode 024")
  assert.deepEqual(piecesOfMedia({ filmed: ["media/one.mp4"], unfilmed: ["Hermeneutics"] }), [], "episode 044")
  assert.deepEqual(piecesOfMedia("none-yet"), [], "episode 027")
  assert.deepEqual(piecesOfMedia(undefined), [])
})

test("only an entry that says music is music", () => {
  const kinds = piecesOfMedia([
    { address: `miadi-media:${A}`, mime: "audio/mpeg", title: "A chapter, read" },
    { address: `miadi-media://${B}`, mime: "audio/mpeg", title: "A piece", kind: "music" },
    { address: `miadi-media:${C}`, mime: "video/mp4" },
    { address: `miadi-media:${"d".repeat(64)}`, mime: "image/png", kind: "a guess" },
    { address: `miadi-media:${"e".repeat(64)}`, mime: "text/plain", title: "Notes" },
    { address: "https://example.org/x.mp3", mime: "audio/mpeg", kind: "music" },
    "not an entry",
  ]).map((p) => [p.kind, p.title])
  assert.deepEqual(kinds, [["sound", "A chapter, read"], ["music", "A piece"], ["film", `miadi-media:${"c".repeat(12)}`], ["picture", `miadi-media:${"d".repeat(12)}`]])
})

test("a piece of music says only what its record says", () => {
  const [bare] = piecesOfMedia([{ address: `miadi-media:${A}`, mime: "audio/mpeg", kind: "music" }])
  assert.deepEqual({ instruments: bare.instruments, startsFrom: bare.startsFrom }, { instruments: [], startsFrom: [] })
  for (const key of ["madeBy", "boundary", "key", "tempo", "language"]) assert.ok(!(key in bare), key)

  const [piece] = piecesOfMedia([{
    address: `miadi-media:${A}`, mime: "audio/mpeg", kind: "music", name: "low-strings", title: "Low strings", made_by: "Ana", seconds: 130,
    instruments: ["voice", " low strings ", 7, ""], key: "D minor", tempo: 88, boundary: "Ask Ben before you use it",
    starts_from: [{ title: "A first piece", by: "Ben", address: `miadi-media:${B}` }, {}, "x"],
  }])
  assert.deepEqual(piece.instruments, ["voice", "low strings"])
  assert.deepEqual(piece.startsFrom, [{ address: `miadi-media:${B}`, title: "A first piece", by: "Ben" }])
  assert.deepEqual([piece.key, piece.tempo, piece.boundary, piece.versions[0].seconds], ["D minor", 88, "Ask Ben before you use it", 130])
})

test("two entries of one name are one piece, the last one in force", () => {
  const [piece, ...rest] = piecesOfMedia([
    { name: "air", title: "Air", address: `miadi-media:${A}`, mime: "audio/mpeg", kind: "music", version: "v1" },
    { name: "air", title: "Air, again", address: `miadi-media:${B}`, mime: "audio/mpeg", kind: "music", version: "v2" },
  ])
  assert.equal(rest.length, 0)
  assert.equal(piece.title, "Air, again")
  assert.deepEqual(piece.versions.map((v) => [v.version, v.inForce]), [["v2", true], ["v1", false]])
})

test("a file that a film's record holds is not listed twice", () => {
  const pieces = readEpisodePieces({ films: [film, "broken"], media: [{ address: `miadi-media:${A}`, mime: "video/mp4" }, { address: `miadi-media:${B}`, mime: "video/mp4", title: "Another" }] })
  assert.deepEqual(pieces.map((p) => p.title), ["Une session prend sa place", "Another"])
  assert.deepEqual(readEpisodePieces({}), [])
})

test("an address is read in both spellings and nothing else is one", () => {
  assert.equal(mediaDigest(` miadi-media:${A} `), A)
  assert.equal(mediaDigest(`miadi-media://${A}`), A)
  for (const value of [`miadi-media:${"a".repeat(63)}`, "miadi-media:x", `https://example.org/${A}`, 3, null]) assert.equal(mediaDigest(value), null)
})
