import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { initialState, renderAnnotatorHtml } from "../dist/index.js";

const doc = {
  id: "/v/reply.md",
  text: "x",
  note: "transcript host claude",
  blocks: [
    { index: 0, kind: "Heading", row: 0, text: "## <Title> & more" },
    { index: 1, kind: "Paragraph", row: 2, text: "Body" },
  ],
};
const parse = (html) => new JSDOM(`<body>${html}</body>`).window.document;

test("before a document, only the head with the load button", () => {
  const d = parse(renderAnnotatorHtml({ state: initialState() }));
  assert.equal(d.querySelector('[data-annotate-action="load"]').textContent, "load document");
  assert.equal(d.querySelector("[data-annotate-blocks]"), null);
});

test("blocks are escaped, numbered by line, and the selected one is pressed", () => {
  const html = renderAnnotatorHtml({ state: initialState({ doc, selected: 1 }) });
  assert.ok(!html.includes("<Title>"), "block text is escaped");
  const d = parse(html);
  const blocks = d.querySelectorAll("[data-annotate-block]");
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].querySelector("pre").textContent, "## <Title> & more");
  assert.equal(blocks[1].getAttribute("aria-pressed"), "true");
  assert.ok(blocks[1].classList.contains("is-selected"));
  assert.match(blocks[1].querySelector(".annotate-block-kind").textContent, /line 3/);
  assert.equal(d.querySelector(".annotate-meta").textContent, "2 blocks · transcript host claude");
  assert.equal(d.querySelector(".annotate-target").textContent, "block #1");
});

test("signed in, the author fields give way to the name; otherwise they ask for one", () => {
  const signed = parse(renderAnnotatorHtml({ state: initialState({ doc }), signedAs: { id: "p", name: "William" } }));
  assert.equal(signed.querySelector('[data-annotate-field="author-id"]'), null);
  assert.equal(signed.querySelector(".annotate-signed span").textContent, "William");
  const typed = parse(renderAnnotatorHtml({ state: initialState({ doc }) }));
  assert.ok(typed.querySelector('[data-annotate-field="author-id"]'));
  assert.equal(typed.querySelector(".annotate-author .annotate-hint").textContent, "needed to sign your marks");
});

test("signed in, another name can be entered: the fields return with the signer named and a way back", () => {
  const william = { id: "p", name: "William" };
  const offered = parse(renderAnnotatorHtml({ state: initialState({ doc }), signedAs: william }));
  assert.equal(offered.querySelector('.annotate-signed [data-annotate-action="enter-name"]').textContent, "enter another name");
  const entering = parse(
    renderAnnotatorHtml({ state: initialState({ doc, entering: true, typed: { id: "ava", name: "Ava" } }), signedAs: william }),
  );
  assert.equal(entering.querySelector(".annotate-signed"), null);
  assert.equal(entering.querySelector('[data-annotate-field="author-name"]').value, "Ava");
  assert.equal(entering.querySelector(".annotate-author .annotate-hint").textContent, "entered by William");
  assert.equal(entering.querySelector('[data-annotate-action="sign-as"]').textContent, "sign as William");
});

test("the mark button follows canMark, and the kind hint shows when a kind needs words", () => {
  const blocked = parse(renderAnnotatorHtml({ state: initialState({ doc, selected: 0, note: "n", kind: "delete" }) }));
  assert.equal(blocked.querySelector('[data-annotate-action="mark"]').disabled, true);
  assert.equal(blocked.querySelector(".annotate-composer .annotate-row:last-child .annotate-hint").textContent, "that kind needs selected words");
  const ready = parse(renderAnnotatorHtml({ state: initialState({ doc, selected: 0, note: "n" }) }));
  assert.equal(ready.querySelector('[data-annotate-action="mark"]').disabled, false);
  assert.equal(ready.querySelector('[data-annotate-field="kind"]').value, "comment");
});

test("marks show whose they are, unsigned ones included, with long quotes cut", () => {
  const marks = [
    { id: "1", author: "p", author_name: "Mia", text: "tighten", quote: "q".repeat(100), created_at: null },
    { id: "2", author: null, author_name: null, text: "old", quote: "", created_at: null },
  ];
  const d = parse(renderAnnotatorHtml({ state: initialState({ doc, marks }) }));
  const rows = d.querySelectorAll(".annotate-mark");
  assert.equal(rows[0].textContent, `Mia · tighten — “${"q".repeat(80)}…”`);
  assert.equal(rows[1].textContent, "unsigned · old");
  assert.ok(rows[1].querySelector(".is-unsigned"));
});

test("a typed author says who entered it, or that nobody vouched; a signed one says nothing more", () => {
  const marks = [
    { id: "1", author: "ava", author_name: "Ava", author_basis: "typed", author_by: "p", author_by_name: "William", text: "a", quote: "", created_at: null },
    { id: "2", author: "x", author_name: "X", author_basis: "typed", author_by: null, author_by_name: null, text: "b", quote: "", created_at: null },
    { id: "3", author: "mia", author_name: "Mia", author_basis: "signed", author_by: "mia", author_by_name: "Mia", text: "c", quote: "", created_at: null },
  ];
  const rows = parse(renderAnnotatorHtml({ state: initialState({ doc, marks }) })).querySelectorAll(".annotate-mark");
  assert.equal(rows[0].textContent, "Ava (entered by William) · a");
  assert.equal(rows[0].querySelector(".annotate-mark-by").textContent, " (entered by William)");
  assert.equal(rows[1].textContent, "X (not verified) · b");
  assert.equal(rows[2].textContent, "Mia · c");
});

test("the deliver bar renders only when the host can deliver, with held and redeliver", () => {
  const review = { review: "## Annotation 1", count: 1 };
  const none = parse(renderAnnotatorHtml({ state: initialState({ doc, review }) }));
  assert.equal(none.querySelector('[data-annotate-action="deliver"]'), null);
  const held = { delivered: false, submitted: false, count: 1, held: "COMPOSING", redeliver: "review.sh %56 --from-file x" };
  const d = parse(renderAnnotatorHtml({ state: initialState({ doc, review, delivered: held }), canDeliver: true }));
  assert.equal(d.querySelector('[data-annotate-action="deliver"]').textContent, "deliver 1");
  assert.equal(d.querySelector('[data-annotate-field="submit"]').checked, true);
  assert.match(d.querySelector(".annotate-held").textContent, /held: COMPOSING/);
  assert.equal(d.querySelector(".annotate-redeliver").textContent, "review.sh %56 --from-file x");
});

test("labels and theme reach the markup; the footer slot is appended as given", () => {
  const html = renderAnnotatorHtml({
    state: initialState({ doc }),
    labels: { title: "Annotate last reply", submitToggle: "" },
    theme: { accent: "#123456" },
    canDeliver: true,
    footerHtml: "<code>vessel</code>",
  });
  const d = parse(html);
  assert.equal(d.querySelector(".annotate-title").textContent, "Annotate last reply");
  assert.equal(d.querySelector('[data-annotate-field="submit"]'), null, "an empty toggle label hides it");
  assert.match(d.querySelector("[data-annotate-root]").getAttribute("style"), /--annotate-accent:#123456/);
  assert.equal(d.querySelector("[data-annotate-footer] code").textContent, "vessel");
});
