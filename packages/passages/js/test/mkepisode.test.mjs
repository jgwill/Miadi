import { test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import mk from "../lib/mkepisode.js"
import { makeHost } from "../../../inquiry-weave/test/universes.mjs"

const {
  runMkepisode,
  normalizeSlug,
  buildManifestYaml,
  loadInquiryWeave,
  localDateStamp,
  MW_RECEIPT_BASENAME,
} = mk

const NOW = new Date()
const LOCAL_TODAY = [
  NOW.getFullYear(),
  String(NOW.getMonth() + 1).padStart(2, "0"),
  String(NOW.getDate()).padStart(2, "0"),
].join("-")

/**
 * The workspace sibling dist, imported deterministically: registration tests
 * exercise the current inquiry-weave seam, not whatever published version
 * happens to resolve on this machine.
 */
const loadSiblingInquiryWeave = () =>
  import(new URL("../../../inquiry-weave/dist/index.js", import.meta.url).href)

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
      "audience: community",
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

  const name = `${LOCAL_TODAY}-episode-133-honcho-eval-adequate-memories`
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
  const name = `${LOCAL_TODAY}-episode-007-honcho-eval-adequate-memories`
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

test("a manifest-less directory is named as adoptable in the refusal", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await mkdir(join(roots.chronicleRoot, "2026-06-19-episode-067-renaud-meeting"))
  const result = await run(
    ["-n", "67", "-t", "t", "-g", "g", "-r", "r", "--chronicle-root", roots.chronicleRoot],
  )
  assert.equal(result.code, 1)
  assert.match(result.stderr, /NO episode\.yaml/)
  assert.match(result.stderr, /--adopt/)
})

test("--adopt gives a manifest-less directory its episode.yaml in place", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const name = "2026-06-19-episode-067-renaud-meeting"
  const dir = join(roots.chronicleRoot, name)
  await mkdir(dir)
  await writeFile(join(dir, "draft.md"), "hand-written before adoption\n", "utf8")

  const result = await run([
    "-n", "67",
    "-t", "Renaud meeting",
    "-g", "the relationship becomes provenance the chronicle can see",
    "-r", "provenance/nicolas-renaud-260619.md",
    "--adopt",
    "--chronicle-root", roots.chronicleRoot,
  ])

  assert.equal(result.code, 0)
  assert.match(result.stdout, /^adopted: /m)
  // The directory keeps its own identity — not today's date, not a new slug.
  const yaml = await readFile(join(dir, "episode.yaml"), "utf8")
  assert.match(yaml, /^episode: 67$/m)
  assert.match(yaml, /^date: '2026-06-19'$/m)
  assert.match(yaml, /^slug: renaud-meeting$/m)
  assert.match(yaml, /^status: vessel$/m)
  assert.match(yaml, /^audience: community$/m)
  // Nothing that predated the adoption is touched, and no second directory appears.
  assert.equal(await readFile(join(dir, "draft.md"), "utf8"), "hand-written before adoption\n")
  assert.deepEqual(await readdir(roots.chronicleRoot), [name])
  assert.deepEqual((await readdir(dir)).sort(), ["draft.md", "episode.yaml"])
})

test("a new episode is read by the community, and public only when it is asked for", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const mint = (number, title, ...more) =>
    run(["-n", String(number), "-t", title, "-g", "g", "-r", "owner/repo#1", "--chronicle-root", roots.chronicleRoot, ...more])
  const yamlOf = (number, title) =>
    readFile(join(roots.chronicleRoot, `${LOCAL_TODAY}-episode-${number}-${title}`, "episode.yaml"), "utf8")

  const closed = await mint(133, "closed")
  assert.equal(closed.code, 0, closed.stderr)
  assert.match(closed.stdout, /audience: community, read by people signed in to Miadi/)
  assert.match(await yamlOf(133, "closed"), /^audience: community$/m)

  const open = await mint(134, "open", "--audience", "public")
  assert.equal(open.code, 0, open.stderr)
  assert.match(open.stdout, /audience: public, read by everyone, without signing in/)
  assert.match(await yamlOf(134, "open"), /^audience: public$/m)

  for (const wrong of ["private", "toString"]) {
    const refused = await mint(135, "refused", "--audience", wrong)
    assert.equal(refused.code, 2)
    assert.match(refused.stderr, /community or public/)
  }
  assert.equal((await readdir(roots.chronicleRoot)).length, 2, "nothing is written on a refusal")
})

test("--adopt refuses to overwrite an existing manifest", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const dir = join(roots.chronicleRoot, "2026-01-01-episode-133-existing")
  await mkdir(dir)
  await writeFile(join(dir, "episode.yaml"), "episode: 133\nstatus: woven\n", "utf8")
  const result = await run([
    "-n", "133", "-t", "again", "-g", "g", "-r", "r",
    "--adopt", "--chronicle-root", roots.chronicleRoot,
  ])
  assert.equal(result.code, 1)
  assert.match(result.stderr, /never overwrites a manifest/)
  assert.equal(await readFile(join(dir, "episode.yaml"), "utf8"), "episode: 133\nstatus: woven\n")
})

test("--adopt on a free number creates the vessel normally", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const result = await run([
    "-n", "901", "-t", "fresh-vessel", "-g", "g", "-r", "r",
    "--adopt", "--chronicle-root", roots.chronicleRoot,
  ])
  assert.equal(result.code, 0)
  assert.match(result.stdout, /^created: /m)
  assert.deepEqual(await readdir(roots.chronicleRoot), [
    `${LOCAL_TODAY}-episode-901-fresh-vessel`,
  ])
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
  assert.ok(existsSync(join(roots.chronicleRoot, `${LOCAL_TODAY}-episode-009-env-rooted`)))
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
      const name = `${LOCAL_TODAY}-episode-011-${options.slug}`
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

  const { runCli } = await loadSiblingInquiryWeave()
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
  const episodeDir = join(roots.chronicleRoot, `${LOCAL_TODAY}-episode-133-interop`)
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

test("localDateStamp uses the local calendar, not UTC", () => {
  assert.equal(localDateStamp(new Date(2026, 6, 17, 23, 30)), "2026-07-17")
  assert.equal(localDateStamp(new Date(2026, 0, 1, 0, 5)), "2026-01-01")
})

/** Capture requests the way medicine-wheel's /api/nodes surface would receive them. */
function makeNodeServer({ existingNode = null } = {}) {
  const requests = []
  const server = createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => {
      body += chunk
    })
    request.on("end", () => {
      requests.push({ method: request.method, url: request.url, body: body ? JSON.parse(body) : null })
      if (request.method === "GET") {
        response.writeHead(existingNode ? 200 : 404, { "content-type": "application/json" })
        response.end(JSON.stringify(existingNode ? { node: existingNode } : { error: "Node not found" }))
        return
      }
      response.writeHead(201, { "content-type": "application/json" })
      response.end(JSON.stringify({ success: true }))
    })
  })
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({
        url: `http://127.0.0.1:${server.address().port}`,
        requests,
        close: () => new Promise((done) => server.close(done)),
      })
    })
  })
}

test("MW_API_URL registers the card at birth and writes a truthful receipt", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const server = await makeNodeServer()
  t.after(server.close)
  const result = await run(
    [
      "-n", "140",
      "-t", "robustness-weave",
      "-g", "Weave robustness through the seam.",
      "-r", "jgwill/Miadi#490",
      "--chronicle-root", roots.chronicleRoot,
    ],
    { env: { MW_API_URL: server.url }, loadInquiryWeave: loadSiblingInquiryWeave },
  )
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /registration: registered chronicle:/)

  const name = `${LOCAL_TODAY}-episode-140-robustness-weave`
  const dir = join(roots.chronicleRoot, name)
  assert.deepEqual((await readdir(dir)).sort(), [MW_RECEIPT_BASENAME, "episode.yaml"])

  const receipt = JSON.parse(await readFile(join(dir, MW_RECEIPT_BASENAME), "utf8"))
  assert.equal(receipt.state, "registered")
  assert.equal(receipt.node_id, `chronicle:${name}`)
  assert.equal(receipt.url, server.url)
  assert.ok(!Number.isNaN(Date.parse(receipt.timestamp)), "receipt timestamp must be ISO")
  assert.ok(!("error" in receipt))

  assert.deepEqual(server.requests.map((request) => request.method), ["GET", "POST"])
  const posted = server.requests[1].body
  assert.equal(posted.id, `chronicle:${name}`)
  assert.equal(posted.type, "knowledge")
  assert.equal(posted.direction, "north")
  assert.equal(posted.name, "Episode 140 — robustness-weave")
  assert.equal(posted.description, "Weave robustness through the seam.")
  assert.equal(posted.metadata.kind, "chronicle_episode")
  assert.equal(posted.metadata.contract, "miadi.artifact-ref.v1")
  assert.equal(posted.metadata.relative_path, `${name}/episode.yaml`)
  assert.equal(posted.metadata.parent_id, "chronicle:miadi-chronicle")
  assert.equal(posted.metadata.source_issue, "jgwill/Miadi#490")
})

test("an unreachable medicine-wheel leaves the vessel intact with a pending receipt", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const closed = await makeNodeServer()
  await closed.close()
  const result = await run(
    ["-n", "141", "-t", "pending-proof", "-g", "g", "-r", "r", "--chronicle-root", roots.chronicleRoot],
    { env: { MW_API_URL: closed.url }, loadInquiryWeave: loadSiblingInquiryWeave },
  )
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /registration: pending/)
  assert.match(result.stderr, /registration pending/)

  const dir = join(roots.chronicleRoot, `${LOCAL_TODAY}-episode-141-pending-proof`)
  assert.ok(existsSync(join(dir, "episode.yaml")), "vessel must survive registration failure")
  const receipt = JSON.parse(await readFile(join(dir, MW_RECEIPT_BASENAME), "utf8"))
  assert.equal(receipt.state, "pending")
  assert.match(receipt.error, /unreachable/)
})

test("an already-registered card is reported truthfully and never re-POSTed", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const server = await makeNodeServer({ existingNode: { id: "whatever" } })
  t.after(server.close)
  const result = await run(
    ["-n", "142", "-t", "second-sunrise", "-g", "g", "-r", "r", "--chronicle-root", roots.chronicleRoot],
    { env: { MW_API_URL: server.url }, loadInquiryWeave: loadSiblingInquiryWeave },
  )
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /registration: already-registered/)
  assert.deepEqual(server.requests.map((request) => request.method), ["GET"])
  const dir = join(roots.chronicleRoot, `${LOCAL_TODAY}-episode-142-second-sunrise`)
  const receipt = JSON.parse(await readFile(join(dir, MW_RECEIPT_BASENAME), "utf8"))
  assert.equal(receipt.state, "already-registered")
})

test("MIADI_CHRONICLE_MW_URL is read before the legacy wheel variables", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const wheel = await makeNodeServer()
  t.after(wheel.close)
  const legacy = await makeNodeServer()
  t.after(legacy.close)
  const result = await run(
    [
      "-n", "141",
      "-t", "wheel-of-record",
      "-g", "Name the one wheel every caller reads first.",
      "-r", "jgwill/Miadi#490",
      "--chronicle-root", roots.chronicleRoot,
    ],
    {
      env: {
        MIADI_CHRONICLE_MW_URL: wheel.url,
        MW_API_URL_OVERRIDE: legacy.url,
        MW_API_URL: legacy.url,
      },
      loadInquiryWeave: loadSiblingInquiryWeave,
    },
  )
  assert.equal(result.code, 0, result.stderr)
  assert.ok(wheel.requests.length > 0, "the variable of record must receive the registration")
  assert.equal(legacy.requests.length, 0, "no legacy variable may be consulted while it is set")

  const dir = join(roots.chronicleRoot, `${LOCAL_TODAY}-episode-141-wheel-of-record`)
  const receipt = JSON.parse(await readFile(join(dir, MW_RECEIPT_BASENAME), "utf8"))
  assert.equal(receipt.url, wheel.url)
})

test("--no-register wins over MW_API_URL: no receipt, no traffic", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const server = await makeNodeServer()
  t.after(server.close)
  const result = await run(
    ["-n", "143", "-t", "quiet-birth", "-g", "g", "-r", "r", "--no-register", "--chronicle-root", roots.chronicleRoot],
    { env: { MW_API_URL: server.url }, loadInquiryWeave: loadSiblingInquiryWeave },
  )
  assert.equal(result.code, 0, result.stderr)
  const dir = join(roots.chronicleRoot, `${LOCAL_TODAY}-episode-143-quiet-birth`)
  assert.deepEqual(await readdir(dir), ["episode.yaml"])
  assert.equal(server.requests.length, 0)
})

test("--register <url> works without MW_API_URL in the environment", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const server = await makeNodeServer()
  t.after(server.close)
  const result = await run(
    ["-n", "144", "-t", "explicit-url", "-g", "g", "-r", "r", "--register", server.url, "--chronicle-root", roots.chronicleRoot],
    { loadInquiryWeave: loadSiblingInquiryWeave },
  )
  assert.equal(result.code, 0, result.stderr)
  assert.deepEqual(server.requests.map((request) => request.method), ["GET", "POST"])
})

test("--register without a url anywhere is a usage error, nothing written", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const result = await run(
    ["-n", "145", "-t", "no-target", "-g", "g", "-r", "r", "--register", "--chronicle-root", roots.chronicleRoot],
    { loadInquiryWeave: loadSiblingInquiryWeave },
  )
  assert.equal(result.code, 2)
  assert.match(result.stderr, /--register needs a target/)
  assert.deepEqual(await readdir(roots.chronicleRoot), [])
})

test("an inquiry-weave without registerEpisodeNode yields a pending receipt, vessel intact", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  class EpisodeResolutionError extends Error {}
  class AmbiguousEpisodeError extends EpisodeResolutionError {}
  const loadLegacyWeave = async () => ({
    EpisodeResolutionError,
    AmbiguousEpisodeError,
    resolveEnv() {
      return { chronicleRoot: roots.chronicleRoot }
    },
    async resolveEpisode() {
      throw new EpisodeResolutionError("not found")
    },
    async scaffoldEpisode(_root, options) {
      const name = `${LOCAL_TODAY}-episode-146-${options.slug}`
      const dir = join(roots.chronicleRoot, name)
      await mkdir(join(dir, "inquiry"), { recursive: true })
      await writeFile(join(dir, "episode.yaml"), "status: scaffold\n")
      return { dir, name }
    },
  })
  const result = await run(
    ["-n", "146", "-t", "legacy-weave", "-g", "g", "-r", "r"],
    { env: { MW_API_URL: "http://127.0.0.1:9" }, loadInquiryWeave: loadLegacyWeave },
  )
  assert.equal(result.code, 0, result.stderr)
  const dir = join(roots.chronicleRoot, `${LOCAL_TODAY}-episode-146-legacy-weave`)
  const receipt = JSON.parse(await readFile(join(dir, MW_RECEIPT_BASENAME), "utf8"))
  assert.equal(receipt.state, "pending")
  assert.match(receipt.error, /0\.3\.0/)
})

test("--adopt keeps the date written in the directory name, never today's", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  // No slug segment, so the full episode-name pattern does not match and
  // identity.date is undefined — but the date is right there in the name.
  const dir = join(roots.chronicleRoot, "2026-06-19-episode-068")
  await mkdir(dir)
  const result = await run([
    "-n", "68", "-t", "extending the wheel", "-g", "g", "-r", "r",
    "--adopt", "--chronicle-root", roots.chronicleRoot,
  ])
  assert.equal(result.code, 0)
  const yaml = await readFile(join(dir, "episode.yaml"), "utf8")
  assert.match(yaml, /^date: '2026-06-19'$/m)
  assert.doesNotMatch(yaml, new RegExp(`^date: '${LOCAL_TODAY}'$`, "m"))
})

test("--adopt refuses a directory whose name carries no date rather than inventing one", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await mkdir(join(roots.chronicleRoot, "episode-69-notes"))
  const result = await run([
    "-n", "69", "-t", "t", "-g", "g", "-r", "r",
    "--adopt", "--chronicle-root", roots.chronicleRoot,
  ])
  assert.equal(result.code, 1)
  assert.match(result.stderr, /no YYYY-MM-DD in its name/)
  assert.equal(existsSync(join(roots.chronicleRoot, "episode-69-notes", "episode.yaml")), false)
})

test("--status names what an adopted directory actually holds", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const dir = join(roots.chronicleRoot, "2026-06-19-episode-070-finished-work")
  await mkdir(dir)
  await writeFile(join(dir, "draft.md"), "years of work\n", "utf8")
  const result = await run([
    "-n", "70", "-t", "finished work", "-g", "g", "-r", "r",
    "--adopt", "--status", "woven", "--chronicle-root", roots.chronicleRoot,
  ])
  assert.equal(result.code, 0)
  assert.match(await readFile(join(dir, "episode.yaml"), "utf8"), /^status: woven$/m)
})

test("--adopt refuses a dangling episode.yaml symlink instead of replacing it", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const dir = join(roots.chronicleRoot, "2026-06-19-episode-071-linked")
  await mkdir(dir)
  await symlink(join(dir, "nowhere.yaml"), join(dir, "episode.yaml"))
  const result = await run([
    "-n", "71", "-t", "t", "-g", "g", "-r", "r",
    "--adopt", "--chronicle-root", roots.chronicleRoot,
  ])
  // existsSync answers false for a dangling symlink; adoption must not read
  // that as "no manifest" and clobber the pointer.
  assert.equal(result.code, 1)
  assert.match(result.stderr, /already exists/)
})

test("--adopt never deletes a stray temp file it did not write", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const dir = join(roots.chronicleRoot, "2026-06-19-episode-072-stray")
  await mkdir(dir)
  const stray = join(dir, `.episode.yaml.mkepisode-${process.pid}`)
  await writeFile(stray, "someone else's in-flight write\n", "utf8")
  const result = await run([
    "-n", "72", "-t", "t", "-g", "g", "-r", "r",
    "--adopt", "--chronicle-root", roots.chronicleRoot,
  ])
  assert.equal(result.code, 0)
  assert.equal(await readFile(stray, "utf8"), "someone else's in-flight write\n")
})


// jgwill/Miadi#1083: Episode 1004 was minted while the sequence stood at 579.
test("a new episode continues the sequence: above 999 or past the next is refused unless asked", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  for (const name of ["2026-11-20-episode-579-last", "2026-10-01-episode-999-block", "2026-11-20-episode-1003-block"]) {
    await mkdir(join(roots.chronicleRoot, name))
  }
  const mint = (n, ...extra) => run(["-n", String(n), "-t", `t${n}`, "-g", "g", "-r", "r", "--chronicle-root", roots.chronicleRoot, "--no-register", ...extra])
  const before = await readdir(roots.chronicleRoot)

  const high = await mint(1004)
  assert.notEqual(high.code, 0)
  assert.match(high.stderr, /1004 is at or above 999.*ends at 579, so the next episode is 580/s)
  const jump = await mint(600)
  assert.notEqual(jump.code, 0)
  assert.match(jump.stderr, /600 skips past the sequence.*next episode is 580/s)
  assert.deepEqual(await readdir(roots.chronicleRoot), before, "nothing was created")

  assert.equal((await mint(580)).code, 0)
  assert.equal((await mint(1004, "--out-of-sequence")).code, 0, "the person's word mints it")
})

// Several universes on one host (jgwill/Miadi#1264). The second and the third are invented.
const VESSEL = ["-n", "1", "-t", "first-light", "-g", "Say how the light is lit.", "-r", "a test"]

test("several universes and none named: nothing is made, with MIADI_CHRONICLE_ROOT set", async (t) => {
  const host = await makeHost(t)
  const before = (await readdir(host.root, { recursive: true })).sort()
  const options = { env: host.env, loadInquiryWeave: loadSiblingInquiryWeave }
  const none = await run(VESSEL, options)
  assert.equal(none.code, 1)
  assert.match(none.stderr, /several universes and none was named/)
  const series = await run([...VESSEL, "--universe", "harbour-test"], options)
  assert.equal(series.code, 1)
  assert.match(series.stderr, /several series and none was named/)
  assert.deepEqual((await readdir(host.root, { recursive: true })).sort(), before)
})

test("an episode is made in the universe that was named, says its series, and reaches no wheel", async (t) => {
  const host = await makeHost(t)
  const server = await makeNodeServer()
  t.after(server.close)
  const options = { env: { ...host.env, MIADI_CHRONICLE_MW_URL: server.url }, loadInquiryWeave: loadSiblingInquiryWeave }
  const made = await run([...VESSEL, "--universe", "orchard-test"], options)
  assert.equal(made.code, 0, made.stderr)
  assert.match(made.stdout, /read by the people with a place in this universe/)
  const dir = join(host.orchard, "seasons", `${LOCAL_TODAY}-episode-001-first-light`)
  assert.match(await readFile(join(dir, "episode.yaml"), "utf8"), /^series: seasons$/m)
  assert.deepEqual(await readdir(dir), ["episode.yaml"])
  assert.deepEqual(await readdir(host.chronicle), [])
  assert.deepEqual(server.requests, [], "the Chronicle's memory hears nothing of it")
  const asked = await run(["-n", "2", ...VESSEL.slice(2), "--universe", "orchard-test", "--register"], options)
  assert.equal(asked.code, 1)
  assert.match(asked.stderr, /memory store/)
  // The Chronicle's own episode goes on as before, by the session's word.
  const first = await run(VESSEL, { ...options, env: { ...options.env, MIADI_UNIVERSE: "miadi" } })
  assert.equal(first.code, 0, first.stderr)
  assert.match(first.stdout, /registration: registered chronicle:/)
})
