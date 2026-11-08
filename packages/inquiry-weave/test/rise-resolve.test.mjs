import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { recordedRiseCommits, resolveRiseLocation, riseGithubPageUrl } from "../dist/index.js"
import { parseRiseUri } from "../dist/references.js"

const API = "https://api.test"
const SPEC = "rispecs/jamai/ava-experience-creative"

/** A GitHub stub: `trees` maps "<repo>@<ref>" to the paths it holds (a folder holds its prefix). */
function github({ defaultBranch = "main", trees = {}, pulls = [], down = false } = {}) {
  const calls = []
  const fetchImpl = async (url) => {
    calls.push(url)
    if (down) throw new Error("ECONNREFUSED")
    const u = new URL(url)
    const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
    let m
    if ((m = /^\/repos\/([^/]+\/[^/]+)$/.exec(u.pathname))) return json(200, { default_branch: defaultBranch, full_name: m[1] })
    if ((m = /^\/repos\/([^/]+\/[^/]+)\/pulls$/.exec(u.pathname))) return json(200, pulls)
    if ((m = /^\/repos\/([^/]+\/[^/]+)\/contents\/(.+)$/.exec(u.pathname))) {
      const path = decodeURIComponent(m[2])
      const held = trees[`${m[1]}@${u.searchParams.get("ref")}`] ?? []
      if (held.includes(path)) return json(200, { type: "file", path })
      if (held.some((p) => p.startsWith(`${path}/`))) return json(200, [{ type: "file", path: `${path}/README.spec.md` }])
      return json(404, { message: "Not Found" })
    }
    return json(404, {})
  }
  return { fetchImpl, calls }
}

const parsed = parseRiseUri(`rise://jgwill/dotagents/${SPEC}`)

test("a pinned commit opens as written, with no lookup", async () => {
  const gh = github()
  const at = await resolveRiseLocation(parseRiseUri(`rise://jgwill/dotagents/${SPEC}@ff3796eb`), { fetchImpl: gh.fetchImpl, apiBase: API })
  assert.equal(at.via, "pinned")
  assert.match(at.url, /\/blob\/ff3796eb\/rispecs\/jamai\/ava-experience-creative$/)
  assert.equal(gh.calls.length, 0)
})

test("a spec on the default branch opens there, a folder as a tree", async () => {
  const gh = github({ trees: { "jgwill/dotagents@main": [`${SPEC}/README.spec.md`] } })
  const at = await resolveRiseLocation(parsed, { fetchImpl: gh.fetchImpl, apiBase: API })
  assert.equal(at.via, "default-branch")
  assert.equal(at.url, `https://github.com/jgwill/dotagents/tree/main/${SPEC}`)
})

test("a spec only on an open pull request opens on its branch, in the fork, with the pull request named", async () => {
  const gh = github({
    pulls: [
      { number: 24, title: "onboarding", html_url: "https://github.com/jgwill/dotagents/pull/24", head: { ref: "rispecs/jamai-william-onboarding", repo: { full_name: "Gerico1007/dotagents" } } },
      { number: 32, title: "atelier-veille", html_url: "https://github.com/jgwill/dotagents/pull/32", head: { ref: "skills/atelier-veille", repo: { full_name: "Gerico1007/dotagents" } } },
    ],
    trees: { "Gerico1007/dotagents@skills/atelier-veille": [`${SPEC}/README.spec.md`] },
  })
  const at = await resolveRiseLocation(parsed, { fetchImpl: gh.fetchImpl, apiBase: API })
  assert.equal(at.via, "pull-request")
  assert.equal(at.url, `https://github.com/Gerico1007/dotagents/tree/skills/atelier-veille/${SPEC}`)
  assert.equal(at.pull.number, 32)
  assert.deepEqual(at.checked.slice(0, 2), ["jgwill/dotagents@main (default branch)", "Gerico1007/dotagents@rispecs/jamai-william-onboarding (jgwill/dotagents#24)"])
})

test("after the merge the same address lands on the default branch, ahead of any branch or recorded commit", async () => {
  const gh = github({
    trees: { "jgwill/dotagents@main": [`${SPEC}/README.spec.md`], "jgwill/dotagents@ff3796eb": [`${SPEC}/README.spec.md`] },
    pulls: [{ number: 32, head: { ref: "skills/atelier-veille", repo: { full_name: "Gerico1007/dotagents" } } }],
  })
  const at = await resolveRiseLocation(parsed, { fetchImpl: gh.fetchImpl, apiBase: API, recorded: [{ commit: "ff3796eb", episode: "ep256" }] })
  assert.equal(at.via, "default-branch")
})

test("a branch deleted after closing still opens at the commit an episode recorded", async () => {
  const gh = github({ trees: { "jgwill/dotagents@ff3796eb": [`${SPEC}/README.spec.md`] } })
  const at = await resolveRiseLocation(parsed, { fetchImpl: gh.fetchImpl, apiBase: API, recorded: [{ commit: "ff3796eb", episode: "2026-07-19-episode-256-x" }] })
  assert.equal(at.via, "recorded-commit")
  assert.equal(at.url, `https://github.com/jgwill/dotagents/tree/ff3796eb/${SPEC}`)
  assert.equal(at.episode, "2026-07-19-episode-256-x")
})

test("nothing carrying the path answers url null with what was looked at", async () => {
  const gh = github()
  const at = await resolveRiseLocation(parsed, { fetchImpl: gh.fetchImpl, apiBase: API })
  assert.equal(at.via, "unresolved")
  assert.equal(at.url, null)
  assert.deepEqual(at.checked, ["jgwill/dotagents@main (default branch)"])
})

test("GitHub out of reach is not a verdict: the recorded commit opens, else the default branch, marked unverified", async () => {
  const down = github({ down: true })
  const withCommit = await resolveRiseLocation(parsed, { fetchImpl: down.fetchImpl, apiBase: API, recorded: [{ commit: "ff3796eb", episode: "ep256" }] })
  assert.equal(withCommit.via, "unverified")
  assert.match(withCommit.url, /\/blob\/ff3796eb\//)
  const bare = await resolveRiseLocation(parsed, { fetchImpl: down.fetchImpl, apiBase: API })
  assert.equal(bare.via, "unverified")
  assert.match(bare.url, /\/blob\/HEAD\//)
})

test("the token rides as a bearer", async () => {
  let seen
  const fetchImpl = async (url, init) => {
    seen = init.headers.authorization
    return new Response(JSON.stringify({ default_branch: "main" }), { status: 200 })
  }
  await resolveRiseLocation(parsed, { fetchImpl, apiBase: API, token: "t0k" }).catch(() => {})
  assert.equal(seen, "Bearer t0k")
})

test("a branch name with slashes keeps them in the page URL", () => {
  assert.equal(riseGithubPageUrl("Gerico1007/dotagents", "skills/atelier-veille", "a b/c.md", "file"), "https://github.com/Gerico1007/dotagents/blob/skills/atelier-veille/a%20b/c.md")
})

test("the commits episodes recorded for an address, newest episode first, one per commit", async () => {
  const root = await mkdtemp(join(tmpdir(), "rise-recorded-"))
  try {
    const write = async (folder, yaml) => {
      await mkdir(join(root, folder), { recursive: true })
      await writeFile(join(root, folder, "episode.yaml"), yaml)
    }
    await write("2026-07-19-episode-256-a", `episode: 256\nrispecs:\n  - ref: rise://jgwill/dotagents/${SPEC}\n    commit: ff3796eb\n`)
    await write("2026-10-01-episode-560-b", `episode: 560\nrispecs:\n  - ref: rise://jgwill/dotagents/${SPEC}\n    commit: aaaa1111\n  - ref: rise://jgwill/dotagents/other\n    commit: bbbb2222\n`)
    await write("2026-10-02-episode-561-c", `episode: 561\nrispecs:\n  - ref: rise://jgwill/dotagents/${SPEC}\n    commit: ff3796eb\n`)
    await mkdir(join(root, "2026-10-03-episode-562-unreadable"))
    const recorded = await recordedRiseCommits(root, parsed)
    assert.deepEqual(recorded, [
      { commit: "ff3796eb", episode: "2026-10-02-episode-561-c" },
      { commit: "aaaa1111", episode: "2026-10-01-episode-560-b" },
    ])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
