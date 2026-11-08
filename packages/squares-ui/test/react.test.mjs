import { test } from "node:test"
import assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { readThreadRecord, squaresByThread } from "../dist/index.js"
import { ProposalBoard, SquareStrip, Squares } from "../dist/react.js"
import { episode120 } from "./fixtures.mjs"

const record = readThreadRecord(episode120, { episodeAddress: "miadi-chronicle:120" })
const html = (el) => renderToStaticMarkup(el)

test("the strip has one tab stop, marks the open square and keeps dimmed squares in place", () => {
  const squares = squaresByThread(record)
  const out = html(createElement(SquareStrip, { squares, light: { by: "state", state: "active" }, openId: "thread:PT2", onOpen() {} }))
  assert.equal((out.match(/data-square="/g) ?? []).length, 4)
  assert.equal((out.match(/tabindex="0"/g) ?? []).length, 1)
  assert.match(out, /data-square="thread:PT2"[^>]*aria-pressed="true"/)
  assert.equal((out.match(/msq-dim/g) ?? []).length, 3)
  assert.match(out, /not lit by the current light/)
})

test("mounted whole, it opens the first square, its beats and the record's reading of the first beat", () => {
  const out = html(createElement(Squares, { record, title: "Episode 120", theme: "msq-theme-chronicle" }))
  assert.match(out, /class="msq msq-theme-chronicle"/)
  assert.match(out, /Open: what a thread is/)
  assert.equal((out.match(/data-beat="PT1\|/g) ?? []).length, 2)
  assert.match(out, /The record/)
  assert.match(out, /4 of 4 lit/)
})

test("an unwritten perspective shows as a gap, never as words in someone's name", () => {
  const out = html(createElement(Squares, {
    record,
    perspectives: () => [{ who: "William · author", register: "written at the desk", text: null }],
  }))
  assert.match(out, /William · author/)
  assert.match(out, /not written yet/)
})

test("the host's actions sit on the open square; by session is offered when the host lets the viewer choose", () => {
  const out = html(createElement(Squares, {
    record,
    by: "choose",
    actions: (square) => createElement("a", { href: `/cite?address=${encodeURIComponent(square.address ?? "")}` }, "Cite on a card"),
  }))
  assert.match(out, /By session/)
  assert.match(out, /href="\/cite\?address=miadi-chronicle%3A120%2Fthreads.yaml%23PT1"/)
})

test("a proposal shows who proposed each group and offers accept, or take back once accepted", () => {
  const proposal = {
    by: "Mia",
    groups: [{ id: "words", name: "What a thread is", why: "PT1" }, { id: "marks", name: "Marks reach the terminal", why: "PT2" }],
    placement: { "PT1|562b85a": "words", "PT1|7d643bd": "words", "PT2|d754e43": "marks" },
  }
  const out = html(createElement(ProposalBoard, { proposal, record, accepted: ["marks"], onAccept() {}, onTakeBack() {}, onMove() {} }))
  assert.match(out, /Proposed by Mia/)
  assert.match(out, /Accepted by you/)
  assert.equal((out.match(/Accept this group/g) ?? []).length, 1)
  assert.equal((out.match(/Take back/g) ?? []).length, 1)
  assert.equal((out.match(/<select/g) ?? []).length, 3)
})
