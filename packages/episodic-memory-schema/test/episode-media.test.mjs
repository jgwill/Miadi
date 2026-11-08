import { test } from "node:test"
import assert from "node:assert/strict"

import {
  EPISODE_MEDIA_RECORD_KEYS,
  episodeMediaCredit,
  episodeMediaPathOfRecord,
  episodeMediaRecordPath,
  toEpisodeMediaRecord,
} from "../dist/index.js"

test("a record sits beside its file", () => {
  assert.equal(episodeMediaRecordPath("images/still.webp"), "images/still.webp.yaml")
  assert.equal(episodeMediaPathOfRecord("images/still.webp.yaml"), "images/still.webp")
  assert.equal(episodeMediaPathOfRecord("episode.yaml"), null)
})

test("the reader keeps what it knows, in file order, and drops the rest", () => {
  const record = toEpisodeMediaRecord(
    {
      chosen_by: "Guillaume",
      role: "map",
      origin: { kind: "generated", tool: "Gemini Notebook infographic", notebook: "0ae51b4c", colour: "red" },
      sha256: "A".repeat(64),
      original: { bytes: 3962783, type: "image/png", width: -1 },
      public_uses: ["https://example.org/post", 42, ""],
      secret: "dropped",
    },
    { media: "screenwalk-lifecycle-261007.png" },
  )
  assert.deepEqual(Object.keys(record), ["media", "role", "origin", "chosen_by", "sha256", "original", "public_uses"])
  assert.equal(record.media, "screenwalk-lifecycle-261007.png")
  assert.deepEqual(record.origin, { kind: "generated", tool: "Gemini Notebook infographic", notebook: "0ae51b4c" })
  assert.equal(record.sha256, "a".repeat(64))
  assert.deepEqual(record.original, { type: "image/png", bytes: 3962783 })
  assert.deepEqual(record.public_uses, ["https://example.org/post", "42"])
  assert.ok(Object.keys(record).every((key) => EPISODE_MEDIA_RECORD_KEYS.includes(key)))
})

test("an unknown role or origin kind is dropped, and a record needs a file", () => {
  const record = toEpisodeMediaRecord({ media: "a.png", role: "hero", origin: { kind: "dreamt" } })
  assert.deepEqual(record, { media: "a.png" })
  assert.equal(toEpisodeMediaRecord({ role: "cover" }), null)
  assert.equal(toEpisodeMediaRecord("not an object", { media: "b.png" }).media, "b.png")
})

test("the credit names the tool, the maker and the chooser once each", () => {
  assert.equal(
    episodeMediaCredit({ media: "x.png", origin: { kind: "generated", tool: "grok-imagine-image-2.0" }, made_by: "Kherix", chosen_by: "Kherix" }),
    "Generated with grok-imagine-image-2.0 · made by Kherix",
  )
  assert.equal(
    episodeMediaCredit({ media: "x.webp", origin: { kind: "frame", screenwalk: "miadi-screenwalk:2610061207", at: "12:31" }, chosen_by: "Guillaume" }),
    "Frame at 12:31 · chosen by Guillaume",
  )
  assert.equal(episodeMediaCredit({ media: "x.png" }), null)
  assert.equal(episodeMediaCredit(null), null)
})
