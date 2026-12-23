/**
 * lib/host-text.ts: a visitor reads what people wrote in an episode without the host's paths and
 * private addresses, and every other word and link as it was written. jgwill/Miadi#1361.
 *
 *   node --test tests/host-text.test.mjs
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { hostFields } from "../scripts/ops/chronicle-visitor-read.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
mkdirSync(join(root, "node_modules/.cache"), { recursive: true })
const out = mkdtempSync(join(root, "node_modules/.cache/miadi-host-text-test-"))
execFileSync("npx", ["tsc", "lib/host-text.ts", "--outDir", out, "--module", "es2022", "--target", "es2022", "--skipLibCheck"], { cwd: root, stdio: "inherit" })
writeFileSync(join(out, "package.json"), JSON.stringify({ type: "module" }))
const { withoutHostPaths, forReader } = await import(pathToFileURL(join(out, "host-text.js")).href)
rmSync(out, { recursive: true, force: true })

const FOLDER = "2026-01-02-episode-901-an-example"

test("a path and a private address of the host are held back", () => {
  const cases = {
    "facts in /srv/miadi/events/ledger and hands it on": "facts in a folder of the host and hands it on",
    "see /srv/x, then (/home/someone/a.txt).": "see a folder of the host, then (a folder of the host).",
    "on gaia:/srv/data/one": "on gaia:a folder of the host",
    "file:///srv/data/one": "a folder of the host",
    [`kept at /srv/x/${FOLDER}/kinship.md`]: `kept at ${FOLDER}/kinship.md`,
    "asks http://127.0.0.1:3335/api/health first": "asks an address of the host first",
    "on box.tail0.ts.net:8443/ now": "on an address of the host now",
    "at 100.64.0.9 and 192.168.1.2": "at an address of the host and an address of the host",
  }
  for (const [written, read] of Object.entries(cases)) {
    assert.equal(withoutHostPaths(written), read)
    assert.deepEqual(hostFields({ text: read }), [])
  }
})

test("everything else stays as it was written", () => {
  for (const text of [
    "Miadi's /api/factory/review-events records facts",
    "https://github.com/jgwill/Miadi/blob/main/src/a/one.ts",
    "https://example.org/home/page and https://example.org/a/b",
    "/chronicle/587/threads/PT3",
    "miadi-chronicle://548 and jgwill/Miadi#1361",
    "packages/src/one.ts, and/or app/a/b",
    "version 10.2.3 and 110.1.2.3",
  ]) assert.equal(withoutHostPaths(text), text)
})

test("a record is cleaned in every field for a visitor, and whole for the others", () => {
  const record = { code: "PT1", none: null, beats: [{ what: "in /srv/x/y", at: "2026-01-02" }], count: 3 }
  assert.deepEqual(forReader(record, false), { code: "PT1", none: null, beats: [{ what: "in a folder of the host", at: "2026-01-02" }], count: 3 })
  assert.equal(forReader(record, true), record)
  assert.equal(record.beats[0].what, "in /srv/x/y")
  assert.equal(forReader(null, false), null)
})
