/**
 * William's sentence, spoken 2026-07-31, built as an object.
 *
 *   "Inside of one of my film, there are scenes. And inside of a scene, there is
 *    a musical composition. And inside of musical composition, there are multiple
 *    melodies. And all of that could be related to an artifact that we captured
 *    on the land, or can come from that."
 *
 * Before 0.7.0 this package could not hold it. `scene` was in neither axis, so
 * the scene had to be typed as an unclassified `artifact-set` and the edge that
 * put a composition inside it said only "inside some gathering". And a set had
 * no `sourceArtifact`, so "can come from that" — a scene cut from a take on the
 * land — had nowhere to be written down at all.
 *
 * These tests build the whole chain and check it end to end with the package's
 * own exported guards. Nothing here touches a filesystem.
 */
import { test } from "node:test"
import assert from "node:assert/strict"

import {
  ARTIFACT_SET_KINDS,
  ARTIFACT_RELATION_TARGET_KINDS,
  artifactReplaceability,
  captureStableKey,
  isArtifactKind,
  isArtifactOrigin,
  isArtifactRelationKind,
  isArtifactRelationTargetKind,
  isArtifactSetKind,
  stableArtifactId,
  validateRelativePath,
} from "../dist/index.js"

/* ------------------------------------------------------------------ *
 * The axes carry the word
 * ------------------------------------------------------------------ */

test("scene is a set kind and a membership target kind, and both guards accept it", () => {
  assert.ok(ARTIFACT_SET_KINDS.includes("scene"))
  assert.ok(ARTIFACT_RELATION_TARGET_KINDS.includes("scene"))
  assert.equal(isArtifactSetKind("scene"), true)
  assert.equal(isArtifactRelationTargetKind("scene"), true)

  // A scene is a gathering, never a leaf file.
  assert.equal(isArtifactKind("scene"), false)
  // Near-misses still refused; the guard did not get sloppier by growing.
  for (const impostor of ["scenes", "Scene", " scene", "scene "]) {
    assert.equal(isArtifactSetKind(impostor), false, `admitted ${JSON.stringify(impostor)}`)
    assert.equal(isArtifactRelationTargetKind(impostor), false)
  }
})

/* ------------------------------------------------------------------ *
 * The chain: film ⊃ scene ⊃ composition ⊃ melody, from a take on the land
 * ------------------------------------------------------------------ */

const capture = { device: "pixel-7", startedAt: "2026-07-30T11:02:00-04:00" }

/** The take captured on the land. A device, an instant, one chance. */
const take = {
  id: stableArtifactId({ kind: "audio", capture }),
  kind: "audio",
  relativePath: "films/ep300/land/wind-over-the-ridge.m4a",
  origin: "captured",
  capture,
  metadata: {},
}

const melody = {
  id: "artifact-set:melody:what-cannot-be-remade",
  name: "what-cannot-be-remade",
  relativePath: "films/ep300/scenes/opening/score/what-cannot-be-remade",
  kind: "melody",
  origin: "authored",
  // "or can come from that" — this melody was written from the take.
  sourceArtifact: take.id,
  members: ["artifact:text:what-cannot-be-remade.abc"],
  metadata: {},
}

const composition = {
  id: "artifact-set:composition:opening-score",
  name: "opening-score",
  relativePath: "films/ep300/scenes/opening/score",
  kind: "composition",
  origin: "authored",
  members: [melody.id, "artifact-set:melody:the-answering-line"],
  metadata: {},
}

const scene = {
  id: "artifact-set:scene:opening",
  name: "opening",
  relativePath: "films/ep300/scenes/opening",
  kind: "scene",
  origin: "derived",
  // "related to an artifact that we captured on the land" — the scene was cut
  // from the take. This is what a set could not say before 0.7.0.
  sourceArtifact: take.id,
  members: [composition.id],
  metadata: {},
}

const film = {
  id: "artifact-set:film:ep300",
  name: "ep300-from-shadow-to-song",
  relativePath: "films/ep300",
  kind: "film",
  origin: "authored",
  members: [scene.id],
  metadata: {},
}

const chain = [film, scene, composition, melody]

const memberships = [
  { id: "rel:scene-in-film", artifactId: scene.id, kind: "member-of", target: { kind: "film", id: film.id } },
  { id: "rel:composition-in-scene", artifactId: composition.id, kind: "member-of", target: { kind: "scene", id: scene.id } },
  { id: "rel:melody-in-composition", artifactId: melody.id, kind: "member-of", target: { kind: "composition", id: composition.id } },
  { id: "rel:take-under-scene", artifactId: take.id, kind: "member-of", target: { kind: "scene", id: scene.id } },
]

test("every level of the chain validates against the package's own guards", () => {
  for (const set of chain) {
    assert.equal(typeof set.id, "string", `${set.name} needs an id`)
    assert.equal(validateRelativePath(set.relativePath), set.relativePath)
    assert.equal(isArtifactSetKind(set.kind), true, `${set.name} has an unrecognised set kind`)
    assert.equal(isArtifactOrigin(set.origin), true, `${set.name} has an unrecognised origin`)
    assert.ok(Array.isArray(set.members), `${set.name} must carry a member list`)
  }

  // The leaf, on the other axis entirely.
  assert.equal(isArtifactKind(take.kind), true)
  assert.equal(isArtifactOrigin(take.origin), true)
  assert.equal(validateRelativePath(take.relativePath), take.relativePath)
  assert.equal(captureStableKey(capture), "capture:pixel-7@2026-07-30T11:02:00-04:00")
})

test("containment holds: film ⊃ scene ⊃ composition ⊃ melody, by id", () => {
  assert.ok(film.members.includes(scene.id), "the film gathers the scene")
  assert.ok(scene.members.includes(composition.id), "the scene gathers the composition")
  assert.ok(composition.members.includes(melody.id), "the composition gathers the melody")
  assert.equal(composition.members.length, 2, "a composition holds MULTIPLE melodies — his word")
})

test("the membership edges name a scene as a scene, not as an unclassified gathering", () => {
  for (const edge of memberships) {
    assert.equal(isArtifactRelationKind(edge.kind), true)
    assert.equal(
      isArtifactRelationTargetKind(edge.target.kind),
      true,
      `edge ${edge.id} names an unrecognised target kind`,
    )
    assert.notEqual(
      edge.target.kind,
      "artifact-set",
      `edge ${edge.id} degraded to an unclassified gathering; that is the loss 0.7.0 closes`,
    )
  }

  const intoScene = memberships.filter((e) => e.target.kind === "scene")
  assert.equal(intoScene.length, 2, "both the composition and the take point at the scene")
})

/* ------------------------------------------------------------------ *
 * "can come from that" — a set naming its source
 * ------------------------------------------------------------------ */

test("a set can name the artifact it came from, the same way a leaf can", () => {
  assert.equal(scene.sourceArtifact, take.id)
  assert.equal(melody.sourceArtifact, take.id)
  // Same field name on both scales; a reader does not learn two spellings.
  assert.equal(typeof take.sourceArtifact, "undefined", "a captured take came from a moment")

  // And it is optional: the film and the composition name no source, which is
  // an absence rather than an error.
  assert.equal(film.sourceArtifact, undefined)
  assert.equal(composition.sourceArtifact, undefined)
})

test("a set's sourceArtifact describes the SET, never its members", () => {
  // The scene came from the take. That says nothing about what is inside it —
  // the composition below it is authored, and neither field contradicts the
  // other. Same rule `origin` already follows on a set.
  assert.equal(scene.origin, "derived")
  assert.equal(composition.origin, "authored")
  assert.equal(melody.origin, "authored")

  // So the set's own fields must not be read as a verdict on the members.
  assert.equal(
    artifactReplaceability(take),
    "irreplaceable",
    "the take on the land is the one thing here that cannot be made again",
  )
  for (const set of chain) {
    assert.equal(
      artifactReplaceability(set),
      "unknown",
      `${set.name} answered without a walk; a set's answer needs its members`,
    )
  }
})
