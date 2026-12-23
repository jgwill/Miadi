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
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
// Inside the repo, so the emitted dsl.js resolves @miadi/inquiry-weave/references
// from node_modules (jgwill/Miadi#713: dsl.ts re-exports the package).
mkdirSync(join(repoRoot, "node_modules/.cache"), { recursive: true })
const outDir = mkdtempSync(join(repoRoot, "node_modules/.cache/miadi-dsl-test-"))

execSync(
  `npx tsc app/chronicle/lib/dsl.ts app/chronicle/lib/resolveRef.ts app/chronicle/lib/inventoryRef.ts app/chronicle/lib/diagramRef.ts app/chronicle/lib/wheelListRef.ts app/chronicle/lib/wheelRefView.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`,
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
const { resolveChronicleUri, episodeNumberRoute } = await import(pathToFileURL(join(outDir, "resolveRef.js")).href)
const { isInventoryRef, inventoryEpisodeSegments, INVENTORY_ARTIFACT_SEGMENT } = await import(
  pathToFileURL(join(outDir, "inventoryRef.js")).href,
)
const { isExplicitDiagramRef, isDiagramCandidate, diagramEpisodeSegments, diagramName } = await import(
  pathToFileURL(join(outDir, "diagramRef.js")).href,
)
const { parseWheelRefUri, isWheelRefUri, expandWheelShortForm, extractWheelRefs, canonicalWheelRef, expandCeremonyPrefixes } = dsl
const { wheelListKind, wheelListEpisodeSegments } = await import(pathToFileURL(join(outDir, "wheelListRef.js")).href)
const { matchCeremonyId, hiddenView, ceremonyViewOf, circleViewOf } = await import(
  pathToFileURL(join(outDir, "wheelRefView.js")).href,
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
    "[103](miadi-chronicle:103)",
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
  assert.equal(out, "[Mila gathering](miadi-chronicle:126?mc.show=card&mc.label=Mila%20gathering)")
})

test("transformDirectives preserves query and fragment", () => {
  const out = transformDirectives("{{ miadi-chronicle://092/126?view=wheel#scene=river | show=chip }}")
  assert.equal(out, "[092/126](miadi-chronicle:092/126?view=wheel&mc.show=chip#scene=river)")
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
  assert.ok(out.includes("](miadi-chronicle:126?x=%25)"))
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
  assert.ok(out.includes("[092](miadi-chronicle:092?mc.show=card) tail"))
})

test("label metacharacters are escaped — no link forgery", () => {
  const out = transformDirectives('{{ miadi-chronicle://126 | label="x](https://evil.com)" }}')
  assert.ok(out.startsWith("[x\\](https://evil.com)]("))
  assert.ok(out.includes("](miadi-chronicle:126?mc.label=x%5D%28https%3A%2F%2Fevil.com%29)"), out)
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
  assert.match(out, /^prose \[126\]\(miadi-chronicle:126\) more/)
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

test("a bare number opens its episode's room", () => {
  assert.equal(episodeNumberRoute("126", ENTRIES), "/chronicle/2026-07-13-episode-126-mila-ai-indigenous-gathering")
  assert.equal(episodeNumberRoute("092", ENTRIES), "/chronicle/2026-06-24-episode-092-relational-accountability-in-practice")
  assert.equal(episodeNumberRoute("011", ENTRIES), "/chronicle/2026-05-11-episode-011-tushell-portal")
})

test("a bare number opens a page of its episode", () => {
  const room = "/chronicle/2026-07-13-episode-126-mila-ai-indigenous-gathering"
  assert.equal(episodeNumberRoute("126", ENTRIES, ["threads"]), `${room}/threads`)
  assert.equal(episodeNumberRoute("126", ENTRIES, ["threads", "P 2/b"]), `${room}/threads/P%202%2Fb`)
  assert.equal(episodeNumberRoute("9999", ENTRIES, ["threads"]), null)
})

test("a number no episode holds opens nothing", () => {
  assert.equal(episodeNumberRoute("9999", ENTRIES), null)
  assert.equal(episodeNumberRoute("126", []), null)
})

test("a folder named only with digits keeps its own room", () => {
  assert.equal(episodeNumberRoute("777", [{ ...ENTRIES[0], name: "777", number: 777 }]), null)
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

// ── Wheel references: ceremonies and circles (SPEC §9, jgwill/Miadi#680) ──

const UUID = "cede9d8f-8161-4a12-b7f3-d3a1c78b7c2b"
const CIRCLE = "circle:1790153219791:zv10r2"

test("wheel URIs carry the wheel id verbatim, rootless or with //", () => {
  assert.deepEqual(
    [parseWheelRefUri(`miadi-ceremony:${UUID}`).id, parseWheelRefUri(`miadi-ceremony://${UUID}/`).id],
    [UUID, UUID],
  )
  const circle = parseWheelRefUri(`miadi-circle:${CIRCLE}?mc.show=card&mc.label=The%20circle#x`)
  assert.equal(circle.kind, "circle")
  assert.equal(circle.id, CIRCLE)
  assert.deepEqual(circle.options, { show: "card", label: "The circle" })
  assert.equal(circle.fragment, "x")
  assert.equal(parseWheelRefUri("miadi-ceremony:ceremony:ep326:ilex-mobile-successor:001").id, "ceremony:ep326:ilex-mobile-successor:001")
  assert.equal(parseWheelRefUri("MIADI-CIRCLE:circle:1:2").kind, "circle")
})

test("malformed wheel URIs return null, and only the two schemes count", () => {
  for (const bad of ["miadi-ceremony:", "miadi-ceremony:a b", "miadi-circle:x::y", "miadi-chronicle:349"]) {
    assert.equal(parseWheelRefUri(bad), null, bad)
  }
  assert.equal(isWheelRefUri("miadi-circle:x"), true)
  assert.equal(isWheelRefUri("miadi-chronicle:349"), false)
})

test("short forms expand by syntax alone", () => {
  assert.equal(expandWheelShortForm("circle", "1790153219791:zv10r2"), CIRCLE)
  assert.equal(expandWheelShortForm("ceremony", "cede9d8f"), "cede9d8f")
  assert.equal(expandWheelShortForm("ceremony", UUID), UUID)
  assert.equal(expandWheelShortForm("ceremony", "1790000000000:ab12c"), "ceremony:1790000000000:ab12c")
})

test("directives fold into canonical links; code spans stay literal", () => {
  const out = transformDirectives(
    `{{ circle:1790153219791:zv10r2 }} {{ ceremony:cede9d8f | show=card, label="the [Asterion] circle" }} {{ miadi-ceremony:${UUID} }} \`{{ circle:inert:1 }}\``,
  )
  assert.ok(out.includes(`[circle](miadi-circle:${CIRCLE})`), out)
  assert.ok(out.includes("[the \\[Asterion\\] circle](miadi-ceremony:cede9d8f?mc.show=card&mc.label=the%20%5BAsterion%5D%20circle)"), out)
  assert.ok(out.includes(`[ceremony](miadi-ceremony:${UUID})`), out)
  assert.ok(out.includes("`{{ circle:inert:1 }}`"), out)
})

test("extractWheelRefs finds directives, inline links, autolinks and definitions", () => {
  const refs = extractWheelRefs(
    `{{ circle:1790153219791:zv10r2 }} [a](miadi-ceremony:cede9d8f) <miadi-ceremony://${UUID}/> [b][r]\n\n[r]: miadi-circle:circle:1:2\n`,
  )
  assert.deepEqual(
    refs.map((r) => canonicalWheelRef(r.kind, r.id)).sort(),
    [`miadi-ceremony:${UUID}`, "miadi-ceremony:cede9d8f", "miadi-circle:circle:1:2", `miadi-circle:${CIRCLE}`].sort(),
  )
})

test("episode lists: a reserved last segment, never the only one", () => {
  const ceremonies = parseMiadiChronicleUri("miadi-chronicle:349/ceremonies")
  assert.equal(wheelListKind(ceremonies), "ceremonies")
  assert.deepEqual(wheelListEpisodeSegments(ceremonies), ["349"])
  assert.equal(wheelListKind(parseMiadiChronicleUri("miadi-chronicle://349/circles")), "circles")
  assert.equal(wheelListKind(parseMiadiChronicleUri("miadi-chronicle:ceremonies")), null)
  assert.equal(wheelListKind(parseMiadiChronicleUri("miadi-chronicle:349")), null)
})

test("a ceremony prefix names one ceremony for everyone, or nothing", () => {
  const ids = [UUID, "cede9d8f-0000-4000-8000-000000000000", "b8f931ce-f572-4f51-a4d2-8cbd77f024b4", "ceremony:1790:ab"]
  assert.deepEqual(matchCeremonyId("ceremony:1790:ab", ids), { id: "ceremony:1790:ab" })
  assert.deepEqual(matchCeremonyId("b8f931ce", ids), { id: "b8f931ce-f572-4f51-a4d2-8cbd77f024b4" })
  assert.deepEqual(matchCeremonyId("cede9d8f", ids), { ambiguous: true })
  assert.deepEqual(matchCeremonyId("cede9d8f-8161", ids), { id: UUID })
  assert.deepEqual(matchCeremonyId("b8f931c", ids), {}, "shorter than 8 names nothing")
  assert.deepEqual(matchCeremonyId("ffffffff", ids), {})
})

test("a hidden view carries nothing the record says", () => {
  const view = hiddenView("ceremony", UUID)
  assert.deepEqual(Object.keys(view).sort(), ["id", "kind", "readable", "route"])
  assert.equal(view.route, `/ceremony/${UUID}`)
  assert.deepEqual(Object.keys(hiddenView("ceremony", "cede9d8f", true)).sort(), ["ambiguous", "id", "kind", "readable", "route"])
  assert.equal(hiddenView("circle", CIRCLE).route, `/circles/${encodeURIComponent(CIRCLE)}`)
})

test("readable views link the ceremony, its episode and its circle", () => {
  const view = ceremonyViewOf(
    { id: UUID, type: "talking_circle", direction: "east", intentions: ["x"] },
    { closed: true, episode: { path: "2026-06-21-episode-074-x", number: 74 }, circle: { id: CIRCLE, name: "Episode 74 circle" } },
  )
  assert.equal(view.route, `/ceremony/${UUID}`)
  assert.equal(view.episode.route, "/chronicle/2026-06-21-episode-074-x")
  assert.equal(view.circle.route, `/circles/${encodeURIComponent(CIRCLE)}`)
  assert.equal(view.closed, true)
  const circle = circleViewOf({ id: CIRCLE, name: "c", active: true }, { openHref: "/circles/x?episode_path=y" })
  assert.equal(circle.openHref, "/circles/x?episode_path=y")
  assert.equal("intention" in circleViewOf({ id: CIRCLE, name: "c", active: false }), false)
})

test("saving completes a ceremony prefix to its whole id, outside code only", () => {
  const ids = [UUID, "b8f931ce-f572-4f51-a4d2-8cbd77f024b4", "cede9d8f-0000-4000-8000-000000000000"]
  const resolve = (p) => matchCeremonyId(p, ids).id ?? null
  const { text, expanded } = expandCeremonyPrefixes(
    "{{ ceremony:b8f931ce | show=card }} [a](miadi-ceremony:b8f931ce-f572) {{ ceremony:cede9d8f }} `{{ ceremony:b8f931ce }}` {{ miadi-ceremony:" + UUID + " }}",
    resolve,
  )
  assert.equal(expanded, 2)
  assert.ok(text.startsWith("{{ ceremony:b8f931ce-f572-4f51-a4d2-8cbd77f024b4 | show=card }}"), text)
  assert.ok(text.includes("[a](miadi-ceremony:b8f931ce-f572-4f51-a4d2-8cbd77f024b4)"), text)
  assert.ok(text.includes("{{ ceremony:cede9d8f }}"), "an ambiguous prefix is kept as written")
  assert.ok(text.includes("`{{ ceremony:b8f931ce }}`"), "code stays literal")
})

// ── jgwill/Miadi#680 review findings ──

test("F2: an unclosed directive over a long run of spaces stays linear", () => {
  for (const text of ["{{ circle:abc |" + " ".repeat(20000), "{{ miadi-chronicle:349 |" + "\t".repeat(20000), "`".repeat(5000)]) {
    const t = performance.now()
    transformDirectives(text)
    extractWheelRefs(text)
    expandCeremonyPrefixes(text, () => null)
    assert.ok(performance.now() - t < 250, `took ${(performance.now() - t).toFixed(0)} ms`)
  }
})

test("F3: the reference scan finds titles, quoted definitions, next-line destinations", () => {
  const ids = extractWheelRefs('[x](miadi-circle:circle:1:a "title")\n\n> [r]: miadi-ceremony:ceremony:1:b\n\n[y](\nmiadi-circle:circle:2:c\n). See miadi-circle:circle:3:d.').map((r) => r.id)
  assert.deepEqual(ids.sort(), ["ceremony:1:b", "circle:1:a", "circle:2:c", "circle:3:d"])
})

test("F4: a label's parentheses cannot close the link early", () => {
  assert.equal(transformDirectives('{{ circle:1:a | label="a)b" }}'), "[a)b](miadi-circle:circle:1:a?mc.label=a%29b)")
  assert.equal(transformDirectives('{{ miadi-chronicle:349 | label="x (y)" }}'), "[x (y)](miadi-chronicle:349?mc.label=x%20%28y%29)")
})

test("F5: saving leaves indented code, nested fences and HTML comments as written", () => {
  const ids = [UUID]
  const doc = "{{ ceremony:cede9d8f }}\n\n    {{ ceremony:cede9d8f }}\n\n````\n```\n{{ ceremony:cede9d8f }}\n```\n````\n<!-- {{ ceremony:cede9d8f }} -->\n"
  const { text, expanded } = expandCeremonyPrefixes(doc, (p) => matchCeremonyId(p, ids).id ?? null)
  assert.equal(expanded, 1)
  assert.equal(text.split(UUID).length - 1, 1)
  assert.ok(text.startsWith(`{{ ceremony:${UUID} }}`))
})

test("F6: an explicit diagram or another mc.show keeps its shape over a list", () => {
  assert.equal(wheelListKind(parseMiadiChronicleUri("miadi-chronicle:311/diagrams/circles")), null)
  assert.equal(wheelListKind(parseMiadiChronicleUri("miadi-chronicle:311/circles?mc.show=diagram")), null)
  assert.equal(wheelListKind(parseMiadiChronicleUri("miadi-chronicle:311/ceremonies?mc.show=inventory")), null)
  assert.equal(wheelListKind(parseMiadiChronicleUri("miadi-chronicle:311/ceremonies?mc.show=card")), "ceremonies")
})

rmSync(outDir, { recursive: true, force: true })
console.log(`\n${passed} tests passed`)
