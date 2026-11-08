// The React annotator and core's HTML renderer must be one annotator. Render
// both for the same state and compare every element, attribute and text node.
// Event wiring is React's alone and never reaches the markup.
import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { initialState, renderAnnotatorHtml } from "@miadi/annotate-core";
import { Annotator } from "../dist/index.js";

function skeleton(html) {
  const { document, Node } = new JSDOM(`<body>${html}</body>`).window;
  const out = [];
  const walk = (node, depth) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent;
      if (text.trim()) out.push(`${"  ".repeat(depth)}"${text}"`);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const attrs = [...node.attributes]
      .map((a) => [a.name.toLowerCase(), a.value])
      .map(([name, value]) => (name === "style" ? `style=${value.replace(/;$/, "")}` : `${name}=${value}`))
      .sort();
    out.push(`${"  ".repeat(depth)}<${node.tagName.toLowerCase()} ${attrs.join(" ")}>`);
    node.childNodes.forEach((child) => walk(child, depth + 1));
  };
  document.body.childNodes.forEach((child) => walk(child, 0));
  return out.join("\n");
}

const noop = async () => {
  throw new Error("not called during a render");
};
const reader = { load: noop, mark: noop, marks: noop };
const deliverer = { ...reader, deliver: noop };

const doc = {
  id: "/v/reply.md",
  text: "…",
  note: "ok transcript host claude",
  blocks: [
    { index: 0, kind: "Heading", row: 0, text: "## Package the <annotator> & more" },
    { index: 1, kind: "Paragraph", row: 2, text: "Core holds the \"types\".\nIt has no dependencies." },
    { index: 2, kind: "CodeBlock", row: 5, text: "```ts\nmount(root)\n```" },
  ],
};
const marks = [
  { id: "a", author: "p", author_name: "William", text: "say which route", quote: "static files".repeat(10), created_at: null },
  { id: "b", author: null, author_name: null, text: "old mark", quote: "", created_at: null },
];
const review = { review: "# Annotations on reply.md\n\n## Annotation 1 (line 3)\n> say which route", count: 1 };

const cases = {
  "before a document": { state: initialState() },
  loading: { state: initialState({ loading: true }) },
  "load error": { state: initialState({ errors: { load: "no such tmux pane: %9", mark: null, deliver: null } }) },
  "a document, nothing picked": { state: initialState({ doc }) },
  "a block picked, typed author, draft": {
    state: initialState({ doc, selected: 1, note: "tighten <this>", typed: { id: "mia@gaia", name: "Mia" } }),
  },
  "a quote with a kind that needs it": {
    state: initialState({ doc, quote: { exact: "no dependencies", prefix: "It has " }, kind: "delete", note: "n" }),
  },
  "a kind without a quote, and a mark error": {
    state: initialState({ doc, selected: 0, kind: "looks_good", errors: { load: null, mark: "select words first", deliver: null } }),
  },
  "signed in, marks and review, notice": {
    state: initialState({ doc, marks, review, notice: "new reply from the agent — mark it below" }),
    signedAs: { id: "p", name: "William" },
  },
  "signed in, entering another name": {
    state: initialState({ doc, selected: 0, note: "n", entering: true, typed: { id: "ava", name: "Ava" } }),
    signedAs: { id: "p", name: "William" },
  },
  "marks with signed, entered and unverified authors": {
    state: initialState({
      doc,
      marks: [
        { id: "a", author: "mia", author_name: "Mia", author_basis: "signed", author_by: "mia", author_by_name: "Mia", text: "keep", quote: "", created_at: null },
        { id: "b", author: "ava", author_name: "Ava", author_basis: "typed", author_by: "p", author_by_name: "William", text: "for the podcast", quote: "It has", created_at: null },
        { id: "c", author: "x", author_name: "X", author_basis: "typed", author_by: null, author_by_name: null, text: "typed <here>", quote: "", created_at: null },
      ],
    }),
  },
  "deliverable: delivered": {
    state: initialState({ doc, review, delivered: { delivered: true, submitted: true, count: 1, held: null } }),
    transport: deliverer,
  },
  "deliverable: held with redeliver, submit off": {
    state: initialState({
      doc,
      review,
      submit: false,
      delivered: { delivered: false, submitted: false, count: 1, held: "COMPOSING", redeliver: "review.sh %56 --from-file /v/reply.md --no-tui" },
    }),
    transport: deliverer,
  },
  "deliverable: nothing to deliver, delivering, deliver error": {
    state: initialState({
      doc,
      delivering: true,
      delivered: { delivered: false, submitted: false, count: 0, held: null },
      errors: { load: null, mark: null, deliver: "gone" },
    }),
    transport: deliverer,
  },
  "threads beside blocks: notes, word marks, reactions, unplaced": {
    state: initialState({
      doc,
      marks: [
        { id: "t1", author: "w", author_name: "William", text: "name the <route>", quote: "## Package the <annotator> & more", created_at: null },
        { id: "t2", author: "m", author_name: "Mia", text: "👍", quote: "## Package the <annotator> & more", created_at: null },
        { id: "t6", author: "p", author_name: "William", text: "👍", quote: "", block: 2, created_at: null },
        { id: "t3", author: "a", author_name: "Ava", text: "👎", quote: "```ts\nmount(root)\n```", created_at: null },
        { id: "t4", author: "m", author_name: "Mia", author_basis: "typed", author_by: "p", author_by_name: "William", text: "which types?", quote: "\"types\"", created_at: null },
        { id: "t5", author: null, author_name: null, text: "elsewhere", quote: "not in this reply", created_at: null },
      ],
    }),
    signedAs: { id: "p", name: "William" },
  },
  "head hidden, reacting under way": {
    state: initialState({ doc, marking: true, selected: 2, note: "draft" }),
    hideHead: true,
  },
  "inline: nothing picked, every block has its reply button": {
    state: initialState({ doc, marks, review }),
    transport: deliverer,
    composer: "inline",
  },
  "inline: the note box under the picked block, signed, review folded": {
    state: initialState({ doc, selected: 1, note: "tighten <this>", marks, review }),
    signedAs: { id: "p", name: "William" },
    transport: deliverer,
    composer: "inline",
  },
  "inline: a quote names itself, a mark error stays in the box": {
    state: initialState({
      doc,
      selected: 2,
      quote: { exact: "mount(root)", prefix: "```ts\n" },
      kind: "delete",
      errors: { load: null, mark: "select words first", deliver: null },
    }),
    composer: "inline",
  },
  "custom labels and theme, toggle hidden": {
    state: initialState({ doc, marks, review }),
    transport: deliverer,
    labels: {
      title: "Annotate last reply",
      deliver: (n) => `deliver ${n} → %56`,
      submitToggle: "",
      kinds: { looks_good: "fine" },
    },
    theme: { accent: "#8fd6bf", mono: '"JetBrains Mono", monospace' },
    className: "cockpit",
  },
};

for (const [name, input] of Object.entries(cases)) {
  test(`parity: ${name}`, () => {
    const transport = input.transport ?? reader;
    const react = renderToStaticMarkup(
      createElement(Annotator, {
        transport,
        signedAs: input.signedAs ?? null,
        labels: input.labels,
        theme: input.theme,
        className: input.className,
        initialState: input.state,
        hideHead: input.hideHead,
        composer: input.composer,
      }),
    );
    const core = renderAnnotatorHtml({
      state: input.state,
      signedAs: input.signedAs ?? null,
      labels: input.labels,
      theme: input.theme,
      className: input.className,
      canDeliver: typeof transport.deliver === "function",
      hideHead: input.hideHead,
      composer: input.composer,
    });
    assert.equal(skeleton(react), skeleton(core));
  });
}

test("the React footer slot sits where core's footer slot does", () => {
  const state = initialState({ doc });
  const react = renderToStaticMarkup(
    createElement(Annotator, {
      transport: reader,
      initialState: state,
      renderFooter: () => createElement("code", null, "vessel /v/reply.md"),
    }),
  );
  const core = renderAnnotatorHtml({ state, footerHtml: "<code>vessel /v/reply.md</code>" });
  assert.equal(skeleton(react), skeleton(core));
});
