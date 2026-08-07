import { test } from "node:test"
import assert from "node:assert/strict"
import { stringify } from "yaml"

import {
  buildChronicleCatalog,
  registerChronicleManifest,
  projectChronicleRootNode,
  CHRONICLE_PARENT_NODE_ID,
} from "../dist/index.js"

/** A missing file, shaped the way node's fs reports one. */
function enoent() {
  const error = new Error("ENOENT: no such file or directory")
  error.code = "ENOENT"
  return error
}

test("buildChronicleCatalog walks dirs into a manifest, skips non-episode entries", async () => {
  const fs = {
    readdir: async () => [
      { name: "2026-07-13-episode-130-iaip", isDirectory: () => true },
      { name: "2026-05-04-episode-001-portal", isDirectory: () => true },
      { name: "_tmp_scratch", isDirectory: () => true }, // no episode number → skipped
      { name: "INDEX.md", isDirectory: () => false }, // not a directory → skipped
    ],
    readFile: async (path) => {
      if (path.includes("episode-130")) {
        return stringify({ episode: 130, title: "IAIP", status: "released" })
      }
      throw enoent() // ep001 is name-only — the older `script.md` era
    },
  }

  const manifest = await buildChronicleCatalog("/chronicle", { fs })
  assert.equal(manifest.episodes.length, 2)
  // A never-written episode.yaml is an era, not a fault: no diagnostic.
  assert.equal(
    manifest.diagnostics.filter((d) => d.code === "chronicle.episode-yaml-unreadable").length,
    0,
  )

  const ep130 = manifest.episodes.find((e) => e.number === 130)
  assert.equal(ep130.title, "IAIP")
  assert.equal(ep130.structured, true)

  const ep1 = manifest.episodes.find((e) => e.number === 1)
  assert.equal(ep1.structured, false)
})

test("a present-but-malformed episode.yaml is a warning, not a silent name-only entry", async () => {
  const fs = {
    readdir: async () => [
      { name: "2026-08-05-episode-311-factorisation", isDirectory: () => true },
    ],
    // The real shape measured on ep311: a key spliced into a quoted scalar.
    readFile: async () => 'episode: 311\ngoal: "unterminated\nkey: value\n',
  }

  const manifest = await buildChronicleCatalog("/chronicle", { fs })
  assert.equal(manifest.episodes.length, 1)
  assert.equal(manifest.episodes[0].structured, false)

  const diagnostic = manifest.diagnostics.find(
    (d) => d.code === "chronicle.episode-yaml-unreadable",
  )
  assert.ok(diagnostic, "expected an unreadable-episode.yaml diagnostic")
  assert.equal(diagnostic.level, "warning")
  assert.equal(diagnostic.path, "2026-08-05-episode-311-factorisation/episode.yaml")
  assert.doesNotMatch(diagnostic.message, /\n/, "the message stays a single line")
})

test("registerChronicleManifest posts root then episodes", async () => {
  const posted = []
  const fetchImpl = async (_url, init) => {
    if (!init) return new Response(null, { status: 404 }) // preflight: not registered
    posted.push(JSON.parse(init.body))
    return new Response(JSON.stringify({ success: true }), { status: 201 })
  }

  const manifest = {
    zone: "chronicle",
    series: "miadi-chronicle",
    parentNodeId: CHRONICLE_PARENT_NODE_ID,
    episodes: [
      {
        name: "2026-07-13-episode-130-iaip",
        nodeId: "chronicle:2026-07-13-episode-130-iaip",
        relativePath: "2026-07-13-episode-130-iaip/episode.yaml",
        number: 130,
        title: "IAIP",
        status: "released",
        relations: [],
        structured: true,
      },
    ],
    diagnostics: [],
  }

  const result = await registerChronicleManifest("http://mw.test", manifest, { fetchImpl })
  assert.equal(result.root.state, "registered")
  assert.equal(result.registered, 1)
  assert.equal(result.pending, 0)
  assert.equal(posted[0].metadata.kind, "chronicle_root")
  assert.equal(posted[0].metadata.relative_path, ".")
  assert.equal(posted[1].metadata.kind, "chronicle_episode")
  assert.equal(posted[1].id, "chronicle:2026-07-13-episode-130-iaip")
})

test("registerChronicleManifest is fail-open when the wheel is unreachable", async () => {
  const fetchImpl = async () => {
    throw new Error("ECONNREFUSED")
  }
  const manifest = {
    zone: "chronicle",
    series: "miadi-chronicle",
    parentNodeId: CHRONICLE_PARENT_NODE_ID,
    episodes: [
      {
        name: "2026-07-13-episode-130-iaip",
        nodeId: "chronicle:2026-07-13-episode-130-iaip",
        relativePath: "2026-07-13-episode-130-iaip/episode.yaml",
        number: 130,
        relations: [],
        structured: false,
      },
    ],
    diagnostics: [],
  }
  const result = await registerChronicleManifest("http://mw.test", manifest, { fetchImpl })
  assert.equal(result.root.state, "pending")
  assert.equal(result.pending, 1)
})

test("projectChronicleRootNode uses forgewright-safe relative_path '.'", () => {
  const node = projectChronicleRootNode({ episodeCount: 5 })
  assert.equal(node.id, CHRONICLE_PARENT_NODE_ID)
  assert.equal(node.type, "knowledge")
  assert.equal(node.metadata.kind, "chronicle_root")
  assert.equal(node.metadata.relative_path, ".")
  assert.equal(node.metadata.episode_count, 5)
})
