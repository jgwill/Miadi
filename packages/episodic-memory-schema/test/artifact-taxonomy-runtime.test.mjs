/**
 * The taxonomy axes have to survive the compile step.
 *
 * 0.6.0 shipped `ArtifactOrigin`, `ArtifactSetKind` and their siblings as
 * TypeScript unions only. The consumer this contract exists for — gmtermux's
 * recorder — is plain JavaScript, so those unions reached it as nothing at all:
 * it could write `"capture"` into a manifest and no layer would object.
 *
 * These tests assert the axes are *values*, that the guards actually refuse,
 * and that the value and its derived type cannot drift apart.
 */
import { test } from "node:test"
import assert from "node:assert/strict"

import {
  ARTIFACT_KINDS,
  ARTIFACT_ORIGINS,
  ARTIFACT_SET_KINDS,
  ARTIFACT_RELATION_KINDS,
  ARTIFACT_RELATION_TARGET_KINDS,
  isArtifactKind,
  isArtifactOrigin,
  isArtifactSetKind,
  isArtifactRelationKind,
  isArtifactRelationTargetKind,
} from "../dist/index.js"

const AXES = [
  ["ARTIFACT_KINDS", ARTIFACT_KINDS, isArtifactKind, ["audio", "transcript", "image", "text", "midi", "video", "other"]],
  ["ARTIFACT_ORIGINS", ARTIFACT_ORIGINS, isArtifactOrigin, ["captured", "derived", "authored"]],
  ["ARTIFACT_SET_KINDS", ARTIFACT_SET_KINDS, isArtifactSetKind, ["inquiry", "composition", "scene", "episode", "melody", "film", "other"]],
  ["ARTIFACT_RELATION_KINDS", ARTIFACT_RELATION_KINDS, isArtifactRelationKind, ["member-of", "gathers"]],
  ["ARTIFACT_RELATION_TARGET_KINDS", ARTIFACT_RELATION_TARGET_KINDS, isArtifactRelationTargetKind, ["episode", "composition", "scene", "melody", "film", "artifact-set", "artifact"]],
]

for (const [name, axis, guard, expected] of AXES) {
  test(`${name} is a frozen runtime value a JavaScript consumer can read`, () => {
    assert.ok(Array.isArray(axis), `${name} must be an array at runtime, not a vanished type`)
    assert.ok(Object.isFrozen(axis), `${name} must be frozen — a consumer must not be able to widen the contract`)
    assert.deepEqual([...axis], expected, `${name} membership changed; that is a contract change, not a refactor`)
  })

  test(`${name} guard admits every member and refuses everything else`, () => {
    for (const member of axis) {
      assert.equal(guard(member), true, `${name} guard rejected its own member ${member}`)
    }
    // Near-misses are the real failure mode: a typo, a plural, a wrong case.
    for (const impostor of [`${axis[0]}s`, axis[0].toUpperCase(), ` ${axis[0]}`, "", "unknown-value"]) {
      if (axis.includes(impostor)) continue
      assert.equal(guard(impostor), false, `${name} guard admitted impostor ${JSON.stringify(impostor)}`)
    }
    // A guard that only handles strings must not throw or pass on non-strings.
    for (const nonString of [undefined, null, 0, 1, {}, [], true]) {
      assert.equal(guard(nonString), false, `${name} guard admitted non-string ${JSON.stringify(nonString)}`)
    }
  })
}

test("origin refuses the specific typo that would mark a take regenerable", () => {
  // "capture" (no d) is the plausible slip. If it passed, a caller defaulting
  // an unrecognised origin to "derived" would declare an unrepeatable take
  // rebuildable — the one error this axis exists to prevent.
  assert.equal(isArtifactOrigin("capture"), false)
  assert.equal(isArtifactOrigin("captured"), true)
})

test("the axes are disjoint where they must be, so a guard cannot stand in for another", () => {
  // ArtifactKind and ArtifactSetKind both carry "other"; nothing else overlaps.
  const overlap = ARTIFACT_KINDS.filter((k) => ARTIFACT_SET_KINDS.includes(k))
  assert.deepEqual(overlap, ["other"])
  assert.equal(isArtifactSetKind("audio"), false, "a leaf kind must not validate as a set kind")
  assert.equal(isArtifactKind("composition"), false, "a set kind must not validate as a leaf kind")
})
