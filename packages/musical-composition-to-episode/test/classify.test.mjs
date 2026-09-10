import assert from "node:assert/strict"
import test from "node:test"

import { classifyComposition, readComposition } from "../dist/index.js"

import { editorManifest, makeComposition, makeRoots } from "./fixtures.mjs"

async function classify(slug, manifest) {
  const { compositionsRoot } = await makeRoots()
  const dir = await makeComposition(compositionsRoot, slug, manifest)
  return classifyComposition(await readComposition(dir))
}

test("classifies an editor-written manifest as current-ui-ready", async () => {
  const assessment = await classify("ep250-routing", editorManifest("ep250-routing"))

  assert.equal(assessment.classification, "current-ui-ready")
  assert.deepEqual(assessment.missingCollections, [])
  assert.equal(assessment.mutated, false)
})

test("classifies a hand-authored manifest as compatible-legacy, not broken", async () => {
  // Episode 097's real shape: no musical fields, no images collection.
  const assessment = await classify("ep097-ceremony-agent-skills", {
    title: "Ep097 — Ceremony Agent Skills",
    slug: "ep097-ceremony-agent-skills",
    created: "2026-06-26T11:53:16-04:00",
    updated: "2026-06-28T21:27:02.386Z",
    notes: "Ceremony notes.",
    clips: [{ filename: "260626115316.m4a", label: "Take", addedAt: "2026-06-26T11:53:16.000Z" }],
    relatedEpisodes: ["ep090-networking-ceremony"],
    branchOf: "ep090-networking-ceremony",
    texts: [],
  })

  assert.equal(assessment.classification, "compatible-legacy")
  assert.deepEqual(assessment.missingCollections, ["images"])
})

test("flags a slug that disagrees with its folder as repairable", async () => {
  const assessment = await classify("ep250-routing", editorManifest("ep999-somewhere-else"))

  assert.equal(assessment.classification, "repairable")
  assert.match(assessment.reasons[0], /disagrees with folder name/)
})

test("flags a transcript naming a clip that is not in the composition", async () => {
  const assessment = await classify(
    "ep250-routing",
    editorManifest("ep250-routing", {
      texts: [
        {
          filename: "transcription_20260719171900_FR.txt",
          lang: "fr",
          label: "Orphan",
          source: "260101000000.m4a",
          content: "…",
          addedAt: "2026-07-19T17:19:00.000Z",
        },
      ],
    }),
  )

  assert.equal(assessment.classification, "repairable")
  assert.ok(assessment.reasons.some((reason) => reason.includes("not a clip in this composition")))
})

test("classifies a non-object manifest as unsafe-or-ambiguous", async () => {
  const assessment = await classify("ep250-routing", ["not", "a", "composition"])

  assert.equal(assessment.classification, "unsafe-or-ambiguous")
  assert.ok(assessment.errors.length > 0)
})

test("counts artifacts by kind, distinguishing midi and video from audio", async () => {
  const assessment = await classify(
    "ep131-every-device",
    editorManifest("ep131-every-device", {
      clips: [
        { filename: "take.m4a", label: "", addedAt: "2026-07-15T09:12:04.140Z" },
        { filename: "take.mp4", label: "", addedAt: "2026-07-15T09:33:11.002Z" },
      ],
      midi: [{ source: "take.mid", noteCount: 3, notes: [] }],
    }),
  )

  assert.equal(assessment.artifactCounts.audio, 1)
  assert.equal(assessment.artifactCounts.video, 1)
  assert.equal(assessment.artifactCounts.midi, 1)
  assert.equal(assessment.artifactCounts.transcript, 1)
})
