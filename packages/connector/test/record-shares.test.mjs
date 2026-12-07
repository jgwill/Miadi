// recordAccess's routes, pure: author, share, an episode's talking circle, read tier (jgwill/Miadi#1005, jgwill/Miadi#1211).
import { test } from "node:test";
import assert from "node:assert/strict";
import { recordAccess, recordEpisodes } from "../dist/record-shares.js";

const record = (refs) => ({ id: "observation:cf3b24cf-0e8c-495f-ae86-37b34de45e64", kind: "observation", created_at: "2026-12-07T15:59:05Z", actor: { person_id: "node:human:author", name: "Author" }, refs, evidence_refs: [], body: {} });

test("the episodes a record names, under any written form, files included", () => {
  assert.deepEqual(recordEpisodes(record(["miadi-chronicle://590", "miadi-chronicle://0587/diagrams/x.json", "miadi-chronicle:44", "jgwill/Miadi#1211", "miadi-chronicle://5900x"])), [590, 587, 44]);
  assert.deepEqual(recordEpisodes(record([])), []);
});

test("a reader seated in a circle of an episode the record names reads it as episode_circle, before the read tier", () => {
  const r = record(["miadi-chronicle://590"]);
  const episodes = new Map([[590, ["circle:root590", "circle:side590"]]]);
  assert.deepEqual(recordAccess(r, [], { id: "node:agent:iggy", episodes }), { as: "episode_circle", routes: [], episodes: [{ episode: 590, circle: "circle:root590" }] });
  assert.equal(recordAccess(r, [], { id: "node:agent:iggy", api_tier: "read", episodes }).as, "episode_circle");
  assert.equal(recordAccess(r, [], { id: "node:agent:iggy", episodes: new Map([[591, ["circle:root591"]]]) }), null, "another episode's circle admits nothing");
  assert.equal(recordAccess(record([]), [], { id: "node:agent:iggy", episodes }), null, "a record naming no episode is not reached this way");
  assert.equal(recordAccess(r, [], { id: "node:human:author" }).as, "author");
});
