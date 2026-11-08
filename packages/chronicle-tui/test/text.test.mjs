import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { VISITOR, clean, cleanLine, fileView, inRoom, isSafeUrl, link, refuseToOpen, toRow, visibleRows, wrapSegments } from "../dist/index.js"

const ESC = "\u001b"

test("no control sequence, control or bidi override reaches the terminal (security review F2)", () => {
  const hostile = [
    `${ESC}]8;;https://spoof.example.invalid/a${ESC}\\https://miadi.tail3b11eb.ts.net/chronicle/ep901${ESC}]8;;${ESC}\\`,
    `${ESC}[8mhidden${ESC}[0m`,
    "FAKE-OVERWRITE\rthat the CR hides",
    "abc\b\b\bXYZ",
    "\u009d0;title\u009c",
    "‮evil",
    "bell\u0007",
  ].join("\n")
  const out = clean(hostile)
  assert.ok(!/[\u0000-\u0008\u000b-\u001f\u007f-\u009f‪-‮⁦-⁩]/.test(out), JSON.stringify(out))
  assert.match(out, /https:\/\/miadi\.tail3b11eb\.ts\.net\/chronicle\/ep901/)
  assert.ok(!out.includes("spoof.example.invalid"))
  assert.match(out, /FAKE-OVERWRITEthat the CR hides/)
  assert.equal(cleanLine("a\nb\tc"), "a b   c")
})

test("tabs expand to the next stop before anything is measured (UI review F3)", () => {
  assert.equal(clean("col1\tcol2\tx"), "col1    col2    x")
  assert.equal(clean("a\tb"), "a   b")
})

test("only http(s) and file URLs without controls become links", () => {
  assert.equal(isSafeUrl("https://miadi.tail3b11eb.ts.net/chronicle/x"), true)
  assert.equal(isSafeUrl("file://gaia/srv/x"), true)
  assert.equal(isSafeUrl("javascript:alert(1)"), false)
  assert.equal(isSafeUrl(`https://x/${ESC}]8;;y`), false)
  assert.equal(link(`https://x/${ESC}`, "label"), "label")
  assert.ok(link("https://x/").includes(`${ESC}]8;;https://x/`))
})

test("the opener takes web pages and files inside the chronicle only (security review F4)", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-open-"))
  const vessel = path.join(root, "2026-09-17-episode-349-x")
  fs.mkdirSync(vessel)
  fs.writeFileSync(path.join(vessel, "notes.md"), "x")
  fs.writeFileSync(path.join(vessel, "payload.desktop"), "[Desktop Entry]")
  const outside = path.join(os.tmpdir(), `chronicle-tui-outside-${process.pid}.md`)
  fs.writeFileSync(outside, "x")
  assert.equal(refuseToOpen("https://miadi.tail3b11eb.ts.net/chronicle/x", root), null)
  assert.equal(refuseToOpen(`file://gaia${vessel}`, root), null)
  assert.equal(refuseToOpen(`file://gaia${vessel}/notes.md`, root), null)
  assert.match(refuseToOpen(`file://gaia${vessel}/payload.desktop`, root), /only text, documents and media/)
  assert.match(refuseToOpen(`file://gaia${outside}`, root), /outside the chronicle/)
  assert.match(refuseToOpen("ssh://evil", root), /only web pages/)
  assert.match(refuseToOpen(`https://x/${ESC}`, root), /control character/)
})

test("a visitor sees no community episode and nothing under captures/ or ceremonies/ (security review F1)", () => {
  const rows = [toRow({ name: "2026-09-17-episode-349-x", number: 349, title: "public", relations: [] }), toRow({ name: "2026-09-18-episode-350-y", number: 350, title: "circle only", relations: [] }, "community")]
  assert.deepEqual(visibleRows(rows, VISITOR).map((row) => row.number), [349])
  assert.deepEqual(visibleRows(rows, { signedIn: true, mayWrite: false }).map((row) => row.number), [349, 350])
  const visitor = inRoom(VISITOR)
  assert.equal(visitor("script.md"), true)
  assert.equal(visitor("ceremonies/603bfaa1/notes.md"), false)
  assert.equal(visitor("captures/1/transcription.txt"), false)
  assert.equal(inRoom({ signedIn: true, mayWrite: true })("ceremonies/603bfaa1/notes.md"), true)
})

test("a 500 KB line with no spaces wraps in linear time, and an emoji is never split (UI review F1, F18)", () => {
  const started = performance.now()
  const lines = wrapSegments([{ text: "x".repeat(500_000), style: "text" }], 53)
  assert.ok(performance.now() - started < 2000, `${Math.round(performance.now() - started)} ms`)
  assert.equal(lines.length, Math.ceil(500_000 / 53))
  const flowers = wrapSegments([{ text: "🌸".repeat(60), style: "text" }], 20)
  assert.ok(flowers.every((line) => !line.map((s) => s.text).join("").includes("�")))
  assert.ok(flowers.every((line) => [...line.map((s) => s.text).join("")].every((char) => char === "🌸")))
})

test("a blank line keeps its row, so paragraphs stay apart (UI review F2)", () => {
  const view = fileView("## Intention\n\nA line.\n\n## Notes", 40)
  assert.equal(view.lines.length, 5)
  assert.equal(view.lines[1].segments[0].text, " ")
})
