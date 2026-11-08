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

test("an unclosed directive stays literal, as the app shows it, and does not swallow the next line", () => {
  const text = "{{ miadi-chronicle:126 | label=x\nnext line miadi-chronicle:127 }}"
  assert.deepEqual(
    findTextReferences(text).map((r) => r.uri),
    ["miadi-chronicle:127"],
  )
  assert.deepEqual(findTextReferences("{{ miadi-chronicle:126 extra }} and {{ miadi-chronicle:126) }}"), [])
})

test("hostile lines cost linear time (0.15.0 took a minute on each of these)", () => {
  const cases = [
    "[".repeat(100_000),
    "miadi-chronicle:1" + "-.".repeat(50_000) + "x",
    "miadi-circle:a" + "-.".repeat(50_000) + "x",
    "{{ miadi-chronicle:1 | " + "a".repeat(100_000) + " }}",
    "`".repeat(50_000),
    "<!--".repeat(25_000),
  ]
  for (const text of cases) {
    const started = performance.now()
    findTextReferences(text)
    const ms = performance.now() - started
    assert.ok(ms < 1500, `${JSON.stringify(text.slice(0, 24))}… took ${Math.round(ms)} ms`)
  }
})

test("link forms markdown renders as links keep their label", () => {
  const text = [
    '[Mila](miadi-chronicle:126 "a title")',
    "[Mila](<miadi-chronicle:126>)",
    "[a [b] c](miadi-chronicle:127)",
    "[the gathering][g] and [g][] and [G]",
    "",
    "[g]: miadi-chronicle:128",
  ].join("\n")
  const refs = findTextReferences(text).map((r) => [r.form, r.uri, r.label ?? null])
  assert.deepEqual(refs.slice(0, 6), [
    ["link", "miadi-chronicle:126", "Mila"],
    ["link", "miadi-chronicle:126", "Mila"],
    ["link", "miadi-chronicle:127", "a [b] c"],
    ["link", "miadi-chronicle:128", "the gathering"],
    ["link", "miadi-chronicle:128", "g"],
    ["link", "miadi-chronicle:128", "G"],
  ])
})

test("code, comments, images and escaped brackets are not references", () => {
  const text = [
    "<!-- {{ miadi-chronicle:126 | label=\"hidden\" }} -->",
    "````",
    "```",
    "miadi-chronicle:349",
    "```",
    "````",
    "``a ` miadi-chronicle:1 b``",
    "para",
    "",
    "    miadi-chronicle:2",
    "![alt](miadi-chronicle:3)",
    "\\[x](miadi-chronicle:4)",
  ].join("\n")
  const uris = findTextReferences(text).map((r) => `${r.form}:${r.uri}`)
  assert.ok(!uris.some((u) => /:(126|349|1|2)$/.test(u)), uris.join(" "))
  assert.ok(!uris.includes("link:miadi-chronicle:3") && !uris.includes("link:miadi-chronicle:4"), uris.join(" "))
})

test("a bare reference needs a left boundary, and a wheel id ends before a path", () => {
  assert.deepEqual(findTextReferences("https://example.com/r?ref=miadi-chronicle:349 notmiadi-circle:circle:1:z"), [])
  assert.deepEqual(
    findTextReferences("see miadi-circle:circle:1790153219791:zv10r2/notes.md").map((r) => r.uri),
    ["miadi-circle:circle:1790153219791:zv10r2"],
  )
})

test("control characters never travel inside a reference", () => {
  const esc = "\u001b]8;;https://spoof.example.invalid/b\u001b\\OPEN"
  assert.deepEqual(findTextReferences(`{{ miadi-chronicle:901#${esc} }}`), [])
  // The bare pass may still find the clean prefix; what it returns carries no control character.
  for (const ref of findTextReferences(`[x](miadi-chronicle:901#a\u0007b) {{ miadi-chronicle:9?mc.label=%1B[31m }}`)) {
    assert.ok(!/[\u0000-\u001f\u007f-\u009f]/.test(ref.uri), JSON.stringify(ref.uri))
  }
})

test("short wheel forms expand by syntax alone", () => {
  assert.equal(expandWheelShortForm("circle", "1790153219791:zv10r2"), "circle:1790153219791:zv10r2")
  assert.equal(expandWheelShortForm("ceremony", "cede9d8f"), "cede9d8f")
  assert.equal(expandWheelShortForm("ceremony", "ep349:opening:1"), "ceremony:ep349:opening:1")
})
