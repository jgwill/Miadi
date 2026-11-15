/**
 * The folders a new session is offered to start in (lib/tide-start-places.ts, jgwill/Miadi#1022):
 * their order, the history read from a binding line, and the repository of a folder, on
 * temporary folders.
 *
 *   node --experimental-transform-types --test tests/tide-start-places.test.mjs
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()
const places = await importRoute("lib/tide-start-places.ts")

let base
const dir = (...parts) => {
  const p = path.join(base, ...parts)
  fs.mkdirSync(p, { recursive: true })
  return fs.realpathSync(p)
}
const gitConfig = (folder, url) => {
  fs.mkdirSync(path.join(folder, ".git"), { recursive: true })
  fs.writeFileSync(path.join(folder, ".git", "config"), `[core]\n\tbare = false\n[remote "upstream"]\n\turl = git@github.com:other/upstream.git\n[remote "origin"]\n\turl = ${url}\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n[branch "main"]\n\tremote = origin\n`)
}

before(() => {
  base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "tide-start-places-")))
})
after(() => fs.rmSync(base, { recursive: true, force: true }))

test("a team's own folders come first, then where it works now, then where it started before, then the checkout", () => {
  const ranked = places.rankPlaces({
    own: ["/own/a", "/own/b"],
    live: ["/live/x", "/live/y", "/live/y", "/own/b"],
    history: { "/past/old": { started: 9, last: "2026-10-01T10:00:00Z" }, "/past/new": { started: 1, last: "2026-11-14T10:00:00Z" }, "/live/x": { started: 4, last: "2026-11-13T10:00:00Z" } },
    checkout: "/checkout",
  })
  assert.deepEqual(ranked.map((p) => p.folder), ["/own/a", "/own/b", "/live/y", "/live/x", "/past/new", "/past/old", "/checkout"])
  assert.deepEqual(ranked[1], { folder: "/own/b", repository: null, within: null, own: true, live: 1, started: 0, last: null, checkout: false })
  assert.deepEqual(ranked[3], { folder: "/live/x", repository: null, within: null, own: false, live: 1, started: 4, last: "2026-11-13", checkout: false })
  assert.equal(ranked.at(-1).checkout, true)
})

test("the first place is the team's own or the checkout, never a folder known from a session alone", () => {
  const history = { "/home/someone/work": { started: 400, last: "2026-11-14T10:00:00Z" } }
  assert.equal(places.rankPlaces({ own: [], live: ["/home/someone/work"], history, checkout: "/checkout" })[0].folder, "/checkout")
  assert.equal(places.rankPlaces({ own: ["/own"], live: ["/home/someone/work"], history, checkout: "/checkout" })[0].folder, "/own")
  // With neither, the list is what sessions say, and the form's folder is the person's to choose.
  assert.deepEqual(places.rankPlaces({ own: [], live: [], history }).map((p) => p.folder), ["/home/someone/work"])
})

test("a folder appears once, and the list stops at its limit", () => {
  const history = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`/past/${i}`, { started: 1, last: `2026-11-${String(i + 1).padStart(2, "0")}T00:00:00Z` }]))
  const ranked = places.rankPlaces({ own: ["/own", "/own"], live: ["/own"], history, checkout: "/own" })
  assert.equal(ranked.length, places.PLACES_MAX)
  assert.equal(new Set(ranked.map((p) => p.folder)).size, ranked.length)
  assert.equal(ranked[0].own && ranked[0].checkout && ranked[0].live === 1, true)
  assert.equal(ranked[1].folder, "/past/29")
})

test("a place carries its repository and where it is inside its checkout, so two folders of one repository read apart", () => {
  const inside = { "/co": { repository: "o/n", within: "" }, "/co/sub/dir": { repository: "o/n", within: "sub/dir" }, "/local": { repository: null, within: "" } }
  const ranked = places.rankPlaces({ own: ["/co", "/co/sub/dir", "/local", "/plain"], live: [], history: {}, checkoutOf: (f) => inside[f] ?? null })
  assert.deepEqual(ranked.map((p) => [p.repository, p.within]), [["o/n", ""], ["o/n", "sub/dir"], [null, ""], [null, null]])
})

test("the history is read from the binding line: per team, per folder that still exists, through its links", () => {
  const work = dir("work")
  const other = dir("other")
  const home = dir("home")
  fs.symlinkSync(work, path.join(base, "link-to-work"))
  const line = (o) => JSON.stringify({ event: "session.start", argv: ["claude", "--model", "x"], ...o })
  const file = path.join(base, "terminal_bindings.jsonl")
  fs.writeFileSync(file, [
    line({ at: "2026-11-10T01:00:00Z", cwd: work, team: { id: "T2", source: "declared" } }),
    line({ at: "2026-11-14T01:00:00Z", cwd: path.join(base, "link-to-work"), team: { id: "T2" } }),
    line({ at: "2026-11-12T01:00:00Z", cwd: other, team: { id: "T2" } }),
    line({ at: "2026-11-12T01:00:00Z", cwd: other, team: { id: "T8" } }),
    line({ at: "2026-11-13T01:00:00Z", cwd: path.join(base, "gone"), team: { id: "T2" } }),
    line({ at: "2026-11-13T01:00:00Z", cwd: home, team: { id: "T2" } }),
    line({ at: "2026-11-13T01:00:00Z", cwd: "/", team: { id: "T2" } }),
    line({ at: "2026-11-13T01:00:00Z", cwd: "relative", team: { id: "T2" } }),
    line({ at: "2026-11-13T01:00:00Z", cwd: work }),
    "{not json",
    "",
  ].join("\n"))
  const byTeam = places.teamHistory(file, home)
  assert.deepEqual([...byTeam.keys()].sort(), ["T2", "T8"])
  assert.deepEqual(Object.fromEntries(byTeam.get("T2")), { [work]: { started: 2, last: "2026-11-14T01:00:00Z" }, [other]: { started: 1, last: "2026-11-12T01:00:00Z" } })
  assert.deepEqual(Object.fromEntries(byTeam.get("T8")), { [other]: { started: 1, last: "2026-11-12T01:00:00Z" } })
  // Read again only when the file changed.
  assert.equal(places.teamHistory(file, home), byTeam)
  fs.appendFileSync(file, `\n${line({ at: "2026-11-15T01:00:00Z", cwd: other, team: { id: "T8" } })}\n`)
  assert.equal(places.teamHistory(file, home).get("T8").get(other).started, 2)
  assert.equal(places.teamHistory(path.join(base, "no-such-file"), home).size, 0)
})

test("a folder is named by the origin of the checkout it is in, read from its git config", () => {
  const repo = dir("checkouts", "miadi")
  gitConfig(repo, "git@github.com:jgwill/Miadi.git")
  const deep = dir("checkouts", "miadi", "runtime", "tide-runtime")
  assert.equal(places.repositoryOf(repo, 1), "jgwill/Miadi")
  assert.equal(places.repositoryOf(deep, 1), "jgwill/Miadi")
  assert.deepEqual(places.checkoutOf(repo, 1), { repository: "jgwill/Miadi", within: "" })
  assert.deepEqual(places.checkoutOf(deep, 1), { repository: "jgwill/Miadi", within: "runtime/tide-runtime" })
  assert.equal(places.checkoutOf(dir("plain", "other"), 1), null)
  assert.equal(places.repositoryOf(dir("plain", "folder"), 1), null)
  // A worktree: `.git` is a file naming its git folder, whose commondir names the shared one.
  const tree = dir("worktrees", "feature")
  const own = dir("checkouts", "miadi", ".git", "worktrees", "feature")
  fs.writeFileSync(path.join(own, "commondir"), "../..\n")
  fs.writeFileSync(path.join(tree, ".git"), `gitdir: ${own}\n`)
  assert.equal(places.repositoryOf(tree, 1), "jgwill/Miadi")
  // A checkout with no origin names none.
  const bare = dir("checkouts", "local-only")
  fs.mkdirSync(path.join(bare, ".git"))
  fs.writeFileSync(path.join(bare, ".git", "config"), "[core]\n\tbare = false\n")
  assert.equal(places.repositoryOf(bare, 1), null)
  assert.deepEqual(places.checkoutOf(bare, 1), { repository: null, within: "" })
  assert.equal(places.repositoryOf(path.join(base, "does-not-exist"), 1), null)
})

test("a remote's URL gives owner and name, in the forms this host uses", () => {
  assert.equal(places.repositoryOfUrl("git@github.com:jgwill/Miadi.git"), "jgwill/Miadi")
  assert.equal(places.repositoryOfUrl("https://github.com/jgwill/miadi-orchestration-kit"), "jgwill/miadi-orchestration-kit")
  assert.equal(places.repositoryOfUrl("ssh://mia@gaia:/srv/git/jgwill/episodes.git"), "jgwill/episodes")
  assert.equal(places.repositoryOfUrl("https://github.com/jgwill/Miadi.git/"), "jgwill/Miadi")
  assert.equal(places.repositoryOfUrl("nonsense"), null)
})

test("a team's places on a host: folders that do not exist are left out, and history is given only when it is passed", () => {
  const own = dir("team", "own")
  const live = dir("team", "live")
  const past = dir("team", "past")
  const checkout = dir("team", "checkout")
  gitConfig(checkout, "git@github.com:jgwill/Miadi.git")
  const history = new Map([["T2", new Map([[past, { started: 3, last: "2026-11-14T00:00:00Z" }]])]])
  const team = { id: "T2", folders: [path.join(base, "not-on-this-host"), own] }
  const withHistory = places.teamPlaces(team, [live, path.join(base, "gone")], { history, checkout })
  assert.deepEqual(withHistory.map((p) => p.folder), [own, live, past, checkout])
  assert.equal(withHistory[3].repository, "jgwill/Miadi")
  assert.equal(withHistory[3].within, "")
  assert.equal(withHistory[0].within, null)
  assert.equal(withHistory[3].checkout, true)
  // A reader who may not write is given no history.
  assert.deepEqual(places.teamPlaces(team, [live], { checkout }).map((p) => p.folder), [own, live, checkout])
  // A team with no folder of its own starts in the checkout.
  assert.equal(places.teamPlaces({ id: "T8", folders: [] }, [live], { history, checkout })[0].folder, checkout)
})
