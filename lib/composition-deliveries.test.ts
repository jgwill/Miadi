/**
 * Composition deliveries: the files are kept only when each one matches what the event declares, they are
 * written whole into their own folder under the episode, the fact is recorded once with that folder, and
 * a resend is a duplicate that rewrites nothing.
 *
 * Run:
 *   node --experimental-strip-types --test lib/composition-deliveries.test.ts
 *
 * Ref: rispecs/events/03-platform-deliveries.spec.md
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { receiveCompositionDelivery, type IncomingFile } from "./composition-deliveries.ts"

const NOW = Date.parse("2026-11-16T23:30:00.000Z")
const readme = new TextEncoder().encode("# op-021 Sens partagé\n")
const video = new Uint8Array(4096).fill(9)
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex")

const event = (over: Record<string, unknown> = {}) => ({
  specversion: "1.0",
  id: "op-021-sens-partage-261116220600",
  type: "miadi.composition.delivered",
  source: "eury/gmusic/jamai",
  time: "2026-11-16T22:06:00.000Z",
  datacontenttype: "application/json",
  data: {
    episode: 44,
    purpose: "the music right after the shared-meaning clip, for the film of Episode 44",
    composition: { slug: "op-021-sens-partage", label: "Shared Spark", composer: "JamAI", person: "Gérico" },
    files: [
      { name: "README.md", bytes: readme.byteLength, sha256: sha(readme), media_type: "text/markdown", role: "readme" },
      { name: "op-021-sens-partage-partition.mp4", bytes: video.byteLength, sha256: sha(video), media_type: "video/mp4", role: "video" },
    ],
  },
  ...over,
})
const files = (): IncomingFile[] => [{ name: "README.md", bytes: readme }, { name: "op-021-sens-partage-partition.mp4", bytes: video }]

function env() {
  const root = mkdtempSync(join(tmpdir(), "deliveries-"))
  return { root, env: { MIADI_EVENTS_DIR: join(root, "events"), MIADI_DELIVERIES_DIR: join(root, "deliveries") } as NodeJS.ProcessEnv }
}

test("a delivery is kept whole under its episode, recorded once, and handed to the deliveries inbox", async () => {
  const { root, env: e } = env()
  const got = await receiveCompositionDelivery(event(), files(), { env: e, now: NOW })
  assert.ok(!("error" in got))
  assert.equal(got.status, "accepted")
  assert.equal(got.trace_id, "miadi-chronicle:44")
  const stored = join(root, "deliveries", "44", "op-021-sens-partage--op-021-sens-partage-261116220600")
  assert.equal(got.stored, stored)
  assert.deepEqual(readdirSync(stored).sort(), ["README.md", "delivery.json", "op-021-sens-partage-partition.mp4"])
  assert.equal(sha(readFileSync(join(stored, "op-021-sens-partage-partition.mp4"))), sha(video))
  assert.equal(JSON.parse(readFileSync(join(stored, "delivery.json"), "utf8")).data.composition.person, "Gérico")
  assert.deepEqual(readdirSync(join(root, "deliveries", "44")), ["op-021-sens-partage--op-021-sens-partage-261116220600"])
  const inbox = readdirSync(join(root, "events", "inbox", "deliveries")).filter((f) => f.endsWith(".json"))
  assert.equal(inbox.length, 1)
  assert.ok(readFileSync(join(root, "events", "inbox", "deliveries", inbox[0]), "utf8").includes(stored))

  const mtime = statSync(join(stored, "README.md")).mtimeMs
  const again = await receiveCompositionDelivery(event(), files(), { env: e, now: NOW + 60_000 })
  assert.ok(!("error" in again))
  assert.equal(again.status, "duplicate")
  assert.equal(again.id, got.id)
  assert.equal(again.stored, stored)
  assert.equal(statSync(join(stored, "README.md")).mtimeMs, mtime)
})

test("a file that is missing, extra, of another size or another digest keeps nothing", async () => {
  const cases: Array<[IncomingFile[], RegExp]> = [
    [files().slice(0, 1), /did not arrive/],
    [[...files(), { name: "extra.wav", bytes: new Uint8Array(1) }], /does not name/],
    [[files()[0], { name: "op-021-sens-partage-partition.mp4", bytes: new Uint8Array(4095) }], /4095 bytes/],
    [[files()[0], { name: "op-021-sens-partage-partition.mp4", bytes: new Uint8Array(4096).fill(8) }], /sha256/],
    [[...files(), files()[0]], /twice/],
  ]
  for (const [fs, reason] of cases) {
    const { root, env: e } = env()
    const got = await receiveCompositionDelivery(event(), fs, { env: e, now: NOW })
    assert.ok("error" in got)
    assert.match(got.error, reason)
    assert.equal(existsSync(join(root, "deliveries")), false)
    assert.equal(existsSync(join(root, "events", "ledger", "ledger.jsonl")), false)
  }
})

test("a dry run checks the event alone and writes nothing; an event that is not a delivery is refused", async () => {
  const { root, env: e } = env()
  const dry = await receiveCompositionDelivery(event(), [], { dryRun: true, env: e, now: NOW })
  assert.ok(!("error" in dry))
  assert.equal(dry.status, "accepted")
  assert.equal(dry.dryRun, true)
  assert.equal(existsSync(join(root, "deliveries")), false)
  const refused = await receiveCompositionDelivery(event({ type: "miadi.mentee.said" }), files(), { env: e, now: NOW })
  assert.ok("error" in refused)
  assert.match(refused.error, /composition\.delivered/)
})
