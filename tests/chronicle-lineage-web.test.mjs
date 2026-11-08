/**
 * Catalog entries as the lineage web's episodes and edges (app/chronicle/lib/lineageWeb.ts).
 * The web itself is `LineageWeb` from @medicine-wheel/graph-viz, tested there
 * (jgwill/medicine-wheel#162). This holds the chronicle's side: the order, the
 * kinds, the words, and that a relation to an episode the reader cannot see
 * draws nothing. jgwill/Miadi#702.
 *
 * Same pattern as tests/chronicle-dsl.test.mjs: compile the file with the
 * repo's tsc into a temp dir and import the emitted ESM.
 *
 *   node tests/chronicle-lineage-web.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
mkdirSync(join(repoRoot, "node_modules/.cache"), { recursive: true })
const outDir = mkdtempSync(join(repoRoot, "node_modules/.cache/miadi-lineage-web-test-"))

execSync(
  `npx tsc app/chronicle/lib/lineageWeb.ts app/chronicle/lib/theme.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`,
  { cwd: repoRoot, stdio: "inherit" },
)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
// tsc emits extensionless relative imports; Node ESM requires the .js suffix.
const emitted = join(outDir, "lineageWeb.js")
writeFileSync(emitted, readFileSync(emitted, "utf8").replace(/from "\.\/theme"/g, 'from "./theme.js"'))

const { toLineageWeb } = await import(pathToFileURL(emitted).href)

const rel = (kind, targetName, text) => ({ kind, label: kind, targetValue: targetName ?? "?", targetName, text })
const entry = (name, number, date, relations = [], extra = {}) => ({
  name, number, date, relations,
  nodeId: `chronicle:${name}`, numStr: `E${String(number).padStart(3, "0")}`,
  dateShort: date, title: `Title ${number}`, structured: true, hasAudioHint: false,
  direction: "east", theme: "chronicle", arc: "book-i", ...extra,
})

const E044 = entry("ep044", 44, "2026-06-10", [
  rel("continues-from", "ep001", "grounds the ceremony of seeing"),
  rel("related-to", "ep040"),
  rel("related-to", "ep552"),
  rel("related-to", undefined),
], { direction: "north", theme: "portal" })
const E001 = entry("ep001", 1, "2026-05-04")
const E040 = entry("ep040", 40, "2026-06-08")
const E039 = entry("ep039", 39, "2026-06-08")

const { episodes, edges } = toLineageWeb([E044, E040, E001, E039])

assert.deepEqual(episodes.map((e) => e.id), ["ep001", "ep039", "ep040", "ep044"], "date, then number")
assert.deepEqual(episodes[3], {
  id: "ep044", label: "E044", title: "Title 44", direction: "north", date: "2026-06-10", thread: "portal", caption: "North · Portal",
})
assert.deepEqual(edges, [
  { from: "ep044", to: "ep001", kind: "continuation", words: "grounds the ceremony of seeing" },
  { from: "ep044", to: "ep040", kind: "relation" },
], "ep552 is not among the entries and the unresolved relation has no target: neither is drawn")

rmSync(outDir, { recursive: true, force: true })
console.log("chronicle-lineage-web: ok")
