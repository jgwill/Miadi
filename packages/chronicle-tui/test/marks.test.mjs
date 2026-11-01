import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import React from "react"
import { render } from "ink-testing-library"
import { App, MiadiApi, blockOf, latestTime, addMark, deliverMarks, deliveryMessage, fetchReply, holds, marksOn, previewDelivery, readMarks, readNotes, sameMachine, saveNote, submitOnDeliver, tmuxEnv } from "../dist/index.js"

// This file runs in its own process, with a tmux server of its own (its socket in a temporary directory).
const TMUX_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-marks-"))
process.env.TMUX_TMPDIR = TMUX_DIR
delete process.env.TMUX
delete process.env.TMUX_PANE
process.env.MIADI_API_TOKEN_WRITER = "w-123"
process.env.MIADI_PERSON_TOKEN = "p-456"

const DOC = "/home/mia/.local/state/plannotator-tmux-review/vessels/agent-x-2610121800/reply.md"

/** The four annotate routes and the export, as the app answered them on 2026-10-12; `exportRoute: false` is an app without it. */
async function fakeApp({ exportRoute = true, held = null, permissions = ["*"], presence = [] } = {}) {
  const seen = []
  const marks = [{ id: "m0", block: 0, author: "node:mia", author_name: "Mia", author_basis: "signed", text: "Name the state.", quote: "A state, an event", created_at: "2026-10-12T16:47:00Z" }]
  const server = http.createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => (body += chunk))
    request.on("end", () => {
      seen.push({ method: request.method, url: request.url, auth: request.headers.authorization ?? null, person: request.headers["x-miadi-person-token"] ?? null, body })
      const send = (status, json) => {
        response.writeHead(status, { "content-type": "application/json" })
        response.end(JSON.stringify(json))
      }
      const json = body ? JSON.parse(body) : {}
      const url = new URL(request.url, "http://x")
      if (url.pathname === "/api/health") return send(200, { ok: true })
      if (url.pathname === "/api/identity/me") return send(200, { person: { id: "node:g", name: "Guillaume", role: permissions.includes("*") ? "admin" : "member" }, permissions, circles: [] })
      if (url.pathname.startsWith("/api/chronicle/attention")) return send(200, { capabilities: { answer: true } })
      if (url.pathname === "/api/chronicle/episodes") return send(200, { capabilities: { mint: true } })
      if (url.pathname === "/api/forge-state") return send(200, { isOpen: true, canToggle: true })
      if (url.pathname === "/api/tide/annotate/resolve")
        return send(200, {
          id: DOC,
          doc: DOC,
          target: json.pane,
          text: "A state, an event, and a state that does not exist yet.\n\nThe second block.",
          blocks: [
            { index: 0, kind: "paragraph", row: 0, text: "A state, an event, and a state that does not exist yet." },
            { index: 1, kind: "paragraph", row: 2, text: "The second block." },
          ],
          source: { host: "claude", fetched_at: "2026-10-12T18:00:00Z" },
        })
      if (url.pathname === "/api/tide/annotate/marks") return send(200, { doc: DOC, marks, count: marks.length })
      if (url.pathname === "/api/tide/annotate/mark") {
        marks.push({ id: `m${marks.length}`, block: json.block, author: "node:g", author_name: "Guillaume", author_basis: "signed", text: json.text, quote: json.block === 0 ? "A state, an event, and a state that does not exist yet." : "The second block.", created_at: "2026-10-12T18:01:00Z" })
        return send(200, { doc: DOC, count: marks.length, author: { id: "node:g", name: "Guillaume" }, basis: "signed" })
      }
      if (url.pathname === "/api/tide/annotate/export") {
        if (!exportRoute) return send(404, { error: "not_found" })
        return send(200, { doc: DOC, review: marks.map((m, i) => `## Annotation ${i + 1}\n${m.text}`).join("\n"), count: marks.length })
      }
      if (url.pathname === "/api/tide/annotate/presence") return send(200, request.method === "GET" ? { pane: url.searchParams.get("pane"), presence } : { ok: true })
      if (url.pathname === "/api/tide/annotate/deliver") return send(200, { delivered: !held, submitted: !held && json.submit === true, held, count: marks.length, redeliver: "…" })
      send(404, { error: "not_found" })
    })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  return { base: `http://127.0.0.1:${server.address().port}`, seen, close: () => new Promise((resolve) => server.close(resolve)) }
}

test("marks are offered on this machine's app only, to a reader who holds the permission", () => {
  assert.equal(sameMachine(new MiadiApi("http://127.0.0.1:3335")), true)
  assert.equal(sameMachine(new MiadiApi("http://localhost:3335")), true)
  assert.equal(sameMachine(new MiadiApi("https://miadi.tail3b11eb.ts.net")), false, "a pane id on this machine names nothing on another")
  assert.equal(holds({ permissions: ["*"] }, "tide_deliver"), true)
  assert.equal(holds({ permissions: ["tide_annotate"] }, "tide_deliver"), false)
  assert.equal(holds(null, "tide_annotate"), false)
  assert.deepEqual(marksOn({ index: 0, kind: "p", text: "A state, an event, and more" }, [{ id: "a", text: "x", quote: "A state, an event" }, { id: "b", text: "y", quote: "elsewhere" }]).map((m) => m.id), ["a"])
  assert.match(deliveryMessage({ delivered: true, submitted: false, count: 2 }, "s (%6)"), /Delivered 2 marks into s \(%6\), not sent: Enter was not pressed there\./)
  assert.match(deliveryMessage({ delivered: false, submitted: false, held: "COMPOSING", count: 2 }, "s"), /Held \(COMPOSING\).*Nothing was pasted/)
})

test("a mark names its block, and a session's last time is the latest of its times (MF15, MF13)", () => {
  const blocks = [{ index: 0, kind: "p", text: "A state, an event" }, { index: 1, kind: "p", text: "The second block." }]
  assert.equal(blockOf({ id: "a", text: "x", quote: "The second block." }, blocks), 1)
  assert.equal(blockOf({ id: "b", text: "x", quote: "nowhere" }, blocks), undefined)
  assert.equal(latestTime("2026-10-09T11:27:00Z", undefined, "2026-10-12T12:54:00Z", "not a time"), "2026-10-12T12:54:00Z")
  assert.equal(latestTime(undefined, null), undefined)
})

test("native anchor indices attach Markdown and repeated quotes to the exact block", () => {
  const blocks = [{ index: 0, kind: "p", text: "**The same words.**" }, { index: 1, kind: "p", text: "**The same words.**" }]
  const mark = { id: "native", block: 1, text: "Here", quote: "The same words." }
  assert.equal(blockOf(mark, blocks), 1)
  assert.deepEqual(marksOn(blocks[0], [mark]), [])
  assert.deepEqual(marksOn(blocks[1], [mark]), [mark])
  assert.equal(blockOf({ ...mark, block: 9 }, blocks), undefined)
})

test("every marks call is the person's own: the person's token alone, and a delivery never presses Enter", async () => {
  const app = await fakeApp()
  try {
    const api = new MiadiApi(app.base, { writer: "w-123", person: "p-456" })
    const vessel = await fetchReply(api, "%6")
    assert.deepEqual([vessel.doc, vessel.pane, vessel.blocks.length, vessel.agent], [DOC, "%6", 2, "claude"])
    assert.equal((await readMarks(api, DOC))[0].author, "Mia")
    assert.equal((await readMarks(api, DOC))[0].block, 0)
    assert.deepEqual(await addMark(api, DOC, 1, "Say which state."), { count: 2, author: "Guillaume", basis: "signed" })
    assert.equal((await previewDelivery(api, DOC)).count, 2)
    assert.deepEqual(await deliverMarks(api, "%6", DOC), { delivered: true, submitted: false, count: 2 })
    for (const request of app.seen) {
      assert.equal(request.auth, "Bearer p-456", `${request.method} ${request.url}`)
      assert.equal(request.person, null)
    }
    assert.deepEqual(JSON.parse(app.seen.at(-1).body), { pane: "%6", doc: DOC, submit: false })
    // Enter after the paste is asked for only on submit, and the message says it was pressed.
    const sent = await deliverMarks(api, "%6", DOC, true)
    assert.deepEqual(JSON.parse(app.seen.at(-1).body), { pane: "%6", doc: DOC, submit: true })
    assert.match(deliveryMessage(sent, "agent-x (%6)"), /and pressed Enter: the agent is working on them\./)
    // Without a person, nothing is sent.
    const before = app.seen.length
    await assert.rejects(fetchReply(new MiadiApi(app.base, { writer: "w-123" }), "%6"), /person's act/)
    assert.equal(app.seen.length, before)
  } finally {
    await app.close()
  }
})

const tick = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms))
const plain = (frame) => frame.replace(/\x1b\[[0-9;]*m/g, "")

async function until(frame, predicate, ms = 5000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (predicate(frame())) return frame()
    await tick(40)
  }
  throw new Error(`timed out; last frame:\n${frame()}`)
}

function tmuxSession(name) {
  execFileSync("tmux", ["-f", "/dev/null", "new-session", "-d", "-s", name], { env: tmuxEnv() })
  return execFileSync("tmux", ["display-message", "-p", "-t", name, "#{pane_id}"], { env: tmuxEnv(), encoding: "utf8" }).trim()
}

let haveTmux = true
try {
  execFileSync("tmux", ["-V"])
} catch {
  haveTmux = false
}

test("m marks a session's reply as the person, D shows what would be pasted, y pastes it without Enter", { skip: !haveTmux && "no tmux here" }, async () => {
  const pane = tmuxSession("agent-x")
  const app = await fakeApp()
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-marks-root-"))
  const ui = render(React.createElement(App, { root, url: app.base }))
  const frame = () => ui.lastFrame() ?? ""
  try {
    await until(frame, (f) => f.includes("as Guillaume"))
    ui.stdin.write("T")
    await until(frame, (f) => f.includes("agent-x") && f.includes("m marks") && f.includes("D deliver"))
    ui.stdin.write("m")
    await until(frame, (f) => f.includes("Marks · agent-x") && f.includes("A state, an event") && f.includes("✎ 1") && f.includes("✎ Mia · signed"))
    ui.stdin.write("j")
    await tick()
    ui.stdin.write("\r")
    // The note is written beside the block it is on, and both blocks stay in view while it is.
    await until(frame, (f) => /│ ✎ Guillaume · writing/.test(plain(f)) && f.includes("Your note on block 1, signed as Guillaume"))
    for (const char of "Say which state.") ui.stdin.write(char)
    await until(frame, (f) => {
      const lines = plain(f).split("\n")
      const at = lines.findIndex((line) => / 1 The second block\./.test(line))
      return at >= 0 && lines.some((line) => /▌ 0 A state, an event/.test(line) === false && / 0 A state, an event/.test(line)) && lines.slice(at).some((line) => /│ › Say which state\./.test(line))
    })
    ui.stdin.write("\r")
    await until(frame, (f) => f.includes("Marked block 1 as Guillaume (signed) · 2 marks on this reply.") && f.includes("Say which state."))
    // Each mark sits beside the block it is on, as the cockpit's annotator shows it (MF15): the
    // block's row carries its kind and count, the rows under it the author and the note.
    const lines = plain(frame()).split("\n")
    const second = lines.findIndex((line) => / 1 The second block\./.test(line))
    assert.match(lines[second], /│ paragraph · ✎ 1/)
    assert.match(lines[second + 1], /│ ✎ Guillaume · signed/)
    assert.match(lines[second + 2], /│ Say which state\./)
    // Words marked inside a block are quoted beside it; the block is whole, never cut with "…".
    const first = lines.findIndex((line) => / 0 A state, an event, and a state that does not exist yet\./.test(line))
    assert.ok(first >= 0, plain(frame()))
    assert.match(lines[first + 1], /│ ✎ Mia · signed/)
    assert.match(lines[first + 2], /│ “A state, an event”/)
    assert.match(lines[first + 3], /│ Name the state\./)
    ui.stdin.write("k")
    await until(frame, (f) => /▌ 0 A state, an event/.test(plain(f)))
    // The reader holds tide_submit (an admin), so Enter after the paste is on by default; s switches it off.
    assert.match(plain(frame()), /D deliver and press Enter/)
    ui.stdin.write("D")
    await until(frame, (f) => f.includes(`Deliver 2 marks into agent-x (${pane}) and press Enter there?`) && f.includes("y deliver and press Enter") && f.includes("Enter after the paste: on") && f.includes("Say which state."))
    ui.stdin.write("s")
    await until(frame, (f) => f.includes(`Deliver 2 marks into agent-x (${pane})?`) && f.includes("Enter is not pressed.") && f.includes("Enter after the paste: off"))
    ui.stdin.write("y")
    await until(frame, (f) => f.includes(`Delivered 2 marks into agent-x (${pane}), not sent`))
    // Presence is told as well (its own test below); the acts are these.
    const posts = app.seen.filter((r) => r.method === "POST" && r.url !== "/api/tide/annotate/presence")
    assert.deepEqual(posts.map((r) => r.url), ["/api/tide/annotate/resolve", "/api/tide/annotate/mark", "/api/tide/annotate/deliver"])
    assert.deepEqual(JSON.parse(posts[0].body), { pane })
    assert.deepEqual(JSON.parse(posts[1].body), { doc: DOC, block: 1, text: "Say which state." })
    assert.deepEqual(JSON.parse(posts[2].body), { pane, doc: DOC, submit: false })
    for (const post of posts) assert.equal(post.auth, "Bearer p-456")
  } finally {
    ui.unmount()
    await app.close()
    try {
      execFileSync("tmux", ["kill-server"], { env: tmuxEnv() })
    } catch {}
  }
})

test("an app that cannot show a delivery first gets none", { skip: !haveTmux && "no tmux here" }, async () => {
  tmuxSession("agent-y")
  const app = await fakeApp({ exportRoute: false })
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-marks-root-"))
  const ui = render(React.createElement(App, { root, url: app.base }))
  const frame = () => ui.lastFrame() ?? ""
  try {
    await until(frame, (f) => f.includes("as Guillaume"))
    ui.stdin.write("T")
    await until(frame, (f) => f.includes("agent-y"))
    ui.stdin.write("m")
    await until(frame, (f) => f.includes("Marks · agent-y") && f.includes("✎ Mia"))
    ui.stdin.write("D")
    await until(frame, (f) => f.includes("cannot show a delivery before it is made"))
    assert.equal(app.seen.some((r) => r.url === "/api/tide/annotate/deliver"), false)
  } finally {
    ui.unmount()
    await app.close()
    try {
      execFileSync("tmux", ["kill-server"], { env: tmuxEnv() })
    } catch {}
  }
})

test("Enter after the paste: on by default, off by the setting, and never offered without tide_submit", { skip: !haveTmux && "no tmux here" }, async () => {
  assert.equal(submitOnDeliver({}), true)
  for (const off of ["off", "0", "false", "No", " OFF "]) assert.equal(submitOnDeliver({ MIADI_CHRONICLE_SUBMIT_ON_DELIVER: off }), false, off)
  assert.equal(submitOnDeliver({ MIADI_CHRONICLE_SUBMIT_ON_DELIVER: "on" }), true)

  // A reader who may deliver but not press Enter: no switch, the window names the permission, submit stays false.
  const pane = tmuxSession("agent-z")
  const app = await fakeApp({ permissions: ["tide_annotate", "tide_deliver"] })
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-marks-root-"))
  const ui = render(React.createElement(App, { root, url: app.base }))
  const frame = () => ui.lastFrame() ?? ""
  try {
    await until(frame, (f) => f.includes("as Guillaume"))
    ui.stdin.write("T")
    await until(frame, (f) => f.includes("agent-z"))
    ui.stdin.write("m")
    await until(frame, (f) => f.includes("Marks · agent-z") && f.includes("A state, an event") && f.includes("✎ 1") && f.includes("D deliver (Enter is not pressed)"))
    ui.stdin.write("D")
    await until(frame, (f) => f.includes(`Deliver 1 mark into agent-z (${pane})?`) && plain(f).replace(/[│\s]+/g, " ").includes("Guillaume does not hold tide_submit.") && f.includes("y deliver"))
    assert.ok(!frame().includes("Enter after the paste"))
    ui.stdin.write("s")
    await tick(100)
    assert.ok(frame().includes(`Deliver 1 mark into agent-z (${pane})?`), "s switches nothing for a reader without tide_submit")
    ui.stdin.write("y")
    await until(frame, (f) => f.includes(`Delivered 1 mark into agent-z (${pane}), not sent: Enter was not pressed there.`))
    const posted = app.seen.filter((r) => r.url === "/api/tide/annotate/deliver")
    assert.deepEqual(JSON.parse(posted.at(-1).body), { pane, doc: DOC, submit: false })
  } finally {
    ui.unmount()
    await app.close()
    try {
      execFileSync("tmux", ["kill-server"], { env: tmuxEnv() })
    } catch {}
  }
})

test("a note not sent is kept beside its block, another pane's note shows as it is written, and --resume opens the box again", { skip: !haveTmux && "no tmux here" }, async () => {
  tmuxSession("agent-r")
  const app = await fakeApp()
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-marks-root-"))
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-state-"))
  let ui = render(React.createElement(App, { root, url: app.base, state: { dir, argv: [] } }))
  let frame = () => ui.lastFrame() ?? ""
  const flat = (f) => plain(f).replace(/[│\s]+/g, " ")
  try {
    await until(frame, (f) => f.includes("as Guillaume"))
    ui.stdin.write("T")
    await until(frame, (f) => f.includes("agent-r"))
    ui.stdin.write("m")
    await until(frame, (f) => f.includes("Marks · agent-r") && f.includes("✎ 1"))
    ui.stdin.write("\r")
    await until(frame, (f) => f.includes("· writing"))
    for (const char of "Half a note") ui.stdin.write(char)
    await tick(500)
    // Typed words are on disk before the box closes: a crash keeps them.
    assert.deepEqual(readNotes(dir, DOC).map((note) => [note.block, note.text]), [[0, "Half a note"]])
    ui.stdin.write("\u001b")
    await until(frame, (f) => flat(f).includes("Kept: your note on block 0 waits beside it, not sent.") && /│ ✎ Guillaume · not sent/.test(plain(f)) && f.includes("1 not sent"))
    ui.stdin.write("\r")
    await until(frame, (f) => /│ › Half a note/.test(plain(f)))
    ui.stdin.write("\u001b")
    await tick(100)
    // Another miadi-chronicle on this host writes on block 1: it shows there, with where.
    saveNote(dir, { doc: DOC, session: "agent-r", block: 1, text: "From the other pane", author: "Mia", instance: { key: "other", where: "annotating-x:0.0", mux: "tmux", pid: process.pid } })
    await until(frame, (f) => flat(f).includes("✎ Mia · writing in annotating-x:0.0") && f.includes("From the other pane"), 6000)
    // The delivery says what is not in it.
    ui.stdin.write("D")
    await until(frame, (f) => flat(f).includes("2 notes not sent yet (block 0, 1) are not in this delivery"))
    // Esc then a key at once reads as Alt+key: the window closes first.
    ui.stdin.write("\u001b")
    await until(frame, (f) => f.includes("Marks · agent-r"))
    await tick(100)
    // The box open on block 0, then the browser goes away.
    ui.stdin.write("\r")
    await until(frame, (f) => /│ › Half a note/.test(plain(f)))
    await tick(700)
    ui.unmount()

    ui = render(React.createElement(App, { root, url: app.base, state: { dir, argv: [], resume: true } }))
    frame = () => ui.lastFrame() ?? ""
    await until(frame, (f) => f.includes("Marks · agent-r") && /│ › Half a note/.test(plain(f)) && flat(f).includes("Back to marking agent-r's reply"), 8000)
    assert.ok(flat(frame()).includes("✎ Mia · writing in annotating-x:0.0"))
    // Sent, the kept note is gone.
    ui.stdin.write("\r")
    await until(frame, (f) => f.includes("Marked block 0 as Guillaume"))
    await tick(200)
    assert.deepEqual(readNotes(dir, DOC).map((note) => note.text), ["From the other pane"])
    // The app was told who wrote on which block, and in which state, as the person: never the words.
    const presence = app.seen.filter((r) => r.url === "/api/tide/annotate/presence")
    for (const r of presence) assert.equal(r.auth, "Bearer p-456")
    const states = presence.map((r) => JSON.parse(r.body)).map((b) => `${b.state}:${b.block}:${b.chars}`)
    // Opened, kept by Esc (a change of state goes at once, over the length still pending), opened, kept,
    // opened before the browser went away, opened again by --resume, then sent.
    assert.deepEqual(states.filter((s, i) => s !== states[i - 1]), ["writing:0:0", "kept:0:11", "writing:0:11", "kept:0:11", "writing:0:11", "left:0:0"])
    const body = JSON.parse(presence[0].body)
    assert.deepEqual(Object.keys(body).sort(), ["block", "chars", "client", "doc", "pane", "state", "where"])
    assert.equal(body.client, "terminal")
    assert.ok(!presence.some((r) => r.body.includes("Half a note")), "the words never travel")
  } finally {
    ui.unmount()
    await app.close()
    try {
      execFileSync("tmux", ["kill-server"], { env: tmuxEnv() })
    } catch {}
  }
})

test("the cockpit's writer shows beside its block, and + and - give 👍 and 👎 once each, counted in the thread", { skip: !haveTmux && "no tmux here" }, async () => {
  tmuxSession("agent-p")
  const app = await fakeApp({ presence: [{ person_id: "node:m", person_name: "Mia", client: "web", where: "the cockpit", doc: DOC, block: 1, state: "writing", chars: 9 }, { person_id: "node:w", person_name: "William", client: "web", where: "the cockpit", doc: "/an/earlier/reply.md", block: 0, state: "writing", chars: 3 }] })
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-marks-root-"))
  const ui = render(React.createElement(App, { root, url: app.base }))
  const frame = () => ui.lastFrame() ?? ""
  const flat = (f) => plain(f).replace(/[│\s]+/g, " ")
  try {
    await until(frame, (f) => f.includes("as Guillaume"))
    ui.stdin.write("T")
    await until(frame, (f) => f.includes("agent-p"))
    ui.stdin.write("m")
    await until(frame, (f) => f.includes("Marks · agent-p") && flat(f).includes("✎ Mia · writing in the cockpit"), 8000)
    // Presence on another reply of the pane is not drawn on this one.
    assert.ok(!flat(frame()).includes("William"))
    ui.stdin.write("+")
    await until(frame, (f) => f.includes("👍 on block 0, signed as Guillaume.") && flat(f).includes("paragraph · ✎ 1 · 👍 1"))
    ui.stdin.write("+")
    await until(frame, (f) => f.includes("You already gave 👍 to block 0."))
    ui.stdin.write("-")
    await until(frame, (f) => flat(f).includes("paragraph · ✎ 1 · 👍 1 · 👎 1"))
    const marks = app.seen.filter((r) => r.url === "/api/tide/annotate/mark").map((r) => JSON.parse(r.body))
    assert.deepEqual(marks, [{ doc: DOC, block: 0, text: "👍" }, { doc: DOC, block: 0, text: "👎" }])
    // A reaction is counted, never listed as a note.
    assert.ok(!/│ 👍\s*│/.test(plain(frame())))
  } finally {
    ui.unmount()
    await app.close()
    try {
      execFileSync("tmux", ["kill-server"], { env: tmuxEnv() })
    } catch {}
  }
})
