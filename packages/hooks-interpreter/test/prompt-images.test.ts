// The images a person attaches to a prompt (0.13.0, 0.13.1): the kit keeps them under
// images/<message_uuid>/ with `_claude_images.jsonl` (plugin 0.1.52, layout 2). The prompt's
// hook record holds its text only, so the interpreter meets a prompt and its images by the
// prompt id both carry, and by the line's text when one id sits on many lines (a fork's copied
// history, queued messages), in the projection, the digest and the session view.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { buildDigest, renderDigest } from "../src/digest";
import { projectSession } from "../src/project";
import { readSession } from "../src/read";

function jsonl(...records: unknown[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

function session(files: Record<string, string>, id = "S13"): string {
  const root = mkdtempSync(join(tmpdir(), "miadi-interp-images-"));
  const dir = join(root, id);
  mkdirSync(dir);
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  return dir;
}

const base = { session_id: "S13", cwd: "/work/kit" };
const prompt = (prompt_id: string, text: string) => ({ ...base, hook_event_name: "UserPromptSubmit", prompt_id, prompt: text });
const prompts = jsonl(
  prompt("p1", "Start the inventory."),
  prompt("p2", "I'm attaching all of the screenshots that I took."),
  prompt("p3", "Thanks, carry on.")
);
type ImageLine = { prompt_id: string; uuid: string; index: number; count: number; name: string; kept_from?: string; text?: string | null; lines?: number };
const image = (l: ImageLine) => ({
  layout: 2,
  timestamp: "2026-11-19T13:17:00Z",
  session_id: "S13",
  prompt_id: l.prompt_id,
  message_uuid: l.uuid,
  prompted_at: "2026-11-19T13:06:38.891Z",
  prompt_text: l.text === undefined ? null : l.text,
  prompt_lines: l.lines ?? 1,
  meta_line: false,
  index: l.index,
  count: l.count,
  media_type: "image/jpeg",
  kept_from: l.kept_from ?? "file",
  original: null,
  read_from: "transcript",
  path: `images/${l.uuid}/${l.name}`,
  bytes: 1000 + l.index,
  sha256: `sha-${l.uuid}-${l.index}`
});
const shots = "I'm attaching all of the screenshots that I took.";
// Index order is capture order; the second image of p2 was captured first.
const images = jsonl(
  image({ prompt_id: "p2", uuid: "m2", index: 2, count: 2, name: "02-615ed886-image.jpg", text: shots }),
  image({ prompt_id: "p2", uuid: "m2", index: 1, count: 2, name: "01-7f2df91f-image.jpg", text: shots }),
  image({ prompt_id: "gone", uuid: "mg", index: 1, count: 1, name: "01-image.png", kept_from: "transcript", text: "an older prompt" })
);

async function project(dir: string) {
  const { events, report } = await readSession(dir);
  return { events, report, projection: projectSession(events, report) };
}

test("the images index is a side ledger, never an unmapped hook event", async () => {
  const dir = session({ "_claude_user_inputs.jsonl": prompts, "_claude_images.jsonl": images });
  const { report } = await project(dir);
  assert.equal(report.side_ledgers?.["images"], 3);
  assert.equal(report.unmapped_native_events["images"], undefined);
});

test("each prompt carries its own images, in the order the person attached them", async () => {
  const dir = session({ "_claude_user_inputs.jsonl": prompts, "_claude_images.jsonl": images });
  const { projection } = await project(dir);
  const [p1, p2, p3] = projection.prompts;
  assert.equal(p1?.images, undefined);
  assert.equal(p3?.images, undefined);
  assert.deepEqual(p2?.images?.map((im) => im.path), ["images/m2/01-7f2df91f-image.jpg", "images/m2/02-615ed886-image.jpg"]);
  assert.equal(p2?.images?.[0]?.kept_from, "file");
  assert.equal(p2?.images?.[0]?.prompt_seq, p2?.seq);
  assert.equal(p2?.images?.[0]?.prompt_text, shots);
  // Every index line stays in `images`, the one whose prompt was not captured included.
  assert.equal(projection.images.length, 3);
  assert.deepEqual(projection.images.filter((im) => im.prompt_seq === null).map((im) => im.prompt_id), ["gone"]);
});

test("a fork's copied prompts, one id on many lines, are not joined to a prompt whose text differs", async () => {
  // The fork's own prompt reuses the copied lines' id; its text is not theirs.
  const forkPrompts = jsonl(prompt("pf", "What does the fork do next?"));
  const forkImages = jsonl(
    image({ prompt_id: "pf", uuid: "c1", index: 1, count: 1, name: "01-image.png", text: "copied prompt A", lines: 3 }),
    image({ prompt_id: "pf", uuid: "c2", index: 1, count: 1, name: "01-image.png", text: "copied prompt B", lines: 3 }),
    image({ prompt_id: "pf", uuid: "c3", index: 1, count: 1, name: "01-image.png", text: "What does the fork do next?", lines: 3 })
  );
  const dir = session({ "_claude_user_inputs.jsonl": forkPrompts, "_claude_images.jsonl": forkImages });
  const { projection, events } = await project(dir);
  assert.deepEqual(projection.prompts[0]?.images?.map((im) => im.message_uuid), ["c3"]);
  assert.deepEqual(projection.images.filter((im) => im.prompt_seq === null).map((im) => im.message_uuid), ["c1", "c2"]);
  const digest = buildDigest(projection, events, { checkGit: false });
  // One group per line: copied prompts with images named alike stay apart.
  assert.equal(digest.images?.prompts, 3);
  assert.deepEqual(digest.images?.by_prompt.map((g) => g.text), ["copied prompt A", "copied prompt B", "What does the fork do next?"]);
  const text = renderDigest(digest);
  assert.ok(text.some((l) => l.includes('"copied prompt A" · not a captured prompt of this session')));
});

test("queued prompts that share an id each get their own images, by text", async () => {
  const queued = jsonl(prompt("pq", "first queued message"), prompt("pq", "second queued message"));
  const queuedImages = jsonl(
    image({ prompt_id: "pq", uuid: "q2", index: 1, count: 1, name: "01-b.jpg", text: "second queued message", lines: 2 }),
    image({ prompt_id: "pq", uuid: "q1", index: 1, count: 1, name: "01-a.jpg", text: "first queued message", lines: 2 })
  );
  const dir = session({ "_claude_user_inputs.jsonl": queued, "_claude_images.jsonl": queuedImages });
  const { projection } = await project(dir);
  assert.deepEqual(projection.prompts.map((p) => p.images?.map((im) => im.message_uuid)), [["q1"], ["q2"]]);
});

test("a layout 1 line, with no prompt text, joins by prompt id", async () => {
  const v1 = jsonl({ session_id: "S13", prompt_id: "p2", message_uuid: "m2", index: 1, count: 1, path: "images/p2/01-a.jpg", kept_from: "file" });
  const dir = session({ "_claude_user_inputs.jsonl": prompts, "_claude_images.jsonl": v1 });
  const { projection } = await project(dir);
  assert.deepEqual(projection.prompts[1]?.images?.map((im) => im.path), ["images/p2/01-a.jpg"]);
});

test("a session with no images index has no images and its prompts none", async () => {
  const dir = session({ "_claude_user_inputs.jsonl": prompts });
  const { projection, events } = await project(dir);
  assert.deepEqual(projection.images, []);
  assert.ok(projection.prompts.every((p) => p.images === undefined));
  const digest = buildDigest(projection, events, { checkGit: false });
  assert.equal(digest.images, null);
  assert.ok(!renderDigest(digest).some((l) => l.startsWith("images")));
});

test("the digest names each prompt's images by absolute path, beside its prompt", async () => {
  const dir = session({ "_claude_user_inputs.jsonl": prompts, "_claude_images.jsonl": images });
  const { projection, events } = await project(dir);
  const digest = buildDigest(projection, events, { checkGit: false });
  const p2 = digest.prompts.recent.find((p) => p.prompt_id === "p2");
  assert.deepEqual(p2?.images?.map((im) => im.file), [
    join(dir, "images/m2/01-7f2df91f-image.jpg"),
    join(dir, "images/m2/02-615ed886-image.jpg")
  ]);
  assert.equal(digest.images?.count, 3);
  assert.equal(digest.images?.prompts, 2);
  assert.equal(digest.images?.folder, join(dir, "images"));
  assert.equal(digest.images?.unmatched, 1);
  assert.deepEqual(digest.images?.by_prompt.map((g) => g.message_uuid), ["m2", "mg"]);
  assert.equal(digest.images?.by_prompt[0]?.text, shots);

  const text = renderDigest(digest);
  const at = text.findIndex((l) => l.includes("I'm attaching all of the screenshots"));
  assert.match(text[at + 1] ?? "", /↳ 2 image\(s\) · 01-7f2df91f-image\.jpg, 02-615ed886-image\.jpg in .*images\/m2\/ · from file/);
  assert.ok(text.some((l) => /^images {4}3 attached to 2 prompt\(s\) · .*images\/ · 1 joined to no captured prompt$/.test(l)));
  // A prompt already shown with its images is not listed again; one not captured is, with its own text.
  assert.equal(text.filter((l) => l.includes("01-7f2df91f-image.jpg")).length, 1);
  assert.ok(text.some((l) => l.includes('"an older prompt" · not a captured prompt of this session')));
});

test("the digest counts every prompt with images and says when it lists only the last twelve", async () => {
  const many = Array.from({ length: 20 }, (_, i) => prompt(`p${i}`, `prompt number ${i}`));
  const manyImages = many.map((p, i) => image({ prompt_id: p.prompt_id, uuid: `u${i}`, index: 1, count: 1, name: "01-a.jpg", text: p.prompt }));
  const dir = session({ "_claude_user_inputs.jsonl": jsonl(...many), "_claude_images.jsonl": jsonl(...manyImages) });
  const { projection, events } = await project(dir);
  const digest = buildDigest(projection, events, { checkGit: false });
  assert.equal(digest.images?.prompts, 20);
  assert.equal(digest.images?.by_prompt.length, 12);
  assert.ok(renderDigest(digest).some((l) => l.startsWith("images    20 attached to 20 prompt(s) (the last 12 listed)")));
});
