// The dialogue body with fake collaborators (jgwill/Miadi#920, review F10).
// Run: cd packages/voice && npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";

import { runDialogue, DialogueInputError, DialoguePartialError, type ProduceOne } from "../src/dialogue-run";
import type { AudioStore } from "../src/audio-store";
import type { VoiceLedger, Manifest } from "../src/ledger";
import type { VoiceMessage } from "../src/types";

const EPISODE = "2026-11-03-episode-569-ava-and-mia-are-heard";
const ORIGIN = { user: "mia", host: "gaia", cwd: "/tmp", multiplexer: "tmux", session: "s", pane: "%1" } as never;
const FIVE = [
  { persona: "ava", text: "What changed?" },
  { persona: "mia", text: "One track." },
  { persona: "miette", text: "Easier to hear." },
  { persona: "mino", text: "Verified once." },
  { persona: "tushell", text: "Episode 553 asked for it." },
];

function fakes(opts: { failAt?: number; failJoin?: boolean } = {}) {
  const bytes = new Map<string, Buffer>();
  const messages: VoiceMessage[] = [];
  const store: AudioStore = {
    name: "memory",
    async put(key, b) { bytes.set(key, Buffer.from(b)); return { key }; },
    async fetch(key) { const b = bytes.get(key); return b ? { kind: "bytes", bytes: b, contentType: "audio/mpeg" } : null; },
  };
  const ledger: VoiceLedger = {
    async read() { return { messages } as unknown as Manifest; },
    async append(m) { messages.push(m); return m; },
    async markListened() { return null; },
    async markAll() { return 0; },
    async unlistened() { return { count: 0, messages: [] }; },
  };
  let n = 0;
  const calls: string[] = [];
  const produceOne: ProduceOne = async (o, d) => {
    n += 1;
    calls.push(o.persona!);
    if (opts.failAt === n) throw new Error(`engine failed on ${o.persona}`);
    const id = `t${n}`;
    await d.store.put(`${id}.mp3`, Buffer.from(`[${o.persona}]`), "audio/mpeg");
    const m = { id, timestamp: `2026-11-03T00:00:0${n}Z`, text: o.text, lang: "en", persona: o.persona!, audio_file: `${id}.mp3`, listened: false, source: o.source ?? "agent", metadata: o.metadata, origin: { verified: true } } as unknown as VoiceMessage;
    await d.ledger.append(m);
    return m;
  };
  const join = async (args: string[]) => {
    if (opts.failJoin) throw new Error("ffmpeg exited 1");
    const inputs = args.flatMap((a, i) => (args[i - 1] === "-i" ? [a] : []));
    const parts = await Promise.all(inputs.map((f) => fs.readFile(f)));
    await fs.writeFile(args[args.length - 1]!, Buffer.concat(parts));
  };
  return { store, ledger, messages, bytes, produceOne, join, calls };
}

test("five turns become five records in order and one joined track", async () => {
  const f = fakes();
  const seen: number[] = [];
  const r = await runDialogue(
    {
      turns: FIVE, origin: ORIGIN, episode: EPISODE, dialogueId: "d1", projectPath: "/srv/x",
      metadata: { prompts: ["miadi-podcast-dialogue@1"], audio_url: "https://elsewhere/x.mp3", voice: "fake", dialogue: "fake" },
      onTurn: (_m, turn) => seen.push(turn),
    },
    { produceOne: f.produceOne, store: f.store, ledger: f.ledger, maxTextLength: 4000, join: f.join },
  );
  assert.deepEqual(seen, [1, 2, 3, 4, 5]);
  assert.deepEqual(r.turns.map((t) => (t.metadata!.dialogue as { turn: number }).turn), [1, 2, 3, 4, 5]);
  assert.deepEqual(r.dialogue, { id: "d1", of: 5, cast: ["ava", "mia", "miette", "mino", "tushell"] });
  assert.equal(r.joined.persona, "dialogue");
  assert.deepEqual((r.joined.metadata!.dialogue as { turns: string[] }).turns, ["t1", "t2", "t3", "t4", "t5"]);
  assert.deepEqual(r.joined.metadata!.prompts, ["miadi-podcast-dialogue@1"]);
  assert.equal(r.joined.metadata!.audio_url, undefined, "a caller's audio_url never reaches the record");
  assert.equal(r.joined.metadata!.voice, "dialogue");
  assert.equal(r.turns[0]!.metadata!.audio_url, undefined);
  assert.equal(r.joined.episode_binding?.episode, EPISODE);
  assert.equal(r.joined.project_path, "/srv/x");
  assert.deepEqual(r.joined.origin, { verified: true });
  assert.equal(f.bytes.get(r.joined.audio_file!)!.toString(), "[ava][mia][miette][mino][tushell]");
  assert.equal(f.messages.length, 6);
});

test("an id the ledger already holds is refused before any audio", async () => {
  const f = fakes();
  const deps = { produceOne: f.produceOne, store: f.store, ledger: f.ledger, maxTextLength: 4000, join: f.join };
  await runDialogue({ turns: FIVE.slice(0, 2), origin: ORIGIN, dialogueId: "d1" }, deps);
  const before = f.calls.length;
  await assert.rejects(runDialogue({ turns: FIVE, origin: ORIGIN, dialogueId: "d1" }, deps), (e: unknown) =>
    e instanceof DialogueInputError && /already has 3 records/.test(e.message));
  assert.equal(f.calls.length, before);
});

test("an unknown persona refuses the dialogue before any audio", async () => {
  const f = fakes();
  await assert.rejects(
    runDialogue({ turns: [...FIVE, { persona: "narrator", text: "x" }], origin: ORIGIN },
      { produceOne: f.produceOne, store: f.store, ledger: f.ledger, maxTextLength: 4000, join: f.join }),
    DialogueInputError,
  );
  assert.equal(f.calls.length, 0);
});

test("a failure after the first turn names the turns already produced", async () => {
  const f = fakes({ failAt: 3 });
  await assert.rejects(
    runDialogue({ turns: FIVE, origin: ORIGIN }, { produceOne: f.produceOne, store: f.store, ledger: f.ledger, maxTextLength: 4000, join: f.join }),
    (e: unknown) => e instanceof DialoguePartialError && e.produced.join() === "t1,t2" && /turn 3 of 5/.test(e.message),
  );
});

test("a failure on the first turn travels unchanged", async () => {
  const f = fakes({ failAt: 1 });
  await assert.rejects(
    runDialogue({ turns: FIVE, origin: ORIGIN }, { produceOne: f.produceOne, store: f.store, ledger: f.ledger, maxTextLength: 4000, join: f.join }),
    (e: unknown) => !(e instanceof DialoguePartialError) && /engine failed on ava/.test((e as Error).message),
  );
});

test("a failed join names every turn produced", async () => {
  const f = fakes({ failJoin: true });
  await assert.rejects(
    runDialogue({ turns: FIVE, origin: ORIGIN }, { produceOne: f.produceOne, store: f.store, ledger: f.ledger, maxTextLength: 4000, join: f.join }),
    (e: unknown) => e instanceof DialoguePartialError && e.produced.length === 5 && /not joined/.test(e.message),
  );
});
