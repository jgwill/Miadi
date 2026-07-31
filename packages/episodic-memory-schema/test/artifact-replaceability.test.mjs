/**
 * The melody case, which is the one that found this.
 *
 * A composed `.abc` is not `captured` (no device, no instant) and not `derived`
 * (made from no other artifact). The rule the platform had adopted — a set is
 * unrepeatable exactly when it transitively contains a `captured` leaf — walks a
 * melody folder, counts zero captured leaves, and reports it safe to regenerate.
 * The `.abc` is the only thing in it that cannot be remade.
 */
import { test } from "node:test"
import assert from "node:assert/strict"

import { ARTIFACT_REPLACEABILITY, artifactReplaceability } from "../dist/index.js"

test("ARTIFACT_REPLACEABILITY is three states and unknown is one of them", () => {
  assert.deepEqual([...ARTIFACT_REPLACEABILITY], ["irreplaceable", "regenerable", "unknown"])
  assert.ok(Object.isFrozen(ARTIFACT_REPLACEABILITY))
})

// Every leaf below carries its `kind`, which 0.7.0 requires: it is the clause
// that stops an ArtifactSet satisfying this signature structurally.
test("a captured take is irreplaceable, with or without a source", () => {
  assert.equal(artifactReplaceability({ kind: "audio", origin: "captured" }), "irreplaceable")
  assert.equal(
    artifactReplaceability({
      kind: "audio",
      origin: "captured",
      sourceArtifact: "artifact:audio:x.m4a",
    }),
    "irreplaceable",
  )
})

test("a derived render is regenerable", () => {
  assert.equal(artifactReplaceability({ kind: "midi", origin: "derived" }), "regenerable")
  assert.equal(
    artifactReplaceability({
      kind: "midi",
      origin: "derived",
      sourceArtifact: "artifact:text:song.abc",
    }),
    "regenerable",
  )
})

test("an authored file composed HERE is irreplaceable; one brought in is not", () => {
  // The melody. Nothing made it; delete it and the song is gone.
  assert.equal(artifactReplaceability({ kind: "text", origin: "authored" }), "irreplaceable")
  // A deep-search markdown pulled from a source still held can be pulled again.
  assert.equal(
    artifactReplaceability({
      kind: "text",
      origin: "authored",
      sourceArtifact: "artifact:text:upstream.md",
    }),
    "regenerable",
  )
})

test("absent origin is unknown — never regenerable, never irreplaceable", () => {
  for (const ref of [{}, { origin: undefined }, { sourceArtifact: "artifact:text:a.md" }]) {
    assert.equal(
      artifactReplaceability(ref),
      "unknown",
      "an artifact with no recorded origin must report provenance-incomplete",
    )
  }
})

test("an unrecognised origin does not fall through to a safe-sounding answer", () => {
  // The typo case. If this returned "regenerable" a bad string would authorise
  // deletion, which is the failure the origin axis exists to prevent.
  assert.equal(artifactReplaceability({ origin: "capture" }), "unknown")
  assert.equal(artifactReplaceability({ origin: "CAPTURED" }), "unknown")
})

test("the melody folder: the old captured-only rule gets it exactly wrong", () => {
  // What was actually produced on 2026-07-31 in .mino/songs/.
  const melodySet = [
    { kind: "text", relativePath: "what-cannot-be-remade.abc", origin: "authored" },
    {
      kind: "midi",
      relativePath: "what-cannot-be-remade.mid",
      origin: "derived",
      sourceArtifact: "abc",
    },
    {
      kind: "audio",
      relativePath: "what-cannot-be-remade.mp3",
      origin: "derived",
      sourceArtifact: "mid",
    },
    {
      kind: "image",
      relativePath: "what-cannot-be-remade001.svg",
      origin: "derived",
      sourceArtifact: "abc",
    },
  ]

  const capturedOnly = melodySet.some((a) => a.origin === "captured")
  assert.equal(capturedOnly, false, "there is no captured leaf here — the old rule says regenerable")

  const states = melodySet.map(artifactReplaceability)
  assert.deepEqual(states, ["irreplaceable", "regenerable", "regenerable", "regenerable"])
  assert.ok(
    states.includes("irreplaceable"),
    "the composed source must make the set unrepeatable even with zero captured leaves",
  )
})

test("a SET handed to the leaf function is refused, not answered from its own origin", () => {
  // The 0.6.2 defect. An ArtifactSet satisfied Pick<..,"origin"|"sourceArtifact">
  // structurally, so a film folder answered from its manifest field without one
  // member being looked at — and `regenerable` is the answer that deletes it.
  const film = {
    id: "artifact-set:film:ep300",
    name: "ep300-from-shadow-to-song",
    relativePath: "films/ep300",
    kind: "film",
    origin: "derived",
    members: ["artifact-set:scene:opening"],
    metadata: {},
  }

  assert.equal(
    artifactReplaceability(film),
    "unknown",
    "a set must report provenance-not-established, never a leaf answer it did not walk for",
  )

  // The specific harm, stated as the assertion: it must not come back safe.
  assert.notEqual(artifactReplaceability(film), "regenerable")

  // An empty gathering is still a gathering — `members: []` is meaningful here.
  assert.equal(artifactReplaceability({ ...film, members: [] }), "unknown")

  // And the refusal is about being a SET, not about the origin value.
  for (const origin of ["captured", "derived", "authored", undefined]) {
    assert.equal(artifactReplaceability({ ...film, origin }), "unknown")
  }
})

test("a set naming its own source is still refused — sourceArtifact is not a walk", () => {
  // 0.7.0 lets a scene say it came from a take on the land. That records how the
  // SET came to be; it says nothing about the members, so it cannot stand in for
  // walking them. Consistent with the rule `origin` already follows on a set.
  const scene = {
    id: "artifact-set:scene:opening",
    name: "opening",
    relativePath: "films/ep300/scenes/opening",
    kind: "scene",
    origin: "derived",
    sourceArtifact: "artifact:video:@capture%3Apixel-7%402026-07-30T11%3A02%3A00-04%3A00",
    members: [],
    metadata: {},
  }

  assert.equal(artifactReplaceability(scene), "unknown")
})

test("a set holding one unknown member cannot be reported safe", () => {
  const set = [
    { kind: "audio", origin: "derived", sourceArtifact: "x" },
    { kind: "text", origin: undefined }, // never recorded
  ]
  const states = set.map(artifactReplaceability)
  // The composition rule a walker must apply: unknown dominates regenerable.
  const verdict = states.includes("irreplaceable")
    ? "irreplaceable"
    : states.includes("unknown")
      ? "unknown"
      : "regenerable"
  assert.equal(verdict, "unknown")
})
