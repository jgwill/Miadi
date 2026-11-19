// The images a person attaches to a prompt (0.13.0): the kit keeps them under images/<prompt_id>/
// with `_claude_images.jsonl` (plugin 0.1.50). The prompt's hook record holds its text only, so
// the interpreter meets a prompt and its images by the prompt id both carry, in the projection,
// the digest and the session view.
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
const prompts = jsonl(
  { ...base, hook_event_name: "UserPromptSubmit", prompt_id: "p1", prompt: "Start the inventory." },
  { ...base, hook_event_name: "UserPromptSubmit", prompt_id: "p2", prompt: "I'm attaching all of the screenshots that I took." },
  { ...base, hook_event_name: "UserPromptSubmit", prompt_id: "p3", prompt: "Thanks, carry on." }
);
const image = (prompt_id: string, index: number, count: number, name: string, kept_from: string) => ({
  timestamp: "2026-11-19T13:17:00Z",
  session_id: "S13",
  prompt_id,
  message_uuid: `m-${prompt_id}`,
  prompted_at: "2026-11-19T13:06:38.891Z",
  index,
  count,
  media_type: "image/jpeg",
  kept_from,
  original: kept_from === "file" ? `/home/mia/.claude/uploads/S13/${name.slice(3)}` : null,
  entrypoint: "cli",
  prompt_source: "queued",
  path: `images/${prompt_id}/${name}`,
  bytes: 1000 + index,
  sha256: `sha-${index}`
});
// Index order is capture order; the second image of p2 was captured first.
const images = jsonl(
  image("p2", 2, 2, "02-615ed886-image.jpg", "file"),
  image("p2", 1, 2, "01-7f2df91f-image.jpg", "file"),
  image("gone", 1, 1, "01-image.png", "transcript")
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
  assert.deepEqual(p2?.images?.map((im) => im.path), ["images/p2/01-7f2df91f-image.jpg", "images/p2/02-615ed886-image.jpg"]);
  assert.equal(p2?.images?.[0]?.kept_from, "file");
  assert.equal(p2?.images?.[0]?.prompt_seq, p2?.seq);
  // Every index line stays in `images`, the one whose prompt was not captured included.
  assert.equal(projection.images.length, 3);
  const unmatched = projection.images.filter((im) => im.prompt_seq === null);
  assert.deepEqual(unmatched.map((im) => im.prompt_id), ["gone"]);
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
    join(dir, "images/p2/01-7f2df91f-image.jpg"),
    join(dir, "images/p2/02-615ed886-image.jpg")
  ]);
  assert.equal(digest.images?.count, 3);
  assert.equal(digest.images?.folder, join(dir, "images"));
  assert.equal(digest.images?.unmatched, 1);
  assert.deepEqual(digest.images?.by_prompt.map((g) => g.prompt_id), ["p2", "gone"]);
  assert.equal(digest.images?.by_prompt[0]?.text, "I'm attaching all of the screenshots that I took.");

  const text = renderDigest(digest);
  const at = text.findIndex((l) => l.includes("I'm attaching all of the screenshots"));
  assert.match(text[at + 1] ?? "", /↳ 2 image\(s\) · 01-7f2df91f-image\.jpg, 02-615ed886-image\.jpg in .*images\/p2\/ · from file/);
  assert.ok(text.some((l) => /^images {4}3 attached to 2 prompt\(s\) · .*images\/ · 1 with no captured prompt$/.test(l)));
  // A prompt already shown with its images is not listed again; one with no captured prompt is.
  assert.equal(text.filter((l) => l.includes("01-7f2df91f-image.jpg")).length, 1);
  assert.ok(text.some((l) => l.includes("(prompt gone not captured)")));
});
