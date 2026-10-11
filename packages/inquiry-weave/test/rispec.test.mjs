import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, readFile, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse } from "yaml"
import { attachEpisodeRispec, EpisodeServiceError, listEpisodeRispecs, mintEpisode } from "../dist/index.js"
import { parseRiseUri, riseGithubUrl } from "../dist/references.js"
import { riseLocalPath, riseWorkspacePath } from "../dist/index.js"
import { git, makeChronicleRepos, makeWheel } from "./door-fixtures.mjs"

const TEXT = "rise://jgwill/llms-txt/llms-rise-framework.txt"
const REFS = ["jgwill/Miadi#769"]

async function setup(t) {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const ctx = { chronicleRoot: repos.chronicleRoot, inquiryRoot: join(repos.base, "inquiry-root"), wheelUrl: wheel.url, now: () => new Date("2026-10-10T23:00:00Z") }
  return { repos, wheel, ctx }
}

const manifestOf = async (dir) => parse(await readFile(join(dir, "episode.yaml"), "utf8"))

test("a rise address parses, opens on GitHub at its commit, and finds this host's checkout through the workspace map", async () => {
  const parsed = parseRiseUri(`${TEXT}@27cf18f?mc.show=card#phase-3`)
  assert.deepEqual([parsed.owner, parsed.repo, parsed.path, parsed.commit, parsed.options, parsed.fragment], ["jgwill", "llms-txt", "llms-rise-framework.txt", "27cf18f", { show: "card" }, "phase-3"])
  assert.equal(parsed.canonical, `${TEXT}@27cf18f?mc.show=card#phase-3`)
  assert.equal(riseGithubUrl(parsed), "https://github.com/jgwill/llms-txt/blob/27cf18f/llms-rise-framework.txt#phase-3")
  assert.equal(parseRiseUri("rise://jgwill/Miadi/../x"), null)
  assert.equal(parseRiseUri("rise://jgwill/Miadi/.git/config"), null)
  assert.equal(riseGithubUrl({ owner: "jgwill", repo: "Miadi", path: "rispecs/AGENTS.md" }), "https://github.com/jgwill/Miadi/blob/HEAD/rispecs/AGENTS.md")
  assert.equal(riseGithubUrl({ owner: "jgwill", repo: "episodes", path: "miadi-chronicle/x/SPEC.md" }), null, "the vessel has no GitHub page")

  const root = await mkdtemp(join(tmpdir(), "rise-ws-"))
  await writeFile(join(root, "stc-workspaces.json"), JSON.stringify({ workspaces: [{ repository: "acme/specs", localPath: root }] }))
  await writeFile(join(root, "SPEC.md"), "# s\n")
  const options = { workspacesFile: join(root, "stc-workspaces.json"), reposRoot: join(root, "none"), known: {}, env: {} }
  assert.equal(riseWorkspacePath("acme", "specs", options), root)
  assert.equal(riseLocalPath({ owner: "acme", repo: "specs", path: "SPEC.md" }, options), join(root, "SPEC.md"))
  assert.equal(riseLocalPath({ owner: "acme", repo: "specs", path: "missing.md" }, options), null)
  assert.equal(riseWorkspacePath("acme", "other", options), null)
  assert.equal(riseWorkspacePath("acme", "other", { ...options, env: { MIADI_RISE_WORKSPACES: JSON.stringify({ "acme/other": root }) } }), root)
})

test("a spec enters an episode: manifest entry with the commit, node with its GitHub page, edge, landed; a host path reads as its repository", async (t) => {
  const { repos, wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "specs", goal: "g", references: REFS, number: 552 })
  const result = await attachEpisodeRispec(ctx, "ep552", { spec: `${TEXT}@27cf18f`, title: "RISE Framework for LLMs, v1.3.0", relation: "revises" })
  assert.deepEqual(result.entry, { ref: TEXT, title: "RISE Framework for LLMs, v1.3.0", commit: "27cf18f", relation: "revises", added: "2026-10-10T23:00:00.000Z" })
  assert.deepEqual((await manifestOf(ep.identity.dir)).rispecs, [result.entry])
  const node = wheel.store.nodes.get("rise:jgwill/llms-txt/llms-rise-framework.txt")
  assert.equal(node.metadata.kind, "miadi_rispec")
  assert.equal(node.metadata.github_url, "https://github.com/jgwill/llms-txt/blob/27cf18f/llms-rise-framework.txt")
  const edge = wheel.store.edges.find((e) => e.to_id === "rise:jgwill/llms-txt/llms-rise-framework.txt")
  assert.equal(edge.relationship_type, "revises")
  assert.equal(result.ok, true)
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%s%n%b"), /ep552: spec RISE Framework[\s\S]*Spec: rise:\/\/jgwill\/llms-txt\/llms-rise-framework\.txt@27cf18f/)

  const hosted = await attachEpisodeRispec(ctx, "ep552", { spec: "/src/Miadi/rispecs/AGENTS.md", derived_from: "miadi-prototype:miadi-factory-interface-analysis", system: "miadi-chronicle://120/diagrams/plot-threads" })
  assert.equal(hosted.entry.ref, "rise://jgwill/Miadi/rispecs/AGENTS.md")
  assert.equal(hosted.entry.relation, "is-specified-in")
  assert.equal(hosted.entry.derived_from, "miadi-prototype:miadi-factory-interface-analysis")
  const listed = await listEpisodeRispecs(ctx, "ep552")
  assert.deepEqual(listed.rispecs.map((r) => [r.ref, r.declared]), [[TEXT, "rispecs"], ["rise://jgwill/Miadi/rispecs/AGENTS.md", "rispecs"]])

  await assert.rejects(attachEpisodeRispec(ctx, "ep552", { spec: "https://example.com/spec.md" }), (error) => error instanceof EpisodeServiceError && error.code === "invalid_rispec")
})
