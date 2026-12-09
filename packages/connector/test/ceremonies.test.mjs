// The connector reads and writes a ceremony's turns, replies and diary through Miadi's own doors (jgwill/Miadi#1232).
// A synthetic episode with four circles and four ceremonies, read and written by a member, a member without
// create_beats, an agent with its own seat, a person seated nowhere and a caller with no token. The fake Miadi
// below keeps the native doors' rules (app/api/ceremony/[id], …/turns, …/turns/[beatId]/respond, …/diary,
// app/api/circles/[id], app/api/chronicle/episodes/[ref]/wheel). No live circle or ceremony is touched.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createConnectorApp } from "../dist/index.js";
import { ceremonyIdOf, circleIdOf, itemsOf, namesEpisode } from "../dist/ceremonies.js";

const MEMBER = "person-token-member-0123456789abcdef";
const LISTENER = "person-token-listener-0123456789abcd";
const AGENT = "person-token-agent-iggy-0123456789ab";
const OUTSIDER = "person-token-outsider-0123456789abc";
const PEOPLE = {
  [MEMBER]: { id: "person:mira", name: "Mira", role: "participant", api_tier: "read", permissions: ["create_beats"] },
  [LISTENER]: { id: "person:lena", name: "Lena", role: "participant", api_tier: "read", permissions: [] },
  [AGENT]: { id: "person:iggy", name: "Iggy", role: "integration_ai", api_tier: "read", permissions: ["create_beats"], being: "agent", serves: [{ person_id: "person:mira", reach: null }] },
  [OUTSIDER]: { id: "person:otto", name: "Otto", role: "participant", api_tier: "read", permissions: ["create_beats"] },
};
const NAMES = { "person:mira": "Mira", "person:lena": "Lena", "person:iggy": "Iggy", "person:otto": "Otto", "person:hana": "Hana" };
const EP = "2026-12-08-episode-999-synthetic-ceremony-fixture";
const EP_EMPTY = "2026-12-08-episode-998-synthetic-private-only";
const A1 = "a1a1a1a1-0000-4000-8000-000000000001";
const A2 = "a2a2a2a2-0000-4000-8000-000000000002";
const B1 = "b1b1b1b1-0000-4000-8000-000000000003";
const D1 = "d1d1d1d1-0000-4000-8000-000000000004";

// ── the fake wheel ─────────────────────────────────────────────────────
let clock = Date.parse("2026-12-08T20:00:00.000Z");
const tick = () => new Date((clock += 1000)).toISOString();
const wheel = {
  circles: {
    "circle:999:root": { id: "circle:999:root", name: "Episode 999 Root Circle", intention: "the episode's people", facilitator_id: "person:hana", active: true, is_public: false, episode_path: EP, episode_role: "main", members: { "person:hana": "facilitator", "person:mira": "member", "person:lena": "member", "person:iggy": "member" } },
    "circle:999:craft": { id: "circle:999:craft", name: "Craft", intention: "making", facilitator_id: "person:mira", active: true, is_public: false, episode_path: EP, members: { "person:mira": "facilitator" } },
    "circle:999:open": { id: "circle:999:open", name: "Open door", intention: "anyone", facilitator_id: "person:hana", active: true, is_public: true, episode_path: EP, members: { "person:hana": "facilitator" } },
    "circle:999:hidden": { id: "circle:999:hidden", name: "Hidden", intention: "private", facilitator_id: "person:hana", active: true, is_public: false, episode_path: EP, members: { "person:hana": "facilitator" } },
    "circle:998:private": { id: "circle:998:private", name: "Private", intention: "private", facilitator_id: "person:hana", active: true, is_public: false, episode_path: EP_EMPTY, members: { "person:hana": "facilitator" } },
  },
  ceremonies: [
    { id: A1, type: "talking_circle", direction: "east", intentions: ["the first exchange"], circle_id: "circle:999:root", participants: ["person:hana", "person:mira", "person:lena", "person:iggy"], episode_path: EP, timestamp: "2026-12-01T10:00:00.000Z" },
    { id: A2, type: "talking_circle", direction: "south", intentions: ["an exchange that closed"], circle_id: "circle:999:root", participants: ["person:hana", "person:mira", "person:lena", "person:iggy"], episode_path: EP, timestamp: "2026-12-02T10:00:00.000Z" },
    { id: "a2-closing", type: "closing", closes: A2, circle_id: "circle:999:root", participants: [], timestamp: "2026-12-03T10:00:00.000Z" },
    { id: B1, type: "talking_circle", direction: "west", intentions: ["craft"], circle_id: "circle:999:craft", participants: ["person:mira"], episode_path: EP, timestamp: "2026-12-04T10:00:00.000Z" },
    { id: D1, type: "talking_circle", direction: "north", intentions: ["hidden"], circle_id: "circle:999:hidden", participants: ["person:hana"], episode_path: EP, timestamp: "2026-12-05T10:00:00.000Z" },
  ],
  beats: [
    { id: "beat-1", ceremonies: [A1], speaker: "person:hana", title: "Hana speaks", prose: "Welcome to the first exchange.", timestamp: "2026-12-01T10:05:00.000Z", witnesses: ["person:mira"], origin: { producer: "miadi:talking-circle", source_ref: A1, method: "spoken in the circle" } },
    { id: "beat-2", ceremonies: [A1], speaker: "person:mira", title: "Mira speaks", prose: "I bring the question.", timestamp: "2026-12-01T10:06:00.000Z", origin: { producer: "miadi:talking-circle", source_ref: A1, method: "spoken in the circle" } },
    { id: "beat-3", ceremonies: [A1], speaker: "person:hana", title: "Hana replies", prose: "Hana replies to Mira: noted.", response: { turn_id: "beat-2", stance: "reply", note: "noted" }, timestamp: "2026-12-01T10:07:00.000Z" },
    { id: "beat-d", ceremonies: [D1], speaker: "person:hana", title: "Hana speaks", prose: "Nobody else reads this.", timestamp: "2026-12-05T10:01:00.000Z" },
  ],
  diary: [{ id: "diary-1", ceremony_id: A1, participant: "person:hana", phase: "nindokendaan", entryType: "intention", content: "We hold this for the episode.", timestamp: "2026-12-01T10:04:00.000Z", metadata: { participant_name: "Hana" } }],
};
const nativeCalls = [];
let dropNextAnswer = false;
let refuseNextWrite = null;

const personOfAuth = (init) => PEOPLE[String(init.headers?.authorization ?? "").replace(/^Bearer /, "")];
const seatOf = (circleId, pid) => wheel.circles[circleId]?.members[pid] ?? null;
const closedIds = () => new Set(wheel.ceremonies.map((c) => c.closes).filter(Boolean));
const canRead = (me, c) => c.participants.includes(me.id) || (c.circle_id && (seatOf(c.circle_id, me.id) || wheel.circles[c.circle_id]?.facilitator_id === me.id));
const ceremonyView = (me, c) => {
  const seated = Boolean(seatOf(c.circle_id, me.id)) || c.participants.includes(me.id);
  const speaks = me.permissions.includes("create_beats");
  const beats = wheel.beats.filter((b) => b.ceremonies.includes(c.id));
  const turns = beats.filter((b) => !b.response).map((t) => ({ ...t, speaker_name: NAMES[t.speaker], witness_names: (t.witnesses ?? []).map((w) => NAMES[w]), responses: beats.filter((r) => r.response?.turn_id === t.id).map((r) => ({ id: r.id, turn_id: r.response.turn_id, stance: r.response.stance, note: r.response.note, speaker: r.speaker, timestamp: r.timestamp, speaker_name: NAMES[r.speaker] })), reactions: [] }));
  const circle = wheel.circles[c.circle_id];
  return {
    ceremony: c,
    episode: c.episode_path ? { episode_path: c.episode_path, episode_number: Number(/-episode-(\d+)-/.exec(c.episode_path)[1]) } : null,
    siblings: wheel.ceremonies.filter((s) => s.circle_id === c.circle_id && !s.closes && canRead(me, s)).map((s) => ({ id: s.id, timestamp: s.timestamp, intention: s.intentions[0], closed: closedIds().has(s.id) })),
    circle: { id: circle.id, name: circle.name, members: Object.entries(circle.members).map(([person_id, role]) => ({ person_id, role, name: NAMES[person_id] })) },
    turns,
    diary: wheel.diary.filter((d) => d.ceremony_id === c.id),
    closed: closedIds().has(c.id),
    closing: wheel.ceremonies.find((x) => x.closes === c.id) ?? null,
    names: NAMES,
    beings: Object.fromEntries(Object.keys(NAMES).map((k) => [k, k === "person:iggy" ? "agent" : "human"])),
    me: { id: me.id, name: me.name, role: me.role, member: seated, facilitator: seatOf(c.circle_id, me.id) === "facilitator" },
    can: { speak: seated && speaks, witness: seated, respond: seated && speaks, diary: seated && speaks, close: false, ask: false },
  };
};

async function fakeFetch(url, init = {}) {
  const u = new URL(String(url));
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  if (u.host !== "miadi.test") return json(404, { error: "not here" });
  const method = init.method ?? "GET";
  nativeCalls.push({ method, path: u.pathname });
  const me = personOfAuth(init);
  if (!me) return json(401, { error: "Sign in" });
  if (u.pathname === "/api/identity/me") return json(200, { person: { id: me.id }, permissions: me.permissions });

  const wheelRoute = /^\/api\/chronicle\/episodes\/([^/]+)\/wheel$/.exec(u.pathname);
  if (wheelRoute) {
    const ref = decodeURIComponent(wheelRoute[1]);
    const path = ref === "999" || ref === EP ? EP : ref === "998" || ref === EP_EMPTY ? EP_EMPTY : null;
    if (!path) return json(404, { error: "episode_not_found" });
    const held = wheel.ceremonies.filter((c) => c.episode_path === path && !c.closes && canRead(me, c));
    const named = new Map();
    for (const c of held) {
      const k = named.get(c.circle_id) ?? { ceremonies: 0, open: 0 };
      k.ceremonies++;
      if (!closedIds().has(c.id)) k.open++;
      named.set(c.circle_id, k);
    }
    const circles = Object.values(wheel.circles)
      .filter((c) => named.has(c.id) || (c.episode_path === path && (seatOf(c.id, me.id) || (c.is_public && c.active))))
      .map((c) => ({ id: c.id, name: c.name, active: c.active, member: Boolean(seatOf(c.id, me.id)), opened_for: c.episode_path === path, main: c.episode_role === "main", gone: false, ceremonies: named.get(c.id)?.ceremonies ?? 0, open: named.get(c.id)?.open ?? 0 }));
    const hosts = Object.values(wheel.circles).filter((c) => seatOf(c.id, me.id) === "facilitator").map((c) => ({ id: c.id, name: c.name }));
    return json(200, { episode: { path, number: Number(/-episode-(\d+)-/.exec(path)[1]), title: "Synthetic" }, registered: true, reader: { id: me.id, name: me.name, role: me.role }, ceremonies: held, circles, hosts, can: { register: false, create_circle: me.permissions.includes("create_circles"), freestanding: false }, main: {}, truncated: false });
  }
  const circleRoute = /^\/api\/circles\/([^/]+)$/.exec(u.pathname);
  if (circleRoute && method === "GET") {
    const c = wheel.circles[decodeURIComponent(circleRoute[1])];
    if (!c) return json(404, { error: "No circle" });
    const mine = seatOf(c.id, me.id);
    // As the native door: it answers any signed-in person, members included.
    return json(200, {
      circle: { ...c, members: undefined, facilitator_name: NAMES[c.facilitator_id] },
      members: Object.entries(c.members).map(([person_id, role]) => ({ person_id, role, person: { id: person_id, name: NAMES[person_id] } })),
      me: mine ? { role: mine } : null,
      can: { open_ceremony: mine === "facilitator", invite: mine === "facilitator", manage: mine === "facilitator", leave: false, delete: false },
      ceremonies: wheel.ceremonies.filter((x) => x.circle_id === c.id && (x.closes ? true : canRead(me, x))),
      context: { episodes: {} },
    });
  }
  const ceremonyRoute = /^\/api\/ceremony\/([^/]+)(\/.*)?$/.exec(u.pathname);
  if (ceremonyRoute) {
    const asked = decodeURIComponent(ceremonyRoute[1]);
    // A start of a UUID names the one ceremony it starts, as the native door reads it.
    const c = wheel.ceremonies.find((x) => x.id === asked) ?? (asked.length >= 8 ? wheel.ceremonies.filter((x) => !x.closes && x.id.startsWith(asked)) : []).at(0);
    if (!c || c.closes) return json(404, { error: `No ceremony ${asked}` });
    const rest = ceremonyRoute[2] ?? "";
    if (method === "GET" && rest === "") return canRead(me, c) ? json(200, ceremonyView(me, c)) : json(403, { error: "Forbidden" });
    if (method !== "POST") return json(405, { error: "method" });
    const body = JSON.parse(init.body);
    if (refuseNextWrite) {
      const r = refuseNextWrite;
      refuseNextWrite = null;
      return json(r.status, { error: r.error });
    }
    if (!me.permissions.includes("create_beats")) return json(403, { error: `Your role (${me.role}) does not carry create_beats` });
    const seated = Boolean(seatOf(c.circle_id, me.id)) || c.participants.includes(me.id);
    const answer = (status, value) => {
      if (dropNextAnswer) {
        dropNextAnswer = false;
        throw new TypeError("fetch failed: socket hang up");
      }
      return json(status, value);
    };
    if (rest === "/turns") {
      if (closedIds().has(c.id)) return json(409, { error: "The ceremony is closed" });
      if (!seated) return json(403, { error: "Only those seated in the circle may speak" });
      const beat = { id: `beat-${wheel.beats.length + 1}`, ceremonies: [c.id], speaker: me.id, title: body.title ?? `${me.name} speaks`, prose: body.said, timestamp: tick(), origin: { producer: "miadi:talking-circle", source_ref: c.id, method: "spoken in the circle" } };
      wheel.beats.push(beat);
      return answer(201, { turn: { ...beat, speaker_name: me.name }, handoff: null });
    }
    const respond = /^\/turns\/([^/]+)\/respond$/.exec(rest);
    if (respond) {
      if (closedIds().has(c.id)) return json(409, { error: "The ceremony is closed" });
      if (!seated) return json(403, { error: "Only those seated in the circle may answer a turn" });
      const turn = wheel.beats.find((b) => b.id === decodeURIComponent(respond[1]) && b.ceremonies.includes(c.id));
      if (!turn) return json(404, { error: "No turn" });
      if (turn.response) return json(409, { error: "That is an answer. Answer the turn it answers" });
      const beat = { id: `beat-${wheel.beats.length + 1}`, ceremonies: [c.id], speaker: me.id, title: `${me.name} replies`, prose: body.note, response: { turn_id: turn.id, stance: body.stance, note: body.note }, timestamp: tick() };
      wheel.beats.push(beat);
      return answer(201, { response: { id: beat.id, turn_id: turn.id, stance: body.stance, note: body.note, speaker: me.id, timestamp: beat.timestamp, speaker_name: me.name } });
    }
    if (rest === "/diary") {
      if (!canRead(me, c)) return json(403, { error: "Forbidden" });
      const entry = { id: `diary-${wheel.diary.length + 1}`, ceremony_id: c.id, participant: me.id, agent: "miadi", phase: body.phase, entryType: body.entryType, content: body.content, timestamp: tick(), metadata: { participant_name: me.name, ...(Array.isArray(body.tags) ? { tags: body.tags } : {}) } };
      wheel.diary.push(entry);
      return answer(201, { entry });
    }
  }
  return json(404, { error: `fake miadi: no route ${method} ${u.pathname}` });
}

let server;
let base;
let state;
before(async () => {
  state = mkdtempSync(join(tmpdir(), "miadi-connector-ceremonies-"));
  const config = { publicUrl: "http://127.0.0.1:0", host: "127.0.0.1", port: 0, miadiUrl: "http://miadi.test", miadiPublicUrl: "https://miadi.example", reviewUrl: "http://reviews.test", reviewToken: "review-token", stateDir: state };
  const deps = () => ({ identify: async (token) => (PEOPLE[token] ? { ...PEOPLE[token], token } : null), draftReviewEnv: {}, fetchImpl: fakeFetch, factoryDir: mkdtempSync(join(tmpdir(), "miadi-connector-ceremonies-factory-")), tokenAttemptsPerWindow: 1000 });
  server = await new Promise((resolve) => {
    const probe = createConnectorApp({ ...config }, deps()).app.listen(0, "127.0.0.1", function () {
      resolve(this);
    });
  });
  const port = server.address().port;
  await new Promise((r) => server.close(r));
  config.publicUrl = `http://127.0.0.1:${port}`;
  config.port = port;
  const { app } = createConnectorApp(config, deps());
  server = await new Promise((resolve) => {
    const s = app.listen(port, "127.0.0.1", () => resolve(s));
  });
  base = config.publicUrl;
});
after(() => new Promise((r) => server.close(r)));

let rpcId = 0;
async function rpc(token, method, params = {}) {
  const res = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }),
  });
  return { status: res.status, body: res.status === 200 ? await res.json() : await res.text() };
}
async function call(token, name, args = {}) {
  const r = await rpc(token, "tools/call", { name, arguments: args });
  assert.equal(r.status, 200, `tools/call ${name}: ${r.status} ${typeof r.body === "string" ? r.body : ""}`);
  return { isError: Boolean(r.body.result.isError), data: JSON.parse(r.body.result.content[0].text) };
}
const ok = async (token, name, args) => {
  const r = await call(token, name, args);
  assert.equal(r.isError, false, `${name}: ${JSON.stringify(r.data)}`);
  return r.data;
};
const refused = async (token, name, args, code) => {
  const r = await call(token, name, args);
  assert.equal(r.isError, true, `${name} should be refused: ${JSON.stringify(r.data)}`);
  if (code) assert.equal(r.data.error, code, JSON.stringify(r.data));
  return r.data;
};
const writes = () => nativeCalls.filter((c) => c.method !== "GET");
const ledgerLines = () => (existsSync(join(state, "ledger.jsonl")) ? readFileSync(join(state, "ledger.jsonl"), "utf8").split("\n").filter(Boolean).length : 0);

// An OAuth client named ChatGPT, signed in with contributions allowed or not.
async function oauth(token, { contribute = true } = {}) {
  const redirect = "https://chatgpt.com/connector_platform_oauth_redirect";
  const client = await (await fetch(`${base}/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: "ChatGPT", redirect_uris: [redirect], token_endpoint_auth_method: "none" }) })).json();
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const auth = new URL(`${base}/authorize`);
  auth.search = new URLSearchParams({ response_type: "code", client_id: client.client_id, redirect_uri: redirect, code_challenge: challenge, code_challenge_method: "S256", state: "s", scope: contribute ? "miadi:read miadi:contribute" : "miadi:read" }).toString();
  const html = await (await fetch(auth, { redirect: "manual" })).text();
  const requestId = html.match(/name="request_id" value="([^"]+)"/)[1];
  const form = new URLSearchParams({ request_id: requestId, person_token: token, decision: "allow", ...(contribute ? { contribute: "on" } : {}) });
  const confirm = await fetch(`${base}/authorize/confirm`, { method: "POST", body: form, redirect: "manual" });
  const code = new URL(confirm.headers.get("location")).searchParams.get("code");
  const tok = await (await fetch(`${base}/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", code, code_verifier: verifier, client_id: client.client_id, redirect_uri: redirect }) })).json();
  return tok.access_token;
}

test("addresses: a ceremony and a circle by id or address, an episode by number or folder", () => {
  assert.equal(ceremonyIdOf(`miadi-ceremony://${A1}`), A1);
  assert.equal(ceremonyIdOf(`miadi-ceremony:${A1}`), A1);
  assert.equal(ceremonyIdOf("../../api/circles"), null);
  assert.equal(circleIdOf("miadi-circle://circle:999:root"), "circle:999:root");
  assert.equal(circleIdOf("circle:999:root"), "circle:999:root");
  const ep = { episode_path: EP, episode_number: 999 };
  for (const w of ["miadi-chronicle://999", "999", "ep999", "miadi-chronicle://0999", `chronicle:${EP}`, EP]) assert.equal(namesEpisode(w, ep), true, w);
  for (const w of ["miadi-chronicle://998", "99", EP_EMPTY]) assert.equal(namesEpisode(w, ep), false, w);
});

test("a caller with no token is refused by the connector before any tool runs", async () => {
  const before = nativeCalls.length;
  for (const name of ["list_episode_circles", "read_ceremony", "contribute_to_ceremony"]) {
    const r = await rpc(null, "tools/call", { name, arguments: { episode: "999", ceremony_id: A1 } });
    assert.equal(r.status, 401, name);
  }
  assert.equal(nativeCalls.length, before, "Miadi is not asked on a signed-out call");
});

test("tools/list offers the five ceremony tools", async () => {
  const listed = (await rpc(MEMBER, "tools/list")).body.result.tools.map((t) => t.name);
  for (const n of ["list_episode_circles", "list_circle_ceremonies", "get_ceremony", "read_ceremony", "contribute_to_ceremony"]) assert.ok(listed.includes(n), n);
  const caps = await ok(MEMBER, "get_capabilities");
  assert.match(caps.tools.contribute_to_ceremony, /^live, contribute/);
});

test("an episode's circles: the Root Circle first, then the circles this reader may see; a private circle nobody shows them is not named", async () => {
  const mira = await ok(MEMBER, "list_episode_circles", { episode: "miadi-chronicle://999" });
  assert.equal(mira.state, "listed");
  assert.equal(mira.episode.ref, "miadi-chronicle://999");
  assert.deepEqual(mira.circles.map((c) => c.id), ["circle:999:root", "circle:999:craft", "circle:999:open"]);
  const root = mira.circles[0];
  assert.equal(root.root, true);
  assert.equal(root.seated, true);
  assert.equal(root.address, "miadi-circle://circle:999:root");
  assert.equal(root.ceremonies_you_read, 2);
  assert.equal(root.open_ceremonies_you_read, 1);
  assert.equal(root.may.hold_ceremony, false);
  assert.equal(mira.circles[1].may.hold_ceremony, true, "Mira facilitates Craft");
  assert.ok(!mira.circles.some((c) => c.id === "circle:999:hidden"));

  const otto = await ok(OUTSIDER, "list_episode_circles", { episode: EP });
  assert.deepEqual(otto.circles.map((c) => c.id), ["circle:999:open"], "only the public circle");
  assert.equal(otto.circles[0].seated, false);

  // Empty is an answer, not a refusal; an episode nobody answers to is a refusal.
  const empty = await ok(OUTSIDER, "list_episode_circles", { episode: "998" });
  assert.equal(empty.state, "empty");
  assert.deepEqual(empty.circles, []);
  await refused(MEMBER, "list_episode_circles", { episode: "997" }, "not_found");

  // Paged.
  const p1 = await ok(MEMBER, "list_episode_circles", { episode: "999", limit: 2 });
  assert.equal(p1.circles.length, 2);
  const p2 = await ok(MEMBER, "list_episode_circles", { episode: "999", limit: 2, cursor: p1.next_cursor });
  assert.deepEqual(p2.circles.map((c) => c.id), ["circle:999:open"]);
  assert.equal(p2.next_cursor, null);
  await refused(MEMBER, "list_episode_circles", { episode: "998", cursor: p1.next_cursor }, "invalid_cursor");
});

test("a circle's ceremonies: newest first with the closed one marked; a private circle is refused to who does not sit in it", async () => {
  const root = await ok(MEMBER, "list_circle_ceremonies", { circle_id: "miadi-circle://circle:999:root" });
  assert.equal(root.state, "listed");
  assert.deepEqual(root.ceremonies.map((c) => [c.id, c.closed]), [[A2, true], [A1, false]]);
  assert.equal(root.ceremonies[1].address, `miadi-ceremony://${A1}`);
  assert.equal(root.ceremonies[1].intention, "the first exchange");
  assert.deepEqual(root.ceremonies[1].episode, { folder: EP, number: 999 });
  assert.equal(root.ceremonies[1].room, `https://miadi.example/ceremony/${A1}`);
  assert.equal(root.circle.root, true);
  assert.equal(root.you.seat, "member");
  assert.ok(root.members.some((m) => m.person_id === "person:iggy"));
  const open = await ok(MEMBER, "list_circle_ceremonies", { circle_id: "circle:999:root", state: "open" });
  assert.deepEqual(open.ceremonies.map((c) => c.id), [A1]);
  const page = await ok(MEMBER, "list_circle_ceremonies", { circle_id: "circle:999:root", limit: 1 });
  assert.deepEqual(page.ceremonies.map((c) => c.id), [A2]);
  assert.deepEqual((await ok(MEMBER, "list_circle_ceremonies", { circle_id: "circle:999:root", limit: 1, cursor: page.next_cursor })).ceremonies.map((c) => c.id), [A1]);

  const forbidden = await refused(OUTSIDER, "list_circle_ceremonies", { circle_id: "circle:999:root" }, "forbidden");
  assert.equal(JSON.stringify(forbidden).includes("Mira"), false, "nothing of the circle is shown");
  // A public circle is shown; its ceremonies are not read by a visitor: empty, not forbidden.
  const pub = await ok(OUTSIDER, "list_circle_ceremonies", { circle_id: "circle:999:open" });
  assert.equal(pub.state, "empty");
  assert.equal(pub.you.seat, null);
  await refused(MEMBER, "list_circle_ceremonies", { circle_id: "circle:none" }, "not_found");
});

test("one ceremony: what it holds and what this reader may do there", async () => {
  const a1 = await ok(MEMBER, "get_ceremony", { ceremony_id: `miadi-ceremony://${A1}` });
  assert.equal(a1.ceremony.id, A1);
  assert.equal(a1.ceremony.closed, false);
  assert.deepEqual(a1.may, { read: true, speak: true, reply: true, write_diary: true });
  assert.deepEqual(a1.holds, { turns: 2, replies: 1, diary_entries: 1, last_at: "2026-12-01T10:07:00.000Z" });
  assert.equal(a1.circle.id, "circle:999:root");
  assert.deepEqual(a1.episode, { folder: EP, number: 999 });
  assert.deepEqual(a1.other_ceremonies_of_circle.map((s) => s.id), [A2]);

  const lena = await ok(LISTENER, "get_ceremony", { ceremony_id: A1 });
  assert.deepEqual(lena.may, { read: true, speak: false, reply: false, write_diary: false });
  const closed = await ok(MEMBER, "get_ceremony", { ceremony_id: A2 });
  assert.equal(closed.ceremony.closed, true);
  assert.equal(closed.may.speak, false);
  assert.equal(closed.may.write_diary, true, "the diary door takes an entry in a closed ceremony");

  await refused(OUTSIDER, "get_ceremony", { ceremony_id: A1 }, "forbidden");
  await refused(MEMBER, "get_ceremony", { ceremony_id: D1 }, "forbidden");
  await refused(MEMBER, "get_ceremony", { ceremony_id: "ffffffff-0000-4000-8000-00000000000f" }, "not_found");
});

test("reading a ceremony: oldest first, every kind, full text and author; a cursor continues without duplicates", async () => {
  const all = await ok(MEMBER, "read_ceremony", { ceremony_id: A1 });
  assert.deepEqual(all.items.map((i) => [i.kind, i.id]), [["diary_entry", "diary-1"], ["turn", "beat-1"], ["turn", "beat-2"], ["reply", "beat-3"]]);
  const [entry, welcome, , reply] = all.items;
  assert.deepEqual(entry.actor, { id: "person:hana", name: "Hana", being: "human" });
  assert.equal(entry.entry_type, "intention");
  assert.equal(entry.text, "We hold this for the episode.");
  assert.equal(welcome.text, "Welcome to the first exchange.");
  assert.deepEqual(welcome.witnesses, [{ id: "person:mira", name: "Mira" }]);
  assert.equal(welcome.source.producer, "miadi:talking-circle");
  assert.equal(reply.reply_to, "beat-2");
  assert.equal(reply.stance, "reply");
  assert.equal(all.has_more, false);

  const first = await ok(MEMBER, "read_ceremony", { ceremony_id: A1, limit: 2 });
  assert.deepEqual(first.items.map((i) => i.id), ["diary-1", "beat-1"]);
  assert.equal(first.has_more, true);
  const second = await ok(MEMBER, "read_ceremony", { ceremony_id: A1, limit: 2, cursor: first.next_cursor });
  assert.deepEqual(second.items.map((i) => i.id), ["beat-2", "beat-3"]);
  const nothing = await ok(MEMBER, "read_ceremony", { ceremony_id: A1, cursor: second.next_cursor });
  assert.equal(nothing.state, "nothing_new");
  assert.deepEqual(nothing.items, []);
  assert.equal(nothing.next_cursor, second.next_cursor, "the cursor stays where it was");

  assert.deepEqual((await ok(MEMBER, "read_ceremony", { ceremony_id: A1, kinds: ["diary_entry"] })).items.map((i) => i.id), ["diary-1"]);
  assert.equal((await ok(MEMBER, "read_ceremony", { ceremony_id: A1, id: "beat-2" })).contribution.text, "I bring the question.");
  await refused(MEMBER, "read_ceremony", { ceremony_id: A1, id: "beat-d" }, "not_found");
  await refused(MEMBER, "read_ceremony", { ceremony_id: B1, cursor: first.next_cursor }, "invalid_cursor");
  await refused(MEMBER, "read_ceremony", { ceremony_id: A1, cursor: "not-a-cursor" }, "invalid_cursor");
  await refused(OUTSIDER, "read_ceremony", { ceremony_id: A1 }, "forbidden");

  // A turn said on Miadi's own page is read through the connector after the cursor, and only it.
  wheel.beats.push({ id: "beat-ui", ceremonies: [A1], speaker: "person:lena", title: "Lena speaks", prose: "Said from the room.", timestamp: tick() });
  const later = await ok(MEMBER, "read_ceremony", { ceremony_id: A1, cursor: second.next_cursor });
  assert.deepEqual(later.items.map((i) => i.id), ["beat-ui"]);
  // get_ceremony's cursor_at_end starts a poller at now.
  const end = (await ok(MEMBER, "get_ceremony", { ceremony_id: A1 })).cursor_at_end;
  assert.equal((await ok(MEMBER, "read_ceremony", { ceremony_id: A1, cursor: end })).state, "nothing_new");
});

test("a turn written through ChatGPT: read back from the ceremony, attributed to the person, the client and the named agent; the same key writes once", async () => {
  const token = await oauth(MEMBER);
  const ledgerBefore = ledgerLines();
  const writesBefore = writes().length;
  const said = await ok(token, "contribute_to_ceremony", { ceremony_id: A1, kind: "turn", text: "A turn from ChatGPT.", idempotency_key: "t-1", agent: "Iggy", circle_id: "circle:999:root", episode: "miadi-chronicle://999" });
  assert.equal(said.written, true);
  assert.equal(said.read_back.found, true);
  assert.equal(said.contribution.kind, "turn");
  assert.equal(said.contribution.text, "A turn from ChatGPT.");
  assert.equal(said.contribution.actor.id, "person:mira");
  assert.equal(said.contribution.title, "Mira speaks · via ChatGPT (Iggy)");
  assert.deepEqual(said.contribution.via, { client: "ChatGPT", agent: "Iggy" });
  assert.equal(said.attribution.speaker_on_record.person_id, "person:mira");
  assert.equal(said.attribution.client.client_name, "ChatGPT");
  assert.deepEqual(said.attribution.agent, { name: "Iggy", declared_by: "the client", verified: false });
  assert.equal(said.target.circle.id, "circle:999:root");
  assert.equal(said.room, `https://miadi.example/ceremony/${A1}`);
  assert.deepEqual(writes().slice(writesBefore).map((c) => c.path), [`/api/ceremony/${A1}/turns`]);
  // In the native record: the person is the speaker.
  const beat = wheel.beats.find((b) => b.id === said.contribution.id);
  assert.equal(beat.speaker, "person:mira");

  const again = await ok(token, "contribute_to_ceremony", { ceremony_id: A1, kind: "turn", text: "A turn from ChatGPT.", idempotency_key: "t-1", agent: "Iggy", circle_id: "circle:999:root", episode: "miadi-chronicle://999" });
  assert.equal(again.written, false);
  assert.equal(again.repeated, true);
  assert.equal(again.contribution.id, said.contribution.id);
  assert.equal(writes().length, writesBefore + 1, "the retry wrote nothing");
  const conflict = await refused(token, "contribute_to_ceremony", { ceremony_id: A1, kind: "turn", text: "Something else.", idempotency_key: "t-1" }, "idempotency_conflict");
  assert.equal(conflict.detail.id, said.contribution.id);
  assert.equal(ledgerLines(), ledgerBefore, "no connector record was written");
  assert.equal(writes().some((c) => /comment|observation|records/.test(c.path)), false, "no episode comment");

  // Read later through the cursor by another reader, with its provenance.
  const read = await ok(LISTENER, "read_ceremony", { ceremony_id: A1, id: said.contribution.id });
  assert.deepEqual(read.contribution.via, { client: "ChatGPT", agent: "Iggy" });
});

test("a diary entry and a reply are their own kinds, read back where Miadi keeps them", async () => {
  await refused(MEMBER, "contribute_to_ceremony", { ceremony_id: A1, kind: "diary_entry", text: "No type.", idempotency_key: "d-0" }, "invalid");
  const entry = await ok(MEMBER, "contribute_to_ceremony", { ceremony_id: A1, kind: "diary_entry", entry_type: "observation", text: "Observed in the room.", idempotency_key: "d-1" });
  assert.equal(entry.contribution.kind, "diary_entry");
  assert.equal(entry.contribution.entry_type, "observation");
  assert.equal(entry.contribution.phase, "nindokendaan");
  assert.deepEqual(entry.contribution.tags, ["via:the Miadi connector"]);
  assert.equal(entry.written_where, "the ceremony's diary");
  assert.ok(wheel.diary.some((d) => d.id === entry.contribution.id && d.participant === "person:mira"));

  const reply = await ok(MEMBER, "contribute_to_ceremony", { ceremony_id: A1, kind: "reply", reply_to: "beat-1", text: "Thank you, Hana.", idempotency_key: "r-1" });
  assert.equal(reply.contribution.kind, "reply");
  assert.equal(reply.contribution.reply_to, "beat-1");
  await refused(MEMBER, "contribute_to_ceremony", { ceremony_id: A1, kind: "reply", reply_to: "beat-3", text: "To an answer.", idempotency_key: "r-2" }, "invalid");
  await refused(MEMBER, "contribute_to_ceremony", { ceremony_id: A1, kind: "reply", reply_to: "beat-none", text: "To nothing.", idempotency_key: "r-3" }, "not_found");
  await refused(MEMBER, "contribute_to_ceremony", { ceremony_id: A1, kind: "reply", text: "No target.", idempotency_key: "r-4" }, "invalid");
});

test("an agent writing from its own seat is the speaker on record, and says so", async () => {
  const r = await ok(AGENT, "contribute_to_ceremony", { ceremony_id: A1, kind: "turn", text: "Iggy from its own seat.", idempotency_key: "i-1" });
  assert.equal(r.contribution.actor.id, "person:iggy");
  assert.equal(r.contribution.actor.being, "agent");
  assert.match(r.attribution.on_authority_of.seat, /agent's own seat/);
  assert.equal(r.attribution.agent, null);
});

test("what is refused writes nothing anywhere: not seated, no create_beats, closed, wrong parent, a start of an id, a sign-in without contributions, Miadi's own refusal", async () => {
  const ledgerBefore = ledgerLines();
  const writesBefore = writes().length;
  const beatsBefore = wheel.beats.length;
  const diaryBefore = wheel.diary.length;
  await refused(OUTSIDER, "contribute_to_ceremony", { ceremony_id: A1, kind: "turn", text: "Let me in.", idempotency_key: "o-1" }, "forbidden");
  await refused(OUTSIDER, "contribute_to_ceremony", { ceremony_id: A1, kind: "diary_entry", entry_type: "reflection", text: "Let me in.", idempotency_key: "o-2" }, "forbidden");
  const lena = await refused(LISTENER, "contribute_to_ceremony", { ceremony_id: A1, kind: "turn", text: "I may not speak.", idempotency_key: "l-1" }, "forbidden");
  assert.match(lena.message, /create_beats/);
  await refused(MEMBER, "contribute_to_ceremony", { ceremony_id: A2, kind: "turn", text: "Too late.", idempotency_key: "c-1" }, "closed");
  await refused(MEMBER, "contribute_to_ceremony", { ceremony_id: A1, kind: "turn", text: "Wrong circle.", idempotency_key: "w-1", circle_id: "circle:999:craft" }, "wrong_parent");
  await refused(MEMBER, "contribute_to_ceremony", { ceremony_id: B1, kind: "turn", text: "Wrong episode.", idempotency_key: "w-2", episode: "998" }, "wrong_parent");
  const prefix = await refused(MEMBER, "contribute_to_ceremony", { ceremony_id: A1.slice(0, 13), kind: "turn", text: "A start of an id.", idempotency_key: "p-1" }, "ambiguous_target");
  assert.equal(prefix.detail.ceremony_id, A1);
  const readOnly = await oauth(MEMBER, { contribute: false });
  await refused(readOnly, "contribute_to_ceremony", { ceremony_id: A1, kind: "turn", text: "Read-only sign-in.", idempotency_key: "s-1" }, "insufficient_scope");
  refuseNextWrite = { status: 403, error: "Only those seated in the circle may speak" };
  await refused(MEMBER, "contribute_to_ceremony", { ceremony_id: A1, kind: "turn", text: "Miadi says no.", idempotency_key: "m-1" }, "forbidden");
  assert.equal(writes().length, writesBefore + 1, "only the write Miadi itself refused reached a write door");
  assert.equal(wheel.beats.length, beatsBefore);
  assert.equal(wheel.diary.length, diaryBefore);
  assert.equal(ledgerLines(), ledgerBefore, "no connector record");
  // The key Miadi refused is free again for the corrected call.
  const fine = await ok(MEMBER, "contribute_to_ceremony", { ceremony_id: A1, kind: "turn", text: "Miadi says no.", idempotency_key: "m-1" });
  assert.equal(fine.written, true);
});

test("a write whose answer was lost is found on retry, not written twice", async () => {
  const before = wheel.beats.length;
  dropNextAnswer = true;
  await refused(MEMBER, "contribute_to_ceremony", { ceremony_id: B1, kind: "turn", text: "Lost on the way back.", idempotency_key: "x-1" }, "unavailable");
  assert.equal(wheel.beats.length, before + 1, "Miadi kept it");
  const retry = await ok(MEMBER, "contribute_to_ceremony", { ceremony_id: B1, kind: "turn", text: "Lost on the way back.", idempotency_key: "x-1" });
  assert.equal(retry.repeated, true);
  assert.equal(retry.contribution.id, wheel.beats.at(-1).id);
  assert.equal(wheel.beats.length, before + 1, "no second turn");
});

test("itemsOf orders by time then id and names the client of a connector write", () => {
  const view = {
    turns: [{ id: "b", timestamp: "2026-01-01T00:00:01Z", speaker: "p", prose: "x", responses: [] }],
    diary: [{ id: "a", timestamp: "2026-01-01T00:00:01Z", participant: "p", content: "y" }],
    names: { p: "P" },
    beings: { p: "human" },
  };
  const items = itemsOf(view, [{ native_id: "b", client: { client_id: "c1", client_name: "Claude" }, agent: null }]);
  assert.deepEqual(items.map((i) => i.id), ["a", "b"]);
  assert.deepEqual(items[1].via, { client: "Claude", agent: null });
});
