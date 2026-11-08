import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, mkdtemp, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { stringify } from "yaml"

import { RELATION_LABELS, buildChronicleCatalog, readEpisodeLineage, resolveLineage } from "../dist/index.js"

const ROOM = "2026-10-10-episode-551-learning-between-sessions"
const PRIOR = "2026-09-23-episode-351-a-benchmark-made-of-our-earned-rules"
const TWIN_A = "2026-05-25-episode-016-issue-354-closure-shape"
const TWIN_B = "2026-05-28-episode-016-hawk-a2a-council-table-part-1"
const UNTITLED = "2026-06-01-episode-020-no-title-here"

/** A chronicle with one room whose edges cover every way a target resolves. */
async function makeChronicle() {
  const root = await mkdtemp(join(tmpdir(), "lineage-view-"))
  const manifests = {
    [ROOM]: {
      episode: 551,
      title: "Learning Between Sessions",
      lineage: {
        relates_to: [{ episode: 351, relation: "  351 is the score 551 is held to.  " }],
        continues_from: [{ episode: 16 }],
        branch_of: [{ episode: 16, path: `/srv/miadi/episodes/miadi-chronicle/${TWIN_B}/episode.yaml` }],
      },
      related_episodes: [{ episode: 20 }, { episode: 999 }],
    },
    [PRIOR]: { episode: 351, title: "A Benchmark Made of Our Earned Rules" },
    [TWIN_A]: { episode: 16, title: "Issue 354 closure shape" },
    [TWIN_B]: { episode: 16, title: "HAWK A2A council table, part 1" },
    [UNTITLED]: { episode: 20 },
  }
  for (const [name, manifest] of Object.entries(manifests)) {
    await mkdir(join(root, name))
    await writeFile(join(root, name, "episode.yaml"), stringify(manifest))
  }
  await mkdir(join(root, "_staging_for_new_episodes"))
  await writeFile(join(root, "INDEX.md"), "# index\n")
  return root
}

test("an episode's edges resolve to the one folder that answers, with its title and the words why", async () => {
  const root = await makeChronicle()
  const edges = await readEpisodeLineage(root, ROOM)
  const byLabel = (label, value) => edges.find((edge) => edge.label === label && edge.targetValue === value)

  assert.deepEqual(byLabel("relates to", "351"), {
    kind: "related-to",
    label: "relates to",
    targetValue: "351",
    text: "351 is the score 551 is held to.",
    targetName: PRIOR,
    targetTitle: "A Benchmark Made of Our Earned Rules",
  })
  assert.equal(byLabel("relates to", "20").targetName, UNTITLED)
  assert.equal(byLabel("relates to", "20").targetTitle, "no-title-here", "a folder with no title is named by its slug")
  assert.equal(byLabel("relates to", "999").targetName, undefined, "nothing holds 999")
  assert.equal(byLabel("relates to", "999").candidates, undefined)
})

test("a number two folders claim resolves to neither and names both; a path settles it", async () => {
  const root = await makeChronicle()
  const edges = await readEpisodeLineage(root, ROOM)

  const ambiguous = edges.find((edge) => edge.kind === "continues-from")
  assert.equal(ambiguous.targetValue, "16")
  assert.equal(ambiguous.targetName, undefined)
  assert.equal(ambiguous.targetTitle, undefined)
  assert.deepEqual(ambiguous.candidates, [TWIN_A, TWIN_B])

  const settled = edges.find((edge) => edge.kind === "branch-of")
  assert.equal(settled.targetName, TWIN_B)
  assert.equal(settled.targetTitle, "HAWK A2A council table, part 1")
  assert.equal(settled.candidates, undefined)
})

test("readEpisodeLineage equals resolveLineage over the catalog, for every episode", async () => {
  const root = await makeChronicle()
  const catalog = await buildChronicleCatalog(root)
  for (const entry of catalog.episodes) {
    assert.deepEqual(await readEpisodeLineage(root, entry.name), resolveLineage(entry, catalog.episodes), entry.name)
  }
})

test("readEpisodeLineage reads the one manifest asked for and the manifests its edges resolve to, nothing more", async () => {
  const root = await makeChronicle()
  const read = []
  const fs = {
    readdir: async (dir) => (await import("node:fs/promises")).readdir(dir, { withFileTypes: true }),
    readFile: async (path) => {
      read.push(path.slice(root.length + 1))
      return (await import("node:fs/promises")).readFile(path, "utf8")
    },
  }
  await readEpisodeLineage(root, ROOM, { fs })
  assert.deepEqual(read.sort(), [`${PRIOR}/episode.yaml`, `${ROOM}/episode.yaml`, `${TWIN_B}/episode.yaml`, `${UNTITLED}/episode.yaml`].sort())
})

test("an episode the root does not hold, or one with no manifest, has no edges", async () => {
  const root = await makeChronicle()
  assert.deepEqual(await readEpisodeLineage(root, "2026-10-11-episode-552-not-here"), [])
  assert.deepEqual(await readEpisodeLineage(root, "_staging_for_new_episodes"), [])
  await mkdir(join(root, "2026-04-01-episode-005-script-era"))
  assert.deepEqual(await readEpisodeLineage(root, "2026-04-01-episode-005-script-era"), [])
  await mkdir(join(root, "2026-04-02-episode-006-broken"))
  await writeFile(join(root, "2026-04-02-episode-006-broken", "episode.yaml"), 'goal: "unterminated\nkey: value\n')
  assert.deepEqual(await readEpisodeLineage(root, "2026-04-02-episode-006-broken"), [])
})

test("resolveLineage resolves slugs and path targets by the same one-answer rule, and leaves titles alone", () => {
  const episodes = [
    { name: "2026-01-01-episode-001-shared", number: 1, slug: "shared", title: "First" },
    { name: "2026-01-02-episode-002-shared", number: 2, slug: "Shared" },
    { name: "2026-01-03-episode-003-alone", number: 3, slug: "alone", title: "Alone" },
  ]
  const relation = (kind, target, metadata) => ({ id: kind + target.value, kind, target, ...(metadata ? { metadata } : {}) })
  const edges = resolveLineage(
    {
      relations: [
        relation("related-to", { kind: "slug", value: "ALONE" }),
        relation("related-to", { kind: "slug", value: "shared" }),
        relation("continues-from", { kind: "path", value: "2026-01-02-episode-002-shared" }),
        relation("related-to", { kind: "title", value: "First" }),
        relation("echoes", { kind: "episode-number", value: "3" }),
      ],
    },
    episodes,
  )
  assert.equal(edges[0].targetName, "2026-01-03-episode-003-alone")
  assert.equal(edges[0].targetTitle, "Alone")
  assert.deepEqual(edges[1].candidates, ["2026-01-01-episode-001-shared", "2026-01-02-episode-002-shared"])
  assert.equal(edges[2].targetName, "2026-01-02-episode-002-shared")
  assert.equal(edges[2].targetTitle, "Shared", "no title: the slug stands in")
  assert.equal(edges[3].targetName, undefined, "a title target is not resolved")
  assert.equal(edges[4].label, "echoes", "an unknown kind reads as its own words")
})

test("relation labels", () => {
  assert.deepEqual(RELATION_LABELS, {
    "continues-from": "continues from",
    "branch-of": "branch of",
    "related-to": "relates to",
  })
})
