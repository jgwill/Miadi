/**
 * The Shared tab's filter on /research: by talking circle and by episode, a view that grants nothing.
 *
 * Run:
 *   node --experimental-strip-types --test lib/research-shared-filter.test.ts
 *
 * Ref: jgwill/Miadi#1237
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { episodeNumberOfPath, episodesOfShared, filterShared, sharedFacets } from "./research-shared-filter.ts"

const by = { person_id: "node:human:1:owner", name: "Owner" }
const viaCircle = (circle: string, circle_name?: string) => ({ via: "circle" as const, circle, ...(circle_name ? { circle_name } : {}), by, at: "2026-12-08T00:00:00Z" })
const direct = { via: "person" as const, by, at: "2026-12-08T00:00:00Z" }

const ROOT = "circle:1:root590"
const STUDY = "circle:2:study"
const EPISODES = { [ROOT]: 590 }
const items = [
  // Through Episode 590's Root Circle, citing nothing.
  { artefact: "a", access: { routes: [viaCircle(ROOT, "Episode 590 Root Circle")] } },
  // Through a study circle, citing Episode 587 and woven into 592.
  { artefact: "b", access: { routes: [viaCircle(STUDY, "Study circle")] }, saved: { refs: ["miadi-chronicle://587/handoffs/x.md", "jgwill/Miadi#1237"] }, episodes: [{ number: 592 }] },
  // Shared directly, citing Episode 590.
  { artefact: "c", access: { routes: [direct] }, saved: { refs: ["miadi-chronicle:590"] } },
  // Shared directly, about nothing.
  { artefact: "d", access: { routes: [direct] } },
]

test("the filter offers each circle an item reaches the reader through, by name, and each episode once, newest first", () => {
  assert.deepEqual(sharedFacets(items, EPISODES), {
    circles: [
      { id: ROOT, name: "Episode 590 Root Circle" },
      { id: STUDY, name: "Study circle" },
    ],
    episodes: [592, 590, 587],
  })
  assert.deepEqual(sharedFacets([]), { circles: [], episodes: [] })
  // A circle with no name is offered by its id.
  assert.deepEqual(sharedFacets([{ access: { routes: [{ via: "circle", circle: "circle:3:x" }] } }]).circles, [{ id: "circle:3:x", name: "circle:3:x" }])
})

test("an item is under an episode it is woven into, cites, or reaches the reader through that episode's circle", () => {
  assert.deepEqual(episodesOfShared(items[0]!, EPISODES), [590])
  assert.deepEqual(episodesOfShared(items[0]!), [], "without the reading's circle episodes, a circle names no episode")
  assert.deepEqual(episodesOfShared(items[1]!, EPISODES).sort(), [587, 592])
  assert.deepEqual(episodesOfShared(items[2]!, EPISODES), [590])
  assert.deepEqual(episodesOfShared(items[3]!, EPISODES), [])
  // A citation that is not an episode address names no episode.
  assert.deepEqual(episodesOfShared({ saved: { refs: ["https://example.org/miadi-chronicle://12", "miadi-chronicle-x://3"] } }), [])
})

test("filterShared narrows by circle, by episode, or both, and nothing chosen keeps every item", () => {
  const names = (f: Parameters<typeof filterShared>[1]) => filterShared(items, f, EPISODES).map((i) => i.artefact)
  assert.deepEqual(names({}), ["a", "b", "c", "d"])
  assert.deepEqual(names({ circle: ROOT }), ["a"])
  assert.deepEqual(names({ episode: 590 }), ["a", "c"])
  assert.deepEqual(names({ circle: STUDY, episode: 590 }), [])
  assert.deepEqual(names({ circle: STUDY, episode: 587 }), ["b"])
  assert.deepEqual(names({ circle: "circle:9:unknown" }), [])
})

test("an episode's number is read from its folder name", () => {
  assert.equal(episodeNumberOfPath("2026-12-03-episode-587-the-threshold-in-practice"), 587)
  assert.equal(episodeNumberOfPath("2026-09-17-episode-0349-x"), 349)
  assert.equal(episodeNumberOfPath("miadi-chronicle/2026-12-07-episode-590"), 590)
  assert.equal(episodeNumberOfPath("2026-12-03-notes"), undefined)
  assert.equal(episodeNumberOfPath(undefined), undefined)
})
