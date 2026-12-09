/**
 * Unit tests for lib/tide-drafts.ts — what GET /api/tide/drafts gives each reader
 * of a draft being prepared (Episode 548 S2, pre-session-draft-audience.md).
 *
 * The rule under test above all others: no `text` key, and none of a draft's
 * words, ever reaches the client, whoever asks.
 *
 *   node tests/tide-drafts.test.mjs
 *
 * Ref: jgwill/Miadi#691
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-tide-drafts-test-"))

const tscArgs = `lib/tide-drafts.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`
try {
  execSync(`npx tsc --ignoreConfig ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
} catch {
  execSync(`npx tsc ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
}
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))

const {
  projectDraft, projectDrafts, seatedAddresses, seatedTarget, changedAgo,
  canFlagReady, canRunNow, runRequest, windowWords, readyRequest, isoWithOffset, nextMoment, draftRefusal, draftAuthorOf, draftWordsReaderOf,
  reachOf, DRAFTS_READ_PERMISSION, DRAFTS_WRITE_PERMISSION, draftHostSession, draftsBySession,
  draftsByStartedSession, draftsSentFromSession, cockpitSessionHref, BECAME_KEEP_MS, paneListBehind,
} = await import(
  pathToFileURL(join(outDir, "tide-drafts.js")).href
)

let passed = 0
let failed = 0
function test(name, fn) {
  try {
    fn()
    passed += 1
    console.log(`  ok  ${name}`)
  } catch (err) {
    failed += 1
    console.error(`  FAIL ${name}`)
    console.error(`       ${err.message}`)
  }
}

const WORDS = "please refactor app/tide and paste ghp_SECRET into the env"
const CEREMONY = "miadi-ceremony://2391ad4f-6dbb-4823-bcda-a784c3dae857"
const CIRCLE = "miadi-circle://circle:1791110394383:jj1ql8"

/** A row as `tide drafts list --json --text` would print it: the words included. */
const mctgo = (over = {}) => ({
  id: "815c1c5433c0",
  subject: "draft:815c1c5433c0",
  state: "parked",
  kind: "mctgo",
  pane: "mctgo-2610300833:0.0",
  team: "T5",
  target_session: "t5-tide-multi-user-support",
  session_id: "d7ffa698-340e-4ab0-b9cd-c70f87857486",
  labels: {
    paths: ["app/tide/", "/workspace/repos/jgwill/miadi-orchestration-kit/packages/miadi/deb/"],
    packages: ["@miadi/tide"],
    repositories: ["jgwill/miadi-orchestration-kit"],
    issues: ["jgwill/Miadi#691"],
    addresses: ["miadi-chronicle://548", "miadi-review://d04556fd-b698-447e-95d2-7db2d03a379d", CEREMONY, CIRCLE, "miadi-tracing://eng/prompt/x"],
    team: "T5",
  },
  version: 3,
  chars: 1470,
  in_view: false,
  reason: "out of view",
  opened_at: "2026-10-30T12:56:09.097891+00:00",
  changed_at: "2026-10-31T06:04:23.248066+00:00",
  closed_at: null,
  text: WORDS,
  words: WORDS,
  ...over,
})
const shell = (id, changed = "2026-10-31T05:00:00+00:00") => ({
  ...mctgo({ id, kind: "shell", team: null, target_session: null, session_id: null, labels: {} }),
  pane: "episode-339-mia-companion:0.0",
  changed_at: changed,
})

for (const reach of ["author", "observer"]) {
  test(`${reach}: no text key and none of the words reach the client`, () => {
    const listing = projectDrafts([mctgo(), shell("930bd3871d71")], { reach, shell: true, openable: new Set([CEREMONY, CIRCLE]) })
    const wire = JSON.stringify(listing)
    assert.equal(wire.includes(WORDS), false)
    assert.equal(wire.includes("ghp_SECRET"), false)
    for (const card of listing.drafts) {
      assert.equal("text" in card, false)
      assert.equal("words" in card, false)
      assert.equal("chars" in card, false)
      assert.equal("subject" in card, false)
    }
  })
}

test("author: pane, whole session id, reason and every label", () => {
  const card = projectDraft(mctgo(), "author")
  assert.equal(card.pane, "mctgo-2610300833:0.0")
  assert.equal(card.session_id, "d7ffa698-340e-4ab0-b9cd-c70f87857486")
  assert.equal(card.session_short, "d7ffa698")
  assert.equal(card.reason, "out of view")
  assert.deepEqual(card.labels.issues, ["jgwill/Miadi#691"])
  assert.deepEqual(card.labels.repositories, ["jgwill/miadi-orchestration-kit"])
  assert.equal(card.labels.paths.length, 2)
  assert.equal(card.labels.addresses.length, 5)
  assert.equal(card.version, 3)
})

test("observer: no pane, no whole session id, no reason; the short id stays", () => {
  const card = projectDraft(mctgo(), "observer")
  for (const key of ["pane", "session_id", "reason"]) assert.equal(key in card, false, key)
  assert.equal(card.session_short, "d7ffa698")
  assert.equal(card.team, "T5")
  assert.equal(card.target_session, "t5-tide-multi-user-support")
  assert.equal(card.state, "parked")
})

test("observer: labels filtered by reach (F4)", () => {
  const unseated = projectDraft(mctgo(), "observer").labels
  assert.deepEqual(unseated.addresses, ["miadi-chronicle://548", "miadi-review://d04556fd-b698-447e-95d2-7db2d03a379d"])
  assert.deepEqual(unseated.packages, ["@miadi/tide"])
  assert.equal(unseated.team, "T5")
  for (const kind of ["paths", "repositories", "issues"]) assert.equal(kind in unseated, false, kind)

  const seated = projectDraft(mctgo(), "observer", new Set([CIRCLE])).labels
  assert.deepEqual(seated.addresses, ["miadi-chronicle://548", "miadi-review://d04556fd-b698-447e-95d2-7db2d03a379d", CIRCLE])
})

test("capabilities: both reaches see them, and only when they are capability addresses (#1023)", () => {
  const CAPABILITY = "miadi-capability://jgwill/Miadi/package/@miadi/episode-ui"
  const SKILL = "miadi-capability://jgwill/Miadi/skill/miadi-review"
  const row = mctgo({ labels: { ...mctgo().labels, capabilities: [CAPABILITY, SKILL, "https://example.com/x", "miadi-capability://one", 7] } })
  for (const reach of ["author", "observer"]) {
    assert.deepEqual(projectDraft(row, reach).labels.capabilities, [CAPABILITY, SKILL], reach)
  }
  assert.equal("capabilities" in projectDraft(mctgo(), "observer").labels, false)
})

test("shell drafts: behind the toggle, and for the author only", () => {
  const rows = [mctgo(), shell("930bd3871d71"), shell("8822f6dfb15a")]
  const plain = projectDrafts(rows, { reach: "author" })
  assert.deepEqual(plain.drafts.map((d) => d.id), ["815c1c5433c0"])
  assert.equal(plain.shell, false)
  assert.equal(plain.shell_count, 2)

  const withShell = projectDrafts(rows, { reach: "author", shell: true })
  assert.equal(withShell.drafts.length, 3)
  assert.equal(withShell.shell, true)

  const observer = projectDrafts(rows, { reach: "observer", shell: true })
  assert.deepEqual(observer.drafts.map((d) => d.id), ["815c1c5433c0"])
  assert.equal(observer.shell, false)
  assert.equal("shell_count" in observer, false)
})

test("reachOf: people in the community read and decide by permission, not by authorship", () => {
  const person = (writes, readsDrafts, decidesDrafts) => ({ person: { writes, readsDrafts, decidesDrafts } })
  assert.equal(reachOf(person(false, false, true)), "author", "tide_drafts_write decides, whatever the role (as episode holdings)")
  assert.equal(reachOf(person(true, false, false)), "author", "a role that writes decides, as before")
  assert.equal(reachOf(person(false, true, false)), "observer", "tide_drafts_read reads as an observer")
  assert.equal(reachOf(person(false, false, false)), null, "a person with neither permission and a role that does not write reads nothing")
  assert.equal(reachOf({ writerWithoutPerson: true }), "author", "a request naming nobody keeps the API gate's answer")
  assert.equal(reachOf({}), "observer")
  assert.deepEqual([DRAFTS_READ_PERMISSION, DRAFTS_WRITE_PERMISSION], ["tide_drafts_read", "tide_drafts_write"])
})

test("most recently changed first; rows without a hex id are dropped", () => {
  const rows = [shell("aaaa1111", "2026-10-31T01:00:00+00:00"), shell("bbbb2222", "2026-10-31T07:00:00+00:00"), { kind: "shell", id: "../x" }, null, "x"]
  const listing = projectDrafts(rows, { reach: "author", shell: true })
  assert.deepEqual(listing.drafts.map((d) => d.id), ["bbbb2222", "aaaa1111"])
})

test("seatedAddresses and seatedTarget name what the route checks against seats", () => {
  assert.deepEqual(seatedAddresses([mctgo(), shell("930bd3871d71"), null]), [CEREMONY, CIRCLE])
  assert.deepEqual(seatedTarget(CEREMONY), { kind: "ceremony", id: "2391ad4f-6dbb-4823-bcda-a784c3dae857" })
  assert.deepEqual(seatedTarget(CIRCLE), { kind: "circle", id: "circle:1791110394383:jj1ql8" })
  assert.equal(seatedTarget("miadi-chronicle://548"), null)
})

test("changedAgo", () => {
  const now = Date.parse("2026-10-31T07:00:00Z")
  assert.equal(changedAgo("2026-10-31T06:59:30Z", now), "just now")
  assert.equal(changedAgo("2026-10-31T06:56:00Z", now), "4m ago")
  assert.equal(changedAgo("2026-10-31T04:00:00Z", now), "3h ago")
  assert.equal(changedAgo("2026-10-29T06:00:00Z", now), "2d ago")
  assert.equal(changedAgo(null, now), "")
})

// ── The ready flag (Episode 548 R1, R2; ironsilk 0.9.61) ───────────────────────

const ready = (over = {}) =>
  mctgo({ state: "ready", send_at: "2026-10-31T19:00:00+00:00", scheduler: null, window_seconds: 3600, ...over })

for (const reach of ["author", "observer"]) {
  test(`${reach}: a ready draft carries its moment and window, still without words`, () => {
    const card = projectDraft(ready(), reach)
    assert.equal(card.state, "ready")
    assert.equal(card.send_at, "2026-10-31T19:00:00+00:00")
    assert.equal(card.window_seconds, 3600)
    assert.equal(card.scheduler, null)
    assert.equal(JSON.stringify(card).includes(WORDS), false)
    const judged = projectDraft(ready({ send_at: null, scheduler: "judged" }), reach)
    assert.deepEqual([judged.send_at, judged.scheduler], [null, "judged"])
  })
}

test("a draft from a runtime before 0.9.61 projects with no moment", () => {
  const { send_at, scheduler, window_seconds, ...older } = ready()
  const card = projectDraft(older, "author")
  assert.deepEqual([card.send_at, card.scheduler, card.window_seconds], [null, null, null])
})

test("canRunNow: an open mctgo line naming a session mctgo starts, ready ones too", () => {
  for (const state of ["typing", "parked", "restored", "ready"]) assert.equal(canRunNow({ kind: "mctgo", state, target_session: "t5-x-2611130445" }), true, state)
  assert.equal(canRunNow({ kind: "mctgo", state: "parked", target_session: '"' }), false)
  assert.equal(canRunNow({ kind: "mctgo", state: "launching", target_session: "t5-x" }), false)
  assert.equal(canRunNow({ kind: "shell", state: "parked", target_session: "t5-x" }), false)
})

test("runRequest: a run says the changed_at it was shown", () => {
  assert.deepEqual(runRequest({ seen: "2026-11-13T15:21:19.536894+00:00" }), { seen: "2026-11-13T15:21:19.536894+00:00" })
  for (const body of [{}, null, { seen: "now" }, { seen: 3 }]) assert.ok("error" in runRequest(body), JSON.stringify(body))
  assert.equal(draftRefusal("Error: draft dc787a29bde2 changed since it was shown: look at it again before running it").status, 409)
})

test("a card carries what tide completes, as labels only", () => {
  const card = projectDraft({ id: "dc787a29bde2", kind: "mctgo", state: "parked", completion: ["a pasted copy of the prompt removed", 7] }, "observer")
  assert.deepEqual(card.completion, ["a pasted copy of the prompt removed"])
  assert.deepEqual(projectDraft({ id: "dc787a29bde2", kind: "mctgo", state: "parked" }, "author").completion, [])
})

test("canFlagReady: an open mctgo line naming its session, not already ready", () => {
  for (const state of ["typing", "parked", "restored"]) assert.equal(canFlagReady({ kind: "mctgo", state, target_session: "t5-x" }), true, state)
  assert.equal(canFlagReady({ kind: "mctgo", state: "ready", target_session: "t5-x" }), false)
  assert.equal(canFlagReady({ kind: "mctgo", state: "restoring", target_session: "t5-x" }), false)
  assert.equal(canFlagReady({ kind: "mctgo", state: "parked", target_session: null }), false)
  assert.equal(canFlagReady({ kind: "shell", state: "parked", target_session: "t5-x" }), false)
})

test("windowWords", () => {
  assert.equal(windowWords(3600), "1 h")
  assert.equal(windowWords(5400), "1 h 30 min")
  assert.equal(windowWords(1800), "30 min")
  assert.equal(windowWords(172800), "2 d")
  assert.equal(windowWords(null), "")
  assert.equal(windowWords(0), "")
})

test("readyRequest: exactly one of in, at (with its offset, later than now) or judged", () => {
  const now = Date.parse("2026-10-31T12:00:00Z")
  assert.deepEqual(readyRequest({ in: "1h" }, now), { when: { in: "1h" } })
  assert.deepEqual(readyRequest({ in: "4h" }, now), { when: { in: "4h" } })
  assert.deepEqual(readyRequest({ judged: true }, now), { when: { judged: true } })
  assert.deepEqual(readyRequest({ at: "2026-10-31T15:00:00-04:00" }, now), { when: { at: "2026-10-31T15:00:00-04:00" } })
  assert.deepEqual(readyRequest({ at: "2026-10-31T19:00Z" }, now), { when: { at: "2026-10-31T19:00Z" } })
  for (const bad of [
    {}, null, "1h", { in: "1h", judged: true }, { in: "1 h" }, { in: "--judged" }, { judged: "yes" },
    { at: "15:00" }, { at: "2026-10-31T15:00" }, { at: "2026-10-31T07:00:00-04:00" }, { at: 5 },
  ]) {
    assert.ok("error" in readyRequest(bad, now), JSON.stringify(bad))
  }
})

test("nextMoment names the next 15:00 in the reader's clock, with the reader's offset", () => {
  const morning = new Date(2026, 9, 31, 9, 30)
  const at = nextMoment("15:00", morning)
  assert.match(at, /^2026-10-31T15:00:00[+-]\d{2}:\d{2}$/)
  assert.equal(new Date(at).getTime(), new Date(2026, 9, 31, 15, 0).getTime())
  const evening = new Date(2026, 9, 31, 18, 0)
  assert.equal(new Date(nextMoment("15:00", evening)).getTime(), new Date(2026, 10, 1, 15, 0).getTime())
  assert.equal(nextMoment("25:00", morning), null)
  assert.equal(nextMoment("3pm", morning), null)
  assert.equal(new Date(isoWithOffset(morning)).getTime(), morning.getTime())
})

test("draftRefusal maps tide's reasons to HTTP answers", () => {
  const cases = [
    ["Error: no draft deadbeef0000", 404],
    ["Error: more than one draft 815c", 400],
    ["Error: the moment has passed: send it yourself, or give a later time", 400],
    ["Error: Invalid value for '--at': not a time: 'x'", 400],
    ["Error: draft 335c4ec06eb8 is sent, not open", 409],
    ["Error: draft 815c1c5433c0 is parked, not ready", 409],
    ["Error: draft 815c1c5433c0 is ready: only an open draft can be flagged", 409],
    ["Error: draft 930bd3871d71 is not a mctgo line naming its session: tide sends only those", 409],
    ["Error: draft 815c1c5433c0 is not complete (a quote is still open): Enter would not send it", 409],
    ["Traceback (most recent call last) | KeyError", 502],
  ]
  for (const [said, status] of cases) assert.equal(draftRefusal(said).status, status, said)
  assert.equal(draftRefusal("x | Error: no draft abcd").error, "no draft abcd")
})

// ── The author reads the words (Episode 548 PT1) ──────────────────────────────

test("draftAuthorOf: the setting wins, else the account's own person (#887), else nobody", () => {
  const guillaume = "node:human:1789710464906:v02y5m"
  const mia = "node:human:1789710466321:95nnhl"
  const personEnv = `MIADI_ACCOUNT_PERSON=${mia}\nMIADI_ACCOUNT_TOKEN=mwt_not_a_person\n`
  assert.equal(draftAuthorOf({ setting: guillaume, personEnv }), guillaume)
  assert.equal(draftAuthorOf({ setting: "", personEnv }), mia)
  assert.equal(draftAuthorOf({ personEnv: `export MIADI_ACCOUNT_PERSON="${mia}"` }), mia)
  assert.equal(draftAuthorOf({ setting: "Guillaume", personEnv }), null, "a setting that is not a person id names nobody")
  assert.equal(draftAuthorOf({ personEnv: "MIADI_ACCOUNT_PERSON=\n" }), null)
  assert.equal(draftAuthorOf({}), null)
})

console.log("\ndraftHostSession / draftsBySession")

test("the host session is the pane address before its window", () => {
  assert.equal(draftHostSession({ pane: "mctgo-2611220428:0.0" }), "mctgo-2611220428")
  assert.equal(draftHostSession({ pane: "t8-tmp-2611220420:1.2" }), "t8-tmp-2611220420")
})

test("a reader who is not the author has no pane, so no host", () => {
  assert.equal(draftHostSession({}), null)
  assert.equal(draftHostSession({ pane: "" }), null)
})

test("a pane address that is not a session name gives no host", () => {
  assert.equal(draftHostSession({ pane: "-bad:0.0" }), null)
  assert.equal(draftHostSession({ pane: "a b:0.0" }), null)
})

test("groups drafts by the session that holds them", () => {
  const by = draftsBySession([
    { id: "a1", state: "parked", kind: "mctgo", pane: "mctgo-2611220428:0.0" },
    { id: "b2", state: "ready", kind: "mctgo", pane: "mctgo-2611220428:0.1" },
    { id: "c3", state: "typing", kind: "shell", pane: "t8-x:0.0" },
    { id: "d4", state: "parked", kind: "mctgo" },
  ])
  assert.deepEqual(Object.keys(by).sort(), ["mctgo-2611220428", "t8-x"])
  assert.deepEqual(by["mctgo-2611220428"].map((d) => d.id), ["a1", "b2"])
})

test("a hosted draft carries what the pane's state line names: version, target session, moment, window (#1120)", () => {
  const card = projectDraft(mctgo({ id: "2d49e82e00", state: "ready", version: 4, target_session: "t4-miao-status-stories-2611281033", send_at: "2026-11-28T23:30:00Z", window_seconds: 3600, pane: "mctgo-2611281033-t4-miao-status-stories-2611281038:0.0" }), "author")
  const [hosted] = draftsBySession([card])["mctgo-2611281033-t4-miao-status-stories-2611281038"]
  assert.deepEqual(hosted, { id: "2d49e82e00", state: "ready", kind: "mctgo", version: 4, target_session: "t4-miao-status-stories-2611281033", send_at: "2026-11-28T23:30:00Z", scheduler: null, window_seconds: 3600, sent_at: null })
  // A card from an older listing, with only the fields it had, gives only those.
  assert.deepEqual(draftsBySession([{ id: "a1", state: "parked", kind: "mctgo", pane: "s:0.0" }]).s, [{ id: "a1", state: "parked", kind: "mctgo" }])
})

console.log("\nbecame: from a sent draft to the session it started (jgwill/Miadi#1080)")

const NOW = Date.parse("2026-11-22T12:00:00Z")
const started = (over = {}) => mctgo({
  id: "82e04bb615d9", state: "started", target_session: "t8-miaco-decompose-2611220428",
  closed_at: "2026-11-22T11:03:02+00:00", sent_at: "2026-11-22T11:03:02+00:00", started_at: "2026-11-22T11:03:02+00:00",
  started_session: "t8-miaco-decompose-2611220428", started_session_id: "b5b6549a-2cdf-42e9-a7bb-4a179aae3dfd", ...over,
})

test("a started draft leaves the drafts being prepared and is listed as became", () => {
  const rows = [mctgo(), started(), mctgo({ id: "aaaaaaaaaaaa", state: "cleared" })]
  const listing = projectDrafts(rows, { reach: "author", now: NOW })
  assert.deepEqual(listing.drafts.map((d) => d.id), ["815c1c5433c0"])
  assert.deepEqual(listing.became.map((d) => d.id), ["82e04bb615d9"])
  const [card] = listing.became
  assert.equal(card.started_session, "t8-miaco-decompose-2611220428")
  assert.equal(card.started_at, "2026-11-22T11:03:02+00:00")
  assert.ok(!JSON.stringify(listing).includes(WORDS))
})

test("an observer sees the session a draft became, never its pane", () => {
  const [card] = projectDrafts([started()], { reach: "observer", now: NOW }).became
  assert.equal(card.started_session, "t8-miaco-decompose-2611220428")
  assert.equal(card.pane, undefined)
  assert.equal(card.session_id, undefined)
})

test("became keeps a day, and a runtime without started_at counts from the closing", () => {
  const old = started({ started_at: undefined, closed_at: new Date(NOW - BECAME_KEEP_MS - 1000).toISOString() })
  assert.deepEqual(projectDrafts([old], { reach: "author", now: NOW }).became, [])
  const kept = started({ started_at: undefined, started_session: undefined })
  const [card] = projectDrafts([kept], { reach: "author", now: NOW }).became
  assert.equal(card.started_session, "t8-miaco-decompose-2611220428", "the session it names, once started")
  assert.equal(card.started_at, "2026-11-22T11:03:02+00:00", "its closing is when it started")
})

test("a draft that became a session more than a day ago is kept apart, so its two sessions still lead to each other", () => {
  const old = started({ started_at: new Date(NOW - BECAME_KEEP_MS - 3600 * 1000).toISOString() })
  const listing = projectDrafts([old, started({ id: "aa11bb22cc33" })], { reach: "author", now: NOW })
  assert.deepEqual(listing.became.map((d) => d.id), ["aa11bb22cc33"], "the tab's list keeps its day")
  assert.deepEqual(listing.earlier.map((d) => d.id), ["82e04bb615d9"])
  const by = draftsSentFromSession([...listing.became, ...listing.earlier])
  assert.equal(Object.values(by).flat().filter((d) => d.became === "t8-miaco-decompose-2611220428").length, 2)
  // An observer's earlier cards hold no pane either.
  assert.equal(projectDrafts([old], { reach: "observer", now: NOW }).earlier[0].pane, undefined)
})

test("a name still holding $(tlid) is no session the cockpit can open", () => {
  const [card] = projectDrafts([started({ started_session: undefined, target_session: "t5-x-$(tlid min)" })], { reach: "author", now: NOW }).became
  assert.equal(card.started_session, null)
})

test("a draft not started has no started session, whatever tide names", () => {
  assert.equal(projectDraft(mctgo({ started_session: "t8-x" }), "author").started_session, null)
})

test("the drafts that became each session, and the cockpit's link to it", () => {
  const by = draftsByStartedSession([
    { id: "a1", state: "started", kind: "mctgo", started_session: "t8-a" },
    { id: "b2", state: "started", kind: "mctgo", started_session: null },
  ])
  assert.deepEqual(by, { "t8-a": [{ id: "a1", state: "started", kind: "mctgo" }] })
  assert.equal(cockpitSessionHref("t8-a b"), "/tide?mux=tmux&session=t8-a%20b")
})

test("the session a draft was written in leads to the session it became, for its author alone", () => {
  const sent = { id: "ef33", state: "started", kind: "mctgo", pane: "mctgo-2611241236-t8-tide:0.0", started_session: "t8-tide-2611241236" }
  const by = draftsSentFromSession([
    sent,
    { id: "b2", state: "started", kind: "mctgo", pane: "mctgo-2611241300:0.0", started_session: null },
    // An observer's card holds no pane: the drafting pane is its author's.
    { id: "c3", state: "started", kind: "mctgo", started_session: "t8-other" },
  ])
  assert.deepEqual(by, { "mctgo-2611241236-t8-tide": [{ id: "ef33", state: "started", kind: "mctgo", became: "t8-tide-2611241236" }] })
  // The other end is unchanged: the session it became leads back to the draft, and names no session.
  assert.deepEqual(draftsByStartedSession([sent]), { "t8-tide-2611241236": [{ id: "ef33", state: "started", kind: "mctgo" }] })
})

test("the pane list is behind while a draft launches, or a session it just became is not listed (#1082)", () => {
  const hosts = { "mctgo-2611220609": [{ id: "a1", state: "launching", kind: "mctgo" }] }
  assert.equal(paneListBehind(hosts, [], new Set()), true)
  const parked = { "mctgo-2611220609": [{ id: "a1", state: "parked", kind: "mctgo" }] }
  assert.equal(paneListBehind(parked, ["t8-x"], new Set()), true)
  assert.equal(paneListBehind(parked, ["t8-x"], new Set(["t8-x"])), false, "listed: nothing to wait for")
  assert.equal(paneListBehind(parked, [], new Set()), false, "an older start, closed since, does not keep the cockpit reading")
})

test("H2 (#1203): the author's agent with full reach reads the words; a witness, a start grant or another person's agent does not", () => {
  const author = "node:human:1789710464906:v02y5m"
  const agent = "node:agent:1795577684933:rl99h5"
  assert.deepEqual(draftWordsReaderOf({ author, personId: author }), { as: "author" })
  assert.deepEqual(draftWordsReaderOf({ author, personId: agent, served: [{ person_id: author, reach: "session_full" }] }), { as: "agent of", person_id: author })
  assert.equal(draftWordsReaderOf({ author, personId: agent, served: [{ person_id: author, reach: "session_witness" }] }), null, "a witness reads the drafts without their words")
  assert.equal(draftWordsReaderOf({ author, personId: agent, served: [{ person_id: author, reach: null }] }), null, "a grant to start alone reads no words")
  assert.equal(draftWordsReaderOf({ author, personId: agent, served: [{ person_id: "node:human:1789710466321:95nnhl", reach: "session_full" }] }), null, "full reach on another person's sessions is not the author's choice")
  assert.equal(draftWordsReaderOf({ author, personId: agent, served: null }), null, "a wheel that does not answer gives nothing")
  assert.equal(draftWordsReaderOf({ author: null, personId: author }), null)
  assert.equal(draftWordsReaderOf({ author, personId: null }), null, "a request naming nobody reads no words")
})

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
