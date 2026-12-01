import assert from "node:assert/strict"
import test from "node:test"

import {
  DEFAULT_STORY_RELATION,
  EPISODE_HOLDING_KINDS,
  STORY_ENTRY_KEYS,
  STORY_NODE_KIND,
  STORY_STORE_FILE,
  STORY_STORE_STUDIO,
  episodeStoryRelation,
  isStoryId,
  isStoryStore,
  readEpisodeStories,
  storyNodeId,
  storyOfNodeId,
  storyRelationOf,
  toEpisodeStoryEntry,
} from "../dist/index.js"

const UUID = "6f1c2f0e-8d4b-4a53-9c1e-2b7f0a9d3e11"

test("a story is one of the kinds an episode holds, and the relation is is-told-in when nobody said", () => {
  assert.ok(EPISODE_HOLDING_KINDS.includes("story"))
  assert.equal(DEFAULT_STORY_RELATION, "is-told-in")
  assert.equal(STORY_NODE_KIND, "miadi_story_document")
  assert.equal(episodeStoryRelation({}), "is-told-in")
  assert.equal(episodeStoryRelation({ relation: "is-scripted-from" }), "is-scripted-from")
})

test("the relation has one spelling, whatever a writer typed", () => {
  for (const written of ["is-told-in", "is_told_in", "Is Told In", " IS-TOLD-IN ", "is__told--in"]) {
    assert.equal(storyRelationOf(written), "is-told-in", written)
  }
  assert.equal(storyRelationOf(""), undefined)
  assert.equal(storyRelationOf(3), undefined)
})

test("a story node id carries its store, and never reads as a Twine story id", () => {
  const nodeId = storyNodeId(STORY_STORE_STUDIO, UUID)
  assert.equal(nodeId, "story-document:sa-stories:" + UUID)
  assert.deepEqual(storyOfNodeId(nodeId), { store: "sa-stories", id: UUID })
  assert.equal(storyOfNodeId("story:Episode_040___The_Board.html"), null)
  assert.equal(storyOfNodeId("story-document:sa-stories"), null)
  assert.equal(storyOfNodeId("story-document:Bad Store:x"), null)
})

test("ids and stores are held to their shapes", () => {
  assert.ok(isStoryId(UUID))
  assert.ok(isStoryId("echoes-of-the-past"))
  assert.ok(!isStoryId("../secret"))
  assert.ok(!isStoryId("a/b"))
  assert.ok(!isStoryId(""))
  assert.ok(isStoryStore("sa-stories"))
  assert.ok(isStoryStore("file"))
  assert.ok(!isStoryStore("SA"))
  assert.ok(!isStoryStore("sa_stories"))
})

test("an entry is read tolerantly, with its keys in the manifest's order", () => {
  const entry = toEpisodeStoryEntry({
    added: new Date("2026-12-01T16:00:00.000Z"),
    description: " The story the film's scenario is written from. ",
    relation: "is_told_in",
    url: "https://v0-story-architect-foundational-pac.vercel.app/",
    project: "echoes-of-the-past",
    format: "story-format/3",
    title: "The Deliberate Error",
    store: "sa-stories",
    id: UUID,
    teller: "someone",
    person_id: "node:human:1",
  })
  assert.deepEqual(entry, {
    id: UUID,
    store: "sa-stories",
    title: "The Deliberate Error",
    format: "story-format/3",
    project: "echoes-of-the-past",
    url: "https://v0-story-architect-foundational-pac.vercel.app/",
    relation: "is-told-in",
    description: "The story the film's scenario is written from.",
    added: "2026-12-01T16:00:00.000Z",
  })
  // The telling and the person never enter the manifest, and every key written is a known one.
  for (const key of Object.keys(entry)) assert.ok(STORY_ENTRY_KEYS.includes(key), key)
  assert.deepEqual(Object.keys(entry), STORY_ENTRY_KEYS.filter((key) => key in entry))
})

test("what names no story is refused", () => {
  assert.equal(toEpisodeStoryEntry(null), null)
  assert.equal(toEpisodeStoryEntry({ id: UUID }), null)
  assert.equal(toEpisodeStoryEntry({ store: "sa-stories" }), null)
  assert.equal(toEpisodeStoryEntry({ id: "../x", store: "sa-stories" }), null)
  // A file story needs a path inside the episode's folder.
  assert.equal(toEpisodeStoryEntry({ id: "arc", store: STORY_STORE_FILE }), null)
  assert.equal(toEpisodeStoryEntry({ id: "arc", store: STORY_STORE_FILE, path: "../other/arc.json" }), null)
  assert.deepEqual(toEpisodeStoryEntry({ id: "arc", store: STORY_STORE_FILE, path: "stories/arc.story.json" }), {
    id: "arc",
    store: "file",
    path: "stories/arc.story.json",
  })
  // An address that is not https is dropped, and the story is still held.
  assert.deepEqual(toEpisodeStoryEntry({ id: UUID, store: "sa-stories", url: "http://example.test/" }), { id: UUID, store: "sa-stories" })
})

test("an episode's stories are read once each, by store and id", () => {
  const stories = readEpisodeStories({
    stories: [
      { id: UUID, store: "sa-stories", title: "First" },
      { id: UUID, store: "sa-stories", title: "Again" },
      { id: UUID, store: "file", path: "stories/copy.story.json" },
      { id: "nothing" },
      "not an entry",
    ],
  })
  assert.deepEqual(stories.map((s) => [s.store, s.title ?? s.path]), [["sa-stories", "First"], ["file", "stories/copy.story.json"]])
  assert.deepEqual(readEpisodeStories({}), [])
  assert.deepEqual(readEpisodeStories(null), [])
})
