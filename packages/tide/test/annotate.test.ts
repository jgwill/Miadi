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

test("parseBlocks: each block carries its FULL text, sliced row-to-next-row", () => {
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
