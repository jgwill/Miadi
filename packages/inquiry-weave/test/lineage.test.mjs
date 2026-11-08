import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse } from "yaml"

import { appendLineageEdge, LineageError } from "../dist/lineage.js"

async function tempYaml(content) {
  const dir = await mkdtemp(join(tmpdir(), "iw-lineage-"))
  const path = join(dir, "episode.yaml")
  await writeFile(path, content)
  return { path, cleanup: () => rm(dir, { recursive: true, force: true }) }
}

test("creates the lineage block when absent, preserving comments and unknown fields", async (t) => {
  const { path, cleanup } = await tempYaml(
    [
      "episode: 44",
      "title: Teaching miaco  # a beloved room",
      "type:",
      "  - academic-field-survey  # a list survives",
      "downstream:",
      "  - miadi-chronicle-to-twine  # promote to Twine",
      "",
    ].join("\n"),
  )
  t.after(cleanup)

  const result = await appendLineageEdge({
    episodeYamlPath: path,
    field: "continues_from",
    target: { episode: 1, path: "2026-05-04-episode-001-the-portal-and-the-tree" },
    relation: "ep001 plants the PDE tree; this grounds it",
  })

  assert.equal(result.lineageCreated, true)
  assert.equal(result.fieldCreated, true)
  assert.equal(result.wrote, true)
  assert.equal(result.alreadyPresent, false)

  const written = await readFile(path, "utf8")
  // comments and unknown fields survive the round trip
  assert.match(written, /# a beloved room/)
  assert.match(written, /# a list survives/)
  assert.match(written, /# promote to Twine/)

  const parsed = parse(written)
  assert.equal(parsed.downstream[0], "miadi-chronicle-to-twine")
  assert.deepEqual(parsed.lineage.continues_from[0], {
    episode: 1,
    path: "2026-05-04-episode-001-the-portal-and-the-tree",
    relation: "ep001 plants the PDE tree; this grounds it",
  })
})

test("appends to an existing lineage field, keeping prior edges", async (t) => {
  const { path, cleanup } = await tempYaml(
    [
      "episode: 1",
      "lineage:",
      "  relates_to:",
      "    - episode: 44",
      "      path: 2026-06-10-episode-044-teaching",
      "      relation: existing edge",
      "",
    ].join("\n"),
  )
  t.after(cleanup)

  const result = await appendLineageEdge({
    episodeYamlPath: path,
    field: "relates_to",
    target: { episode: 40, path: "2026-06-08-episode-040-portal" },
    relation: "new sibling edge",
  })
  assert.equal(result.lineageCreated, false)
  assert.equal(result.fieldCreated, false)

  const parsed = parse(await readFile(path, "utf8"))
  assert.equal(parsed.lineage.relates_to.length, 2)
  assert.equal(parsed.lineage.relates_to[0].episode, 44)
  assert.equal(parsed.lineage.relates_to[1].episode, 40)
  assert.equal(parsed.lineage.relates_to[1].relation, "new sibling edge")
})

test("is idempotent by target episode number", async (t) => {
  const { path, cleanup } = await tempYaml(
    ["episode: 1", "lineage:", "  relates_to:", "    - episode: 44", "      relation: first", ""].join("\n"),
  )
  t.after(cleanup)

  const again = await appendLineageEdge({
    episodeYamlPath: path,
    field: "relates_to",
    target: { episode: 44, path: "different-folder" },
    relation: "different prose, same episode",
  })
  assert.equal(again.alreadyPresent, true)
  assert.equal(again.wrote, false)
  assert.equal(again.entry.relation, "first", "the result reports the sentence the manifest kept")
  const parsed = parse(await readFile(path, "utf8"))
  assert.equal(parsed.lineage.relates_to.length, 1)
  assert.equal(parsed.lineage.relates_to[0].relation, "first")
})

test("is idempotent by target path when no episode number is given", async (t) => {
  const { path, cleanup } = await tempYaml(
    [
      "episode: 1",
      "lineage:",
      "  continues_from:",
      "    - path: episodes/ep-x",
      "      relation: first",
      "",
    ].join("\n"),
  )
  t.after(cleanup)

  const again = await appendLineageEdge({
    episodeYamlPath: path,
    field: "continues_from",
    target: { path: "episodes/ep-x" },
    relation: "second try",
  })
  assert.equal(again.alreadyPresent, true)
  assert.equal(parse(await readFile(path, "utf8")).lineage.continues_from.length, 1)
})

test("dry-run writes nothing but returns the projected document", async (t) => {
  const before = ["episode: 1", "title: P", ""].join("\n")
  const { path, cleanup } = await tempYaml(before)
  t.after(cleanup)

  const result = await appendLineageEdge({
    episodeYamlPath: path,
    field: "relates_to",
    target: { episode: 44 },
    relation: "dry",
    dryRun: true,
  })
  assert.equal(result.dryRun, true)
  assert.equal(result.wrote, false)
  assert.match(result.after, /lineage:/)
  assert.match(result.after, /episode: 44/)
  // file on disk is untouched
  assert.equal(await readFile(path, "utf8"), before)
})

test("refuses to overwrite an incompatible lineage shape", async (t) => {
  const scalar = await tempYaml(["episode: 1", "lineage: not-a-map", ""].join("\n"))
  t.after(scalar.cleanup)
  await assert.rejects(
    appendLineageEdge({
      episodeYamlPath: scalar.path,
      field: "relates_to",
      target: { episode: 44 },
      relation: "x",
    }),
    (error) => error instanceof LineageError && /not a mapping/.test(error.message),
  )

  const scalarField = await tempYaml(
    ["episode: 1", "lineage:", "  relates_to: nope", ""].join("\n"),
  )
  t.after(scalarField.cleanup)
  await assert.rejects(
    appendLineageEdge({
      episodeYamlPath: scalarField.path,
      field: "relates_to",
      target: { episode: 44 },
      relation: "x",
    }),
    (error) => error instanceof LineageError && /not a list/.test(error.message),
  )
})

test("refuses a missing file, empty relation, and a target with no episode or path", async (t) => {
  const { path, cleanup } = await tempYaml("episode: 1\n")
  t.after(cleanup)

  await assert.rejects(
    appendLineageEdge({
      episodeYamlPath: join(path, "..", "nope.yaml"),
      field: "relates_to",
      target: { episode: 44 },
      relation: "x",
    }),
    // A missing manifest is repairable now, so the refusal must name the repair
    // rather than leaving the caller at a dead end.
    (error) =>
      error instanceof LineageError &&
      /is missing/.test(error.message) &&
      /mkepisode --adopt/.test(error.message),
  )
  await assert.rejects(
    appendLineageEdge({ episodeYamlPath: path, field: "relates_to", target: { episode: 44 }, relation: "  " }),
    (error) => error instanceof LineageError && /non-empty --relation/.test(error.message),
  )
  await assert.rejects(
    appendLineageEdge({ episodeYamlPath: path, field: "relates_to", target: {}, relation: "x" }),
    (error) => error instanceof LineageError && /episode number or path/.test(error.message),
  )
  assert.ok(existsSync(path))
})
