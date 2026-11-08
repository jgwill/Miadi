// The decompositions an episode holds (jgwill/Miadi#778): the miadi-pde: address, the
// episode's own .pde/ read from disk, and the pdes: list the door writes.
import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { parse } from "yaml"
import { attachEpisodePde, EpisodeServiceError, listEpisodePdes, mintEpisode, readEpisodePdeFolder } from "../dist/index.js"
import { artefactNodeId, artefactOpenRoute, extractArtefactUris, findTextReferences, isArtefactUri, parseArtefactUri } from "../dist/references.js"
import { git, makeChronicleRepos, makeWheel } from "./door-fixtures.mjs"

const ROOT = "a9a728ee-505f-4ceb-ba49-50a2c3a16e3d"
const CHILD = "1c6d8629-5587-4a0e-a001-538f48482f88"
const OUTSIDE = "fbb6b3f3-b443-4e1e-b683-a9c5fee54710"

test("a decomposition is addressed miadi-pde:<uuid>; the address carries no location", () => {
  const p = parseArtefactUri(`miadi-pde://${ROOT.toUpperCase()}`)
  assert.deepEqual([p.kind, p.id, p.canonical], ["pde", ROOT, `miadi-pde:${ROOT}`])
  assert.equal(isArtefactUri(`miadi-pde:${ROOT}`), true)
  assert.equal(parseArtefactUri("miadi-pde:not-a-uuid"), null)
  assert.equal(parseArtefactUri(`miadi-pde:${ROOT}/../x`), null)
  assert.equal(artefactOpenRoute(p), `/api/chronicle/open?uri=miadi-pde%3A${ROOT}`)
  assert.equal(artefactNodeId(p), `pde:${ROOT}`)
  assert.deepEqual(extractArtefactUris(`the root is miadi-pde:${ROOT}, see \`miadi-pde:${CHILD}\``), [`miadi-pde:${ROOT}`])
})

test("an article reaches a decomposition with {{ miadi-pde:<uuid> }}", () => {
  const [ref] = findTextReferences(`Episode 44 decomposes as {{ miadi-pde:${ROOT} | label="the root PDE" }}.`)
  assert.equal(ref.kind, "pde")
  assert.equal(ref.uri, `miadi-pde:${ROOT}`)
  assert.equal(ref.label, "the root PDE")
})

async function pdeFolder(dir, stamp, uuid, json) {
  const folder = join(dir, `${stamp}--${uuid}`)
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, `pde-${uuid}.json`), JSON.stringify(json))
  return folder
}

async function setup(t) {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const ctx = { chronicleRoot: repos.chronicleRoot, inquiryRoot: join(repos.base, "inquiry-root"), wheelUrl: wheel.url, now: () => new Date("2026-10-13T16:30:00Z") }
  return { repos, ctx }
}

test("an episode holds every PDE in its own .pde/ by folder, parents before children, and nothing else there", async (t) => {
  const { ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "foundations", goal: "g", references: ["jgwill/Miadi#778"], number: 44 })
  const pde = join(ep.identity.dir, ".pde")
  const root = await pdeFolder(pde, "2606101709", ROOT, { id: ROOT, timestamp: "2026-06-10T21:09:12.046Z", engine: "copilot", model: "gpt-5-mini", result: { primary: { action: "teach", target: "academic foundations" } } })
  await pdeFolder(root, "2610131206", CHILD, { id: CHILD, engine: "claude", model: "claude-opus-5-5", result: { primary: { action: "outline", target: "the chapters" } } })
  await mkdir(join(pde, "not-a-pde"), { recursive: true })

  assert.deepEqual(await readEpisodePdeFolder(ep.identity.dir), [
    { uuid: ROOT, stamp: "2606101709", path: `.pde/2606101709--${ROOT}`, title: "teach academic foundations", engine: "copilot", model: "gpt-5-mini", made: "2026-06-10T21:09:12.046Z" },
    { uuid: CHILD, stamp: "2610131206", path: `.pde/2606101709--${ROOT}/2610131206--${CHILD}`, parent: ROOT, title: "outline the chapters", engine: "claude", model: "claude-opus-5-5" },
  ])
  assert.deepEqual(await readEpisodePdeFolder(join(ep.identity.dir, "nowhere")), [])
})

test("the list merges what the folder holds with what the manifest declares, root_pde included, then the PDEs only the manifest names", async (t) => {
  const { repos, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "foundations", goal: "g", references: ["jgwill/Miadi#778"], number: 44 })
  await pdeFolder(join(ep.identity.dir, ".pde"), "2606101709", ROOT, { id: ROOT, engine: "copilot", result: { primary: { action: "teach", target: "academic foundations" } } })
  const manifestPath = join(ep.identity.dir, "episode.yaml")
  await writeFile(manifestPath, (await readFile(manifestPath, "utf8")) + `root_pde:\n  uuid: ${ROOT}\n  session: 47507c84-cc81-46cf-8dfe-c3b55924f091\n  dir: .pde/2606101709--${ROOT}/\n`)

  const held = await attachEpisodePde(ctx, "ep44", { pde: `miadi-pde:${OUTSIDE}`, repo: "jgwill/miadi-orchestration-kit", path: `.pde/2609301744--${OUTSIDE}`, commit: "11063cf", issue: "jgwill/Miadi#778" })
  assert.deepEqual(held.entry, { uuid: OUTSIDE, repo: "jgwill/miadi-orchestration-kit", path: `.pde/2609301744--${OUTSIDE}`, commit: "11063cf", issue: "jgwill/Miadi#778", relation: "is-decomposed-in", added: "2026-10-13T16:30:00.000Z" })
  assert.equal(held.ok, true)
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%s%n%b"), /ep44: decomposition fbb6b3f3[\s\S]*Ref: jgwill\/Miadi#778/)
  assert.deepEqual(parse(await readFile(manifestPath, "utf8")).pdes, [held.entry])

  const { pdes } = await listEpisodePdes(ctx, "ep44")
  assert.deepEqual(pdes.map((p) => [p.uuid, p.held, p.declared ?? null, p.title ?? null, p.session ?? null]), [
    [ROOT, "folder", "root_pde", "teach academic foundations", "47507c84-cc81-46cf-8dfe-c3b55924f091"],
    [OUTSIDE, "declared", "pdes", null, null],
  ])

  const again = await attachEpisodePde(ctx, "ep44", { pde: OUTSIDE, title: "the kit's own decomposition" })
  assert.deepEqual([again.manifest.created, again.manifest.filled], [false, ["title"]], "repeating adds nothing but what the entry lacked")
})

test("a PDE path that is absolute or climbs out, a repo without a path, or a bad uuid is refused before anything is touched", async (t) => {
  const { repos, ctx } = await setup(t)
  await mintEpisode(ctx, { title: "x", goal: "g", references: ["jgwill/Miadi#778"], number: 3 })
  const head = git(repos.gitRoot, "rev-parse", "HEAD")
  for (const input of [
    { pde: "not-a-uuid" },
    { pde: ROOT, path: "/srv/miadi/episodes/x/.pde" },
    { pde: ROOT, path: "../other/.pde" },
    { pde: ROOT, repo: "jgwill/Miadi" },
    { pde: ROOT, repo: "not a repo", path: ".pde/x" },
    { pde: ROOT, relation: "Is Decomposed" },
  ]) {
    await assert.rejects(attachEpisodePde(ctx, "ep3", input), (e) => e instanceof EpisodeServiceError && e.code === "invalid_pde", JSON.stringify(input))
  }
  assert.equal(git(repos.gitRoot, "rev-parse", "HEAD"), head)
})

test("an article's {{ miadi-pde:<uuid> }} and {{ miadi-tracing:… }} become links the chip renderer reads", async () => {
  const { transformDirectives } = await import("../dist/index.js")
  assert.equal(transformDirectives(`{{ miadi-pde:${ROOT} }}`), `[a9a728ee](miadi-pde:${ROOT})`)
  assert.equal(transformDirectives(`{{ miadi-pde://${ROOT} | label="root PDE" }}`), `[root PDE](miadi-pde:${ROOT}?mc.label=root%20PDE)`)
  assert.equal(
    transformDirectives("{{ miadi-tracing:ceremony/trace/d87a4c119eb24fb4a718c29e130bd642 }}"),
    "[d87a4c119eb24fb4a718c29e130bd642](miadi-tracing:ceremony/trace/d87a4c119eb24fb4a718c29e130bd642)",
  )
  assert.equal(transformDirectives("{{ miadi-pde:not-a-uuid }}"), "{{ miadi-pde:not-a-uuid }}", "an invalid address stays literal")
  assert.equal(transformDirectives(`\`{{ miadi-pde:${ROOT} }}\``), `\`{{ miadi-pde:${ROOT} }}\``, "code is not rewritten")
})
