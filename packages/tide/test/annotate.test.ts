// Verification for the @miadi/tide annotate adapter — the pure parts.
//
// Nothing here spawns plannotator-tui or the review script: those are proven by
// hand on gaia (2026-09-12) and their argv is what these tests pin. What CAN
// drift silently is the parsing of `--blocks` output, the annotation count that
// decides whether a delivery is attempted, the vessel containment line, and the
// target grammar — so those are the assertions.
//
// Run:  cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { join } from "node:path"

import {
  ANNOTATE_TARGET_PATTERN,
  assertQuoteAnchors,
  plannotatorTakesOccurrence,
  quoteOccurrence,
  buildDeliverArgv,
  buildFetchArgv,
  buildMarkArgv,
  countAnnotations,
  isInsideRoot,
  parseBlocks,
  resolveVesselRoot,
  stripAnsi,
} from "../src/annotate"
import { TideError } from "../src/errors"

// Verbatim `plannotator-tui --blocks` output for the four-block scratch document
// used in the 2026-09-12 non-TTY probe. Rows are 0-based line numbers.
const BLOCKS_OUT = [
  "   0 Heading    row     0  # Draft",
  "   1 Paragraph  row     2  First paragraph says one thing.",
  "   2 Paragraph  row     4  Second paragraph says another thing.",
  "   3 List       row     6  - a list item",
  "",
].join("\n")

const DOC = "# Draft\n\nFirst paragraph says one thing.\n\nSecond paragraph says another thing.\n\n- a list item\n- another item\n"

test("parseBlocks: each block carries its FULL text, from its start to the next block", () => {
  const blocks = parseBlocks(BLOCKS_OUT, DOC)
  assert.equal(blocks.length, 4)
  assert.deepEqual(blocks.map(b => b.index), [0, 1, 2, 3])
  assert.deepEqual(blocks.map(b => b.kind), ["Heading", "Paragraph", "Paragraph", "List"])
  assert.equal(blocks[0].text, "# Draft")
  assert.equal(blocks[1].text, "First paragraph says one thing.")
  // the tool's preview column showed only the first list line; the block is both
  assert.equal(blocks[3].text, "- a list item\n- another item")
})

test("parseBlocks: ignores non-block lines and tolerates an empty document", () => {
  assert.deepEqual(parseBlocks("garbage\n\n", DOC), [])
  assert.deepEqual(parseBlocks("", ""), [])
})

// Verbatim `plannotator-tui 0.6.0 --blocks` output, 2026-09-13, for the reply a
// phone fetch split wrong: three one-line paragraphs on document lines 0, 2, 4
// reported as rows 0, 4, 8. Row-slicing put two paragraphs in block 0 and left
// block 2 empty.
const WRAPPED_BLOCKS_OUT = [
  '   0 Paragraph  row     0  🧠: I pulled "suite 0.5.1" from the memory entry on MW↔Miadi ',
  "   1 Paragraph  row     4  On the second point: yes, an endeavour. Four concurrent rive",
  "   2 Paragraph  row     8  🌸: Complexity that large means the next person walking in ne",
  "",
].join("\n")
const WRAPPED_DOC = [
  `🧠: I pulled "suite 0.5.1" from the memory entry on MW↔Miadi alignment, but you're questioning it—which means either the memory is stale or I'm misreading what it refers to. What is the actual version or state label for that alignment work?`,
  "",
  "On the second point: yes, an endeavour. Four concurrent rivers (voice, MW alignment, perspectives pipeline, STC steering) plus the threshold vision (multi-user platform) is not a weekend sprint. Each one pulls in a different direction until the architecture can hold them all at once.",
  "",
  "🌸: Complexity that large means the next person walking in needs clearer signposts about what each part actually is.",
  "",
].join("\n")

test("parseBlocks: tool rows are not document lines — three paragraphs stay three", () => {
  const blocks = parseBlocks(WRAPPED_BLOCKS_OUT, WRAPPED_DOC)
  assert.equal(blocks.length, 3)
  assert.deepEqual(blocks.map(b => b.row), [0, 2, 4])
  assert.match(blocks[0].text, /^🧠: I pulled/)
  assert.doesNotMatch(blocks[0].text, /On the second point/, "block 0 must not swallow the next paragraph")
  assert.match(blocks[1].text, /^On the second point/)
  assert.match(blocks[2].text, /^🌸: Complexity/)
  assert.ok(blocks.every(b => b.text.length > 0), "no block is empty")
})

// Verbatim output for a document mixing every block kind the tool reports:
// a heading, a two-line paragraph, three blank lines, a list, a quote, a fenced
// code block with a blank line inside, and a table.
const MIXED_DOC = [
  "# A heading line",
  "",
  "First paragraph that is deliberately long enough to wrap past eighty columns in any renderer that wraps text, so rows drift from lines.",
  "It continues on a second source line of the same paragraph.",
  "",
  "",
  "",
  "Third block after three blank lines.",
  "",
  "- list item one",
  "- list item two that is also long enough to wrap past eighty columns when rendered by a terminal ui renderer",
  "- list item three",
  "",
  "> a quote line",
  "> continued quote",
  "",
  "```ts",
  "const x = 1",
  "",
  "const y = 2",
  "```",
  "",
  "| a | b |",
  "|---|---|",
  "| 1 | 2 |",
  "",
  "Last paragraph.",
  "",
].join("\n")
const MIXED_BLOCKS_OUT = [
  "   0 Heading    row     0  # A heading line",
  "   1 Paragraph  row     2  First paragraph that is deliberately long enough to wrap pas",
  "   2 Paragraph  row     5  Third block after three blank lines.",
  "   3 List       row     7  - list item one",
  "   4 BlockQuote row    12  > a quote line",
  "   5 CodeBlock  row    14  ```ts",
  "   6 Table      row    20  | a | b |",
  "   7 Paragraph  row    26  Last paragraph.",
  "",
].join("\n")

test("parseBlocks: collapsed blank lines, lists, quotes, code and tables map to their source", () => {
  const blocks = parseBlocks(MIXED_BLOCKS_OUT, MIXED_DOC)
  assert.deepEqual(blocks.map(b => b.row), [0, 2, 7, 9, 13, 16, 22, 26])
  assert.equal(blocks[1].text, "First paragraph that is deliberately long enough to wrap past eighty columns in any renderer that wraps text, so rows drift from lines.\nIt continues on a second source line of the same paragraph.")
  assert.equal(blocks[2].text, "Third block after three blank lines.")
  assert.equal(blocks[3].text.split("\n").length, 3)
  assert.equal(blocks[5].text, "```ts\nconst x = 1\n\nconst y = 2\n```")
  assert.equal(blocks[7].text, "Last paragraph.")
})

test("parseBlocks: a line inside a code block that looks like the next preview is not the next block", () => {
  const doc = "```\nLast paragraph.\n```\n\nLast paragraph.\n"
  const out = "   0 CodeBlock  row     0  ```\n   1 Paragraph  row     4  Last paragraph.\n"
  const blocks = parseBlocks(out, doc)
  assert.deepEqual(blocks.map(b => b.row), [0, 4])
  assert.equal(blocks[0].text, "```\nLast paragraph.\n```")
})

test("countAnnotations: 'No annotations.' is 0; one per '## Annotation' heading", () => {
  assert.equal(countAnnotations("No annotations."), 0)
  assert.equal(countAnnotations(""), 0)
  const review = [
    "# Annotations on reply.md",
    "",
    "## Annotation 1 (line 3)",
    'Comment on: "First paragraph says one thing."',
    "> this is wrong",
    "",
    "## Annotation 2 (line 5)",
    'Looks good: "Second paragraph says another thing."',
    "> keep this",
    "",
  ].join("\n")
  assert.equal(countAnnotations(review), 2)
  // a quoted sentence that happens to contain the words must not count
  assert.equal(countAnnotations('Comment on: "## Annotation 9 is a heading in the reply"'), 0)
})

test("buildFetchArgv: --no-tui always, --pick defaults to 1, --host only when given", () => {
  assert.deepEqual(buildFetchArgv("/s.sh", "%56"), ["/s.sh", "%56", "--no-tui", "--pick", "1"])
  assert.deepEqual(buildFetchArgv("/s.sh", "trading-gold", { pick: 2, host: "claude" }), [
    "/s.sh", "trading-gold", "--no-tui", "--pick", "2", "--host", "claude",
  ])
})

test("buildDeliverArgv: --from-file + --no-tui; --submit only on true", () => {
  assert.deepEqual(buildDeliverArgv("/s.sh", "%56", "/v/reply.md", false), ["/s.sh", "%56", "--from-file", "/v/reply.md", "--no-tui"])
  assert.deepEqual(buildDeliverArgv("/s.sh", "%56", "/v/reply.md", true), ["/s.sh", "%56", "--from-file", "/v/reply.md", "--no-tui", "--submit"])
})

test("buildMarkArgv: a quote mark carries its kind; a block mark is --annotate-block with no kind", () => {
  assert.deepEqual(buildMarkArgv("/p", "/v/reply.md", { quote: "exact words", text: "note", kind: "looks_good" }), [
    "/p", "--annotate", "/v/reply.md", "exact words", "note", "looks_good",
  ])
  assert.deepEqual(buildMarkArgv("/p", "/v/reply.md", { quote: "exact words", text: "note" }), [
    "/p", "--annotate", "/v/reply.md", "exact words", "note", "comment",
  ])
  assert.deepEqual(buildMarkArgv("/p", "/v/reply.md", { block: 3, text: "note" }), [
    "/p", "--annotate-block", "/v/reply.md", "3", "note",
  ])
  assert.throws(() => buildMarkArgv("/p", "/v/reply.md", { text: "note" }), TideError)
})

test("isInsideRoot: containment, not prefix — a sibling that shares the prefix is outside", () => {
  const root = "/home/u/.local/state/plannotator-tmux-review"
  assert.equal(isInsideRoot(join(root, "web", "x", "reply.md"), root), true)
  assert.equal(isInsideRoot(join(root, "260912-1-trading-gold", "reply.md"), root), true)
  assert.equal(isInsideRoot(root, root), false)
  assert.equal(isInsideRoot(`${root}-evil/reply.md`, root), false)
  assert.equal(isInsideRoot(join(root, "..", "other", "reply.md"), root), false)
  assert.equal(isInsideRoot("/etc/passwd", root), false)
})

test("ANNOTATE_TARGET_PATTERN: tmux spellings pass; options, spaces and traversal do not", () => {
  for (const ok of ["%56", "56", "trading-gold", "sess:1.0", "ep343-east-agent", "a.b_c"]) {
    assert.equal(ANNOTATE_TARGET_PATTERN.test(ok), true, ok)
  }
  for (const bad of ["--from-file", "-x", "a b", "../x", "", "%56\n", "x/y", "$(id)"]) {
    assert.equal(ANNOTATE_TARGET_PATTERN.test(bad), false, JSON.stringify(bad))
  }
})

test("resolveVesselRoot: env override → XDG_STATE_HOME → ~/.local/state, same chain as the script", () => {
  assert.equal(resolveVesselRoot({ PLANNOTATOR_TMUX_REVIEW_DIR: "/custom" }, "/home/u"), "/custom")
  assert.equal(resolveVesselRoot({ XDG_STATE_HOME: "/xdg" }, "/home/u"), "/xdg/plannotator-tmux-review")
  assert.equal(resolveVesselRoot({}, "/home/u"), "/home/u/.local/state/plannotator-tmux-review")
})

test("stripAnsi: the script's coloured ok/warn prefixes come out plain", () => {
  assert.equal(stripAnsi("\x1b[0;32m ok\x1b[0m target %56"), " ok target %56")
})

// --- core's selector (jgwill/Miadi#683, D3) -----------------------------------
// plannotator-tui 0.6.0 marks the FIRST occurrence of a quote. A quote whose
// context names a later occurrence is refused rather than marked on the wrong
// sentence; the argv carries only the exact words.

const REPEATED = "Mark the review.\n\nThen close the review circle."

test("buildMarkArgv: a selector passes only its exact words to --annotate", () => {
  assert.deepEqual(
    buildMarkArgv("/p", "/v/reply.md", { quote: { exact: "the review", prefix: "Then close " }, text: "n", kind: "comment" }),
    ["/p", "--annotate", "/v/reply.md", "the review", "n", "comment"],
  )
})

test("assertQuoteAnchors: a phrase found once, or whose context names the first occurrence, passes", () => {
  assert.doesNotThrow(() => assertQuoteAnchors(REPEATED, "circle"))
  assert.doesNotThrow(() => assertQuoteAnchors(REPEATED, { exact: "the review", prefix: "Mark ", suffix: "." }))
})

test("assertQuoteAnchors: a later occurrence, an ambiguous phrase and missing words are refused with a way forward", () => {
  assert.throws(
    () => assertQuoteAnchors(REPEATED, { exact: "the review", prefix: "Then close " }),
    /appear 2 times .* only the first can be marked for now; select a longer phrase/,
  )
  assert.throws(() => assertQuoteAnchors(REPEATED, "the review"), /appear 2 times in the reply; select a longer phrase/)
  assert.throws(() => assertQuoteAnchors(REPEATED, "not there"), /not in the reply/)
})

// --- --occurrence (miadisabelle/mia-plannotator-tui#1) ---------------------------
// With a plannotator-tui that takes --occurrence, a quote whose context names a
// later occurrence is marked THERE: the argv carries which one.

test("buildMarkArgv: a later occurrence adds --occurrence N; the first adds nothing", () => {
  const input = { quote: "the review", text: "n", kind: "comment" as const }
  assert.deepEqual(buildMarkArgv("/p", "/v/reply.md", input, 2), ["/p", "--annotate", "/v/reply.md", "the review", "n", "comment", "--occurrence", "2"])
  assert.deepEqual(buildMarkArgv("/p", "/v/reply.md", input, 1), ["/p", "--annotate", "/v/reply.md", "the review", "n", "comment"])
})

test("quoteOccurrence: counts as plannotator does, and refuses what context cannot pick", () => {
  assert.equal(quoteOccurrence(REPEATED, { exact: "the review", prefix: "Mark " }), 1)
  assert.equal(quoteOccurrence(REPEATED, { exact: "the review", prefix: "Then close " }), 2)
  assert.equal(quoteOccurrence(REPEATED, "circle"), 1)
  assert.throws(() => quoteOccurrence(REPEATED, "the review"), /appear 2 times in the reply; select a longer phrase/)
  assert.throws(() => quoteOccurrence(REPEATED, "absent"), /not in the reply/)
  // "haha" at 2 overlaps the match at 0; plannotator's non-overlapping count never reaches it.
  assert.throws(() => quoteOccurrence("hahaha", { exact: "haha", prefix: "ha" }), /overlap/)
})

test("plannotatorTakesOccurrence: read from the binary's usage text", async () => {
  const { mkdtemp, writeFile, chmod } = await import("node:fs/promises")
  const { tmpdir } = await import("node:os")
  const dir = await mkdtemp(join(tmpdir(), "tide-occ-"))
  const withFlag = join(dir, "new-plannotator")
  const without = join(dir, "old-plannotator")
  await writeFile(withFlag, "#!/bin/sh\necho 'usage: --annotate <f> <q> <t> [kind] [--occurrence N]' >&2\nexit 1\n")
  await writeFile(without, "#!/bin/sh\necho 'usage: --annotate <f> <q> <t> [kind]' >&2\nexit 1\n")
  await chmod(withFlag, 0o755)
  await chmod(without, 0o755)
  assert.equal(await plannotatorTakesOccurrence(withFlag), true)
  assert.equal(await plannotatorTakesOccurrence(without), false)
  assert.equal(await plannotatorTakesOccurrence(join(dir, "missing")), false)
})
