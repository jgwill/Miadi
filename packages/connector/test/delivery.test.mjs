import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import { createConnectorApp } from "../dist/index.js";
import { configFromEnv } from "../dist/config.js";
import { checkedFileUrl, deliveryConsequence, hostAllowed, DEFAULT_FILE_HOSTS } from "../dist/delivery.js";
import { current } from "../dist/records.js";
import { projectRequest } from "../dist/request-state.js";

// A finished piece a client delivers to an episode (jgwill/Miadi#1390). Miadi's own door is tested in
// tests/episode-media-delivery.test.mjs; here a stand-in on this host compares the bytes as it does.

const [ADMIN, ASKER, OTHER, NOBODY] = ["admin", "asker", "other", "nobody"].map((n) => `person-token-${n}-0123456789abcdef`);
const PEOPLE = {
  [ADMIN]: { id: "person:admin", name: "Admin", role: "admin", api_tier: "write", permissions: ["*"] },
  [ASKER]: { id: "person:asker", name: "Asker", role: "participant", api_tier: "read", permissions: [] },
  [OTHER]: { id: "person:other", name: "Other", role: "participant", api_tier: "read", permissions: [] },
};
const FOLDER = "2026-12-20-episode-700-a-film";
const SONG = Buffer.from("a finished song, as bytes");
const sha = (b) => createHash("sha256").update(b).digest("hex");
const SECRET = "https://files.oaiusercontent.com/file-abc?sig=SECRETSIG";

let miadi, server, base, state, app, logs, files, puts, stored, refuse;
const door = async (req, res) => {
  const answer = (status, body) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  const token = req.headers.authorization?.slice(7);
  if (req.url === "/api/identity/me") return answer(200, { person: { id: PEOPLE[token]?.id }, permissions: [] });
  if (req.url.endsWith("/files")) return req.url.includes("/700/") && token !== OTHER ? answer(200, { episode: { path: FOLDER, number: 700, title: "A film" }, files: [] }) : answer(404, { error: "episode_not_found", message: "No episode answers to that reference" });
  if (!req.url.endsWith("/media")) return answer(404, {});
  if (req.method === "POST") {
    let text = "";
    for await (const c of req) text += c;
    const b = JSON.parse(text);
    if (refuse) return answer(refuse.status, refuse.body);
    if (/captures\//.test(b.file_name ?? "")) return answer(403, { error: "private_media", message: "captures stay private" });
    const plan = { episode: { path: FOLDER, number: 700 }, record: b.target.kind === "piece" ? "episode.yaml" : "film/x/film.json", address: `miadi-media:${b.sha256}`, open: "https://media.example/700/song", already: stored.has(b.sha256) };
    if (b.dry_run) return answer(200, { ...plan, visitors: false });
    assert.equal(PEOPLE[token]?.api_tier, "write", "the approver signs, never the asker or the connector");
    return answer(201, { ...plan, delivery: `signed.${Buffer.from(JSON.stringify(b)).toString("base64url")}`, expires_at: new Date(Date.now() + 7 * 864e5).toISOString() });
  }
  const said = JSON.parse(Buffer.from(req.headers["x-miadi-delivery"].split(".")[1], "base64url"));
  assert.equal(req.headers.authorization, undefined, "no token of anybody goes with the bytes");
  const parts = [];
  try {
    for await (const c of req) parts.push(c);
  } catch {
    return void (puts.push("broken"));
  }
  const body = Buffer.concat(parts);
  puts.push(body.length);
  if (stored.has(said.sha256)) return answer(200, { already: true, address: `miadi-media:${said.sha256}`, open: "https://media.example/700/song", record: "episode.yaml" });
  if (sha(body) !== said.sha256) return answer(422, { error: "digest_mismatch", message: "This is not the file that was approved." });
  stored.add(said.sha256);
  answer(201, { address: `miadi-media:${said.sha256}`, open: "https://media.example/700/song", record: "episode.yaml", commit: { state: "committed", sha: "abc" }, push: { state: "pushed" } });
};

/** The client's file hosts are played here; Miadi is reached over a real connection. */
async function fakeFetch(url, init) {
  const u = new URL(String(url));
  if (u.hostname === "127.0.0.1") return fetch(url, init);
  const f = files.shift();
  if (!f) return new Response("gone", { status: 403 });
  if (f.at) return fetch(f.at, { signal: init.signal });
  if (f.throws) throw new TypeError(`fetch failed for ${u.href}`);
  return new Response(f.status === 302 ? null : f.body, { status: f.status ?? 200, headers: { "content-type": "audio/mpeg", ...f.headers } });
}

before(async () => {
  miadi = createServer((q, s) => door(q, s).catch((e) => s.writeHead(500).end(JSON.stringify({ error: "test", message: e.message }))));
  await new Promise((r) => miadi.listen(0, "127.0.0.1", r));
  state = mkdtempSync(join(tmpdir(), "miadi-delivery-tool-"));
  const config = { ...configFromEnv({}), publicUrl: "https://mcp.example", host: "127.0.0.1", port: 0, miadiUrl: `http://127.0.0.1:${miadi.address().port}`, miadiPublicUrl: "https://miadi.example", reviewUrl: "http://reviews.test", stateDir: state, inquiryRoot: undefined, inquiryRepo: undefined };
  logs = [];
  app = createConnectorApp(config, { identify: async (t) => (PEOPLE[t] ? { ...PEOPLE[t], token: t } : null), fetchImpl: fakeFetch, draftReviewEnv: {}, tokenAttemptsPerWindow: 1000, deliveryIdleMs: 200, log: (e) => logs.push(e) });
  server = await new Promise((resolve) => {
    const s = app.app.listen(0, "127.0.0.1", () => resolve(s));
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(() => {
  files = [];
  puts = [];
  stored = new Set();
  refuse = null;
});
after(async () => {
  server.closeAllConnections();
  miadi.closeAllConnections();
  await Promise.all([server, miadi].map((s) => new Promise((r) => s.close(r))));
  rmSync(state, { recursive: true, force: true });
});

async function mcp(token, fn) {
  const client = new Client({ name: "delivery-test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }));
  try {
    return await fn(client);
  } finally {
    await client.close();
  }
}
const call = (token, name, args) => mcp(token, async (c) => {
  const r = await c.callTool({ name, arguments: args });
  let data = r.content[0].text;
  try { data = JSON.parse(data); } catch { /* a schema refusal is a sentence */ }
  return { isError: Boolean(r.isError), data };
});
let n = 0;
const ask = (over = {}, token = ASKER) => call(token, "request_media_delivery", { episode: "700", title: "The song", nature: "rendering", name: "song", idempotency_key: `k${++n}`, ...over });
const stated = { sha256: sha(SONG), bytes: SONG.length, mime_type: "audio/mpeg" };
const chatgpt = { file: { download_url: SECRET, file_id: "file-abc", mime_type: "audio/mpeg", file_name: "song.mp3" } };
const live = (id) => current(app.ledger.all()).find((r) => r.id === id);
/** The person's own click, by the approval page. */
async function approve(id, token = ADMIN, decision = "approve") {
  const r = await fetch(`${base}/approve/${encodeURIComponent(id)}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ person_token: token, decision, version: "1", ...(decision === "request_revision" ? { instructions: "Another title." } : {}) }) });
  return { status: r.status, html: await r.text() };
}
const put = async (id, body, token = ASKER) => {
  const r = await fetch(`${base}/deliveries/${encodeURIComponent(id)}`, { method: "PUT", headers: { ...(token ? { authorization: `Bearer ${token}` } : {}) }, body });
  return { status: r.status, body: await r.json().catch(() => null) };
};

test("a file is read over https from the listed hosts alone, never from inside the factory", () => {
  assert.equal(checkedFileUrl(SECRET, DEFAULT_FILE_HOSTS).hostname, "files.oaiusercontent.com");
  for (const bad of [
    "http://files.oaiusercontent.com/x", "https://127.0.0.1/x", "https://127.0.0.1:3335/api", "https://localhost/x", "https://[::1]/x", "https://169.254.169.254/latest", "https://100.122.84.81/x", "https://media.sanctuaireagentique.com/583/x",
    "https://oaiusercontent.com/x", "https://eviloaiusercontent.com/x", "https://files.oaiusercontent.com.evil.example/x", "https://files.oaiusercontent.com:8443/x", "https://files.oaiusercontent.com@127.0.0.1/x", "https://u:p@files.oaiusercontent.com/x", "file:///etc/passwd", "ftp://files.oaiusercontent.com/x", "not an address",
  ]) assert.throws(() => checkedFileUrl(bad, DEFAULT_FILE_HOSTS), (e) => ["file_address_refused", "invalid_file"].includes(e.code), bad);
  assert.equal(hostAllowed("files.example", ["files.example"]), true);
  assert.equal(hostAllowed("a.files.example", ["files.example"]), false);
  assert.deepEqual(configFromEnv({ MIADI_DELIVERY_FILE_HOSTS: " A.example, .b.example " }).deliveryFileHosts, ["a.example", ".b.example"]);
});

test("the sentence the approver reads", () => {
  const b = { title: "The song", bytes: 4_100_000, mime_type: "audio/mpeg", episode: "700", record: "episode.yaml", target: { kind: "piece" }, seconds: 202, file_name: "mia-reply-20261223T142537.mp3" };
  assert.equal(deliveryConsequence(b), 'Approving stores "The song", from the file "mia-reply-20261223T142537.mp3" (4.1 MB, audio/mpeg, 3:22), for episode 700, writes its address in its episode.yaml and pushes the commit. Any person signed in to Miadi who has the address can open it.');
  assert.match(deliveryConsequence({ ...b, visitors: true, target: { kind: "film_version", film: "un-film", version: "v3" }, record: "film/x/film.json" }), /as v3 of the film un-film in film\/x\/film\.json.*names the piece to visitors/);
  assert.match(deliveryConsequence({ ...b, file_name: undefined }), /^Approving stores "The song", from a file whose name was not given \(4\.1 MB/);
  // A name cannot turn the sentence around or break its line.
  const turned = deliveryConsequence({ ...b, title: "A\u202esong", file_name: "x\u202e3pm.ekat\n\u0007.mp3" });
  assert.doesNotMatch(turned, /[\p{C}\p{Zl}\p{Zp}]/u);
  assert.match(turned, /"A song", from the file "x 3pm\.ekat \.mp3"/);
});

test("both tools say which field takes a file", async () => {
  const { tools } = await mcp(ASKER, (c) => c.listTools());
  for (const name of ["request_media_delivery", "deliver_media"]) {
    const tool = tools.find((t) => t.name === name);
    assert.deepEqual(tool._meta["openai/fileParams"], ["file"]);
    assert.deepEqual(tool.inputSchema.properties.file.required.sort(), ["download_url", "file_id"]);
  }
});

test("asking from a machine keeps a description, and nothing reaches Miadi's storage before a person decides", async () => {
  const { data: r } = await ask(stated);
  assert.equal(r.approval_state, "awaiting_approval");
  assert.deepEqual([r.body.episode, r.body.sha256, r.body.bytes, r.body.record, r.body.nature], ["700", stated.sha256, SONG.length, "episode.yaml", "rendering"]);
  assert.match(r.approval_url, /\/approve\/media_delivery_request/);
  assert.equal((await put(r.id, SONG)).body.error, "not_approved");
  assert.equal((await call(ASKER, "deliver_media", { request_id: r.id, ...chatgpt })).data.error, "not_approved");
  assert.deepEqual([puts, stored.size], [[], 0]);
});

test("a person approves, the asker sends the file with PUT, and the episode's address comes back once", async () => {
  const { data: r } = await ask(stated);
  assert.equal((await approve(r.id)).status, 200);
  const waiting = (await call(ASKER, "get_run_result", { record_id: r.id })).data;
  assert.equal(waiting.projection.label, "Approved, waiting for the file");
  assert.equal(waiting.bring_the_file.with_a_file_on_a_machine.url, `https://mcp.example/deliveries/${encodeURIComponent(r.id)}`);
  const bad = Buffer.from(SONG);
  bad[0] ^= 1;
  assert.deepEqual([(await put(r.id, bad)).status, stored.size], [422, 0]);
  assert.equal((await put(r.id, SONG.subarray(1))).body.error, "size_mismatch");
  assert.deepEqual(puts, [SONG.length], "a file of another size is not passed on");
  assert.match((await call(ASKER, "get_run_result", { record_id: r.id })).data.projection.lines.join(" "), /Last try: /);
  const done = await put(r.id, SONG);
  assert.deepEqual([done.status, done.body.open, done.body.push.state], [201, "https://media.example/700/song", "pushed"]);
  const again = await put(r.id, SONG);
  assert.deepEqual([again.status, again.body.already, puts.length], [200, true, 2]);
  const p = projectRequest(live(r.id));
  assert.deepEqual([p.stage, p.label], ["completed", "Approved, in the episode"]);
  assert.match(p.lines.join(" "), /opens at https:\/\/media\.example\/700\/song/);
  assert.equal((await call(ASKER, "get_run_result", { record_id: r.id })).data.bring_the_file, undefined);
  assert.equal(JSON.parse(readFileSync(join(state, "deliveries.json"), "utf8")).requests[r.id], undefined, "the signed delivery is let go");
});

test("only whoever asked brings the file, and a stranger learns nothing", async () => {
  const { data: r } = await ask(stated);
  await approve(r.id);
  const missing = await put("media_delivery_request:none", SONG);
  for (const token of [OTHER, ADMIN]) assert.deepEqual(await put(r.id, SONG, token), missing);
  assert.equal(missing.status, 404);
  assert.equal((await put(r.id, SONG, null)).status, 401);
  assert.equal((await put(r.id, SONG, NOBODY)).status, 401);
  assert.equal((await call(OTHER, "deliver_media", { request_id: r.id, ...chatgpt })).data.error, "not_found");
  assert.deepEqual(puts, []);
});

test("a declined or sent-back request takes no file", async () => {
  for (const decision of ["decline", "request_revision"]) {
    const { data: r } = await ask(stated);
    await approve(r.id, ADMIN, decision);
    assert.notEqual(live(r.id).approval_state, "awaiting_approval", decision);
    assert.equal((await put(r.id, SONG)).body.error, "not_approved", decision);
  }
  const { data: r } = await ask(stated);
  await approve(r.id, ASKER);
  assert.equal(live(r.id).approval_state, "awaiting_approval", "the asker, without the write tier, approves nothing");
  assert.deepEqual(puts, []);
});

test("ChatGPT's file: read once to say what it is, read again at the approval", async () => {
  files = [{ body: SONG }];
  const { data: r } = await ask(chatgpt);
  assert.deepEqual([r.body.sha256, r.body.bytes, r.body.file_name, r.body.file_read.host], [sha(SONG), SONG.length, "song.mp3", "files.oaiusercontent.com"]);
  files = [{ status: 302, headers: { location: "https://sdmntpr.oaiusercontent.com/again?sig=SECRETSIG" } }, { body: SONG }];
  await approve(r.id);
  assert.equal(live(r.id).completion_receipt.outcome, "delivered");
  assert.equal(stored.size, 1);
});

test("an address that ended leaves the approved request waiting, and deliver_media with the file finishes it", async () => {
  const { data: twin } = await ask(stated);
  files = [{ body: SONG }];
  const { data: r } = await ask(chatgpt);
  await approve(r.id); // the address answers 403 now
  assert.deepEqual([live(r.id).state, live(r.id).completion_receipt.outcome], ["in_progress", "awaiting_bytes"]);
  assert.match(live(r.id).completion_receipt.last_try.message, /may have ended/);
  files = [{ body: Buffer.from("another song altogether!!") }];
  assert.equal((await call(ASKER, "deliver_media", { request_id: r.id, ...chatgpt })).data.error, "digest_mismatch");
  files = [{ throws: true }];
  assert.equal((await call(ASKER, "deliver_media", { request_id: r.id, ...chatgpt })).data.error, "file_unavailable");
  files = [{ body: SONG }];
  assert.equal((await call(ASKER, "deliver_media", { request_id: r.id, ...chatgpt })).data.state, "delivered");
  assert.equal((await call(ASKER, "deliver_media", { request_id: r.id })).data.already, true);
  await approve(twin.id);
  assert.equal(live(twin.id).completion_receipt.outcome, "delivered", "the episode already holds these bytes: no file is needed");
});

test("a redirect into the factory, a file too large and a file that stalls are refused, whatever they say", async () => {
  for (const to of ["http://127.0.0.1:3335/api", "https://127.0.0.1/x", "https://evil.example/x"]) {
    files = [{ status: 302, headers: { location: to } }, { body: SONG }];
    assert.equal((await ask(chatgpt)).data.error, "file_address_refused", to);
    assert.equal(files.length, 1, "the second address is never asked");
  }
  files = [{ body: SONG, headers: { "content-length": String(200 * 1024 * 1024) } }];
  assert.equal((await ask(chatgpt)).data.error, "too_large");
  let sent = 0;
  files = [{ body: new ReadableStream({ pull(c) { sent++; c.enqueue(Buffer.alloc(8 * 1024 * 1024)); } }) }];
  assert.equal((await ask(chatgpt)).data.error, "too_large");
  assert.ok(sent < 20, `read ${sent} parts of 8 MiB`);
  const stalled = createServer((_q, s) => void s.writeHead(200, { "content-type": "audio/mpeg" }).write("abc"));
  await new Promise((f) => stalled.listen(0, "127.0.0.1", f));
  files = [{ at: `http://127.0.0.1:${stalled.address().port}/` }];
  const since = Date.now();
  assert.equal((await ask(chatgpt)).data.error, "file_unavailable");
  assert.ok(Date.now() - since < 3000, "let go once it sends nothing");
  stalled.closeAllConnections();
  stalled.close();
  files = [{ status: 302, headers: { location: SECRET } }, { status: 302, headers: { location: SECRET } }, { status: 302, headers: { location: SECRET } }, { status: 302, headers: { location: SECRET } }, { body: SONG }];
  assert.equal((await ask(chatgpt)).data.error, "file_unavailable");
});

test("what Miadi refuses is refused at the question, in Miadi's words, and nothing is asked of anybody", async () => {
  const before_ = app.ledger.all().length;
  files = [{ body: SONG }];
  const r = await ask({ file: { ...chatgpt.file, file_name: "captures/a.m4a" } });
  assert.deepEqual([r.isError, r.data.error, r.data.message], [true, "private_media", "captures stay private"]);
  assert.equal((await ask(stated, OTHER)).data.error, "not_found", "an episode they may not read");
  assert.equal((await ask({ ...stated, film: "un-film" })).data.error, "invalid_input");
  assert.equal((await ask({})).data.error, "invalid_input");
  assert.equal((await ask({ ...stated, nature: "take" })).isError, true);
  stored.add(stated.sha256);
  assert.equal((await ask(stated)).data.state, "already_in_the_episode");
  assert.equal(app.ledger.all().length, before_);
});

test("a title that carries markup is shown as text on the page a person decides on", async () => {
  const { data: r } = await ask({ ...stated, title: '<img src=x onerror=alert(1)>"', file_name: "<script>x</script>.mp3" });
  const page = await (await fetch(`${base}/approve/${encodeURIComponent(r.id)}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ person_token: ADMIN }) })).text();
  assert.match(page, /&lt;img src=x/);
  assert.match(page, /Any person signed in to Miadi who has the address can open it/);
  assert.doesNotMatch(page, /<img src=x|<script>x/);
});

test("a few files are read at once, and the next is asked to wait", async () => {
  let open;
  const gate = new Promise((f) => (open = f));
  const slow = () => ({ body: new ReadableStream({ async pull(c) { await gate; c.enqueue(SONG); c.close(); } }) });
  files = [slow(), slow(), slow()];
  const first = [1, 2, 3].map(() => ask(chatgpt));
  while (files.length) await new Promise((f) => setTimeout(f, 10));
  assert.equal((await ask(chatgpt)).data.error, "busy");
  open();
  for (const { data } of await Promise.all(first)) assert.equal(data.approval_state, "awaiting_approval");
});

test("an approval Miadi refuses is a failed run that says why", async () => {
  const { data: r } = await ask(stated);
  refuse = { status: 409, body: { error: "media_conflict", message: "song already opens another piece of this episode." } };
  await approve(r.id);
  assert.equal(live(r.id).state, "blocked");
  assert.match(projectRequest(live(r.id)).failure, /already opens another piece/);
});

test("a client that goes away or stalls in the middle leaves the request waiting", async () => {
  const { data: r } = await ask(stated);
  await approve(r.id);
  await new Promise((resolve) => {
    const q = httpRequest(`${base}/deliveries/${encodeURIComponent(r.id)}`, { method: "PUT", headers: { authorization: `Bearer ${ASKER}`, "content-length": SONG.length } });
    q.on("error", resolve);
    q.write(SONG.subarray(0, 5));
    setTimeout(() => q.destroy(new Error("gone")), 100);
  });
  for (let i = 0; i < 40 && !puts.length; i++) await new Promise((f) => setTimeout(f, 25));
  assert.deepEqual([puts, stored.size, live(r.id).state], [["broken"], 0, "in_progress"]);
  await new Promise((f) => setTimeout(f, 50));
  assert.equal((await put(r.id, SONG)).status, 201, "and it can still be sent");
});

test("an approval that waited seven days takes nothing", async () => {
  const { data: r } = await ask(stated);
  await approve(r.id);
  const ended = { ...live(r.id), completion_receipt: { ...live(r.id).completion_receipt, expires_at: new Date(Date.now() - 1000).toISOString() } };
  assert.equal(projectRequest(ended).label, "Approved, and the file never came");
  const held = JSON.parse(readFileSync(join(state, "deliveries.json"), "utf8"));
  held.requests[r.id].expires_at = new Date(Date.now() - 1000).toISOString();
  writeFileSync(join(state, "deliveries.json"), JSON.stringify(held));
  assert.deepEqual([(await put(r.id, SONG)).status, puts], [410, []]);
});

test("no address a client gave is in the ledger, the state, the journal or an answer", async () => {
  files = [{ body: SONG }];
  const { data: r } = await ask(chatgpt);
  await approve(r.id);
  files = [{ throws: true }];
  const answers = JSON.stringify([r, (await call(ASKER, "deliver_media", { request_id: r.id, ...chatgpt })).data, (await call(ASKER, "get_run_result", { record_id: r.id })).data, (await approve(r.id)).html, logs]);
  const kept = readdirSync(state).map((f) => { try { return readFileSync(join(state, f), "utf8"); } catch { return ""; } }).join("\n");
  assert.ok(kept.includes(r.id));
  for (const secret of ["SECRETSIG", "file-abc?", SECRET]) {
    assert.equal(answers.includes(secret), false, `answers hold ${secret}`);
    assert.equal(kept.includes(secret), false, `the state holds ${secret}`);
  }
  assert.equal(kept.includes(ASKER), false);
});
