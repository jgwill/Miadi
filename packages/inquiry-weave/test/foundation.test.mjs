import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse } from "yaml"
import {
  attachEpisodeFoundation,
  EpisodeServiceError,
  extractFoundationSlugs,
  findTextReferences,
  foundationLookupFromDir,
  foundationRoute,
  listEpisodeFoundations,
  mintEpisode,
  removeEpisodeFoundation,
  parseFoundationUri,
  parseMiadiChronicleUri,
  resolveFoundationRefForTerminal,
  resolveForTerminal,
  transformDirectives,
} from "../dist/index.js"
import * as references from "../dist/references.js"
import { git, makeChronicleRepos, makeWheel } from "./door-fixtures.mjs"

const SLUG = "resource-addressing-and-terminal-hypermedia"
const REFS = ["jgwill/Miadi#713"]

// ── Grammar ──────────────────────────────────────────────────────────────────

test("a foundation address is rootless, keeps the slug's case, and names a file and a place in it", () => {
  const p = parseFoundationUri(`miadi-foundation://${SLUG}/synthesis.md?mc.show=card#the-through-line`)
  assert.equal(p.slug, SLUG)
  assert.equal(p.file, "synthesis.md")
  assert.deepEqual(p.options, { show: "card" })
  assert.equal(p.fragment, "the-through-line")
  assert.equal(p.canonical, `miadi-foundation:${SLUG}/synthesis.md?mc.show=card#the-through-line`)
  assert.equal(parseFoundationUri("MIADI-FOUNDATION:hAWK").slug, "hAWK")
  assert.equal(parseFoundationUri(`miadi-foundation:${SLUG}/`).file, undefined, "a trailing slash names the packet")
  assert.equal(foundationRoute(p), `/foundations/${SLUG}/synthesis.md#the-through-line`)
})

test("a foundation address cannot walk out of its packet or carry a control character", () => {
  for (const bad of [
    "miadi-foundation:..",
    "miadi-foundation:../etc",
    `miadi-foundation:${SLUG}/../x`,
    `miadi-foundation:${SLUG}/.git/config`,
    "miadi-foundation:a..b",
    "miadi-foundation:",
    `miadi-foundation:${SLUG}#\u001b]8;;x\u0007`,
    `miadi-foundation:${SLUG}?q=\u009b`,
  ]) {
    assert.equal(parseFoundationUri(bad), null, bad)
  }
})

test("an episode's own packet is an artifact of the episode, even when its topic spells a reserved word", () => {
  const own = parseMiadiChronicleUri("miadi-chronicle:550/foundations/screenwalk")
  assert.equal(own.artifact, "foundations")
  assert.equal(own.artifactName, "screenwalk")
  assert.deepEqual(own.episodeSegments, ["550"])
  const list = parseMiadiChronicleUri("miadi-chronicle:550/foundations")
  assert.equal(list.artifact, "foundations")
  assert.equal(list.artifactName, undefined)
  assert.deepEqual(list.episodeSegments, ["550"])
  const reserved = parseMiadiChronicleUri("miadi-chronicle:550/foundations/plans")
  assert.equal(reserved.artifact, "foundations")
  assert.equal(reserved.artifactName, "plans")
  const dotted = parseMiadiChronicleUri("miadi-chronicle:550/foundations/..")
  assert.notEqual(dotted.artifactName, "..")
})

// ── Text ─────────────────────────────────────────────────────────────────────

test("the scanner finds every form of a foundation reference, and none inside code", () => {
  const text = [
    `Grounded in miadi-foundation:${SLUG}.`,
    `[the synthesis](miadi-foundation:${SLUG}/synthesis.md) and <miadi-foundation:lattice>`,
    `{{ foundation:hAWK | label="HAWK" }} {{ miadi-foundation://lattice | show=card }}`,
    "`miadi-foundation:not-this-one`",
  ].join("\n")
  const refs = findTextReferences(text).filter((r) => r.kind === "foundation")
  assert.deepEqual(
    refs.map((r) => [r.form, r.uri, r.label ?? null]),
    [
      ["bare", `miadi-foundation:${SLUG}`, null],
      ["link", `miadi-foundation:${SLUG}/synthesis.md`, "the synthesis"],
      ["autolink", "miadi-foundation:lattice", null],
      ["directive", "miadi-foundation:hAWK", "HAWK"],
      ["directive", "miadi-foundation://lattice", null],
    ],
  )
  assert.equal(refs[4].options.show, "card")
})

test("directives fold into rootless links, a hostile label cannot forge one, and code stays literal", () => {
  assert.equal(transformDirectives("{{ foundation:lattice }}"), "[lattice](miadi-foundation:lattice)")
  assert.equal(
    transformDirectives(`{{ miadi-foundation://${SLUG}/synthesis.md#x | show=card }}`),
    `[${SLUG}/synthesis.md](miadi-foundation:${SLUG}/synthesis.md?mc.show=card#x)`,
  )
  assert.equal(
    transformDirectives('{{ foundation:lattice | label="x](https://evil)" }}'),
    "[x\\](https://evil)](miadi-foundation:lattice?mc.label=x%5D%28https%3A%2F%2Fevil%29)",
  )
  assert.equal(transformDirectives("`{{ foundation:lattice }}`"), "`{{ foundation:lattice }}`")
  assert.equal(transformDirectives("{{ foundation:../etc }}"), "{{ foundation:../etc }}")
  assert.equal(transformDirectives("{{ miadi-chronicle://126 | label=Mila }}"), "[Mila](miadi-chronicle:126?mc.label=Mila)")
  assert.deepEqual(extractFoundationSlugs(`{{ foundation:hAWK }} and miadi-foundation:${SLUG}. and \`x\``).sort(), [SLUG, "hAWK"].sort())
})

test("the references subpath carries the address layer alone", () => {
  for (const name of ["parseFoundationUri", "parseMiadiChronicleUri", "parseWheelRefUri", "findTextReferences", "transformDirectives", "expandCeremonyPrefixes"]) {
    assert.equal(typeof references[name], "function", name)
  }
  assert.equal(references.attachEpisodeFoundation, undefined, "no episode door in the pure subpath")
  assert.equal(references.resolveForTerminal, undefined, "no terminal resolver in the pure subpath")
})

// ── Terminal ─────────────────────────────────────────────────────────────────

test("a foundation opens on every front, and on this host's file when the root holds it", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "foundations-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, SLUG), { recursive: true })
  await writeFile(join(root, SLUG, "README.md"), "# Resource Addressing\n")
  const bases = { local: "http://127.0.0.1:3335", public: "https://front.example/" }
  const result = await resolveFoundationRefForTerminal(`miadi-foundation:${SLUG}`, { bases, foundationsRoot: root })
  assert.deepEqual(result.destinations.map((d) => d.label), ["foundation·local", "foundation·public", "file·readme"])
  assert.equal(result.shareable, `https://front.example/foundations/${SLUG}`)
  assert.equal(result.path, join(root, SLUG, "README.md"))
  const missing = await resolveFoundationRefForTerminal(`miadi-foundation:${SLUG}/nope.md`, { bases, foundationsRoot: root })
  assert.equal(missing.path, null)
  assert.equal(await resolveFoundationRefForTerminal("miadi-foundation:../x", { bases }), null)
})

// ── Episode door ─────────────────────────────────────────────────────────────

async function setup(t, wheelOptions = {}) {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel(wheelOptions)
  const packets = await mkdtemp(join(tmpdir(), "packets-"))
  await mkdir(join(packets, SLUG), { recursive: true })
  await writeFile(join(packets, SLUG, "README.md"), "# Resource Addressing & Terminal Hypermedia\n\nbody\n")
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
    await rm(packets, { recursive: true, force: true })
  })
  const ctx = {
    chronicleRoot: repos.chronicleRoot,
    inquiryRoot: join(repos.base, "inquiry-root"),
    wheelUrl: wheel.url,
    now: () => new Date("2026-10-02T12:00:00Z"),
    foundationLookup: foundationLookupFromDir(packets, "0.1.6"),
  }
  return { repos, wheel, ctx }
}

const manifestOf = async (dir) => parse(await readFile(join(dir, "episode.yaml"), "utf8"))

test("a packet enters an episode: manifest entry with the version read, knowledge node, episode→foundation edge, landed", async (t) => {
  const { repos, wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "first", goal: "g", references: REFS, number: 1 })
  assert.equal(ep.ok, true)

  const result = await attachEpisodeFoundation(ctx, "ep1", { foundation: `miadi-foundation:${SLUG}/synthesis.md` })
  assert.deepEqual(result.entry, {
    slug: SLUG,
    source: "package",
    version: "0.1.6",
    title: "Resource Addressing & Terminal Hypermedia",
    relation: "grounded-by",
    added: "2026-10-02T12:00:00.000Z",
  })
  assert.deepEqual((await manifestOf(ep.identity.dir)).foundations, [result.entry])
  const node = wheel.store.nodes.get(`foundation:${SLUG}`)
  assert.equal(node.type, "knowledge")
  assert.equal(node.metadata.kind, "miadi_foundation")
  assert.equal(node.metadata.version, "0.1.6")
  const edge = wheel.store.edges.find((e) => e.to_id === `foundation:${SLUG}`)
  assert.equal(edge.from_id, `chronicle:${ep.identity.name}`)
  assert.equal(edge.relationship_type, "grounded-by")
  assert.deepEqual([result.wheel.node.state, result.wheel.edge.state], ["created", "created"])
  assert.equal(result.ok, true)
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%s%n%b"), /ep1: foundation Resource Addressing[\s\S]*miadi-foundation:resource-addressing-and-terminal-hypermedia \(@miadi\/foundations 0\.1\.6\)/)

  const again = await attachEpisodeFoundation(ctx, "ep1", { foundation: SLUG, relation: "argues-with" })
  assert.equal(again.manifest.created, false)
  assert.equal(again.manifest.wrote, false)
  assert.equal(again.entry.relation, "grounded-by")
  assert.match(again.relationNote, /kept 'grounded-by'/)
  assert.deepEqual([again.wheel.node.state, again.wheel.edge.state], ["already-present", "already-present"])
  assert.equal(wheel.store.edges.filter((e) => e.to_id === `foundation:${SLUG}`).length, 1)

  const listed = await listEpisodeFoundations(ctx, "ep1")
  assert.deepEqual(listed.foundations.map((f) => [f.slug, f.declared]), [[SLUG, "foundations"]])
})

test("an episode holds its own packet only once it is written, keyed by the episode folder", async (t) => {
  const { wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "own", goal: "g", references: REFS, number: 2 })
  await assert.rejects(
    attachEpisodeFoundation(ctx, "ep2", { foundation: "screenwalk", source: "episode" }),
    (error) => error instanceof EpisodeServiceError && error.code === "foundation_not_found",
  )
  await mkdir(join(ep.identity.dir, "foundations", "screenwalk"), { recursive: true })
  await writeFile(join(ep.identity.dir, "foundations", "screenwalk", "README.md"), "# The Screenwalk as a Media Type\n")
  const result = await attachEpisodeFoundation(ctx, "ep2", { foundation: "screenwalk", source: "episode", relation: "authors" })
  assert.deepEqual(result.entry, {
    slug: "screenwalk",
    source: "episode",
    title: "The Screenwalk as a Media Type",
    path: "foundations/screenwalk",
    relation: "authors",
    added: "2026-10-02T12:00:00.000Z",
  })
  const node = wheel.store.nodes.get(`foundation:${ep.identity.name}/screenwalk`)
  assert.equal(node.metadata.source, "episode")
  assert.equal(node.metadata.episode_path, ep.identity.name)

  const resolved = await resolveForTerminal(
    "miadi-chronicle:2/foundations/screenwalk",
    [{ name: ep.identity.name, number: 2 }],
    ctx.chronicleRoot,
    { bases: { local: "http://127.0.0.1:3335" }, wheelUrl: "" },
  )
  assert.equal(resolved.artifact.path, join(ep.identity.dir, "foundations", "screenwalk", "README.md"))
  assert.equal(resolved.open, `http://127.0.0.1:3335/chronicle/${ep.identity.name}?file=foundations%2Fscreenwalk%2FREADME.md`)
})

test("refusals: an unknown packet, a malformed relation, a path for a name", async (t) => {
  const { ctx } = await setup(t)
  await mintEpisode(ctx, { title: "r", goal: "g", references: REFS, number: 3 })
  const code = (c) => (error) => error instanceof EpisodeServiceError && error.code === c
  await assert.rejects(attachEpisodeFoundation(ctx, "ep3", { foundation: "no-such-packet" }), code("foundation_not_found"))
  await assert.rejects(attachEpisodeFoundation(ctx, "ep3", { foundation: SLUG, relation: "Not Kebab" }), code("invalid_field"))
  await assert.rejects(attachEpisodeFoundation(ctx, "ep3", { foundation: "../etc" }), code("invalid_foundation"))
})

test("a wheel that is down leaves the edge pending and the manifest written", async (t) => {
  const { wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "down", goal: "g", references: REFS, number: 4 })
  await wheel.close()
  const result = await attachEpisodeFoundation(ctx, "ep4", { foundation: SLUG, land: false })
  assert.equal(result.wheel.node.state, "pending")
  assert.equal(result.wheel.edge.state, "pending")
  assert.equal(result.ok, false)
  assert.equal((await manifestOf(ep.identity.dir)).foundations[0].slug, SLUG)
})

test("a packet the episode wrote is held from its folder with the default relation, until a person removes it", async (t) => {
  const { wheel, repos, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "folder", goal: "g", references: REFS, number: 5 })
  for (const [topic, title] of [["miaco-decompose", "Miaco Decompose"], ["draft-notes", "Draft Notes"]]) {
    await mkdir(join(ep.identity.dir, "foundations", topic), { recursive: true })
    await writeFile(join(ep.identity.dir, "foundations", topic, "README.md"), `# ${title}\n`)
  }
  await writeFile(join(ep.identity.dir, "foundations", "loose.md"), "# not a packet\n")
  // A folder of files without a README is not a packet (#713 review, F1: ep026's foundations/gemini/).
  await mkdir(join(ep.identity.dir, "foundations", "gemini"), { recursive: true })
  await writeFile(join(ep.identity.dir, "foundations", "gemini", "STATUS.md"), "# status\n")

  const listed = await listEpisodeFoundations(ctx, "ep5")
  assert.deepEqual(listed.foundations.map((f) => [f.slug, f.source, f.relation, f.declared]), [
    ["draft-notes", "episode", "grounded-by", "folder"],
    ["miaco-decompose", "episode", "grounded-by", "folder"],
  ])
  assert.deepEqual(listed.topics.map((p) => [p.slug, p.title]), [["draft-notes", "Draft Notes"], ["miaco-decompose", "Miaco Decompose"]])

  const removed = await removeEpisodeFoundation(ctx, "ep5", { foundation: "draft-notes", source: "episode" })
  assert.equal(removed.manifest.notHeld, true)
  assert.equal(removed.wheel.state, "absent")
  assert.deepEqual((await manifestOf(ep.identity.dir)).foundations_not_held, ["draft-notes"])
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%s"), /ep5: foundation draft-notes no longer held/)
  assert.deepEqual((await listEpisodeFoundations(ctx, "ep5")).foundations.map((f) => f.slug), ["miaco-decompose"])
  const again = await removeEpisodeFoundation(ctx, "ep5", { foundation: "draft-notes", source: "episode" })
  assert.equal(again.manifest.wrote, false)

  const held = await attachEpisodeFoundation(ctx, "ep5", { foundation: "draft-notes", source: "episode" })
  assert.equal(held.entry.relation, "grounded-by")
  assert.equal((await manifestOf(ep.identity.dir)).foundations_not_held, undefined)
  assert.equal(wheel.store.edges.filter((e) => e.to_id === `foundation:${ep.identity.name}/draft-notes`).length, 1)
})

test("nothing behind a symlinked foundations/ is listed (#713 review, F4)", async (t) => {
  const { ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "linked", goal: "g", references: REFS, number: 7 })
  const outside = await mkdtemp(join(tmpdir(), "outside-"))
  t.after(() => rm(outside, { recursive: true, force: true }))
  await mkdir(join(outside, "secret"), { recursive: true })
  await writeFile(join(outside, "secret", "README.md"), "# Outside title\n")
  await symlink(outside, join(ep.identity.dir, "foundations"))
  const listed = await listEpisodeFoundations(ctx, "ep7")
  assert.deepEqual([listed.foundations, listed.topics], [[], []])
})

test("a person changes the relation in the manifest and on the edge; removing a packet takes its citation and its edge", async (t) => {
  const { wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "relate", goal: "g", references: [...REFS, `miadi-foundation:${SLUG}/synthesis.md`], number: 6 })
  await attachEpisodeFoundation(ctx, "ep6", { foundation: SLUG })
  const edgeOf = () => wheel.store.edges.find((e) => e.to_id === `foundation:${SLUG}` && e.from_id === `chronicle:${ep.identity.name}`)
  assert.equal(edgeOf().relationship_type, "grounded-by")

  await assert.rejects(
    attachEpisodeFoundation(ctx, "ep6", { foundation: SLUG, replaceRelation: true }),
    (error) => error instanceof EpisodeServiceError && error.code === "invalid_field",
  )
  const changed = await attachEpisodeFoundation(ctx, "ep6", { foundation: SLUG, relation: "argues-with", replaceRelation: true })
  assert.deepEqual(changed.manifest.filled, [])
  assert.equal(changed.manifest.wrote, true)
  assert.equal(changed.entry.relation, "argues-with")
  assert.equal(changed.relationNote, undefined)
  assert.equal(changed.wheel.edge.state, "refreshed")
  assert.equal(edgeOf().relationship_type, "argues-with")
  assert.equal((await manifestOf(ep.identity.dir)).foundations[0].relation, "argues-with")

  const removed = await removeEpisodeFoundation(ctx, "ep6", { foundation: `miadi-foundation:${SLUG}` })
  assert.deepEqual(removed.manifest.removed.map((e) => e.slug), [SLUG])
  assert.equal(removed.manifest.notHeld, true)
  assert.equal(removed.wheel.state, "deleted")
  assert.equal(edgeOf(), undefined)
  assert.ok(wheel.store.nodes.get(`foundation:${SLUG}`), "the packet node stays")
  // The citation of one file stays as written; the packet is set aside (#713 review, F2, F3).
  const manifest = await manifestOf(ep.identity.dir)
  assert.equal(manifest.foundations, undefined)
  assert.deepEqual(manifest.references, [...REFS, `miadi-foundation:${SLUG}/synthesis.md`])
  assert.deepEqual(manifest.foundations_not_held, [`miadi-foundation:${SLUG}`])
  assert.deepEqual((await listEpisodeFoundations(ctx, "ep6")).foundations, [])

  await attachEpisodeFoundation(ctx, "ep6", { foundation: SLUG })
  const again = await manifestOf(ep.identity.dir)
  assert.equal(again.foundations_not_held, undefined)
  assert.equal(again.foundations.length, 1)
  assert.equal(edgeOf().relationship_type, "grounded-by")
})

test("a wheel without the edge door is pending, not absent (#713 review, F7)", async (t) => {
  const { ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "old wheel", goal: "g", references: REFS, number: 8 })
  await attachEpisodeFoundation(ctx, "ep8", { foundation: SLUG, land: false })
  const html404 = async () => new Response("<html>404</html>", { status: 404, headers: { "content-type": "text/html" } })
  const removed = await removeEpisodeFoundation({ ...ctx, fetchImpl: html404 }, "ep8", { foundation: SLUG, land: false })
  assert.equal(removed.wheel.state, "pending")
  assert.equal(removed.ok, false)
  assert.equal((await manifestOf(ep.identity.dir)).foundations, undefined)
})

// ── Review findings (jgwill/Miadi#713) ───────────────────────────────────────

test("linking bare mentions leaves definitions, links, autolinks and URLs as written (F2)", () => {
  const { linkBareReferences } = references
  for (const text of [
    "[p]: miadi-foundation:lattice",
    "[docs](https://example.org/page#miadi-chronicle:550)",
    "<https://example.org/page#miadi-foundation:lattice>",
    "see https://example.org/?q=x#miadi-chronicle:550 here",
    "[x miadi-chronicle:2](https://a.example)",
    "word!miadi-chronicle:5",
  ]) {
    assert.equal(linkBareReferences(text), text, text)
  }
  assert.equal(linkBareReferences("(miadi-chronicle:5)"), "([miadi-chronicle:5](miadi-chronicle:5))")
  assert.equal(findTextReferences("[p]: miadi-foundation:lattice").length, 0, "a definition alone is no bare mention")
})

test("long lines stay linear: thousands of mentions, the scanner and the bare pass (F3)", () => {
  const line = "miadi-foundation:a ".repeat(16000)
  let t = Date.now()
  assert.equal(findTextReferences(line).length, 16000)
  assert.ok(Date.now() - t < 2000, `scanner ${Date.now() - t} ms`)
  t = Date.now()
  references.linkBareReferences(line)
  assert.ok(Date.now() - t < 3000, `bare pass ${Date.now() - t} ms`)
})

test("a README title is found by a line scan, fast on a hostile heading, CommonMark on closing hashes (F4)", async () => {
  const { readmeTitle } = await import("../dist/index.js")
  const t = Date.now()
  assert.equal(readmeTitle("# a" + " ".repeat(40000) + "b"), "a" + " ".repeat(40000) + "b")
  assert.ok(Date.now() - t < 200)
  assert.equal(readmeTitle("intro\n# Title ##  \nbody"), "Title")
  assert.equal(readmeTitle("# C#"), "C#")
  assert.equal(readmeTitle("#nope\n## two"), undefined)
})

test("a packet listed by hand as a scalar is already held, and values are written quoted (F7, F13)", async (t) => {
  const { ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "scalar", goal: "g", references: REFS, number: 5 })
  const path = join(ep.identity.dir, "episode.yaml")
  await writeFile(path, (await readFile(path, "utf8")) + `foundations:\n  - ${SLUG}\n`)
  const result = await attachEpisodeFoundation(ctx, "ep5", { foundation: SLUG, land: false })
  assert.equal(result.manifest.created, false)
  assert.equal(result.manifest.wrote, false)
  // A person's relation makes it a full entry, with no invented `added` (#713 review, F5).
  const related = await attachEpisodeFoundation(ctx, "ep5", { foundation: SLUG, relation: "extends", replaceRelation: true, land: false })
  assert.deepEqual(related.manifest.replaced, ["relation"])
  assert.deepEqual(related.manifest.filled, ["version", "title"])
  assert.deepEqual((await manifestOf(ep.identity.dir)).foundations, [
    { slug: SLUG, source: "package", version: "0.1.6", title: "Resource Addressing & Terminal Hypermedia", relation: "extends" },
  ])

  const other = await mintEpisode(ctx, { title: "quoted", goal: "g", references: REFS, number: 6 })
  const otherPath = join(other.identity.dir, "episode.yaml")
  await writeFile(otherPath, (await readFile(otherPath, "utf8")) + "foundations: # grounding we stand on\n")
  await attachEpisodeFoundation(ctx, "ep6", { foundation: SLUG, land: false })
  const written = await readFile(otherPath, "utf8")
  assert.match(written, /added: '2026-10-02T12:00:00.000Z'/)
  assert.match(written, /version: '0\.1\.6'/)
  assert.match(written, /# grounding we stand on/)
})

test("prototype names and named diagrams are not artifacts (F14)", () => {
  assert.equal(parseMiadiChronicleUri("miadi-chronicle:550/constructor").artifact, null)
  assert.equal(parseMiadiChronicleUri("miadi-chronicle:550?mc.show=toString").artifact, null)
  assert.equal(parseMiadiChronicleUri("miadi-chronicle:550/diagrams/foundations").artifact, null)
})

test("verification: a mention inside any link text stays as written; destinations keep options and lose escapes (#713 V3, V4, V7)", () => {
  const { linkBareReferences } = references
  for (const text of [
    "[see [x] miadi-chronicle:1](https://example.com)",
    "[see miadi-chronicle:1][ref]\n\n[ref]: https://a.example",
    "[about miadi-chronicle:1][]",
    "[see miadi-chronicle:1](https://en.wikipedia.org/wiki/A_(b)_(c))",
  ]) {
    assert.equal(linkBareReferences(text), text, text)
  }
  const refs = findTextReferences("[x](miadi-chronicle:29\\_a) [y](miadi-ceremony:cede9d8f?mc.label=G#seat) [z](miadi-chronicle:1?mc.label=a&amp;b)")
  assert.deepEqual(refs.map((r) => r.href), ["miadi-chronicle:29_a", "miadi-ceremony:cede9d8f?mc.label=G#seat", "miadi-chronicle:1?mc.label=a&b"])
  assert.equal(refs[1].uri, "miadi-ceremony:cede9d8f", "a wheel uri stays canonical for the terminal")
})

test("verification: interleaved kinds on one long line stay linear (#713 V8)", () => {
  const line = Array.from({ length: 64000 }, (_, i) => (i % 2 ? "`c`" : "miadi-foundation:a")).join(" ")
  const t = Date.now()
  assert.equal(findTextReferences(line).length, 32000)
  assert.ok(Date.now() - t < 3000, `${Date.now() - t} ms`)
})
