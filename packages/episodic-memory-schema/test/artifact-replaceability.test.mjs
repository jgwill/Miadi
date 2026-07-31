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

test("a captured take is irreplaceable, with or without a source", () => {
  assert.equal(artifactReplaceability({ origin: "captured" }), "irreplaceable")
  assert.equal(
    artifactReplaceability({ origin: "captured", sourceArtifact: "artifact:audio:x.m4a" }),
    "irreplaceable",
  )
})

test("a derived render is regenerable", () => {
  assert.equal(artifactReplaceability({ origin: "derived" }), "regenerable")
  assert.equal(
    artifactReplaceability({ origin: "derived", sourceArtifact: "artifact:text:song.abc" }),
    "regenerable",
  )
})

test("an authored file composed HERE is irreplaceable; one brought in is not", () => {
  // The melody. Nothing made it; delete it and the song is gone.
  assert.equal(artifactReplaceability({ origin: "authored" }), "irreplaceable")
  // A deep-search markdown pulled from a source still held can be pulled again.
  assert.equal(
    artifactReplaceability({ origin: "authored", sourceArtifact: "artifact:text:upstream.md" }),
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
    { relativePath: "what-cannot-be-remade.abc", origin: "authored" },
    { relativePath: "what-cannot-be-remade.mid", origin: "derived", sourceArtifact: "abc" },
    { relativePath: "what-cannot-be-remade.mp3", origin: "derived", sourceArtifact: "mid" },
    { relativePath: "what-cannot-be-remade001.svg", origin: "derived", sourceArtifact: "abc" },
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

test("a set holding one unknown member cannot be reported safe", () => {
  const set = [
    { origin: "derived", sourceArtifact: "x" },
    { origin: undefined }, // never recorded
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
