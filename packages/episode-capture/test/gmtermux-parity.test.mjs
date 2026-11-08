import assert from "node:assert/strict"
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { globSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import { test } from "node:test"

import { storeCaptureBundle } from "../dist/index.js"

/**
 * The acceptance test for the port: given the same inputs, does this library
 * emit the descriptor gmtermux emitted? The chronicle holds 33 bundles written
 * by the ancestor. If ours differs in a key, a path rule or a digest, the two
 * writers have already diverged and the strangler swap is not safe.
 */
test("the descriptor matches gmtermux's, byte for byte, on the real corpus", async (t) => {
  const real = globSync("/srv/miadi/episodes/miadi-chronicle/*/captures/*/capture.json").sort()
  if (real.length === 0) return t.skip("no chronicle on this host")

  let compared = 0
  for (const descriptorPath of real.slice(0, 8)) {
    const bundleDir = dirname(descriptorPath)
    const expected = JSON.parse(await readFile(descriptorPath, "utf8"))
    if (expected.transcription?.outputs === undefined) continue

    const outputs = []
    for (const output of expected.transcription.outputs) {
      outputs.push({
        language: output.language,
        label: output.label,
        content: await readFile(join(bundleDir, output.filename), "utf8"),
      })
    }
    const sidecar = JSON.parse(await readFile(join(bundleDir, "transcription.json"), "utf8"))

    const root = await mkdtemp(join(tmpdir(), "miadi-parity-"))
    try {
      const episodeDir = join(root, expected.episode.path)
      const inbox = join(root, "inbox")
      await mkdir(episodeDir, { recursive: true })
      await mkdir(inbox, { recursive: true })

      // The audio itself is not in the vessel; synthesize bytes of the recorded
      // size. Its digest therefore differs by construction — every other field,
      // including each transcript's sha256, must match exactly.
      const takePath = join(inbox, expected.audio.filename)
      await writeFile(takePath, Buffer.alloc(expected.audio.bytes, 1))

      const { descriptor } = await storeCaptureBundle(
        {
          dir: episodeDir,
          path: expected.episode.path,
          number: expected.episode.number,
          title: expected.episode.title,
        },
        takePath,
        expected.audio.filename,
        {
          inbox: expected.source.inbox,
          transcribedAt: expected.transcription.timestamp,
          sidecar,
          outputs,
          now: () => new Date(expected.storedAt),
        },
      )

      assert.deepEqual(Object.keys(descriptor).sort(), Object.keys(expected).sort(), descriptorPath)
      assert.deepEqual(descriptor.episode, expected.episode)
      assert.deepEqual(descriptor.source, expected.source)
      assert.equal(descriptor.audio.filename, expected.audio.filename)
      assert.equal(descriptor.audio.relativePath, expected.audio.relativePath)
      assert.equal(descriptor.audio.bytes, expected.audio.bytes)
      assert.equal(descriptor.audio.mimetype, expected.audio.mimetype)
      assert.equal(descriptor.transcription.sourceFilename, expected.transcription.sourceFilename)
      assert.equal(descriptor.transcription.sidecar, expected.transcription.sidecar)
      assert.equal(descriptor.transcription.timestamp, expected.transcription.timestamp)

      // The transcripts are written from the same text, so their digests must
      // be identical — this is the assertion that would catch a changed
      // newline policy, encoding or filename rule.
      assert.deepEqual(
        descriptor.transcription.outputs,
        expected.transcription.outputs,
        `outputs differ for ${descriptorPath}`,
      )

      assert.equal(descriptor.storedAt, expected.storedAt)
      compared += 1
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  }

  assert.ok(compared > 0, "at least one real bundle was compared")
  t.diagnostic(`${compared} real bundle(s) reproduced exactly`)
})

test("the sidecar is written back verbatim, not reshaped", async (t) => {
  const real = globSync("/srv/miadi/episodes/miadi-chronicle/*/captures/*/transcription.json").sort()
  if (real.length === 0) return t.skip("no chronicle on this host")

  const source = JSON.parse(await readFile(real[0], "utf8"))
  const bundleDir = dirname(real[0])
  const expected = JSON.parse(await readFile(join(bundleDir, "capture.json"), "utf8"))

  const root = await mkdtemp(join(tmpdir(), "miadi-parity-sidecar-"))
  try {
    const episodeDir = join(root, "ep")
    const inbox = join(root, "inbox")
    await mkdir(episodeDir, { recursive: true })
    await mkdir(inbox, { recursive: true })
    const filename = expected.audio.filename
    const takePath = join(inbox, filename)
    await writeFile(takePath, Buffer.alloc(64, 1))

    const stored = await storeCaptureBundle({ dir: episodeDir }, takePath, filename, { sidecar: source })
    const written = JSON.parse(await readFile(join(stored.bundleDir, "transcription.json"), "utf8"))

    assert.deepEqual(written, source, `${basename(real[0])} must survive the round trip unchanged`)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
