// The pure half of a dialogue publish (jgwill/Miadi#920).
// Run: cd packages/voice && npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  checkDialogueTurns,
  dialogueCast,
  dialogueText,
  joinArgs,
  MAX_DIALOGUE_TURNS,
} from "../src/dialogue-plan";

const five = [
  { persona: "ava", text: "Mia, what changed today?" },
  { persona: "mia", text: "The voice layer joins a dialogue into one track." },
  { persona: "miette", text: "So Guillaume hears it in one go." },
  { persona: "mino", text: "Verified on Episode 569. One thing is still open." },
  { persona: "tushell", text: "Episode 553 asked for this in October." },
];

test("five producible personas pass", () => {
  assert.deepEqual(checkDialogueTurns(five, 4000), []);
});

test("an unknown persona is refused by turn, never replaced", () => {
  const problems = checkDialogueTurns([{ persona: "dialogue", text: "hi" }, { persona: "nobody", text: "hi" }], 4000);
  assert.deepEqual(problems, ['turn 1: unknown persona "dialogue"', 'turn 2: unknown persona "nobody"']);
});

test("empty turns, empty text, long text and a bad lang are each named", () => {
  assert.deepEqual(checkDialogueTurns([], 4000), ["turns is empty"]);
  assert.deepEqual(checkDialogueTurns("x", 4000), ["turns must be an array of { persona, text }"]);
  assert.deepEqual(checkDialogueTurns([{ persona: "mia", text: "  " }], 4000), ["turn 1: text is empty"]);
  assert.deepEqual(checkDialogueTurns([{ persona: "mia", text: "abcdef" }], 5), ["turn 1: text exceeds 5 characters"]);
  assert.deepEqual(checkDialogueTurns([{ persona: "mia", text: "a", lang: "de" }], 4000), ['turn 1: lang must be "fr" or "en"']);
});

test("more than the turn limit is refused", () => {
  const many = Array.from({ length: MAX_DIALOGUE_TURNS + 1 }, () => ({ persona: "mia", text: "a" }));
  assert.match(checkDialogueTurns(many, 4000)[0]!, /at most 40 turns; this one has 41/);
});

test("the cast is the personas in order of first appearance", () => {
  assert.deepEqual(dialogueCast([...five, five[0]!]), ["ava", "mia", "miette", "mino", "tushell"]);
});

test("the joined text labels each turn with the persona's name", () => {
  assert.equal(
    dialogueText(five.slice(0, 2)),
    "Ava: Mia, what changed today?\n\nMia: The voice layer joins a dialogue into one track.",
  );
});

test("join arguments keep the turn order and pad each turn", () => {
  const args = joinArgs(["/t/1.mp3", "/t/2.mp3"], "/t/out.mp3", 350);
  assert.deepEqual(args.slice(0, 7), ["-loglevel", "error", "-y", "-i", "/t/1.mp3", "-i", "/t/2.mp3"]);
  const graph = args[args.indexOf("-filter_complex") + 1]!;
  assert.match(graph, /^\[0:a\]aresample=24000,aformat=sample_fmts=fltp:channel_layouts=mono,apad=pad_dur=0\.350\[a0\];/);
  assert.match(graph, /\[a0\]\[a1\]concat=n=2:v=0:a=1\[out\]$/);
  assert.equal(args.at(-1), "/t/out.mp3");
});

test("no gap means no padding, and nothing to join is refused", () => {
  const graph = joinArgs(["/t/1.mp3"], "/t/o.mp3", 0)[joinArgs(["/t/1.mp3"], "/t/o.mp3", 0).indexOf("-filter_complex") + 1]!;
  assert.doesNotMatch(graph, /apad/);
  assert.throws(() => joinArgs([], "/t/o.mp3"), /nothing to join/);
});
