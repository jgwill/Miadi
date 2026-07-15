import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import mk from "../lib/mkepisode.js"

const { runMkepisode, normalizeSlug, buildManifestYaml, loadInquiryWeave } = mk

const UTC_TODAY = new Date().toISOString().slice(0, 10)

async function makeRoots() {
  const base = await mkdtemp(join(tmpdir(), "mkepisode-test-"))
  const chronicleRoot = join(base, "chronicle")
  const inquiryRoot = join(base, "inquiry-root")
  await mkdir(chronicleRoot, { recursive: true })
  await mkdir(inquiryRoot, { recursive: true })
  return { base, chronicleRoot, inquiryRoot, cleanup: () => rm(base, { recursive: true, force: true }) }
}

function capture() {
  let text = ""
  return {
    write(chunk) {
      text += chunk
      return true
    },
    get text() {
      return text
    },
  }
}

function run(argv, { env = {}, ...options } = {}) {
  const stdout = capture()
  const stderr = capture()
  return runMkepisode(argv, { stdout, stderr, env, ...options }).then((code) => ({
    code,
    stdout: stdout.text,
    stderr: stderr.text,
  }))
}

test("normalizeSlug preserves kebab-case and normalizes everything else", () => {
  assert.equal(normalizeSlug("honcho-eval-adequate-memories"), "honcho-eval-adequate-memories")
  assert.equal(normalizeSlug("Honcho Eval — Adequate Memories!"), "honcho-eval-adequate-memories")
  assert.equal(normalizeSlug("  Spaces  &  Symbols  "), "spaces-symbols")
})

test("buildManifestYaml matches the vessel contract", () => {
  const yaml = buildManifestYaml({
    number: 133,
    title: "honcho-eval-adequate-memories",
    slug: "honcho-eval-adequate-memories",
    date: "2026-07-15",
    goal: "goal text",
    references: ["reference url"],
  })
  assert.equal(
    yaml,
    [
      "episode: 133",
      "title: honcho-eval-adequate-memories",
      "slug: honcho-eval-adequate-memories",
      "date: '2026-07-15'",
      "series: miadi-chronicle",
      "status: vessel",
      "type: chronicle-episode",
      "goal: goal text",
      "references:",
      "  - reference url",
      "",
    ].join("\n"),
  )
})

test("buildManifestYaml safely quotes multiline and escaped values", () => {
  const yaml = buildManifestYaml({
    number: 133,
    title: "O'Brien",
    slug: "obrien",
    date: "2026-07-15",
    goal: "line one\nline two",
    references: ["C:\\chronicle\\reference"],
  })
  assert.match(yaml, /^title: "O'Brien"$/m)
  assert.match(yaml, /^goal: "line one\\nline two"$/m)
  assert.match(yaml, /^  - "C:\\\\chronicle\\\\reference"$/m)
})

test("loadInquiryWeave falls back only when the public package is absent", async () => {
  const fallback = { scaffoldEpisode() {} }
  const calls = []
  const loaded = await loadInquiryWeave(async (specifier) => {
    calls.push(specifier)
    if (calls.length === 1) {
      const error = new Error(
        "Cannot find package '@miadi/inquiry-weave' imported from /tmp/mkepisode.js",
      )
      error.code = "ERR_MODULE_NOT_FOUND"
      throw error
    }
    return fallback
  })
  assert.equal(loaded, fallback)
  assert.equal(calls.length, 2)

  let runtimeCalls = 0
  await assert.rejects(
    loadInquiryWeave(async () => {
      runtimeCalls += 1
      throw new Error("published package has a broken export")
    }),
    /cannot load @miadi\/inquiry-weave: published package has a broken export/,
  )
  assert.equal(runtimeCalls, 1, "runtime package errors must not trigger the workspace fallback")
})

test("mkepisode creates exactly one directory with one episode.yaml", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const result = await run([
    "-n", "133",
    "-t", "honcho-eval-adequate-memories",
    "-g", "Establish adequate memories for the honcho evaluation.",
    "-r", "https://example.test/reference-one",
    "-r", "jgwill/Miadi#133",
    "--chronicle-root", roots.chronicleRoot,
  ])
  assert.equal(result.code, 0, result.stderr)

  const name = `${UTC_TODAY}-episode-133-honcho-eval-adequate-memories`
  const dir = join(roots.chronicleRoot, name)
  assert.ok(existsSync(dir), `expected ${name}`)
  assert.deepEqual(await readdir(dir), ["episode.yaml"])

  const yaml = await readFile(join(dir, "episode.yaml"), "utf8")
  assert.match(yaml, /^episode: 133$/m)
  assert.match(yaml, /^status: vessel$/m)
  assert.match(yaml, /^type: chronicle-episode$/m)
  assert.match(yaml, /^series: miadi-chronicle$/m)
  assert.match(yaml, /Establish adequate memories for the honcho evaluation\./)
  const first = yaml.indexOf("https://example.test/reference-one")
  const second = yaml.indexOf("jgwill/Miadi#133")
  assert.ok(first !== -1 && second !== -1 && first < second, "reference order preserved")
})

test("non-kebab title is normalized for the slug and preserved in the manifest", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const result = await run([
    "-n", "7",
    "-t", "Honcho Eval — Adequate Memories!",
    "-g", "g",
    "-r", "r1",
    "--chronicle-root", roots.chronicleRoot,
  ])
  assert.equal(result.code, 0, result.stderr)
  const name = `${UTC_TODAY}-episode-007-honcho-eval-adequate-memories`
  const yaml = await readFile(join(roots.chronicleRoot, name, "episode.yaml"), "utf8")
  assert.match(yaml, /^title: "Honcho Eval — Adequate Memories!"$/m)
  assert.match(yaml, /^slug: honcho-eval-adequate-memories$/m)
})

test("duplicate episode number fails without modifying the chronicle", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await mkdir(join(roots.chronicleRoot, "2026-01-01-episode-133-existing"))
  const before = await readdir(roots.chronicleRoot)
  const result = await run(
    ["-n", "133", "-t", "again", "-g", "g", "-r", "r", "--chronicle-root", roots.chronicleRoot],
  )
  assert.equal(result.code, 1)
  assert.match(result.stderr, /already resolves/)
  assert.deepEqual(await readdir(roots.chronicleRoot), before)
})

test("missing or invalid flags are usage errors (exit 2), nothing written", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const cases = [
    ["-t", "x", "-g", "g", "-r", "r"],
    ["-n", "0", "-t", "x", "-g", "g", "-r", "r"],
    ["-n", "abc", "-t", "x", "-g", "g", "-r", "r"],
    ["-n", "9007199254740992", "-t", "x", "-g", "g", "-r", "r"],
    ["-n", "5", "-g", "g", "-r", "r"],
    ["-n", "5", "-t", "x", "-r", "r"],
    ["-n", "5", "-t", "x", "-g", "g"],
    ["-n", "5", "-t", "x", "-g", "g", "-r", "r", "--bogus"],
  ]
  for (const argv of cases) {
    const result = await run([...argv, "--chronicle-root", roots.chronicleRoot])
    assert.equal(result.code, 2, `expected usage error for: ${argv.join(" ")}`)
  }
  assert.deepEqual(await readdir(roots.chronicleRoot), [])
})

test("--help exits 0; no args prints usage with exit 2", async () => {
  const help = await run(["--help"])
  assert.equal(help.code, 0)
  assert.match(help.stdout, /mkepisode -n <number>/)
  const bare = await run([])
  assert.equal(bare.code, 2)
})

test("MIADI_CHRONICLE_ROOT is honored when no flag is given", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const result = await run(["-n", "9", "-t", "env-rooted", "-g", "g", "-r", "r"], {
    env: { MIADI_CHRONICLE_ROOT: roots.chronicleRoot },
  })
  assert.equal(result.code, 0, result.stderr)
  assert.ok(existsSync(join(roots.chronicleRoot, `${UTC_TODAY}-episode-009-env-rooted`)))
})

test("post-scaffold failures roll back the entire vessel", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)

  class EpisodeResolutionError extends Error {}
  class AmbiguousEpisodeError extends EpisodeResolutionError {}
  const loadInquiryWeave = async () => ({
    EpisodeResolutionError,
    AmbiguousEpisodeError,
    resolveEnv() {
      return { chronicleRoot: roots.chronicleRoot }
    },
    async resolveEpisode() {
      throw new EpisodeResolutionError("not found")
    },
    async scaffoldEpisode(_root, options) {
      const name = `${UTC_TODAY}-episode-011-${options.slug}`
      const dir = join(roots.chronicleRoot, name)
      await mkdir(join(dir, "inquiry"), { recursive: true })
      await writeFile(join(dir, "episode.yaml"), "status: scaffold\n")
      await writeFile(join(dir, "inquiry", "unexpected"), "blocks rmdir")
      return { dir, name }
    },
  })

  const result = await run(
    ["-n", "11", "-t", "rollback", "-g", "g", "-r", "r"],
    { loadInquiryWeave },
  )
  assert.equal(result.code, 1)
  assert.match(result.stderr, /ENOTEMPTY/)
  assert.deepEqual(await readdir(roots.chronicleRoot), [])
})

test("a mkepisode vessel is consumable by inquiry-weave relate/sync (interop)", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const made = await run(
    ["-n", "133", "-t", "interop", "-g", "g", "-r", "r", "--chronicle-root", roots.chronicleRoot],
  )
  assert.equal(made.code, 0, made.stderr)

  await mkdir(join(roots.inquiryRoot, "ep133-artefact"), { recursive: true })
  await writeFile(join(roots.inquiryRoot, "ep133-artefact", "00-notes.md"), "human words")

  const { runCli } = await import("@miadi/inquiry-weave")
  const stdout = capture()
  const stderr = capture()
  const relateCode = await runCli(
    [
      "relate",
      "--artefact", "ep133-artefact",
      "--episode", "133",
      "--inquiry-root", roots.inquiryRoot,
      "--chronicle-root", roots.chronicleRoot,
    ],
    { env: {}, stdout, stderr },
  )
  assert.equal(relateCode, 0, stderr.text)
  const episodeDir = join(roots.chronicleRoot, `${UTC_TODAY}-episode-133-interop`)
  assert.ok(existsSync(join(episodeDir, "inquiry", "weave.yaml")))

  const syncCode = await runCli(
    [
      "sync",
      "--artefact", "ep133-artefact",
      "--episode", "133",
      "--inquiry-root", roots.inquiryRoot,
      "--chronicle-root", roots.chronicleRoot,
    ],
    { env: {}, stdout, stderr },
  )
  assert.equal(syncCode, 0, stderr.text)
  assert.ok(existsSync(join(episodeDir, "inquiry", "ep133-artefact", "00-notes.md")))
})
