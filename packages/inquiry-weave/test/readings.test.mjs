import { test } from "node:test"
import assert from "node:assert/strict"
import { inferArc, inferDirection, inferTheme, readEpisode, DIRECTION_ORDER } from "../dist/readings.js"
import * as root from "../dist/index.js"

const entry = (over) => ({ name: "2026-09-26-episode-352-the-annotator-leaves-the-cockpit", number: 352, ...over })

test("a keyword in the title decides the theme, in list order", () => {
  assert.equal(inferTheme(entry({ title: "Miadi conducts a ceremony its circle can enter" })), "ceremony")
  assert.equal(inferTheme(entry({ title: "The conductor learns the tmux pane" })), "orchestration")
  assert.equal(inferTheme(entry({ title: "Nothing matches here" })), "chronicle")
})

test("no direction keyword falls back to the number's turn of the wheel", () => {
  // ep352 carries no direction keyword: 352 % 4 = 0, so it reads east.
  assert.equal(inferDirection(entry({ title: "The annotator leaves the cockpit" })), "east")
  assert.equal(inferDirection(entry({ number: 353, name: "x-episode-353-y" })), "south")
  assert.equal(inferDirection(entry({ title: "A review enters the medicine wheel" })), "west")
  assert.deepEqual([...DIRECTION_ORDER], ["east", "south", "west", "north"])
})

test("arcs are cut at 27 and 103, and an unnumbered episode sits in Book II", () => {
  assert.equal(inferArc(entry({ number: 27 })), "Book I · The Threshold")
  assert.equal(inferArc(entry({ number: 28 })), "Book II · The Orchard")
  assert.equal(inferArc(entry({ number: 104 })), "Book III · The Council")
  assert.equal(inferArc(entry({ number: undefined })), "Book II · The Orchard")
})

test("readEpisode returns all three readings, and the root export carries them", () => {
  assert.deepEqual(readEpisode(entry({ title: "one skill, one door" })), {
    theme: "agents",
    direction: "east",
    arc: "Book III · The Council",
  })
  assert.equal(root.readEpisode, readEpisode)
})
