import { test } from "node:test"
import assert from "node:assert/strict"
import { findTextReferences, expandWheelShortForm } from "../dist/index.js"

const brief = (refs) => refs.map((r) => [r.kind, r.form, r.uri, r.label ?? null])

test("a ceremony note's bare episode line is a chronicle reference, without the trailing period", () => {
  const text = "**Episode:** miadi-chronicle://349.\n"
  const [ref] = findTextReferences(text)
  assert.deepEqual(brief([ref]), [["chronicle", "bare", "miadi-chronicle://349", null]])
  assert.equal(text.slice(ref.start, ref.end), "miadi-chronicle://349")
})

test("directives carry their label and options, in both chronicle and wheel forms", () => {
  const text = [
    '{{ miadi-chronicle:126 | show=card, label="Mila gathering" }}',
    "{{ ceremony:cede9d8f-8161-4a12-b7f3-d3a1c78b7c2b }}",
    "{{ ceremony:ep349:opening:1 }}",
    '{{ circle:1790153219791:zv10r2 | label="the circle" }}',
    "{{ miadi-circle:circle:1790153219791:zv10r2 }}",
  ].join("\n")
  assert.deepEqual(brief(findTextReferences(text)), [
    ["chronicle", "directive", "miadi-chronicle:126", "Mila gathering"],
    ["ceremony", "directive", "miadi-ceremony:cede9d8f-8161-4a12-b7f3-d3a1c78b7c2b", null],
    ["ceremony", "directive", "miadi-ceremony:ceremony:ep349:opening:1", null],
    ["circle", "directive", "miadi-circle:circle:1790153219791:zv10r2", "the circle"],
    ["circle", "directive", "miadi-circle:circle:1790153219791:zv10r2", null],
  ])
  assert.equal(findTextReferences(text)[0].options.show, "card")
})

test("links and autolinks keep their text, and a link is not counted twice as a bare mention", () => {
  const text = "See [the portal \\[1\\]](miadi-chronicle:001) and <miadi-ceremony:cede9d8f>."
  assert.deepEqual(brief(findTextReferences(text)), [
    ["chronicle", "link", "miadi-chronicle:001", "the portal [1]"],
    ["ceremony", "autolink", "miadi-ceremony:cede9d8f", null],
  ])
})

test("code spans and fences stay literal, and malformed references are not chips", () => {
  const text = [
    "`{{ miadi-chronicle:126 }}` inline code",
    "```",
    "miadi-chronicle:349 in a fence",
    "```",
    "{{ miadi-chronicle: | broken }}",
    "miadi-circle://",
    "after: miadi-chronicle:350",
  ].join("\n")
  assert.deepEqual(brief(findTextReferences(text)), [["chronicle", "bare", "miadi-chronicle:350", null]])
})

test("an unclosed directive does not swallow the lines after it", () => {
  const text = "{{ miadi-chronicle:126 | label=x\nnext line miadi-chronicle:127 }}"
  assert.deepEqual(
    findTextReferences(text).map((r) => r.uri),
    ["miadi-chronicle:126", "miadi-chronicle:127"],
  )
})

test("short wheel forms expand by syntax alone", () => {
  assert.equal(expandWheelShortForm("circle", "1790153219791:zv10r2"), "circle:1790153219791:zv10r2")
  assert.equal(expandWheelShortForm("ceremony", "cede9d8f"), "cede9d8f")
  assert.equal(expandWheelShortForm("ceremony", "ep349:opening:1"), "ceremony:ep349:opening:1")
})
