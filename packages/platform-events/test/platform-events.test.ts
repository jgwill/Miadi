import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import {
  buildCloudEvent,
  buildCompositionDelivery,
  deliverComposition,
  guessFile,
  platformSource,
  postCloudEvent,
  readKeptEvents,
  resendEvents
} from "../src";

type Seen = { headers: IncomingMessage["headers"]; body: Buffer };
const seen: Seen[] = [];
const keys = new Set<string>();

// A receiver that answers like Miadi's routes: accepted once per event id, duplicate after.
const server: Server = createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on("data", (c: Buffer) => chunks.push(c));
  req.on("end", () => {
    const body = Buffer.concat(chunks);
    seen.push({ headers: req.headers, body });
    if (req.headers.authorization !== "Bearer t0ken") {
      res.writeHead(401, { "content-type": "application/json" }).end(JSON.stringify({ error: "unauthorized", message: "bad token" }));
      return;
    }
    let id = "";
    if ((req.headers["content-type"] ?? "").startsWith("multipart/")) id = "multipart";
    else id = (JSON.parse(body.toString("utf8")) as { id: string }).id;
    const state = keys.has(id) ? "duplicate" : "accepted";
    keys.add(id);
    res.writeHead(state === "accepted" ? 202 : 200, { "content-type": "application/json" }).end(JSON.stringify({ state }));
  });
});
const ready = new Promise<string>((resolve) => server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`)));
after(() => server.close());

const dir = mkdtempSync(join(tmpdir(), "platform-events-"));
writeFileSync(join(dir, "README.md"), "# op-021\n");
writeFileSync(join(dir, "op-021-sens-partage-partition.mp4"), Buffer.alloc(2048, 7));
writeFileSync(join(dir, "ACCORDS.md"), "D5 x x 0 2 3 x\n");
const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");

test("a file's media type and role come from its name", () => {
  assert.deepEqual(guessFile("README.md"), { media_type: "text/markdown", role: "readme" });
  assert.deepEqual(guessFile("ACCORDS.md"), { media_type: "text/markdown", role: "chords" });
  assert.deepEqual(guessFile("notes.md"), { media_type: "text/markdown", role: "other" });
  assert.deepEqual(guessFile("teaser.WAV"), { media_type: "audio/wav", role: "audio" });
  assert.deepEqual(guessFile("x.unknown"), { media_type: "application/octet-stream", role: "other" });
});

test("a source names host, user and agent with nothing a ledger cannot hold", () => {
  assert.equal(platformSource("jamai", { host: "eury", user: "gmusic" }), "eury/gmusic/jamai");
  assert.equal(platformSource("Jam AI!", { host: "eury", user: "gmusic" }), "eury/gmusic/Jam-AI-");
});

test("a delivery names each file by size and sha256, read in the composition's folder", async () => {
  const built = await buildCompositionDelivery({
    episode: "miadi-chronicle://44",
    purpose: "the music right after the shared-meaning clip",
    composition: { slug: "op-021-sens-partage", label: "Shared Spark", composer: "JamAI" },
    files: ["README.md", { path: "op-021-sens-partage-partition.mp4" }],
    source: "eury/gmusic/jamai",
    compositionDir: dir,
    time: "2026-11-16T22:06:00.000Z"
  });
  assert.equal(built.event.type, "miadi.composition.delivered");
  assert.equal(built.event.id, "op-021-sens-partage-261116220600");
  assert.equal(built.event.data.episode, 44);
  assert.deepEqual(built.event.data.files.map((f) => [f.name, f.bytes, f.role]), [["README.md", 9, "readme"], ["op-021-sens-partage-partition.mp4", 2048, "video"]]);
  assert.equal(built.event.data.files[1].sha256, sha(Buffer.alloc(2048, 7)));
});

test("a delivery the receiver would refuse is refused before it is sent", async () => {
  await assert.rejects(
    buildCompositionDelivery({ episode: "soon", purpose: "x", composition: { slug: "op-021" }, files: ["README.md"], source: "eury/gmusic/jamai", compositionDir: dir }),
    /episode/
  );
});

test("the event and its files travel in one multipart request; a dry run sends the event alone", async () => {
  const url = await ready;
  const built = await buildCompositionDelivery({
    episode: 44, purpose: "for the film", composition: { slug: "op-021-sens-partage" },
    files: ["README.md", "ACCORDS.md"], source: "eury/gmusic/jamai", compositionDir: dir
  });
  const d = await deliverComposition(url, built, { token: "t0ken" });
  assert.ok(d.sent);
  const last = seen[seen.length - 1];
  const form = await new Request(url, { method: "POST", headers: { "content-type": String(last.headers["content-type"]) }, body: last.body }).formData();
  assert.equal(JSON.parse(String(form.get("event"))).id, built.event.id);
  const files = form.getAll("file") as File[];
  assert.deepEqual(files.map((f) => f.name), ["README.md", "ACCORDS.md"]);
  assert.equal(sha(Buffer.from(await files[1].arrayBuffer())), built.event.data.files[1].sha256);

  await deliverComposition(url, built, { token: "t0ken", dryRun: true });
  const dry = seen[seen.length - 1];
  assert.equal(dry.headers["x-miadi-dry-run"], "1");
  const dryForm = await new Request(url, { method: "POST", headers: { "content-type": String(dry.headers["content-type"]) }, body: dry.body }).formData();
  assert.equal(dryForm.getAll("file").length, 0);
});

test("a refusal carries its status and the receiver's message; an unreachable receiver is answered, not thrown", async () => {
  const url = await ready;
  const e = buildCloudEvent({ type: "miadi.mentee.said", source: "eury/mia/s", data: {} });
  const refused = await postCloudEvent(url, e, { token: "wrong" });
  assert.deepEqual([refused.sent, (refused as { status?: number }).status, (refused as { reason: string }).reason], [false, 401, "bad token"]);
  const unreached = await postCloudEvent("http://127.0.0.1:9/", e, { token: "t0ken" });
  assert.equal(unreached.sent, false);
  assert.match((unreached as { reason: string }).reason, /network/);
});

test("the kept events are resent, and what the receiver already holds comes back as duplicate", async () => {
  const url = await ready;
  const file = join(dir, "events.jsonl");
  const a = buildCloudEvent({ type: "miadi.mentorship.opened", source: "eury/mia/s", id: "kept-1", data: {} });
  const b = buildCloudEvent({ type: "miadi.mentee.said", source: "eury/mia/s", id: "kept-2", data: {} });
  writeFileSync(file, `${JSON.stringify(a)}\nnot json\n${JSON.stringify(b)}\n`);
  const events = readKeptEvents(file);
  assert.deepEqual(events.map((e) => e.id), ["kept-1", "kept-2"]);
  assert.deepEqual(await resendEvents(url, events, { token: "t0ken" }), { accepted: 2, duplicate: 0, refused: [], unreached: [] });
  assert.deepEqual(await resendEvents(url, events, { token: "t0ken" }), { accepted: 0, duplicate: 2, refused: [], unreached: [] });
});
