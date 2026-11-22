import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PdeReading, DirectionWheel } from "../dist/index.js";

const stored = {
  id: "53973b5a-682b-43e5-8ed9-6a243289bb33",
  result: {
    primary: { action: "reshape", target: "how a person reads a decomposition", urgency: "immediate", confidence: 0.7 },
    secondary: [{ action: "implement", target: "the settle pass", implicit: true, dependency: "the miaco source", confidence: 0.8 }],
    context: { files_needed: ["app/pde"], tools_required: ["pnpm"], assumptions: ["/a/mia-code/miaco: it is /a/src/mia-code/miaco (settled from prompt: \"/a/mia-code\")", "a plain one"] },
    outputs: { artifacts: ["packages/pde-ui"], updates: [], communications: ["jgwill/Miadi#1081"] },
    directions: { east: [{ text: "a readable PDE", confidence: 0.85, implicit: false }], south: [], west: [{ text: "check the gate", confidence: 0.8, implicit: true }], north: [] },
    actionStack: [
      { text: "Read the source", direction: "south", dependency: null, completed: true, evidence: ["9cbd1fd"] },
      { text: "Build the packages", direction: "north", dependency: "Read the source", completed: false },
    ],
    ambiguities: [
      { text: "package names", suggestion: "Propose names", owner: "author", question: "Do you accept @miadi/pde-core and @miadi/pde-ui?" },
      { text: "which folders", suggestion: "Only this lineage's" },
    ],
  },
  settlement: {
    runs: ["settlements/261122062550.json"],
    settled_at: "2026-11-22T11:25:50.277Z",
    counts: { settled: 1, author: 1, open: 1 },
    items: [
      { ref: "ambiguities[0]", section: "ambiguity", text: "/a/mia-code/miaco", status: "settled", answer: "It is /a/src/mia-code/miaco.", evidence: ["prompt: \"/a/mia-code\""] },
      { ref: "actionStack[0]", section: "action", text: "Read the source", status: "settled", answer: "Read.", evidence: ["9cbd1fd"] },
    ],
  },
};

const html = renderToStaticMarkup(createElement(PdeReading, { stored }));

test("the reading order: primary, the author's questions, the wheel, then the rest, actions last", () => {
  const at = (s) => html.indexOf(s);
  assert.ok(at("Primary intent") < at("Awaiting the author"));
  assert.ok(at("Awaiting the author") < at("Four directions"));
  assert.ok(at("Four directions") < at("Secondary intents"));
  assert.ok(at("Secondary intents") < at("Actions"));
  assert.ok(html.includes("Do you accept @miadi/pde-core and @miadi/pde-ui?"));
});

test("the wheel opens in the east, every direction a labelled button", () => {
  assert.match(html, /role="radio"[^>]*aria-checked="true"[^>]*aria-label="east: Vision, 1 item"/);
  assert.equal((html.match(/aria-checked="false"/g) ?? []).length, 3);
  assert.ok(html.includes("What is being asked?"));
  assert.ok(html.includes("a readable PDE"));
});

test("a settled flag reads once, with its evidence; done actions carry theirs", () => {
  assert.equal(html.split("It is /a/src/mia-code/miaco.").length - 1, 1, "under Settled from evidence only");
  assert.ok(!html.includes("(settled from"), "not repeated among the assumptions");
  assert.ok(html.includes("a plain one"));
  assert.equal(html.split('title="9cbd1fd"').length - 1, 1, "a done action's evidence shows once, in Actions");
  assert.ok(html.includes("1 of 2 done"));
});

test("a record never settled says how to settle it, and nothing breaks without a settlement", () => {
  const plain = renderToStaticMarkup(createElement(PdeReading, { stored: { id: "abc", result: { ambiguities: [{ text: "a", suggestion: "b" }] } } }));
  assert.ok(plain.includes("miaco decompose settle --pde abc"));
  assert.ok(!plain.includes("Awaiting the author"));
});

test("the wheel can open elsewhere", () => {
  const w = renderToStaticMarkup(createElement(DirectionWheel, { directions: stored.result.directions, initial: "west" }));
  assert.match(w, /aria-checked="true"[^>]*aria-label="west: Validation, 1 item"/);
});

test("evidence that names something openable opens it; gold is only the link", () => {
  const linked = renderToStaticMarkup(createElement(PdeReading, { stored, links: { commitBase: "https://github.com/jgwill/Miadi/commit/" }, answerHref: "https://github.com/jgwill/Miadi/issues/1081", answerLabel: "jgwill/Miadi#1081" }));
  assert.ok(linked.includes('href="https://github.com/jgwill/Miadi/commit/9cbd1fd"'));
  assert.ok(linked.includes('href="https://github.com/jgwill/Miadi/issues/1081"'), "the author's answers go somewhere named");
  assert.ok(!linked.includes("pde-card--gold"));
});
