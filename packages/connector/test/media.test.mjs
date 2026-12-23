import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import { createConnectorApp } from "../dist/index.js";
import { configFromEnv } from "../dist/config.js";
import { filmOf, mediaDigest, openAddress, piecesOf } from "../dist/media.js";

// The films and media of an episode, read through Miadi as the signed-in person (jgwill/Miadi#1218, jgwill/Miadi#1390).

const DOOR = "https://media.example";
const V4 = "f".repeat(64);
const SONG = "a".repeat(64);
const SONG2 = "b".repeat(64);
const TAKE = "c".repeat(64);
const FOLDER = "2026-11-28-episode-583-sessions-take-their-place";
const RECORD = "film/261214-une-session/film.json";
const film = (over = {}) => ({
  schema: "miadi.film.v1",
  name: "une-session-prend-sa-place",
  short: "une-session",
  title: "Une session prend sa place",
  in_force: { version: "v4" },
  versions: [
    { version: "v3", state: "rendered", at: "2026-12-15T05:59:20-05:00", render: "exports/v3.mp4", seconds: 202 },
    { version: "v4", state: "checked", at: "2026-12-15T08:33:56-05:00", render: "exports/v4.mp4", seconds: 202, media: `miadi-media:${V4}` },
  ],
  ...over,
});
const at = { door: DOOR, episode: 583 };

test("an address is made in one place: the short one when the door opens it, else the digest", () => {
  assert.equal(openAddress({ door: `${DOOR}/`, digest: V4, episode: 583, name: "une-session", version: "v4" }), `${DOOR}/583/une-session/v4`);
  assert.equal(openAddress({ door: DOOR, digest: V4, episode: 583, name: "une-session" }), `${DOOR}/583/une-session`);
  assert.equal(openAddress({ door: DOOR, digest: V4, episode: 583, name: "Une Session" }), `${DOOR}/o/${V4}`, "a name the door does not open");
  assert.equal(openAddress({ door: DOOR, digest: V4, episode: 583, name: "une-session", version: "final" }), `${DOOR}/o/${V4}`);
  assert.equal(openAddress({ door: DOOR, digest: V4, episode: null, name: "une-session" }), `${DOOR}/o/${V4}`);
  assert.equal(mediaDigest(`miadi-media://${V4}`), V4);
  for (const no of [`miadi-media:${V4.slice(1)}`, `https://bucket.example/${V4}`, null, 7]) assert.equal(mediaDigest(no), null);
});

test("a film: the version in force first, a version that is not stored has no address", () => {
  const f = filmOf(JSON.stringify(film()), "miadi-chronicle://583/x", at);
  assert.equal(f.in_force, "v4");
  assert.equal(f.open, `${DOOR}/583/une-session-prend-sa-place`);
  assert.deepEqual(f.versions.map((v) => [v.version, v.in_force, v.stored, v.open]), [
    ["v4", true, true, `${DOOR}/583/une-session-prend-sa-place/v4`],
    ["v3", false, false, undefined],
  ]);
  const later = filmOf(JSON.stringify(film({ in_force: { version: "v3" } })), "r", at);
  assert.equal("open" in later, false, "the film has no address while the version in force is not stored");
  assert.throws(() => filmOf(JSON.stringify(film({ schema: "miadi.film.v9" })), "r", at), /miadi\.film\.v1/);
  assert.throws(() => filmOf("{", "r", at));
});

test("the pieces under media: one per entry, never a take, never a film's version twice, a short address only for the entry the door opens", () => {
  const films = [filmOf(JSON.stringify(film()), "r", at)];
  const yaml = [
    "episode: 583",
    "media:",
    `  - {address: "miadi-media:${V4}", title: "The film again", mime: video/mp4}`,
    `  - {address: "miadi-media:${SONG}", name: song, title: "Song, first", mime: audio/mpeg, bytes: 12, stage: distributed}`,
    `  - {address: "miadi-media:${SONG2}", name: song, title: "Song, second", mime: audio/mpeg}`,
    `  - {address: "miadi-media:${TAKE}", title: "A take", mime: audio/mp4, nature: take}`,
    `  - {address: "miadi-media:${SONG}", name: une-session, title: "Named as the film"}`,
    "  - not an entry",
    "  - {title: no address}",
  ].join("\n");
  const pieces = piecesOf(yaml, { ...at, films });
  assert.deepEqual(pieces.map((p) => [p.title, p.open]), [
    ["Song, first", `${DOOR}/o/${SONG}`],
    ["Song, second", `${DOOR}/583/song`],
    ["Named as the film", `${DOOR}/o/${SONG}`],
  ]);
  assert.deepEqual(piecesOf("episode: 583\n", at), []);
  assert.throws(() => piecesOf("media: [", at));
});

test("the door's address comes from MIADI_MEDIA_DOOR_URL", () => {
  assert.equal(configFromEnv({}).mediaDoorUrl, "https://media.sanctuaireagentique.com");
  assert.equal(configFromEnv({ MIADI_MEDIA_DOOR_URL: `${DOOR}/` }).mediaDoorUrl, DOOR);
});

// ── the tool, as people meet it ─────────────────────────────────────────────

const READER = "person-token-reader-0123456789abcdef";
const OUTSIDE = "person-token-outside-0123456789abcde";
const NOTIER = "person-token-notier-0123456789abcdef";
const PEOPLE = {
  [READER]: { id: "person:reader", name: "Reader", role: "participant", api_tier: "read", permissions: [] },
  // Reads the API, and Miadi does not let them open this episode.
  [OUTSIDE]: { id: "person:outside", name: "Outside", role: "participant", api_tier: "read", permissions: [] },
  [NOTIER]: { id: "person:guest", name: "Guest", role: "guest", api_tier: null, permissions: [] },
};
const FILES = {
  [RECORD]: JSON.stringify(film()),
  "episode.yaml": `episode: 583\nmedia:\n  - {address: "miadi-media:${SONG}", title: "The song", mime: audio/mpeg}\n`,
  "film/notes/film.json": "not json",
};
const LISTED = [RECORD, "film/notes/film.json", "script.md", "captures/walk.m4a", "ceremonies/note.md", "film/261214-une-session/film.md"];
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const asked = [];
async function fakeFetch(url, init) {
  const u = new URL(String(url));
  assert.equal(u.host, "miadi.test", "nothing but Miadi is asked: not the media door, not a storage provider");
  const token = new Headers(init?.headers).get("authorization")?.slice("Bearer ".length);
  if (u.pathname === "/api/identity/me") return json(200, { person: { id: PEOPLE[token]?.id }, permissions: [] });
  const m = /^\/api\/chronicle\/episodes\/([^/]+)\/files(?:\/(.+))?$/.exec(u.pathname);
  if (!m) return json(404, { error: "not_found" });
  asked.push({ token, path: u.pathname });
  if (![FOLDER, "583"].includes(decodeURIComponent(m[1])) || token !== READER) return json(404, { error: "episode_not_found", message: `No episode answers to ${m[1]}` });
  if (!m[2]) return json(200, { episode: { path: FOLDER, number: 583, title: "Sessions take their place" }, files: LISTED.map((relativePath) => ({ relativePath, kind: "text", size: 1, previewable: true })) });
  const file = m[2].split("/").map(decodeURIComponent).join("/");
  const content = FILES[file];
  if (content === undefined) return json(404, { error: "ENOENT", message: `Episode file not found: ${file}` });
  const bytes = Buffer.byteLength(content);
  return json(200, { episode: FOLDER, file, content, size: bytes, revision: { sha256: createHash("sha256").update(content).digest("hex"), bytes } });
}

let server, base, state;
before(async () => {
  state = mkdtempSync(join(tmpdir(), "miadi-media-tool-"));
  const config = { publicUrl: "http://127.0.0.1:0", host: "127.0.0.1", port: 0, miadiUrl: "http://miadi.test", miadiPublicUrl: "https://miadi.example", mediaDoorUrl: DOOR, reviewUrl: "http://reviews.test", stateDir: state };
  const { app } = createConnectorApp(config, { identify: async (t) => (PEOPLE[t] ? { ...PEOPLE[t], token: t } : null), fetchImpl: fakeFetch, draftReviewEnv: {}, tokenAttemptsPerWindow: 1000, log: () => {} });
  server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((r) => server.close(r));
  rmSync(state, { recursive: true, force: true });
});

async function call(token, args) {
  const client = new Client({ name: "media-test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }));
  try {
    const r = await client.callTool({ name: "list_episode_media", arguments: args });
    return { isError: Boolean(r.isError), text: r.content[0].text, data: JSON.parse(r.content[0].text) };
  } finally {
    await client.close();
  }
}

test("list_episode_media lists the films with their versions and the pieces, as the person, and names what it could not read", async () => {
  for (const episode of ["miadi-chronicle://583", "583", FOLDER]) {
    asked.length = 0;
    const { data, text, isError } = await call(READER, { episode });
    assert.equal(isError, false, text);
    assert.equal(data.episode.ref, "miadi-chronicle://583");
    assert.equal(data.films.length, 1);
    assert.equal(data.films[0].record, `miadi-chronicle://583/${RECORD}`);
    assert.equal(data.films[0].in_force, "v4");
    assert.deepEqual(data.films[0].versions.map((v) => [v.version, v.stored]), [["v4", true], ["v3", false]]);
    assert.deepEqual(data.media.map((p) => p.open), [`${DOOR}/o/${SONG}`]);
    assert.deepEqual(data.unread.map((u) => u.file), ["film/notes/film.json"]);
    assert.ok(asked.every((a) => a.token === READER), "every read is made with the person's own token");
    assert.ok(!/captures|ceremonies|walk\.m4a/.test(text), "a capture or a ceremony file is not named");
    assert.ok(asked.every((a) => !/captures|ceremonies/.test(a.path)), "nor asked for");
  }
});

test("a person who may not read the episode is refused, and learns nothing of what it holds", async () => {
  const r = await call(OUTSIDE, { episode: "583" });
  assert.equal(r.isError, true);
  assert.ok(!r.text.includes(V4) && !r.text.includes("une-session"), r.text);
  assert.match(r.text, /not_found|episode_not_found/);
  asked.length = 0;
  const guest = await call(NOTIER, { episode: "583" });
  assert.equal(guest.isError, true);
  assert.equal(guest.data.error, "forbidden");
  assert.equal(asked.length, 0, "a person with no read tier is refused before Miadi is asked");
  assert.equal((await call(READER, { episode: "583/../../people" })).data.error, "invalid_path");
});
