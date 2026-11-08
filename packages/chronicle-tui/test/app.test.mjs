import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import React from "react"
import { render } from "ink-testing-library"
import { App, DEFAULT_ACTIONS, actionFor } from "../dist/index.js"

const EP_A = "2026-09-17-episode-349-miadi-conducts-a-ceremony-its-circle-can-enter"
const EP_B = "2026-09-26-episode-352-the-annotator-leaves-the-cockpit"

function write(root, rel, content) {
  const file = path.join(root, rel)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

function makeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-"))
  write(root, `${EP_A}/episode.yaml`, "episode: 349\ntitle: Miadi conducts a ceremony its circle can enter\ndate: '2026-09-17'\nstatus: vessel\ngoal: prove the circle can enter\n")
  write(root, `${EP_A}/ceremonies/603bfaa1/notes.md`, "# Ceremony 603bfaa1 — opening, east\n**Episode:** miadi-chronicle://349\n")
  write(root, `${EP_A}/script.md`, "Open a talking circle for the episode.\n")
  write(root, `${EP_B}/episode.yaml`, "episode: 352\ntitle: The annotator leaves the cockpit\ndate: '2026-09-26'\nstatus: vessel\n")
  write(root, `${EP_B}/status.md`, "The annotator moved.\n")
  return root
}

const tick = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms))

async function until(frame, predicate, ms = 3000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (predicate(frame())) return frame()
    await tick(40)
  }
  throw new Error(`timed out; last frame:\n${frame()}`)
}

test("the browser lists episodes, filters them, opens a vessel and follows a reference", async () => {
  const root = makeRoot()
  const app = render(React.createElement(App, { root }))
  const frame = () => app.lastFrame() ?? ""
  try {
    await until(frame, (f) => f.includes("2 episodes"))
    assert.match(frame(), /352 .*The annotator leaves the cockpit/)
    assert.match(frame(), /349 .*Miadi conducts a ceremony/)

    app.stdin.write("/")
    await tick()
    app.stdin.write("349")
    await until(frame, (f) => f.includes("full text · 1"))
    app.stdin.write("\r")
    await tick()
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("prove the circle can enter") && f.includes("ceremonies/603bfaa1/notes.md"))

    app.stdin.write("\r")
    await until(frame, (f) => f.includes("↗ ep 349"))
    app.stdin.write("\t")
    await until(frame, (f) => f.includes("⏎ follow"))
    app.stdin.write("\u001b")
    await until(frame, (f) => f.includes("Enter to browse") || f.includes("files"))
  } finally {
    app.unmount()
  }
})

test("? names every key, the sessions list's, the marks window's and y among them (MF11)", async () => {
  const root = makeRoot()
  const app = render(React.createElement(App, { root }))
  const frame = () => app.lastFrame() ?? ""
  try {
    await until(frame, (f) => f.includes("2 episodes"))
    app.stdin.write("?")
    await until(frame, (f) => f.includes("Keys"))
    // The list is taller than this screen: it scrolls, and G shows its end.
    assert.match(frame(), /Keys · 1–\d+ of \d+/)
    app.stdin.write("G")
    await until(frame, (f) => f.includes("y does it, Esc does not"))
    const help = frame().replace(/[│\s]+/g, " ")
    for (const words of ["mark its agent's last reply", "deliver the marks", "In the marks window", "Enter is pressed after it when you hold tide_submit", "y does it, Esc does not"]) {
      assert.ok(help.includes(words), `? names: ${words}`)
    }
  } finally {
    app.unmount()
  }
})

test("the key bar shows only the actions that apply, drawn from the registry", () => {
  const context = { view: "list", chronicle: { root: "/", rows: [] }, episode: { name: "x" }, show() {}, status() {}, jumpTo() {} }
  const key = { return: false }
  assert.equal(actionFor(DEFAULT_ACTIONS, "o", key, context)?.id, "doors")
  assert.equal(actionFor(DEFAULT_ACTIONS, "p", key, context)?.id, "proof")
  assert.equal(actionFor(DEFAULT_ACTIONS, "p", key, { ...context, view: "file" }), undefined)
  assert.equal(actionFor(DEFAULT_ACTIONS, "", { return: true }, context), undefined)
  assert.equal(
    actionFor(DEFAULT_ACTIONS, "", { return: true }, { ...context, view: "file", reference: { kind: "chronicle", uri: "miadi-chronicle:1" } })?.id,
    "follow",
  )
  // A write is offered only to a reader whose token the app accepts.
  const writes = DEFAULT_ACTIONS.filter((action) => action.effect === "write")
  assert.deepEqual(writes.map((action) => action.id), ["review", "lineage", "companion", "forge"])
  // The companion seat is offered to a writer the app did not refuse.
  assert.equal(actionFor(DEFAULT_ACTIONS, "t", key, context), undefined)
  assert.equal(actionFor(DEFAULT_ACTIONS, "t", key, { ...context, api: { mayWrite: true } })?.id, "companion")
  assert.equal(actionFor(DEFAULT_ACTIONS, "i", key, { ...context, api: {} })?.id, "inquiries")
  assert.equal(actionFor(DEFAULT_ACTIONS, "L", key, context), undefined)
  assert.equal(actionFor(DEFAULT_ACTIONS, "L", key, { ...context, mayMint: true })?.id, "lineage")
  assert.equal(actionFor(DEFAULT_ACTIONS, "v", key, context), undefined)
  assert.equal(actionFor(DEFAULT_ACTIONS, "v", key, { ...context, api: { signed: true } }), undefined)
  assert.equal(actionFor(DEFAULT_ACTIONS, "v", key, { ...context, mayAnswer: true })?.id, "review")
  // No Ctrl or Meta chord is an action: tmux and herdr keep theirs.
  assert.equal(actionFor(DEFAULT_ACTIONS, "o", { ...key, ctrl: true }, context), undefined)
  assert.equal(actionFor(DEFAULT_ACTIONS, "a", { ...key, meta: true }, context), undefined)
})
