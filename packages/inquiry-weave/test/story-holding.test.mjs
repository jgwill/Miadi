import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { attachEpisodeStory, listEpisodeStories, mintEpisode } from "../dist/index.js"
import { makeChronicleRepos, makeWheel } from "./door-fixtures.mjs"

test("a story survives a preview, concurrent attachments, and a retry as one manifest entry and wheel edge", async t => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => { await wheel.close(); await repos.cleanup() })
  const ctx = { chronicleRoot: repos.chronicleRoot, inquiryRoot: join(repos.base, "inquiries"), wheelUrl: wheel.url }
  const { identity } = await mintEpisode(ctx, { title: "Pilot", goal: "Revise a scene", references: ["jgwill/Miadi#1157"], number: 584 })
  const story = { store: "file", id: "park-584", title: "The path", path: "stories/park.story.json", description: "The scene the author can change." }
  const file = join(identity.dir, "episode.yaml")
  const original = await readFile(file, "utf8")
  const preview = await attachEpisodeStory(ctx, "584", { story, dryRun: true })
  assert.equal(preview.wheel.edge.state, "skipped")
  assert.equal(await readFile(file, "utf8"), original)
  const results = await Promise.all([1, 2].map(() => attachEpisodeStory(ctx, "584", { story })))
  assert.ok(results.every(r => r.ok))
  assert.equal(results.filter(r => r.created).length, 1)
  const again = await attachEpisodeStory(ctx, "584", { story })
  assert.equal(again.wheel.edge.state, "already-present")
  assert.deepEqual((await listEpisodeStories(ctx, "584")).stories, [again.entry])
  const edges = wheel.store.edges.filter(e => e.to_id === "story-document:file:park-584")
  assert.equal(edges.length, 1)
  assert.equal(edges[0].relationship_type, "is-told-in")
  assert.equal(edges[0].description, story.description)
})
