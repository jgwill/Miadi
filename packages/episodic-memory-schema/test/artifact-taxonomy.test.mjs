import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

import {
  captureStableKey,
  isStableArtifactId,
  observeEpisodeDirectory,
  observeEpisodeYamlManifest,
  stableArtifactId,
  tryStableArtifactId,
} from "../dist/index.js"

const declaration = (name) =>
  readFile(new URL(`../dist/${name}`, import.meta.url), "utf8")

/* ------------------------------------------------------------------ *
 * Identity before a manifest names it
 * ------------------------------------------------------------------ */

test("derives an id from a caller-supplied stable key, not from any document path", () => {
  const id = stableArtifactId({ kind: "audio", stableKey: "sha256:abc123" })

  assert.equal(id, "artifact:audio:@sha256%3Aabc123")
  assert.ok(isStableArtifactId(id))
})

test("derives a take's id from the device and the instant it began", () => {
  const capture = { device: "pixel-7", startedAt: "2026-07-31T14:02:11-04:00" }

  assert.equal(
    captureStableKey(capture),
    "capture:pixel-7@2026-07-31T14:02:11-04:00",
  )
  assert.equal(
    stableArtifactId({ kind: "audio", capture }),
    "artifact:audio:@capture%3Apixel-7%402026-07-31T14%3A02%3A11-04%3A00",
  )
})

test("the same take yields the same id regardless of which manifest names it", () => {
  const capture = {
    device: "pixel-7",
    startedAt: "2026-07-31T14:02:11-04:00",
    stoppedAt: "2026-07-31T14:09:44-04:00",
    durationSeconds: 453,
    bytes: 7_233_104,
  }

  const fromRecorder = stableArtifactId({ kind: "audio", capture })
  const fromChronicle = stableArtifactId({
    kind: "audio",
    capture: { device: "pixel-7", startedAt: "2026-07-31T14:02:11-04:00" },
  })

  assert.equal(fromRecorder, fromChronicle)
})

test("an explicit stableKey wins over capture, so a content hash can supersede a timestamp", () => {
  const id = stableArtifactId({
    kind: "audio",
    stableKey: "sha256:deadbeef",
    capture: { device: "pixel-7", startedAt: "2026-07-31T14:02:11-04:00" },
  })

  assert.equal(id, "artifact:audio:@sha256%3Adeadbeef")
})

test("half an identity is none: a capture missing device or startedAt yields no key", () => {
  assert.equal(captureStableKey({ device: "pixel-7" }), undefined)
  assert.equal(captureStableKey({ startedAt: "2026-07-31T14:02:11-04:00" }), undefined)
  assert.equal(captureStableKey({}), undefined)
  assert.equal(captureStableKey({ device: "   ", startedAt: "2026-07-31T14:02:11-04:00" }), undefined)
})

test("throws when no key can be resolved, and tryStableArtifactId absorbs it", () => {
  assert.throws(() => stableArtifactId({ kind: "audio" }), TypeError)
  assert.throws(() => stableArtifactId({ kind: "audio", stableKey: "  " }), TypeError)
  assert.throws(() => stableArtifactId({ kind: "audio", capture: {} }), TypeError)
  assert.throws(() => stableArtifactId({ stableKey: "x" }), TypeError)

  assert.equal(tryStableArtifactId({ kind: "audio" }), undefined)
  assert.equal(tryStableArtifactId({ kind: "audio", capture: {} }), undefined)
  assert.equal(
    tryStableArtifactId({ kind: "audio", stableKey: "sha256:abc123" }),
    "artifact:audio:@sha256%3Aabc123",
  )
})

test("is deterministic and does not mutate its input", () => {
  const input = {
    kind: "audio",
    capture: { device: "pixel-7", startedAt: "2026-07-31T14:02:11-04:00" },
  }
  const before = structuredClone(input)

  assert.equal(stableArtifactId(input), stableArtifactId(input))
  assert.deepEqual(input, before)
})

/* ------------------------------------------------------------------ *
 * Backward compatibility: document-derived ids keep their exact spelling
 * ------------------------------------------------------------------ */

test("episode-yaml ids still encode the manifest position, unchanged", () => {
  const observation = observeEpisodeYamlManifest(
    { episode: 44, artifacts: ["media/take.m4a"] },
    { relativePath: "2026-06-10-episode-044-teaching/episode.yaml" },
  )

  assert.equal(
    observation.artifacts[0].id,
    "artifact:audio:2026-06-10-episode-044-teaching%2Fmedia%2Ftake.m4a:artifacts%5B0%5D",
  )
})

test("directory ids are still derived from the containing directory path, unchanged", () => {
  const observation = observeEpisodeDirectory(
    { entries: ["media/take.m4a"] },
    { relativePath: "2026-06-10-episode-044-teaching" },
  )

  assert.equal(
    observation.artifacts[0].id,
    "artifact:audio:2026-06-10-episode-044-teaching%2Fmedia%2Ftake.m4a",
  )
})

test("the two id namespaces cannot collide", () => {
  const observation = observeEpisodeDirectory(
    { entries: ["media/take.m4a"] },
    { relativePath: "2026-06-10-episode-044-teaching" },
  )
  const documentDerived = observation.artifacts[0].id
  const selfDerived = stableArtifactId({
    kind: "audio",
    stableKey: "2026-06-10-episode-044-teaching/media/take.m4a",
  })

  assert.notEqual(documentDerived, selfDerived)
  assert.equal(isStableArtifactId(documentDerived), false)
  assert.equal(isStableArtifactId(selfDerived), true)
  // encodeURIComponent escapes "@" to "%40", so a path key can never open with the sentinel.
  assert.ok(!encodeURIComponent("@anything").startsWith("@"))
})

test("origin and capture stay absent on existing adapter output — unknown, not guessed", () => {
  const observation = observeEpisodeDirectory(
    { entries: ["media/take.m4a", "notes.md"] },
    { relativePath: "2026-06-10-episode-044-teaching" },
  )

  for (const artifact of observation.artifacts) {
    assert.equal("origin" in artifact, false)
    assert.equal("capture" in artifact, false)
  }
  assert.equal("artifactSets" in observation, false)
  assert.equal("artifactRelations" in observation, false)
})

/* ------------------------------------------------------------------ *
 * Declared surface — the shapes consumers compile against
 * ------------------------------------------------------------------ */

test("ArtifactOrigin declares the three origins and nothing else", async () => {
  const observation = await declaration("observation.d.ts")

  assert.match(
    observation,
    /export declare const ARTIFACT_ORIGINS: readonly \["captured", "derived", "authored"\];/,
  )
  assert.match(observation, /export type ArtifactOrigin = \(typeof ARTIFACT_ORIGINS\)\[number\];/)
})

test("origin and capture are optional on ArtifactReference; sourceArtifact is unchanged", async () => {
  const observation = await declaration("observation.d.ts")
  // Anchored AFTER the interface start. The end marker was searched from index 0,
  // so the first doc-comment anywhere above that happened to name `ArtifactSetKind`
  // collapsed this block to the empty string and every assertion below passed
  // vacuously — a test that cannot fail is not protecting anything.
  const start = observation.indexOf("interface ArtifactReference")
  const block = observation.slice(start, observation.indexOf("ARTIFACT_SET_KINDS", start))
  assert.ok(block.length > 0, "the ArtifactReference block must actually be found")

  assert.match(block, /\bid: string;/)
  assert.match(block, /\bkind: ArtifactKind;/)
  assert.match(block, /\brelativePath: string;/)
  assert.match(block, /\bmetadata: Record<string, unknown>;/)
  assert.match(block, /sourceArtifact\?: string;/)
  assert.match(block, /origin\?: ArtifactOrigin;/)
  assert.match(block, /capture\?: CaptureProvenance;/)
})

test("CaptureProvenance carries what a take records about itself, all optional", async () => {
  const observation = await declaration("observation.d.ts")
  const block = observation.slice(
    observation.indexOf("interface CaptureProvenance"),
    observation.indexOf("interface ArtifactReference"),
  )

  for (const field of [
    /device\?: string;/,
    /startedAt\?: string;/,
    /stoppedAt\?: string;/,
    /durationSeconds\?: number;/,
    /bytes\?: number;/,
  ]) {
    assert.match(block, field)
  }
})

test("ArtifactSet is a directory with its own identity that gathers members", async () => {
  const observation = await declaration("observation.d.ts")
  const block = observation.slice(
    observation.indexOf("interface ArtifactSet "),
    observation.indexOf("EpisodeRelationKind"),
  )

  assert.match(block, /\bid: string;/)
  assert.match(block, /\bname: string;/)
  assert.match(block, /slug\?: string;/)
  assert.match(block, /\brelativePath: string;/)
  assert.match(block, /\bmembers: string\[\];/)
  assert.match(block, /\bmetadata: Record<string, unknown>;/)
  assert.match(block, /kind\?: ArtifactSetKind;/)
  assert.match(block, /origin\?: ArtifactOrigin;/)
  // 0.7.0. A gathering can name what it came from, the same way a leaf can —
  // without it, a scene cut from a take on the land had nowhere to say so.
  assert.match(block, /sourceArtifact\?: string;/)
})

test("the set spans the whole root: Composition, Scene, Episode, Melody and Film are peers", async () => {
  const observation = await declaration("observation.d.ts")

  assert.match(
    observation,
    /export declare const ARTIFACT_SET_KINDS: readonly \["inquiry", "composition", "scene", "episode", "melody", "film", "other"\];/,
  )
  assert.match(observation, /export type ArtifactSetKind = \(typeof ARTIFACT_SET_KINDS\)\[number\];/)
})

test("ArtifactRelation expresses membership that EpisodeRelation cannot", async () => {
  const observation = await declaration("observation.d.ts")

  assert.match(
    observation,
    /export declare const ARTIFACT_RELATION_KINDS: readonly \["member-of", "gathers"\];/,
  )
  assert.match(
    observation,
    /export type ArtifactRelationKind = \(typeof ARTIFACT_RELATION_KINDS\)\[number\];/,
  )
  assert.match(
    observation,
    /export declare const ARTIFACT_RELATION_TARGET_KINDS: readonly \["episode", "composition", "scene", "melody", "film", "artifact-set", "artifact"\];/,
  )
  assert.match(
    observation,
    /export type ArtifactRelationTargetKind = \(typeof ARTIFACT_RELATION_TARGET_KINDS\)\[number\];/,
  )

  const block = observation.slice(
    observation.indexOf("interface ArtifactRelation "),
    observation.indexOf("interface CompatibilityDiagnostic"),
  )
  assert.match(block, /\bartifactId: string;/)
  assert.match(block, /\btarget: ArtifactRelationTarget;/)

  // EpisodeRelation still targets only an episode identity candidate.
  assert.match(observation, /interface EpisodeRelation \{[^}]*target: EpisodeIdentityCandidate;/s)
})

test("the new observation fields are optional, so no adapter output changes", async () => {
  const observation = await declaration("observation.d.ts")
  const block = observation.slice(
    observation.indexOf("interface EpisodeObservation"),
    observation.indexOf("interface ObserveCompositionManifestOptions"),
  )

  assert.match(block, /artifacts: ArtifactReference\[\];/)
  assert.match(block, /relations: EpisodeRelation\[\];/)
  assert.match(block, /artifactSets\?: ArtifactSet\[\];/)
  assert.match(block, /artifactRelations\?: ArtifactRelation\[\];/)
})

test("renames nothing: the root type name stays open while these axes are added", async () => {
  const observation = await declaration("observation.d.ts")

  // The artifact/artefact naming decision is held elsewhere. 0.6.0 is purely
  // additive and must stay correct under either outcome, so every pre-existing
  // symbol keeps its exact spelling.
  for (const symbol of [
    "ArtifactKind",
    "ArtifactReference",
    "EpisodeRelationKind",
    "EpisodeRelation",
    "EpisodeIdentityCandidate",
    "EpisodeObservation",
    "CompatibilityDiagnostic",
    "sourceArtifact",
  ]) {
    assert.ok(observation.includes(symbol), `${symbol} must keep its spelling`)
  }

  // ArtifactKind itself is untouched — no member added, removed, or reordered.
  //
  // 0.6.1 derives this type from the ARTIFACT_KINDS array so the value and the
  // type cannot drift; the declaration is therefore spelled as a const plus a
  // lookup rather than as a literal union. The guarantee under test is
  // membership and order, not syntax, so it is asserted where it now lives —
  // and this is the stronger check, because it also binds the runtime export a
  // JavaScript consumer reads.
  assert.match(
    observation,
    /export declare const ARTIFACT_KINDS: readonly \["audio", "transcript", "image", "text", "midi", "video", "other"\];/,
  )
  assert.match(observation, /export type ArtifactKind = \(typeof ARTIFACT_KINDS\)\[number\];/)

  const { ARTIFACT_KINDS } = await import("../dist/index.js")
  assert.deepEqual(
    [...ARTIFACT_KINDS],
    ["audio", "transcript", "image", "text", "midi", "video", "other"],
    "ArtifactKind membership or order changed",
  )
})

test("everything new is reachable from the package entrypoint", async () => {
  const index = await declaration("index.d.ts")

  assert.match(index, /stableArtifactId/)
  assert.match(index, /tryStableArtifactId/)
  assert.match(index, /isStableArtifactId/)
  assert.match(index, /captureStableKey/)
  assert.match(index, /StableArtifactIdInput/)
  // Types flow through the observation re-export.
  assert.match(index, /export \* from "\.\/observation\.js"/)
})
