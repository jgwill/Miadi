import assert from "node:assert/strict"
import test from "node:test"
import {
  EPISODE_HOLDING_KINDS,
  explorationFolderOf,
  explorationNodeId,
  explorationPath,
  readEpisodeExplorations,
  toEpisodeExplorationEntry,
} from "../dist/index.js"

test("an exploration is named by its folder, alone or at the end of a staging path", () => {
  for (const named of [
    "miadi-event-broker-inquiry-hub",
    "_staging_for_new_episodes/miadi-event-broker-inquiry-hub",
    "miadi-chronicle/_staging_for_new_episodes/miadi-event-broker-inquiry-hub/",
    "/srv/miadi/episodes/miadi-chronicle/_staging_for_new_episodes/miadi-event-broker-inquiry-hub/README.md",
  ]) {
    assert.equal(explorationFolderOf(named), "miadi-event-broker-inquiry-hub", named)
  }
  for (const bad of ["", "..", ".hidden", "some/other/path", "_staging_for_new_episodes/", "_staging_for_new_episodes/..", 7, null]) {
    assert.equal(explorationFolderOf(bad), null, String(bad))
  }
  assert.equal(explorationNodeId("who-reads-a-session-before-it-exists-261114"), "exploration:who-reads-a-session-before-it-exists-261114")
  assert.equal(explorationPath("x"), "_staging_for_new_episodes/x")
})

test("an entry names its relation; an unknown relation reads as relates-to", () => {
  assert.deepEqual(toEpisodeExplorationEntry({ exploration: "hub", relation: "prepared-in", title: "The hub", added: new Date("2026-11-17T22:00:00Z") }), {
    exploration: "hub",
    relation: "prepared-in",
    title: "The hub",
    added: "2026-11-17T22:00:00.000Z",
  })
  assert.deepEqual(toEpisodeExplorationEntry("feeds-me"), { exploration: "feeds-me", relation: "relates-to" })
  assert.deepEqual(toEpisodeExplorationEntry({ path: "_staging_for_new_episodes/x", relation: "invents" }), { exploration: "x", relation: "relates-to" })
  assert.equal(toEpisodeExplorationEntry({ exploration: "../x" }), null)
  assert.equal(toEpisodeExplorationEntry(["x"]), null)
})

test("an episode holds its recorded explorations, then the staging paths its references cite, once each", () => {
  const held = readEpisodeExplorations({
    explorations: [
      { exploration: "who-reads-a-session-before-it-exists-261114", relation: "feeds" },
      { exploration: "who-reads-a-session-before-it-exists-261114", relation: "born-from" },
      { exploration: "miadi-event-broker-inquiry-hub", relation: "prepared-in" },
    ],
    references: [
      "miadi-chronicle/_staging_for_new_episodes/miadi-event-broker-inquiry-hub",
      "miadi-chronicle/_staging_for_new_episodes/a-save-becomes-an-event-261015/",
      "jgwill/Miadi#772",
      "miadi-chronicle:547",
    ],
  })
  assert.deepEqual(held, [
    { exploration: "who-reads-a-session-before-it-exists-261114", relation: "feeds", declared: "explorations" },
    { exploration: "miadi-event-broker-inquiry-hub", relation: "prepared-in", declared: "explorations" },
    { exploration: "a-save-becomes-an-event-261015", relation: "relates-to", declared: "references" },
  ])
  assert.deepEqual(readEpisodeExplorations(null), [])
  assert.deepEqual(readEpisodeExplorations({ references: ["miadi-chronicle/_staging_for_new_episodes/hub"] }), [{ exploration: "hub", relation: "relates-to", declared: "references" }])
})

test("exploration is a kind an episode holds", () => {
  assert.ok(EPISODE_HOLDING_KINDS.includes("exploration"))
})
