/**
 * Unit tests for the miadi-chronicle:// DSL parser (app/chronicle/lib/dsl.ts).
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md.
 *
 * No test framework in this repo — same pattern as tests/api-parity.test.js:
 * plain node + assert. dsl.ts is dependency-free, so we compile that single
 * file with the repo's tsc into a temp dir and import the emitted ESM.
 *
 *   node tests/chronicle-dsl.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-dsl-test-"))

execSync(
  `npx tsc app/chronicle/lib/dsl.ts app/chronicle/lib/resolveRef.ts app/chronicle/lib/inventoryRef.ts app/chronicle/lib/diagramRef.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`,
  { cwd: repoRoot, stdio: "inherit" },
)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
// tsc emits extensionless relative imports; Node ESM requires the .js suffix.
const emittedResolveRef = join(outDir, "resolveRef.js")
writeFileSync(
  emittedResolveRef,
  readFileSync(emittedResolveRef, "utf8").replace(/from "\.\/dsl"/g, 'from "./dsl.js"'),
)

const dsl = await import(pathToFileURL(join(outDir, "dsl.js")).href)
const { parseMiadiChronicleUri, transformDirectives, findDirectives, extractChronicleUris, isMiadiChronicleUri } = dsl
const { resolveChronicleUri } = await import(pathToFileURL(join(outDir, "resolveRef.js")).href)
const { isInventoryRef, inventoryEpisodeSegments, INVENTORY_ARTIFACT_SEGMENT } = await import(
  pathToFileURL(join(outDir, "inventoryRef.js")).href,
)
const { isExplicitDiagramRef, isDiagramCandidate, diagramEpisodeSegments, diagramName } = await import(
  pathToFileURL(join(outDir, "diagramRef.js")).href,
)

/** Fixture mirroring the real catalog's shape — including duplicate numbers. */
const entry = (name, number, date, extra = {}) => ({
  name, number, date,
  nodeId: `chronicle:${name}`, numStr: String(number).padStart(3, "0"),
  dateShort: date, title: name, structured: true, hasAudioHint: false,
  direction: "east", theme: "chronicle", arc: "book-i", relations: [], ...extra,
})
const ENTRIES = [
  entry("2026-05-11-episode-011-tushell-portal", 11, "2026-05-11"),
  entry("2026-05-11-episode-011-two-track-orchestration", 11, "2026-05-11"),
  entry("2026-06-24-episode-092-relational-accountability-in-practice", 92, "2026-06-24"),
  entry("2026-07-13-episode-126-mila-ai-indigenous-gathering", 126, "2026-07-13"),
  entry("2026-05-21-autonomous-foundations-loop", undefined, "2026-05-21"),
]

let passed = 0
function test(name, fn) {
  fn()
  passed++
  console.log(`  ✓ ${name}`)
}

console.log("miadi-chronicle DSL parser")

test("parses a bare number path", () => {
  const p = parseMiadiChronicleUri("miadi-chronicle://126")
  assert.deepEqual(p.segments, ["126"])
  assert.equal(p.episodePath, "126")
  assert.equal(p.fragment, undefined)
})

test("parses journey path, query, options and fragment", () => {
  const p = parseMiadiChronicleUri(
    "miadi-chronicle://092/126?view=wheel&agent=self&mc.show=card#scene=river",
  )
  assert.deepEqual(p.segments, ["092", "126"])
  assert.deepEqual(p.query, { view: "wheel", agent: "self" })
  assert.deepEqual(p.options, { show: "card" })
  assert.equal(p.fragment, "scene=river")
})

test("parses folder-name and date segments", () => {
  assert.deepEqual(
    parseMiadiChronicleUri("miadi-chronicle://2026-07-13-episode-126-mila-ai-indigenous-gathering").segments,
    ["2026-07-13-episode-126-mila-ai-indigenous-gathering"],
  )
  assert.deepEqual(parseMiadiChronicleUri("miadi-chronicle://2026-05-30").segments, ["2026-05-30"])
})

test("a trailing slash is tolerated and normalized away", () => {
  // RFC 3986 reads it as an empty final segment, and people type it by reflex.
  // Refusing it returned null, which left the directive as raw `{{ }}` braces
  // on the page with nothing to explain the silence.
  assert.deepEqual(parseMiadiChronicleUri("miadi-chronicle://103/").segments, ["103"])
  assert.equal(parseMiadiChronicleUri("miadi-chronicle://103/").episodePath, "103")
  assert.deepEqual(parseMiadiChronicleUri("miadi-chronicle://092/126/").segments, ["092", "126"])
  const q = parseMiadiChronicleUri("miadi-chronicle://103/?view=wheel#scene=river")
  assert.deepEqual(q.segments, ["103"])
  assert.deepEqual(q.query, { view: "wheel" })
  assert.equal(q.fragment, "scene=river")
  // The fold rebuilds the href from the parsed parts, so the slash is gone
  // from the rendered link too — one canonical form reaches the resolver.
  assert.equal(
    transformDirectives("{{ miadi-chronicle://103/ }}"),
    "[103](miadi-chronicle://103)",
  )
})

test("rejects malformed input without throwing", () => {
  assert.equal(parseMiadiChronicleUri("https://example.com"), null)
  assert.equal(parseMiadiChronicleUri("miadi-chronicle://"), null)
  assert.equal(parseMiadiChronicleUri("miadi-chronicle:///"), null)
  assert.equal(parseMiadiChronicleUri("miadi-chronicle://bad segment"), null)
  assert.equal(parseMiadiChronicleUri("miadi-chronicle://103//126"), null)
  assert.equal(parseMiadiChronicleUri(""), null)
})

test("isMiadiChronicleUri guards scheme", () => {
  assert.equal(isMiadiChronicleUri("miadi-chronicle://126"), true)
  assert.equal(isMiadiChronicleUri("https://x"), false)
  assert.equal(isMiadiChronicleUri(undefined), false)
})

test("findDirectives extracts uri and options", () => {
  const ds = findDirectives('before {{ miadi-chronicle://126 | show=card, label="Mila gathering" }} after')
  assert.equal(ds.length, 1)
  assert.equal(ds[0].uri, "miadi-chronicle://126")
  assert.deepEqual(ds[0].options, { show: "card", label: "Mila gathering" })
})

test("transformDirectives folds options into mc.* link", () => {
  const out = transformDirectives('{{ miadi-chronicle://126 | show=card, label="Mila gathering" }}')
  assert.equal(out, "[Mila gathering](miadi-chronicle://126?mc.show=card&mc.label=Mila%20gathering)")
})

test("transformDirectives preserves query and fragment", () => {
  const out = transformDirectives("{{ miadi-chronicle://092/126?view=wheel#scene=river | show=chip }}")
  assert.equal(out, "[092/126](miadi-chronicle://092/126?view=wheel&mc.show=chip#scene=river)")
})

test("transformDirectives leaves invalid directives literal", () => {
  const src = "{{ miadi-chronicle:// }} and {{ not-a-uri }}"
  assert.equal(transformDirectives(src), src)
})

test("round-trip: folded link re-parses with options", () => {
  const out = transformDirectives('{{ miadi-chronicle://024 | show=card, label="Commit" }}')
  const href = /\((miadi-chronicle:[^)]+)\)/.exec(out)[1]
  const p = parseMiadiChronicleUri(href)
  assert.deepEqual(p.options, { show: "card", label: "Commit" })
})

test("extractChronicleUris collects link + directive forms, deduped", () => {
  const md = [
    "[a](miadi-chronicle://126) text [b](miadi-chronicle://092/126?x=1#f)",
    "{{ miadi-chronicle://126 | show=card }} [c](https://example.com)",
  ].join("\n")
  const uris = extractChronicleUris(md)
  assert.deepEqual(uris.sort(), ["miadi-chronicle://092/126?x=1#f", "miadi-chronicle://126"].sort())
})

test("malformed percent-escapes decode as literals, never throw", () => {
  const p = parseMiadiChronicleUri("miadi-chronicle://126?x=%zz&y=%")
  assert.deepEqual(p.query, { x: "%zz", y: "%" })
  // directive path must not throw either
  const out = transformDirectives("{{ miadi-chronicle://126?x=% }}")
  assert.ok(out.includes("](miadi-chronicle://126?x=%25)"))
})

test("scheme matches case-insensitively (RFC 3986)", () => {
  assert.equal(isMiadiChronicleUri("MIADI-CHRONICLE://126"), true)
  const p = parseMiadiChronicleUri("Miadi-Chronicle://092/126")
  assert.deepEqual(p.segments, ["092", "126"])
})

test("unclosed directive stays literal — no prose swallowing", () => {
  const src =
    "A {{ miadi-chronicle://126 | show=card\n\nInnocent paragraph.\n\n{{ miadi-chronicle://092 | show=card }} tail"
  const out = transformDirectives(src)
  assert.ok(out.includes("Innocent paragraph."))
  assert.ok(out.startsWith("A {{ miadi-chronicle://126 | show=card"))
  assert.ok(out.includes("[092](miadi-chronicle://092?mc.show=card) tail"))
})

test("label metacharacters are escaped — no link forgery", () => {
  const out = transformDirectives('{{ miadi-chronicle://126 | label="x](https://evil.com)" }}')
  assert.ok(out.startsWith("[x\\](https://evil.com)]("))
  assert.ok(out.includes("](miadi-chronicle://126?mc.label=x%5D(https%3A%2F%2Fevil.com)"))
})

test("extractChronicleUris also catches autolinks", () => {
  const uris = extractChronicleUris("see <miadi-chronicle://092/126> inline")
  assert.deepEqual(uris, ["miadi-chronicle://092/126"])
})

test("directives inside code fences and inline code stay literal", () => {
  const src = [
    "prose {{ miadi-chronicle://126 }} more",
    "```",
    "{{ miadi-chronicle://092 | show=card }}",
    "```",
    "inline `{{ miadi-chronicle://024 }}` stays",
    "~~~",
    "{{ miadi-chronicle://011 }}",
    "~~~",
  ].join("\n")
  const out = transformDirectives(src)
  assert.match(out, /^prose \[126\]\(miadi-chronicle:\/\/126\) more/)
  assert.ok(out.includes("```\n{{ miadi-chronicle://092 | show=card }}\n```"))
  assert.ok(out.includes("`{{ miadi-chronicle://024 }}`"))
  assert.ok(out.includes("~~~\n{{ miadi-chronicle://011 }}\n~~~"))
})

console.log("\nmiadi-chronicle resolver")

test("resolves journey 092/126 with waypoint", () => {
  const { resolution } = resolveChronicleUri("miadi-chronicle://092/126#scene=river", ENTRIES)
  assert.equal(resolution.resolved, true)
  assert.equal(resolution.target.number, 126)
  assert.equal(resolution.target.route, "/chronicle/2026-07-13-episode-126-mila-ai-indigenous-gathering#scene=river")
  assert.equal(resolution.waypoints.length, 1)
  assert.equal(resolution.waypoints[0].number, 92)
  assert.equal(resolution.waypoints[0].route, "/chronicle/2026-06-24-episode-092-relational-accountability-in-practice")
})

test("zero-padding ignored on number match", () => {
  const { resolution } = resolveChronicleUri("miadi-chronicle://092", ENTRIES)
  assert.equal(resolution.target.matchedBy, "number")
  assert.equal(resolution.target.number, 92)
})

test("duplicate numbers resolve deterministically with alternates", () => {
  const { resolution } = resolveChronicleUri("miadi-chronicle://011", ENTRIES)
  assert.equal(resolution.resolved, true)
  assert.equal(resolution.target.name, "2026-05-11-episode-011-tushell-portal")
  assert.deepEqual(resolution.target.alternates, ["2026-05-11-episode-011-two-track-orchestration"])
})

test("slug matches only the true folder tail", () => {
  const { resolution } = resolveChronicleUri("miadi-chronicle://mila-ai-indigenous-gathering", ENTRIES)
  assert.equal(resolution.target.matchedBy, "slug")
  assert.equal(resolution.target.number, 126)
  // suffix of a slug must NOT match ("gathering" is not the folder slug)
  const loose = resolveChronicleUri("miadi-chronicle://gathering", ENTRIES)
  assert.equal(loose.resolution.resolved, false)
})

test("non-episode folder resolves by its slug", () => {
  const { resolution } = resolveChronicleUri("miadi-chronicle://autonomous-foundations-loop", ENTRIES)
  assert.equal(resolution.target.matchedBy, "slug")
  assert.equal(resolution.target.name, "2026-05-21-autonomous-foundations-loop")
})

test("date match", () => {
  const { resolution } = resolveChronicleUri("miadi-chronicle://2026-07-13", ENTRIES)
  assert.equal(resolution.target.matchedBy, "date")
  assert.equal(resolution.target.number, 126)
})

test("folder-name match wins over everything", () => {
  const { resolution } = resolveChronicleUri(
    "miadi-chronicle://2026-05-11-episode-011-two-track-orchestration", ENTRIES)
  assert.equal(resolution.target.matchedBy, "folder-name")
  assert.equal(resolution.target.alternates, undefined)
})

test("unresolvable waypoint does not fail the target", () => {
  const { resolution } = resolveChronicleUri("miadi-chronicle://999/126", ENTRIES)
  assert.equal(resolution.resolved, true)
  assert.equal(resolution.target.number, 126)
  assert.equal(resolution.waypoints[0].resolved, false)
})

test("unresolvable target reports resolved:false", () => {
  const { resolution } = resolveChronicleUri("miadi-chronicle://999/does-not-exist", ENTRIES)
  assert.equal(resolution.resolved, false)
  assert.equal(resolution.target.resolved, false)
})


// --- artifact references: the inventory shape (SPEC §7) ---

test("reserved artifact segment triggers the inventory shape and is stripped", () => {
  const parsed = parseMiadiChronicleUri("miadi-chronicle://311/services-inventory")
  assert.equal(isInventoryRef(parsed), true)
  assert.deepEqual(inventoryEpisodeSegments(parsed), ["311"])
})

test("mc.show=inventory triggers without touching the path", () => {
  const parsed = parseMiadiChronicleUri("miadi-chronicle://311?mc.show=inventory")
  assert.equal(isInventoryRef(parsed), true)
  assert.deepEqual(inventoryEpisodeSegments(parsed), ["311"])
})

test("a sole artifact segment stays an ordinary (unresolved) episode path", () => {
  const parsed = parseMiadiChronicleUri(`miadi-chronicle://${INVENTORY_ARTIFACT_SEGMENT}`)
  assert.equal(isInventoryRef(parsed), true)
  assert.deepEqual(inventoryEpisodeSegments(parsed), [INVENTORY_ARTIFACT_SEGMENT])
})

test("ordinary episode references are not inventory references", () => {
  const parsed = parseMiadiChronicleUri("miadi-chronicle://092/126?mc.show=card")
  assert.equal(isInventoryRef(parsed), false)
  assert.deepEqual(inventoryEpisodeSegments(parsed), ["092", "126"])
})

test("waypoints survive artifact stripping", () => {
  const parsed = parseMiadiChronicleUri("miadi-chronicle://092/126/services-inventory")
  assert.equal(isInventoryRef(parsed), true)
  assert.deepEqual(inventoryEpisodeSegments(parsed), ["092", "126"])
})


// --- artifact references: the diagram shape (SPEC §7.2b) ---

test("explicit diagrams segment is detected and stripped", () => {
  const parsed = parseMiadiChronicleUri("miadi-chronicle://311/diagrams/relational-factory")
  assert.equal(isExplicitDiagramRef(parsed), true)
  assert.deepEqual(diagramEpisodeSegments(parsed), ["311"])
  assert.equal(diagramName(parsed), "relational-factory")
})

test("mc.show=diagram marks the shape without the segment", () => {
  const parsed = parseMiadiChronicleUri("miadi-chronicle://311/relational-factory?mc.show=diagram")
  assert.equal(isExplicitDiagramRef(parsed), true)
  assert.deepEqual(diagramEpisodeSegments(parsed), ["311"])
})

test("bare two-segment form is a candidate, not an explicit diagram", () => {
  const parsed = parseMiadiChronicleUri("miadi-chronicle://311/relational-factory")
  assert.equal(isExplicitDiagramRef(parsed), false)
  assert.equal(isDiagramCandidate(parsed), true)
  assert.deepEqual(diagramEpisodeSegments(parsed), ["311"])
  assert.equal(diagramName(parsed), "relational-factory")
})

test("diagram name sheds its .smdf.json suffix; single segments are no candidates", () => {
  const parsed = parseMiadiChronicleUri("miadi-chronicle://311/diagrams/x.smdf.json")
  assert.equal(diagramName(parsed), "x")
  assert.equal(isDiagramCandidate(parseMiadiChronicleUri("miadi-chronicle://311")), false)
})

rmSync(outDir, { recursive: true, force: true })
console.log(`\n${passed} tests passed`)
