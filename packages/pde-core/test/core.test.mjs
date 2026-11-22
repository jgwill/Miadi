import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PDE_DIRECTION_ORDER,
  decompositionVocabulary,
  normalizeDecomposition,
  readSettlement,
  readingCounts,
  sunwise,
} from "../dist/index.js";

test("directions open in the east and move sunwise", () => {
  assert.deepEqual([...PDE_DIRECTION_ORDER], ["east", "south", "west", "north"]);
  assert.equal(sunwise("north"), "east");
  assert.equal(sunwise("east", -1), "north");
});

test("the decomposition vocabulary is the wheel's, with miaco's questions", () => {
  assert.equal(decompositionVocabulary.east.name, "Vision");
  assert.equal(decompositionVocabulary.west.name, "Validation");
  assert.equal(decompositionVocabulary.north.name, "Action");
  assert.equal(decompositionVocabulary.south.question, "What needs to be learned?");
  assert.equal(decompositionVocabulary.west.vocabulary, "decomposition");
});

test("a record from any miaco version reads whole", () => {
  const r = normalizeDecomposition({ primary: { action: "build", confidence: 85 }, directions: { east: ["a bare string"], west: [{ text: "x", confidence: 2 }] }, actionStack: [{ text: "go", direction: "up" }] });
  assert.equal(r.primary.confidence, 0.85, "a percentage reads as a fraction");
  assert.deepEqual(r.directions.east, [{ text: "a bare string", confidence: 0, implicit: false }]);
  assert.equal(r.directions.west[0].confidence, 0.02, "2 on a 0-100 scale");
  assert.deepEqual(r.directions.north, []);
  assert.equal(r.actionStack[0].direction, "north", "an unknown direction falls to north");
  assert.deepEqual(r.ambiguities, []);
  assert.deepEqual(normalizeDecomposition(null).secondary, []);
});

const settled = {
  result: {
    primary: { action: "reshape", target: "the reading", urgency: "immediate", confidence: 0.7 },
    actionStack: [
      { text: "Read the source", direction: "south", dependency: null, completed: true, evidence: ["9cbd1fd"] },
      { text: "Name the packages", direction: "east", dependency: null, completed: false },
    ],
    ambiguities: [
      { text: "package names", suggestion: "Propose names", owner: "author", question: "Which names do you want?" },
      { text: "which folders", suggestion: "Only this lineage's" },
    ],
  },
  settlement: {
    runs: ["settlements/261122120000.json"],
    settled_at: "2026-11-22T12:00:00.000Z",
    counts: { settled: 2, author: 1, open: 1 },
    items: [
      { ref: "ambiguities[0]", section: "ambiguity", text: "/a/mia-code/miaco", status: "settled", answer: "It is /a/src/mia-code/miaco.", evidence: ["prompt: \"/a/mia-code\""] },
      { ref: "actionStack[0]", section: "action", text: "Read the source", status: "settled", answer: "Done.", evidence: ["9cbd1fd"] },
      { ref: "ambiguities[1]", section: "ambiguity", text: "package names", status: "author", question: "Which names do you want?", evidence: [] },
    ],
  },
};

test("a settled record reads author questions first, then what evidence settled", () => {
  const r = readSettlement(settled);
  assert.deepEqual(r.forAuthor, [{ question: "Which names do you want?", flag: "package names", suggestion: "Propose names" }]);
  assert.deepEqual(r.unsettled.map((a) => a.text), ["which folders"]);
  assert.equal(r.settled.length, 2);
  assert.equal(r.doneActions[0].evidence[0], "9cbd1fd");
  assert.equal(r.settledOnce, true);
  assert.deepEqual(readingCounts(settled), { forAuthor: 1, unsettled: 1, settled: 2, actionsDone: 1, actionsTotal: 2 });
});

test("a record never settled shows every flag as unsettled", () => {
  const r = readSettlement({ result: { ambiguities: [{ text: "a", suggestion: "b" }] } });
  assert.equal(r.settledOnce, false);
  assert.equal(r.forAuthor.length, 0);
  assert.equal(r.unsettled.length, 1);
  assert.equal(r.settledAt, null);
});
