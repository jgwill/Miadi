import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import {
  applyCandidate,
  completeWord,
  dropDraft,
  episodeReviews,
  keepDraft,
  keptDraft,
  mctgoLine,
  mentionOf,
  parkDraft,
  sharedStart,
  shellQuote,
  wordAtEnd,
} from "../dist/index.js"

const row = (number, title, name = `2026-09-27-episode-${number}-x`) => ({ name, number, title, structured: true, readings: {}, audience: "public", lineage: [] })
const episodes = [row(548, "Before Choosing a Broker"), row(120, "Relational Film Production Media Editor"), row(1000, "Two repositories carry a host")]

test("the word being written is what follows the last space, bracket or quote", () => {
  assert.equal(wordAtEnd("miadi-chronicle://548 see @Av"), "@Av")
  assert.equal(wordAtEnd("read (miadi-cer"), "miadi-cer")
  assert.equal(wordAtEnd("ends with a space "), "")
  assert.equal(applyCandidate("see @Av", "@Av", "@Ava "), "see @Ava ")
  assert.equal(sharedStart(["miadi-circle://", "miadi-ceremony://"]), "miadi-c")
})

test("miadi- offers the schemes of the reference-ui grammar, and one that is unique is written whole", () => {
  const sources = { episodes, cwd: "/" }
  const schemes = completeWord("miadi-c", sources).map((c) => c.insert)
  assert.deepEqual(schemes, ["miadi-chronicle://", "miadi-circle://", "miadi-ceremony://", "miadi-capability://"])
  assert.deepEqual(completeWord("miadi-chr", sources).map((c) => c.insert), ["miadi-chronicle://"])
  assert.deepEqual(completeWord("ri", sources).map((c) => c.insert), ["rise://"])
})

test("an episode completes by its number or its title, and the single-colon form gets its //", () => {
  const sources = { episodes, cwd: "/" }
  assert.deepEqual(completeWord("miadi-chronicle://5", sources), [{ insert: "miadi-chronicle://548 ", label: "miadi-chronicle://548", detail: "Before Choosing a Broker" }])
  assert.deepEqual(completeWord("miadi-chronicle://1", sources).map((c) => c.insert), ["miadi-chronicle://120 ", "miadi-chronicle://1000 "])
  assert.deepEqual(completeWord("miadi-chronicle://film", sources).map((c) => c.insert), ["miadi-chronicle://120 "])
  assert.deepEqual(completeWord("miadi-chronicle:54", sources).map((c) => c.insert), ["miadi-chronicle://548 "])
})

test("circles, ceremonies, reviews, foundations and tmux sessions complete from what the sources hold", () => {
  const sources = {
    episodes,
    cwd: "/",
    circles: [{ id: "circle:1791110394383:jj1ql8", label: "Episode 548 circle" }],
    ceremonies: [{ id: "51f2a8d4-64d1-46b7-a92d-9f87f1f00766", label: "Which broker" }],
    reviews: [{ id: "e77a6ff7-6108-48c4-be65-4b288d0104f8", label: "NATS" }],
    foundations: ["resource-addressing-and-terminal-hypermedia", "lattice"],
    tmux: { account: "mia", host: "gaia", sessions: ["t2-miadi-event-pre-session-draft-2610300849", "mctgo-2611171530"] },
  }
  assert.deepEqual(completeWord("miadi-circle://", sources).map((c) => c.insert), ["miadi-circle://circle:1791110394383:jj1ql8 "])
  assert.deepEqual(completeWord("miadi-ceremony://broker", sources).map((c) => c.insert), ["miadi-ceremony://51f2a8d4-64d1-46b7-a92d-9f87f1f00766 "])
  assert.deepEqual(completeWord("miadi-review://e7", sources).map((c) => c.insert), ["miadi-review://e77a6ff7-6108-48c4-be65-4b288d0104f8 "])
  assert.deepEqual(completeWord("miadi-foundation://res", sources).map((c) => c.insert), ["miadi-foundation://resource-addressing-and-terminal-hypermedia "])
  assert.deepEqual(completeWord("miadi-tmux://pre-session", sources).map((c) => c.insert), ["miadi-tmux://mia@gaia:t2-miadi-event-pre-session-draft-2610300849 "])
  assert.deepEqual(completeWord("miadi-notebook://", sources), [], "a scheme with no source here completes nothing")
})

test("a person is written @ and their name, parentheses dropped, spaces as hyphens, and listed with human or agent", () => {
  assert.equal(mentionOf("Ava"), "@Ava")
  assert.equal(mentionOf("Jerry (Gerico)"), "@Jerry")
  assert.equal(mentionOf("Miadi Factory"), "@Miadi-Factory")
  assert.equal(mentionOf("Gérico"), "@Gérico")
  const sources = {
    episodes,
    cwd: fs.mkdtempSync(path.join(os.tmpdir(), "draft-at-")),
    people: [
      { name: "Ava", being: "agent" },
      { name: "Jerry (Gerico)", being: "human" },
    ],
  }
  assert.deepEqual(completeWord("@av", sources), [{ insert: "@Ava ", label: "@Ava", detail: "Ava · agent" }])
  assert.deepEqual(completeWord("@gerico", sources).map((c) => c.insert), ["@Jerry "], "a name inside the parentheses finds the person too")
  fs.rmSync(sources.cwd, { recursive: true, force: true })
})

test("miadi-person:// completes a person by the wheel's id, found by name, while @ keeps writing @Name (jgwill/Miadi#1058)", () => {
  const sources = {
    episodes,
    cwd: "/",
    people: [
      { name: "Ava", being: "agent", id: "node:human:1789786084482:np9i46" },
      { name: "Jerry (Gerico)", being: "human", id: "node:human:1793984994409:gwdamn" },
      { name: "No id", being: "human" },
    ],
  }
  assert.deepEqual(completeWord("miadi-pe", sources).map((c) => c.insert), ["miadi-person://"])
  assert.deepEqual(completeWord("miadi-person://gerico", sources), [
    { insert: "miadi-person://node:human:1793984994409:gwdamn ", label: "miadi-person://node:human:1793984994409:gwdamn", detail: "Jerry (Gerico) · human" },
  ])
  assert.deepEqual(completeWord("miadi-person://node:human:1789", sources).map((c) => c.insert), ["miadi-person://node:human:1789786084482:np9i46 "])
  assert.equal(completeWord("miadi-person://", sources).length, 2, "a person with no id has no address to complete")
  assert.deepEqual(completeWord("@jer", sources).map((c) => c.insert), ["@Jerry "])
})

test("paths complete on this host: folders first with a slash, hidden ones only when asked, @ from where the browser runs, $NAME from the environment", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "draft-paths-"))
  fs.mkdirSync(path.join(dir, "app", "tide"), { recursive: true })
  fs.writeFileSync(path.join(dir, "app", "tidings.md"), "x")
  fs.mkdirSync(path.join(dir, ".hidden"))
  try {
    const sources = { episodes, cwd: dir, env: { MIADI_TEST_ROOT: dir }, home: dir }
    assert.deepEqual(completeWord(`${dir}/app/ti`, sources).map((c) => c.insert), [`${dir}/app/tide/`, `${dir}/app/tidings.md `])
    assert.deepEqual(completeWord("@app/ti", sources).map((c) => c.insert), ["@app/tide/", "@app/tidings.md "])
    assert.deepEqual(completeWord("./a", sources).map((c) => c.insert), ["./app/"])
    assert.deepEqual(completeWord("~/a", sources).map((c) => c.insert), ["~/app/"])
    assert.deepEqual(completeWord("$MIADI_TEST_ROOT/a", sources).map((c) => c.insert), ["$MIADI_TEST_ROOT/app/"])
    assert.deepEqual(completeWord("$MIADI_TEST", sources).map((c) => c.insert), ["$MIADI_TEST_ROOT/"])
    assert.ok(!completeWord(`${dir}/`, sources).some((c) => c.insert.includes(".hidden")))
    assert.deepEqual(completeWord(`${dir}/.h`, sources).map((c) => c.insert), [`${dir}/.hidden/`])
    assert.deepEqual(completeWord("plain", sources), [], "a word that is no path, address or person completes nothing")
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test("the reviews an episode holds are read from its manifest", () => {
  const manifest = [
    "episode: 548",
    "reviews:",
    "  - id: e77a6ff7-6108-48c4-be65-4b288d0104f8",
    "    url: https://miadi-review-service.vercel.app/review/e77a6ff7-6108-48c4-be65-4b288d0104f8",
    '    title: "[ep548] Deploying and Orchestrating Distributed Messaging with NATS"',
    "    version: 2",
    "  - id: 0e3f1c11-9a5b-4c1e-8f00-1234567890ab",
    "capabilities:",
    "  - id: aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  ].join("\n")
  assert.deepEqual(episodeReviews(manifest), [
    { id: "e77a6ff7-6108-48c4-be65-4b288d0104f8", label: "[ep548] Deploying and Orchestrating Distributed Messaging with NATS" },
    { id: "0e3f1c11-9a5b-4c1e-8f00-1234567890ab", label: "a Miadi review" },
  ])
})

test("the words are kept 0600 per episode and browser, read back, and dropped", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "draft-keep-"))
  try {
    keepDraft(dir, "ep-548", "pane-a", "miadi-chronicle://548 a thought")
    assert.equal(keptDraft(dir, "ep-548", "pane-a"), "miadi-chronicle://548 a thought")
    assert.equal(keptDraft(dir, "ep-548", "pane-b"), undefined, "another browser keeps its own")
    const [file] = fs.readdirSync(path.join(dir, "drafts"))
    assert.equal(fs.statSync(path.join(dir, "drafts", file)).mode & 0o777, 0o600)
    keepDraft(dir, "ep-548", "pane-a", "   ")
    assert.equal(keptDraft(dir, "ep-548", "pane-a"), undefined, "emptied words are dropped")
    keepDraft(dir, "ep-548", "pane-a", "again")
    dropDraft(dir, "ep-548", "pane-a")
    assert.equal(keptDraft(dir, "ep-548", "pane-a"), undefined)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test("the line quotes the words so no quote stays open", () => {
  assert.equal(shellQuote("it's"), `'it'\\''s'`)
  assert.equal(mctgoLine("T8", "t8-x-2611171530", " see Guillaume's draft \n"), `mctgo T8 t8-x-2611171530 'see Guillaume'\\''s draft'`)
})

test("parking opens mctgo-<minute> with the agent's id, waits for the prompt, and types the line without Enter", async () => {
  const calls = []
  let screens = ["", "Welcome\n", "Welcome\n$ "]
  const run = async (args) => {
    calls.push(args)
    if (args[0] === "has-session") throw new Error("can't find session")
    if (args[0] === "capture-pane") return screens.shift() ?? "$ "
    return ""
  }
  const parked = await parkDraft({ team: "T8", session: "t8-x-2611171530", text: "miadi-chronicle://548 hi", cwd: "/work", minute: "2611171530", run, sleep: async () => {} })
  assert.equal(parked.session, "mctgo-2611171530")
  assert.match(parked.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.deepEqual(calls[1], ["new-session", "-d", "-s", "mctgo-2611171530", "-c", "/work", "-e", `MIADI_DRAFT_SESSION_ID=${parked.id}`])
  const typed = calls.at(-1)
  assert.deepEqual(typed, ["send-keys", "-t", "=mctgo-2611171530:", "-l", "mctgo T8 t8-x-2611171530 'miadi-chronicle://548 hi'"])
  assert.ok(!calls.some((args) => args.includes("Enter")), "Enter is never pressed")
  assert.equal(calls.filter((args) => args[0] === "capture-pane").length, 3)

  screens = []
  const taken = async (args) => (args[0] === "has-session" ? "" : assert.fail(`nothing runs once the minute is taken: ${args}`))
  await assert.rejects(parkDraft({ team: "T8", session: "s", text: "x", cwd: "/", minute: "2611171530", run: taken }), /already holds a draft/)

  const silent = async (args) => {
    if (args[0] === "has-session") throw new Error("no")
    return args[0] === "capture-pane" ? "loading…" : ""
  }
  await assert.rejects(parkDraft({ team: "T8", session: "s", text: "x", cwd: "/", minute: "2611171531", run: silent, sleep: async () => {}, waitMs: 500 }), /showed no prompt/)
})
