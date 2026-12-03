import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createConnectorApp, current } from "../dist/index.js";
import { executeApproved } from "../dist/approve.js";
import { inventoryOf, looksLikeScreenwalk, pageText, registryOrigins, screenwalkRefOf, ScreenwalkRefusal, selectRegistration, videoOf } from "../dist/screenwalks.js";

// jgwill/Miadi#1180: the connector reads registered screenwalks through the registry door, as the person, and
// relates a registration to the Miadi Review of its video without ever creating a second review.

const STEWARD = "person-token-steward-0123456789abcdef";
const STEWARD2 = "person-token-steward-two-0123456789ab";
const REVIEWER = "person-token-reviewer-0123456789abcde";
const OUTSIDER = "person-token-outsider-0123456789abcde";
const PEOPLE = {
  [STEWARD]: { id: "person:guillaume", name: "Guillaume", role: "admin", api_tier: "write", permissions: ["*"] },
  [STEWARD2]: { id: "person:second", name: "A second steward", role: "participant", api_tier: "write", permissions: ["screenwalk_steward"] },
  [REVIEWER]: { id: "person:reviewer", name: "A reviewer", role: "participant", api_tier: "read", permissions: ["screenwalk_review"] },
  [OUTSIDER]: { id: "person:outsider", name: "An outsider", role: "participant", api_tier: "read", permissions: [] },
};
/** What the registry door grants each of them. The connector never decides this: it only carries the token. */
const RIGHTS = {
  [STEWARD]: { steward: true, reviewer: true },
  [STEWARD2]: { steward: true, reviewer: false },
  [REVIEWER]: { steward: false, reviewer: true },
  [OUTSIDER]: { steward: false, reviewer: false },
};

const KEEPER = "2026-11-14-episode-257-the-keeper-episode";
const PRIVATE = "PRIVATE-WORDS";
const MAIN = "2612021410";
const V_MAIN = "q-MVdqM7W0A";
const REVIEWED = "2612020933";
const V_REVIEWED = "v8XH7YpkybM";
const TWO = "2612021132";
const V_TWO = "qHlt5FBEEkQ";
const NOVIDEO = "2612021325";
const TESTWALK = "2612021341-test";
const BIG = "2611300900";
const V_BIG = "BBBBBBBBBBB";
const REVIEW_A = "367818bc-cc52-49c3-9ba0-4a1c99b62fbb";
const REVIEW_B = "11111111-1111-4111-8111-111111111111";
const REVIEW_C = "22222222-2222-4222-8222-222222222222";
const REVIEW_NEW = "33333333-3333-4333-8333-333333333333";
const LISTS = [
  ["follow-ups", "follow-up", "Follow-ups to delegate", 6],
  ["unfinished", "unfinished", "Started and not finished", 3],
  ["stated-purpose", "stated-purpose", "Purposes as stated", 3],
  ["review-references", "review-reference", "Future review references", 4],
  ["edit-cuts", "edit-cut", "Edit cuts", 3],
];
const sha = (t) => createHash("sha256").update(t).digest("hex");

function walk(id, url, over = {}) {
  const at = over.at ?? "2026-12-02T21:53:39.685Z";
  const by = { kind: "person", name: "Guillaume", id: "person:guillaume" };
  const { at: _at, ...rest } = over;
  return {
    schema: "miadi.screenwalk-registration/2",
    screenwalk: id,
    reference: `miadi-screenwalk:${id}`,
    episode: KEEPER,
    revision: 1,
    status: "needs_review",
    registered: { at, by },
    video: { url, uploaded_title: `screenwalk-${id}`, duration: "1:35:33", published_at: "2026-12-02T21:00:00Z", captions: "none" },
    stages: [{ step: 1, key: "safe_title", state: "done" }, { step: 2, key: "description", state: "done" }],
    decisions: [],
    testimonies: [],
    knowledge: {
      transcript: { state: "absent", parts: [] },
      segments: [1, 2, 3, 4].map((n) => ({ id: `seg-${n}`, start: `0:0${n}:00`, end: `0:0${n}:30`, label: `Stage ${n}`, verification: "unverified" })),
      aspects: [],
      sources: [{ id: "src-1" }, { id: "src-2" }],
      questions: [1, 2, 3, 4, 5, 6].map((n) => ({ id: `q-${n}`, text: `Open question ${n}?` })),
      prompts: Array.from({ length: 12 }, (_, n) => ({ type: `set-${n + 1}`, set: `Q${n + 1}`, state: n < 11 ? "answered" : "not_asked" })),
      observations: [],
    },
    purposes: LISTS.map(([lid, purpose, label, n]) => ({ id: lid, purpose, label, by: "Guillaume", at, segments: Array.from({ length: n }, (_, i) => ({ id: `${lid}-${i + 1}`, start: "0:08:52", end: "0:08:58", label: `${label} ${i + 1}`, verification: "unverified", routes: [] })) })),
    notices: [],
    relations: ["decision-sort-gate", "trust-edges", "stalled-work", "resource-care"].map((rid) => ({ id: `sharedspark-${rid}`, kind: "correlates", target: "miadi-chronicle://257", by: "Guillaume", at, label: `SharedSpark possibility: ${rid}` })),
    names: [{ id: "n-1", heard: "Stsee", by: "Guillaume", at, state: "unconfirmed" }],
    topics: [],
    resupply: [],
    editing: { cuts: [] },
    coverage: { level: "complete", by: "Guillaume", at, note: "The questioning reached the full span." },
    rounds: [{ round: 1, at, by, proposal: { safe_title: `screenwalk-${id}-Fixture`, title: `${PRIVATE} title of ${id}`, description: `${PRIVATE} description of ${id}.` }, submitted: true, state: "needs_review" }],
    ...rest,
  };
}

const registry = { walks: new Map(), calls: [], posts: [], down: null, bump: false };
const service = { reviews: [], calls: [], searchDown: false };
function resetWorld() {
  registry.walks = new Map(
    [
      walk(MAIN, `https://www.youtube.com/watch?v=${V_MAIN}`),
      walk(REVIEWED, `https://www.youtube.com/watch?v=${V_REVIEWED}`, { at: "2026-12-02T15:43:38.374Z", coverage: { level: "partial", by: "Guillaume", at: "2026-12-02T15:43:38.374Z" } }),
      walk(TWO, `https://youtu.be/${V_TWO}`, { at: "2026-12-02T20:49:32.462Z" }),
      walk(NOVIDEO, "https://vimeo.com/123456", { at: "2026-12-02T21:14:37.804Z" }),
      walk(TESTWALK, "https://www.youtube.com/watch?v=CCCCCCCCCCC", { at: "2026-12-02T21:36:11.303Z", test: true }),
      walk(BIG, `https://www.youtube.com/watch?v=${V_BIG}`, {
        at: "2026-11-30T14:00:00.000Z",
        status: "approved",
        knowledge: {
          transcript: { state: "absent", parts: [] },
          segments: Array.from({ length: 900 }, (_, n) => ({ id: `seg-${n}`, start: "0:00:01", end: "0:00:09", label: `Étape ${n} — la fabrique écoute 🌸 et répond, à voix basse, ${"é".repeat(120)}`, verification: "unverified" })),
          aspects: [],
          sources: [],
          questions: [],
          prompts: [],
          observations: [],
        },
      }),
    ].map((r) => [r.screenwalk, r]),
  );
  registry.calls.length = 0;
  registry.posts.length = 0;
  registry.down = null;
  registry.bump = false;
  service.reviews = [
    { id: REVIEW_A, title: "Teaching the Factory", video_id: V_REVIEWED, latest_version: 1 },
    { id: REVIEW_B, title: "One reading", video_id: V_TWO, latest_version: 1 },
    { id: REVIEW_C, title: "Another reading", video_id: V_TWO, latest_version: 2 },
  ];
  service.calls.length = 0;
  service.searchDown = false;
}

const summaryOf = (r, rights) => ({
  screenwalk: r.screenwalk,
  reference: r.reference,
  episode: KEEPER,
  episode_number: 257,
  status: r.status,
  revision: r.revision,
  round: r.rounds.length,
  current: r.rounds[r.rounds.length - 1]?.proposal ?? {},
  approved: r.status === "approved",
  registered: r.registered,
  video: { url: r.video.url, uploaded_title: r.video.uploaded_title, duration: r.video.duration ?? null },
  transcript: r.knowledge.transcript.state,
  schema: r.schema,
  migrated: false,
  test: r.test === true,
  amendments: 0,
  coverage: r.coverage?.level ?? null,
  detail: { checked: { segments: { checked: 0, total: r.knowledge.segments.length }, purpose_items: { checked: 0, total: r.purposes.reduce((n, l) => n + l.segments.length, 0) } } },
  counts: { segments: r.knowledge.segments.length, sources: r.knowledge.sources.length, questions: r.knowledge.questions.length, testimonies: 0, unverified: 31, knowledge: 12 },
  rights,
});

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** The registry door, as app/api/screenwalks/registrations answers. */
function door(u, init, token) {
  const method = init.method ?? "GET";
  registry.calls.push(`${method} ${u.pathname}${u.search}`);
  if (registry.down === "network") throw new TypeError("fetch failed");
  if (registry.down === "503") return json(503, { error: "unavailable" });
  const rights = RIGHTS[token];
  if (!rights) return json(401, { error: "unauthorized", message: "Sign in first." });
  if (u.pathname === "/api/screenwalks/registrations") {
    if (!rights.steward && !rights.reviewer) return json(403, { error: "forbidden", message: "Screenwalk registrations are read by their stewards and reviewers." });
    const status = u.searchParams.get("status");
    const coverage = u.searchParams.get("coverage");
    const rows = [...registry.walks.values()]
      .filter((r) => (!status || r.status === status) && (!coverage || r.coverage?.level === coverage))
      .sort((a, b) => b.registered.at.localeCompare(a.registered.at))
      .map((r) => summaryOf(r, rights));
    return json(200, { registrations: rows, count: rows.length, rights });
  }
  const m = /^\/api\/screenwalks\/registrations\/([^/]+)$/.exec(u.pathname);
  if (!m) return json(404, { error: "not_found" });
  const record = registry.walks.get(decodeURIComponent(m[1]));
  if (!record || (!rights.steward && !rights.reviewer)) return json(404, { error: "not_found", message: "No screenwalk registration answers to that id." });
  if (method === "GET") {
    if (u.searchParams.get("format") === "brief") {
      const purpose = u.searchParams.get("purpose");
      if (purpose && !record.purposes.some((l) => l.id === purpose)) return json(404, { error: "not_found", message: `No purpose list "${purpose}" in this registration.` });
      return new Response(`# Brief of ${record.reference}${purpose ? `, list ${purpose}` : ""}\n\nRevision ${record.revision}.\n`, { headers: { "content-type": "text/markdown; charset=utf-8" } });
    }
    if (u.searchParams.get("format") === "moments") return json(200, { screenwalk: record.screenwalk, revision: record.revision, moments: record.knowledge.segments.map((s) => ({ start: s.start, end: s.end, kind: "segment", label: s.label })) });
    return json(200, { registration: record, summary: summaryOf(record, rights) });
  }
  const body = JSON.parse(init.body);
  registry.posts.push({ id: record.screenwalk, by: token, body });
  if (body.action !== "relate") return json(400, { error: "bad_request", message: "Say what to do." });
  if (!rights.steward) return json(403, { error: "forbidden", message: "Structuring a registration takes the right to steward screenwalk registrations." });
  if (registry.bump) {
    registry.bump = false;
    record.revision += 1;
  }
  if (record.revision !== body.expected_revision) return json(409, { error: "conflict", message: `The registration changed since it was read: revision ${record.revision}, not ${body.expected_revision}. Read it again.` });
  const rel = body.relation;
  if (record.relations.some((x) => x.id === rel.id || (x.kind === rel.kind && x.target === rel.target))) return json(409, { error: "conflict", message: "That relation is already held." });
  record.relations.push({ ...rel, by: PEOPLE[token].name, at: new Date().toISOString() });
  record.revision += 1;
  return json(200, { registration: record, summary: summaryOf(record, rights), landing: { state: "landed", commit: "abc1234" } });
}

async function fakeFetch(url, init = {}) {
  const u = new URL(String(url));
  const token = String(init.headers?.authorization ?? "").replace(/^Bearer /, "");
  if (u.host === "miadi.test") {
    if (u.pathname === "/api/identity/me") {
      const p = PEOPLE[token];
      return json(200, p ? { person: { id: p.id }, permissions: p.permissions } : { person: { id: "x" } });
    }
    if (u.pathname.startsWith("/api/chronicle/resolve")) return json(200, { ok: true, holders: [] });
    if (u.pathname.startsWith("/api/screenwalks/")) return door(u, init, token);
    return json(404, { error: "not_found" });
  }
  if (u.host !== "reviews.test") throw new Error(`unexpected ${url}`);
  const method = init.method ?? "GET";
  service.calls.push(`${method} ${u.pathname}`);
  if (u.pathname === "/api/reviews/search") {
    if (service.searchDown) return json(500, { error: "down" });
    if (token !== "review-token") return json(401, { error: "Unauthorized" });
    const q = u.searchParams.get("q") ?? "";
    return json(200, { reviews: service.reviews.filter((r) => r.video_id === q || r.title.includes(q)) });
  }
  const one = /^\/review\/([^/]+)\/json$/.exec(u.pathname);
  if (one) {
    const r = service.reviews.find((x) => x.id === one[1]);
    return r ? json(200, { ...r, video_url: `https://youtu.be/${r.video_id}`, diver_ready: null, version: { version: r.latest_version }, versions: [{ version: 1 }] }) : json(404, { error: "Review not found." });
  }
  const meta = /^\/api\/reviews\/([^/]+)$/.exec(u.pathname);
  if (meta && method === "GET") return json(200, { id: meta[1], has_transcript: false, transcript_source: null, transcript_updated_at: null });
  if (/\/transcript$/.test(u.pathname) && method === "GET") return json(404, { has_transcript: false });
  return json(404, { error: "not_found" });
}

let server, base, state, made;
before(async () => {
  resetWorld();
  state = mkdtempSync(join(tmpdir(), "miadi-screenwalks-"));
  const config = { publicUrl: "http://127.0.0.1:0", host: "127.0.0.1", port: 0, miadiUrl: "http://miadi.test", miadiPublicUrl: "https://miadi.example", reviewUrl: "http://reviews.test", reviewToken: "review-token", stateDir: state, decisionWaitMs: 400 };
  const deps = () => ({ identify: async (token) => (PEOPLE[token] ? { ...PEOPLE[token], token } : null), fetchImpl: fakeFetch, draftReviewEnv: {}, tokenAttemptsPerWindow: 1000, log: () => {}, captions: async () => ({ state: "none_yet" }) });
  const probe = await new Promise((resolve) => {
    const s = createConnectorApp({ ...config }, deps()).app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  config.publicUrl = `http://127.0.0.1:${port}`;
  config.port = port;
  made = createConnectorApp(config, deps());
  server = await new Promise((resolve) => {
    const s = made.app.listen(port, "127.0.0.1", () => resolve(s));
  });
  base = config.publicUrl;
});
after(async () => {
  await new Promise((r) => server.close(r));
  rmSync(state, { recursive: true, force: true });
});

let rpcId = 0;
async function rpc(token, method, params) {
  const res = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${token}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }),
  });
  assert.equal(res.status, 200);
  return (await res.json()).result;
}
async function call(token, name, args = {}) {
  const result = await rpc(token, "tools/call", { name, arguments: args });
  return { isError: Boolean(result.isError), data: JSON.parse(result.content[0].text) };
}
const ledger = () => current(made.ledger.all());
const ofKind = (kind) => ledger().filter((r) => r.kind === kind);
const writes = () => registry.calls.filter((c) => !c.startsWith("GET"));
const PAGE = `https://miadi.example/screenwalks/${MAIN}`;
const ORIGINS = ["https://miadi.example", "http://miadi.test"];

// ── references ───────────────────────────────────────────────────────────

test("#1180 R1: a registry id, an address and a registry URL name the same screenwalk", () => {
  assert.deepEqual(registryOrigins({ miadiUrl: "http://miadi.test", miadiPublicUrl: "https://miadi.example/" }), ORIGINS);
  assert.deepEqual(registryOrigins({ miadiUrl: "http://127.0.0.1:3335", miadiPublicUrl: "http://127.0.0.1:3335" }), ["http://127.0.0.1:3335"]);
  const forms = {
    [MAIN]: "id",
    [` ${MAIN} `]: "id",
    [`miadi-screenwalk:${MAIN}`]: "address",
    [`miadi-screenwalk://${MAIN}`]: "address",
    [`MIADI-SCREENWALK:${MAIN}`]: "address",
    [PAGE]: "page_url",
    [`${PAGE}/`]: "page_url",
    [`${PAGE}?list=follow-ups#edit-cuts`]: "page_url",
    [`http://miadi.test/screenwalks/${MAIN}`]: "page_url",
    [`https://miadi.example/api/screenwalks/registrations/${MAIN}`]: "record_url",
    [`https://miadi.example/api/screenwalks/registrations/${MAIN}?format=brief`]: "record_url",
  };
  for (const [given, form] of Object.entries(forms)) {
    assert.deepEqual(screenwalkRefOf(given, ORIGINS), { id: MAIN, reference: `miadi-screenwalk:${MAIN}`, form }, given);
  }
  assert.equal(screenwalkRefOf("2610061207-part-2", ORIGINS).id, "2610061207-part-2");
  // The registry's own URL forms are recognised before a URL is read as anything else.
  assert.equal(looksLikeScreenwalk(PAGE, ORIGINS), true);
  assert.equal(looksLikeScreenwalk(`miadi-screenwalk:${MAIN}`, ORIGINS), true);
  assert.equal(looksLikeScreenwalk(MAIN, ORIGINS), false, "a bare number is not claimed as a screenwalk by get_context");
  assert.equal(looksLikeScreenwalk("https://miadi.example/screenwalks/new", ORIGINS), false);
  assert.equal(looksLikeScreenwalk(`https://elsewhere.example/screenwalks/${MAIN}`, ORIGINS), false);
});

test("#1180 R2: a URL off the registry, a path that is not one screenwalk and a made-up id are refused", () => {
  const refused = [
    `https://elsewhere.example/screenwalks/${MAIN}`,
    `https://miadi.example.evil.test/screenwalks/${MAIN}`,
    `https://miadi.example@evil.test/screenwalks/${MAIN}`,
    `http://miadi.example/screenwalks/${MAIN}`,
    "https://miadi.example/screenwalks/new",
    "https://miadi.example/screenwalks/names",
    `https://miadi.example/screenwalks/${MAIN}/edit`,
    `https://miadi.example/chronicle/${MAIN}`,
    "https://miadi.example/screenwalks/..%2F..%2Fidentity%2Fme",
    "https://miadi.example/screenwalks/%E0%A4%A",
    "https://www.youtube.com/watch?v=q-MVdqM7W0A",
    "file:///etc/passwd",
    "../../identity/me",
    "12345",
    "the cockpit session",
    "miadi-screenwalk:",
    "miadi-screenwalk:2612021410/../x",
    "",
  ];
  for (const given of refused) {
    assert.throws(() => screenwalkRefOf(given, ORIGINS), (e) => e instanceof ScreenwalkRefusal && e.code === "invalid_ref", given);
  }
});

test("#1180 R3: a page never cuts a character, the pages join to the whole, and a changed text is refused", () => {
  const text = JSON.stringify({ words: "é🌸—".repeat(4000) });
  const pages = [];
  let at = { offset: 0 };
  for (;;) {
    const p = pageText(text, { ...at, maxBytes: 4000 });
    assert.ok(p.page.bytes <= 4000);
    assert.equal(p.bytes, Buffer.byteLength(text));
    assert.equal(p.sha256, sha(text));
    pages.push(p.text);
    if (!p.page.next) break;
    at = p.page.next;
  }
  assert.ok(pages.length > 5);
  assert.equal(pages.join(""), text);
  assert.equal(pageText("short").complete, true);
  assert.equal(pageText(text, { maxBytes: 4000 }).complete, false);
  assert.throws(() => pageText(text, { offset: 4000, revision: sha("another text") }), (e) => e.code === "changed");
  assert.throws(() => pageText(text, { offset: 11, maxBytes: 4000 }), (e) => e.code === "invalid_offset", "an offset inside a character");
  assert.throws(() => pageText(text, { offset: 10 ** 9 }), (e) => e.code === "invalid_offset");
});

test("#1180 R4: the inventory is counted from the registration, and a selection names what it left out", () => {
  const r = walk(MAIN, `https://www.youtube.com/watch?v=${V_MAIN}`);
  const inv = inventoryOf(r);
  assert.equal(inv.purpose_lists, 5);
  assert.equal(inv.purpose_items, 19);
  assert.equal(inv.relations, 4);
  assert.deepEqual(inv.relations_by_kind, { correlates: 4 });
  assert.equal(inv.question_sets, 12);
  assert.deepEqual(inv.question_set_states, { answered: 11, not_asked: 1 });
  assert.deepEqual(videoOf(r), { url: `https://www.youtube.com/watch?v=${V_MAIN}`, video_id: V_MAIN, canonical_url: `https://www.youtube.com/watch?v=${V_MAIN}`, uploaded_title: `screenwalk-${MAIN}`, duration: "1:35:33", published_at: "2026-12-02T21:00:00Z", channel: null, captions: "none" });
  assert.equal(videoOf({ video: { url: "https://vimeo.com/123456" } }).video_id, null, "no id is guessed for a video that is not on YouTube");
  const some = selectRegistration(r, { parts: ["purposes", "relations"], purpose: "edit-cuts" });
  assert.deepEqual(some.returned, ["schema", "screenwalk", "reference", "revision", "status", "purposes", "relations"]);
  assert.ok(some.left_out.includes("knowledge") && some.left_out.includes("rounds"));
  assert.deepEqual(some.value.purposes.map((l) => l.id), ["edit-cuts"]);
  assert.deepEqual(some.purposes_left_out, ["follow-ups", "unfinished", "stated-purpose", "review-references"]);
  assert.deepEqual(some.value.relations, r.relations, "what is returned is the registry's own object");
  assert.throws(() => selectRegistration(r, { parts: ["inventory"] }), (e) => e.code === "invalid_part" && e.detail.parts.includes("knowledge"));
  assert.throws(() => selectRegistration(r, { purpose: "nope" }), (e) => e.code === "purpose_not_found");
});

// ── discovery ────────────────────────────────────────────────────────────

test("#1180 D1: a fresh client finds the registry reader in the tool list and in get_capabilities", async () => {
  resetWorld();
  const tools = (await rpc(REVIEWER, "tools/list", {})).tools;
  const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
  for (const name of ["get_screenwalk", "list_screenwalks"]) {
    assert.ok(byName[name], name);
    assert.equal(byName[name].annotations.readOnlyHint, true, name);
  }
  assert.equal(byName.request_screenwalk_review.annotations.readOnlyHint, false);
  assert.equal(byName.request_screenwalk_review.annotations.idempotentHint, true);
  assert.deepEqual(Object.keys(byName.get_screenwalk.inputSchema.properties).sort(), ["format", "max_bytes", "offset", "parts", "purpose", "ref", "revision"]);
  assert.deepEqual(byName.get_screenwalk.inputSchema.required, ["ref"]);
  const caps = (await call(REVIEWER, "get_capabilities")).data;
  assert.match(caps.tools.get_screenwalk, /^live/);
  assert.match(caps.tools.list_screenwalks, /^live/);
  assert.match(caps.tools.request_screenwalk_review, /^live, contribute, needs_approval for a create/);
  const reg = caps.screenwalk_registry;
  assert.equal(reg.read, "get_screenwalk");
  assert.equal(reg.list, "list_screenwalks");
  assert.equal(reg.review_step, "request_screenwalk_review");
  assert.equal(reg.registry, "https://miadi.example/screenwalks");
  assert.ok(reg.accepts.includes("https://miadi.example/screenwalks/<id>"));
  assert.equal(reg.review_search, "enabled");
  assert.match(reg.review_match, /YouTube video id/);
  assert.equal(registry.calls.length, 0, "saying what exists reads no registration");
});

// ── reading one registration ─────────────────────────────────────────────

test("#1180 G1: one registration is read by id, by address and by page URL, as the registry holds it", async () => {
  resetWorld();
  const before = made.ledger.all().length;
  const held = JSON.parse(JSON.stringify(registry.walks.get(MAIN)));
  const byId = await call(REVIEWER, "get_screenwalk", { ref: MAIN });
  assert.equal(byId.isError, false, JSON.stringify(byId.data));
  const d = byId.data;
  assert.equal(d.state, "found");
  assert.deepEqual(d.screenwalk, { id: MAIN, reference: `miadi-screenwalk:${MAIN}`, page_url: PAGE, record_url: `https://miadi.example/api/screenwalks/registrations/${MAIN}`, brief_url: `https://miadi.example/api/screenwalks/registrations/${MAIN}?format=brief`, moments_url: `https://miadi.example/api/screenwalks/registrations/${MAIN}?format=moments` });
  assert.equal(d.resolved_from, "id");
  assert.equal(d.schema, "miadi.screenwalk-registration/2");
  assert.equal(d.revision, 1);
  assert.equal(d.video.video_id, V_MAIN);
  assert.equal(d.video.canonical_url, `https://www.youtube.com/watch?v=${V_MAIN}`);
  // The names and where they stand: a proposal a person has not approved is not called approved.
  assert.equal(d.names.state, "needs_review");
  assert.equal(d.names.approved, false);
  assert.equal(d.names.safe_title, `screenwalk-${MAIN}-Fixture`);
  assert.equal(d.names.round, 1);
  assert.equal(d.names.last_decision, null);
  // What was reported for this walk: 19 purpose items and 4 correlates.
  assert.equal(d.inventory.purpose_items, 19);
  assert.equal(d.inventory.purpose_lists, 5);
  assert.deepEqual(d.inventory.relations_by_kind, { correlates: 4 });
  assert.deepEqual(d.inventory.purposes.map((l) => [l.id, l.items]), LISTS.map(([id, , , n]) => [id, n]));
  assert.equal(d.readiness.coverage, "complete");
  assert.equal(d.readiness.unverified_items, 31);
  assert.equal(d.readiness.validation, "not recorded by the registry", "a registration that exists is no validation verdict");
  // The registration itself, whole and unchanged.
  assert.deepEqual(d.registration, held);
  assert.deepEqual(d.parts.left_out, []);
  // Provenance: which door, as whom, at which revision.
  assert.equal(d.source.door, `GET /api/screenwalks/registrations/${MAIN}`);
  assert.deepEqual(d.source.read_as, { person_id: "person:reviewer", name: "A reviewer" });
  assert.equal(d.source.revision, 1);
  assert.ok(Date.parse(d.source.read_at) > 0);
  // The same record from its address and from its page URL.
  for (const [ref, form] of [[`miadi-screenwalk://${MAIN}`, "address"], [PAGE, "page_url"], [`${PAGE}?list=follow-ups`, "page_url"]]) {
    const again = (await call(REVIEWER, "get_screenwalk", { ref })).data;
    assert.equal(again.resolved_from, form);
    assert.deepEqual(again.registration, held, ref);
    assert.equal(again.revision, d.revision);
  }
  // Reading changed nothing, anywhere.
  assert.deepEqual(writes(), []);
  assert.ok(registry.calls.every((c) => c === `GET /api/screenwalks/registrations/${MAIN}`), registry.calls.join(","));
  assert.ok(service.calls.every((c) => c.startsWith("GET")), service.calls.join(","));
  assert.equal(made.ledger.all().length, before);
  assert.deepEqual(registry.walks.get(MAIN), held);
});

test("#1180 G2: a registration out of reach and one that does not exist answer the same, and say nothing of the record", async () => {
  resetWorld();
  const out = await call(OUTSIDER, "get_screenwalk", { ref: MAIN });
  const missing = await call(STEWARD, "get_screenwalk", { ref: "2612029999" });
  for (const r of [out, missing]) {
    assert.equal(r.isError, true);
    assert.equal(r.data.error, "not_found");
    assert.match(r.data.message, /none exists, or your rights do not reach it/);
    assert.doesNotMatch(JSON.stringify(r.data), new RegExp(`${PRIVATE}|${KEEPER}|${V_MAIN}`));
  }
  assert.deepEqual(Object.keys(out.data).sort(), Object.keys(missing.data).sort());
  // The list says plainly that the sign-in holds neither right, and lists nothing.
  const list = await call(OUTSIDER, "list_screenwalks", {});
  assert.equal(list.isError, true);
  assert.equal(list.data.error, "forbidden");
  assert.doesNotMatch(JSON.stringify(list.data), new RegExp(PRIVATE));
  // The review step is refused the same way, before anything is looked up or written.
  const step = await call(OUTSIDER, "request_screenwalk_review", { screenwalk: MAIN });
  assert.equal(step.data.error, "not_found");
  assert.equal(service.calls.length, 0);
  assert.deepEqual(writes(), []);
});

test("#1180 G3: an unavailable registry is said to be unavailable, never read as an absent record", async () => {
  resetWorld();
  for (const down of ["network", "503"]) {
    registry.down = down;
    const got = await call(STEWARD, "get_screenwalk", { ref: MAIN });
    assert.equal(got.isError, true, down);
    assert.equal(got.data.error, "unavailable", down);
    assert.match(got.data.message, /could not be reached/);
    assert.equal((await call(STEWARD, "list_screenwalks", {})).data.error, "unavailable");
    const before = made.ledger.all().length;
    const step = await call(STEWARD, "request_screenwalk_review", { screenwalk: REVIEWED });
    assert.equal(step.data.error, "unavailable");
    assert.equal(made.ledger.all().length, before, "nothing is recorded about a registration that could not be read");
  }
  assert.equal(service.calls.length, 0, "no review is searched for a registration that was not read");
});

test("#1180 G4: a URL that is not on the registry is refused and never fetched", async () => {
  resetWorld();
  for (const ref of [`https://elsewhere.example/screenwalks/${MAIN}`, "https://miadi.example/api/identity/me", "http://169.254.169.254/latest/meta-data", "https://miadi.example/screenwalks/..%2F..%2Fidentity%2Fme"]) {
    for (const [tool, args] of [["get_screenwalk", { ref }], ["request_screenwalk_review", { screenwalk: ref }]]) {
      const r = await call(STEWARD, tool, args);
      assert.equal(r.isError, true, ref);
      assert.equal(r.data.error, "invalid_ref", ref);
    }
  }
  assert.equal(registry.calls.length, 0, "the registry was not called for a reference that names no screenwalk");
  assert.equal(service.calls.length, 0);
});

test("#1180 G5: the brief, one purpose's brief and the moments are the registry's own projections", async () => {
  resetWorld();
  const brief = (await call(REVIEWER, "get_screenwalk", { ref: MAIN, format: "brief" })).data;
  assert.equal(brief.format, "brief");
  assert.equal(brief.brief.markdown, `# Brief of miadi-screenwalk:${MAIN}\n\nRevision 1.\n`);
  assert.equal(brief.brief.complete, true);
  assert.equal(brief.brief.sha256, sha(brief.brief.markdown));
  assert.equal(brief.registration, undefined, "the brief does not carry the record a second time");
  assert.equal(brief.inventory.purpose_items, 19, "and still says what the registration holds");
  const one = (await call(REVIEWER, "get_screenwalk", { ref: PAGE, format: "brief", purpose: "follow-ups" })).data;
  assert.equal(one.purpose, "follow-ups");
  assert.match(one.brief.markdown, /list follow-ups/);
  assert.ok(registry.calls.includes(`GET /api/screenwalks/registrations/${MAIN}?format=brief&purpose=follow-ups`));
  // A purpose list the registration does not hold is refused with the ones it does, before the brief is asked for.
  const calls = registry.calls.length;
  const none = await call(REVIEWER, "get_screenwalk", { ref: MAIN, format: "brief", purpose: "sharedspark" });
  assert.equal(none.data.error, "purpose_not_found");
  assert.deepEqual(none.data.detail.purposes, LISTS.map(([id]) => id));
  assert.equal(registry.calls.length, calls + 1, "only the record was read");
  // The moments, with the revision they were read at.
  const moments = (await call(REVIEWER, "get_screenwalk", { ref: MAIN, format: "moments" })).data;
  assert.equal(moments.moments_revision, 1);
  assert.equal(moments.rows, 4);
  assert.deepEqual(moments.moments[0], { start: "0:01:00", end: "0:01:30", kind: "segment", label: "Stage 1" });
  // One purpose list in the record, and only the parts asked for.
  const record = (await call(REVIEWER, "get_screenwalk", { ref: MAIN, parts: ["purposes"], purpose: "review-references" })).data;
  assert.deepEqual(Object.keys(record.registration), ["schema", "screenwalk", "reference", "revision", "status", "purposes"]);
  assert.equal(record.registration.purposes.length, 1);
  assert.equal(record.registration.purposes[0].segments.length, 4);
  assert.deepEqual(record.parts.purposes_left_out, ["follow-ups", "unfinished", "stated-purpose", "edit-cuts"]);
  assert.ok(record.parts.left_out.includes("knowledge"));
  assert.ok(record.parts.index.find((p) => p.part === "knowledge").bytes > 0, "every part is named with its size, returned or not");
  // What does not go together is refused rather than ignored.
  assert.equal((await call(REVIEWER, "get_screenwalk", { ref: MAIN, format: "brief", parts: ["purposes"] })).data.error, "invalid_request");
  assert.equal((await call(REVIEWER, "get_screenwalk", { ref: MAIN, format: "moments", purpose: "follow-ups" })).data.error, "invalid_request");
  assert.equal((await call(REVIEWER, "get_screenwalk", { ref: MAIN, parts: ["inventory"] })).data.error, "invalid_part");
  assert.deepEqual(writes(), []);
});

test("#1180 G6: a registration larger than one answer comes in pages that join to the registry's record", async () => {
  resetWorld();
  const held = registry.walks.get(BIG);
  const whole = JSON.stringify(held);
  assert.ok(Buffer.byteLength(whole) > 250_000, "the fixture is larger than the default answer");
  const first = (await call(REVIEWER, "get_screenwalk", { ref: BIG })).data;
  assert.equal(first.registration, null, "never a cut record presented as the record");
  assert.equal(first.paged.bytes, Buffer.byteLength(whole));
  assert.equal(first.paged.sha256, sha(whole));
  assert.ok(first.paged.page.bytes <= 100_000);
  assert.equal(first.inventory.segments, 900, "the counts are of the whole record, not of the page");
  assert.ok(first.review, "the first page says whether a review exists");
  let text = first.paged.text;
  let next = first.paged.page.next;
  let pages = 1;
  while (next) {
    const more = (await call(REVIEWER, "get_screenwalk", { ref: BIG, offset: next.offset, revision: next.revision })).data;
    assert.equal(more.review, undefined, "a following page does not search the review service again");
    text += more.paged.text;
    next = more.paged.page.next;
    pages++;
  }
  assert.ok(pages >= 3);
  assert.equal(sha(text), first.paged.sha256);
  assert.deepEqual(JSON.parse(text), held);
  // A caller can ask for less, or for more in one answer.
  const small = (await call(REVIEWER, "get_screenwalk", { ref: BIG, parts: ["relations", "purposes"] })).data;
  assert.ok(small.registration && !small.paged);
  const large = (await call(REVIEWER, "get_screenwalk", { ref: BIG, max_bytes: 512 * 1024 })).data;
  assert.deepEqual(large.registration, held);
  // The registration moves between two pages: the second page is refused, never joined to the first.
  held.revision += 1;
  const stale = await call(REVIEWER, "get_screenwalk", { ref: BIG, offset: first.paged.page.next.offset, revision: first.paged.page.next.revision });
  assert.equal(stale.data.error, "changed");
});

// ── the list ─────────────────────────────────────────────────────────────

test("#1180 L1: the registrations of one day are listed from the registry's own list, newest first, with each one's review state", async () => {
  resetWorld();
  const day = (await call(REVIEWER, "list_screenwalks", { registered_on: "2026-12-02", with_review: true })).data;
  assert.equal(day.total, 5);
  assert.deepEqual(day.registrations.map((r) => r.screenwalk), [MAIN, TESTWALK, NOVIDEO, TWO, REVIEWED]);
  const row = Object.fromEntries(day.registrations.map((r) => [r.screenwalk, r]));
  assert.deepEqual(row[MAIN].video, { url: `https://www.youtube.com/watch?v=${V_MAIN}`, video_id: V_MAIN, duration: "1:35:33" });
  assert.equal(row[MAIN].page_url, PAGE);
  assert.equal(row[MAIN].revision, 1);
  assert.equal(row[MAIN].status, "needs_review");
  assert.equal(row[MAIN].purpose_items, 19);
  assert.equal(row[MAIN].review.state, "no_review");
  assert.equal(row[REVIEWED].coverage, "partial");
  assert.equal(row[REVIEWED].review.state, "found");
  assert.equal(row[REVIEWED].review.reviews[0].review_id, REVIEW_A);
  assert.equal(row[TWO].review.state, "ambiguous");
  assert.equal(row[TWO].review.reviews.length, 2);
  assert.equal(row[NOVIDEO].review.state, "no_video_id");
  assert.equal(row[TESTWALK].test, true);
  // The episode that keeps a registration's file is no part of how it is named or listed.
  assert.doesNotMatch(JSON.stringify(day), new RegExp(`${KEEPER}|episode_number`));
  assert.deepEqual(day.source.read_as, { person_id: "person:reviewer", name: "A reviewer" });
  // Other filters: a window, a video, the registry's own status filter, and paging.
  assert.deepEqual((await call(REVIEWER, "list_screenwalks", { registered_to: "2026-12-01" })).data.registrations.map((r) => r.screenwalk), [BIG]);
  assert.deepEqual((await call(REVIEWER, "list_screenwalks", { registered_from: "2026-12-02T21:00:00Z" })).data.registrations.map((r) => r.screenwalk), [MAIN, TESTWALK, NOVIDEO]);
  assert.deepEqual((await call(REVIEWER, "list_screenwalks", { video: `https://youtu.be/${V_REVIEWED}` })).data.registrations.map((r) => r.screenwalk), [REVIEWED]);
  assert.deepEqual((await call(REVIEWER, "list_screenwalks", { video: V_TWO })).data.registrations.map((r) => r.screenwalk), [TWO]);
  assert.deepEqual((await call(REVIEWER, "list_screenwalks", { status: "approved" })).data.registrations.map((r) => r.screenwalk), [BIG]);
  assert.ok(registry.calls.includes("GET /api/screenwalks/registrations?status=approved"), "status is the registry's own filter");
  const paged = (await call(REVIEWER, "list_screenwalks", { limit: 2 })).data;
  assert.equal(paged.total, 6);
  assert.equal(paged.returned, 2);
  assert.equal(paged.next_offset, 2);
  assert.equal(paged.registrations[0].review, undefined, "the review service is searched only when asked");
  assert.equal((await call(REVIEWER, "list_screenwalks", { registered_from: "yesterday" })).data.error, "invalid_request");
  // The review service is down: each row says so, and none is read as having no review.
  service.searchDown = true;
  const unknown = (await call(REVIEWER, "list_screenwalks", { video: V_MAIN, with_review: true })).data;
  assert.equal(unknown.registrations[0].review.state, "lookup_unavailable");
  assert.deepEqual(writes(), []);
});

// ── from a registration to its review ────────────────────────────────────

test("#1180 V1: an existing review is found by the registration's video id and related both ways, and no review is created", async () => {
  resetWorld();
  const before = made.ledger.all().length;
  const seen = (await call(REVIEWER, "get_screenwalk", { ref: REVIEWED, parts: ["relations"] })).data.review;
  assert.equal(seen.state, "found");
  assert.equal(seen.matched_by, "youtube_video_id");
  assert.equal(seen.video_id, V_REVIEWED);
  assert.equal(seen.reviews[0].review_id, REVIEW_A);
  assert.deepEqual(seen.relation.recorded, { from_registration: false, from_review: false });
  assert.match(seen.next, /request_screenwalk_review records the relation/);
  assert.equal(made.ledger.all().length, before, "seeing that a review exists records nothing");

  const out = await call(STEWARD, "request_screenwalk_review", { screenwalk: `https://miadi.example/screenwalks/${REVIEWED}`, intention: "Relate the walk to its review. Session 1715fc09, jgwill/Miadi#1180." });
  assert.equal(out.isError, false, JSON.stringify(out.data));
  const d = out.data;
  assert.equal(d.state, "review_exists");
  assert.equal(d.review_created, false);
  assert.equal(d.review.review_id, REVIEW_A);
  assert.deepEqual(d.lookup, { service: "http://reviews.test", matched_by: "youtube_video_id", state: "found" });
  assert.match(d.message, /related in both directions/);
  // The review's side: one link in the connector's records, under the name those records already use.
  const links = ofKind("link");
  assert.equal(links.length, 1);
  const link = links[0];
  assert.equal(d.relation.from_review.record, link.id);
  assert.equal(d.relation.from_review.state, "recorded");
  assert.deepEqual(link.refs, [`miadi-screenwalk:${REVIEWED}`, `miadi-review:${REVIEW_A}`]);
  assert.equal(link.body.from, `miadi-screenwalk:${REVIEWED}`);
  assert.equal(link.body.to, `miadi-review:${REVIEW_A}`);
  assert.equal(link.body.relation, "review_created_from_source");
  assert.deepEqual({ ...link.body.source, read_at: null }, { kind: "screenwalk_registration", reference: `miadi-screenwalk:${REVIEWED}`, revision: 1, page_url: `https://miadi.example/screenwalks/${REVIEWED}`, video_id: V_REVIEWED, video_url: `https://www.youtube.com/watch?v=${V_REVIEWED}`, matched_by: "youtube_video_id", read_at: null });
  assert.equal(link.actor.person_id, "person:guillaume");
  assert.match(link.intention, /Session 1715fc09/);
  // The registration's side: one relation written through the registry's own act, as the person, at the revision read.
  assert.equal(registry.posts.length, 1);
  assert.equal(registry.posts[0].by, STEWARD, "the person's own token, never a writer credential");
  assert.deepEqual({ ...registry.posts[0].body, relation: { ...registry.posts[0].body.relation, note: null, label: null } }, { action: "relate", expected_revision: 1, relation: { id: `review-${REVIEW_A}`, kind: "correlates", target: `miadi-review://${REVIEW_A}`, label: null, note: null } });
  assert.ok(registry.posts[0].body.relation.note.includes(link.id), "the registration's relation names the connector's record");
  assert.equal(d.relation.from_registration.state, "recorded");
  assert.equal(d.relation.from_registration.revision, 2);
  assert.equal(registry.walks.get(REVIEWED).relations.length, 5);
  // Nothing was asked of a person, and the review service was only read.
  assert.equal(ofKind("review_operation_request").length, 0);
  assert.ok(service.calls.every((c) => c.startsWith("GET")), service.calls.join(","));
  // The registration's inventory went nowhere.
  assert.doesNotMatch(JSON.stringify(link), new RegExp(`${PRIVATE}|Follow-ups to delegate|SharedSpark`));

  // Asked again, by the same person and by another: nothing new on either side.
  const again = (await call(STEWARD, "request_screenwalk_review", { screenwalk: REVIEWED })).data;
  assert.equal(again.state, "review_exists");
  assert.equal(again.relation.from_review.state, "held");
  assert.equal(again.relation.from_review.record, link.id);
  assert.equal(again.relation.from_registration.state, "held");
  const other = (await call(STEWARD2, "request_screenwalk_review", { screenwalk: `miadi-screenwalk:${REVIEWED}` })).data;
  assert.equal(other.relation.from_review.record, link.id);
  assert.equal(ofKind("link").length, 1);
  assert.equal(registry.posts.length, 1);
  assert.equal(registry.walks.get(REVIEWED).revision, 2);

  // Both sides read it back.
  const walked = (await call(REVIEWER, "get_screenwalk", { ref: REVIEWED, parts: ["relations"] })).data;
  assert.deepEqual(walked.review.relation.recorded, { from_registration: true, from_review: true });
  assert.equal(walked.review.relation.on_registration[0].review_id, REVIEW_A);
  assert.equal(walked.review.relation.in_connector_records[0].record, link.id);
  assert.match(walked.review.next, /related in both directions/);
  const looked = (await call(REVIEWER, "review_lookup", { query: REVIEW_A })).data;
  assert.deepEqual(looked.screenwalks, [{ reference: `miadi-screenwalk:${REVIEWED}`, record: link.id, kind: "link", relation: "review_created_from_source" }]);
  assert.ok(looked.cited_by.some((r) => r.id === link.id));
  const byVideo = (await call(REVIEWER, "review_lookup", { query: `https://youtu.be/${V_REVIEWED}` })).data;
  assert.equal(byVideo.reviews[0].screenwalks[0].reference, `miadi-screenwalk:${REVIEWED}`);
  const context = (await call(REVIEWER, "get_context", { ref: `miadi-screenwalk:${REVIEWED}` })).data;
  assert.equal(context.kind, "screenwalk");
  assert.equal(context.video.video_id, V_REVIEWED);
  assert.ok(context.cited_by.some((r) => r.id === link.id));
});

test("#1180 V2: without the right to steward, the relation stands in the connector's records and the registration is left as it is", async () => {
  resetWorld();
  const links = ofKind("link").length;
  const d = (await call(REVIEWER, "request_screenwalk_review", { screenwalk: REVIEWED })).data;
  assert.equal(d.state, "review_exists");
  // V1's link is the one relation there is: a reviewer adds no second one.
  assert.equal(ofKind("link").length, links);
  assert.equal(d.relation.from_review.state, "held");
  assert.equal(d.relation.from_registration.state, "not_recorded");
  assert.equal(d.relation.from_registration.reason, "forbidden");
  assert.match(d.relation.from_registration.message, /screenwalk_steward/);
  assert.match(d.message, /not on the registration yet/);
  assert.equal(registry.walks.get(REVIEWED).revision, 1);
  assert.equal(registry.walks.get(REVIEWED).relations.length, 4);
});

test("#1180 V3: a registration that moved between the read and the write is read once more, and the relation is written once", async () => {
  resetWorld();
  registry.bump = true;
  const d = (await call(STEWARD, "request_screenwalk_review", { screenwalk: REVIEWED })).data;
  assert.equal(d.relation.from_registration.state, "recorded");
  assert.deepEqual(registry.posts.map((p) => p.body.expected_revision), [1, 2]);
  assert.equal(registry.walks.get(REVIEWED).relations.filter((r) => r.target === `miadi-review://${REVIEW_A}`).length, 1);
  assert.equal(registry.walks.get(REVIEWED).revision, 3);
});

test("#1180 V4: with no review, one create request is prepared from the registration and waits for a person", async () => {
  resetWorld();
  const requests = ofKind("review_operation_request").length;
  const links = ofKind("link").length;
  const out = await call(REVIEWER, "request_screenwalk_review", { screenwalk: PAGE, intention: "A review of the cockpit session." });
  assert.equal(out.isError, false, JSON.stringify(out.data));
  const d = out.data;
  assert.equal(d.state, "create_prepared");
  assert.equal(d.review_created, false);
  assert.equal(d.lookup.state, "no_review");
  const r = d.request;
  assert.equal(r.kind, "review_operation_request");
  assert.equal(r.approval_state, "awaiting_approval");
  assert.equal(d.approval_url, `${base}/approve/${encodeURIComponent(r.id)}`);
  assert.deepEqual(r.refs, [`miadi-screenwalk:${MAIN}`, `https://youtu.be/${V_MAIN}`]);
  assert.equal(r.body.operation, "create");
  assert.equal(r.body.video_id, V_MAIN);
  assert.deepEqual({ ...r.body.source, read_at: null }, { kind: "screenwalk_registration", reference: `miadi-screenwalk:${MAIN}`, revision: 1, page_url: PAGE, video_id: V_MAIN, video_url: `https://www.youtube.com/watch?v=${V_MAIN}`, matched_by: "youtube_video_id", read_at: null });
  assert.equal(r.actor.person_id, "person:reviewer", "the request is the asking person's, in their name");
  // What a person is shown to approve carries the registration's identity, never its inventory or its names.
  assert.doesNotMatch(JSON.stringify(r), new RegExp(`${PRIVATE}|Follow-ups to delegate|SharedSpark|${KEEPER}`));
  // Nothing ran: no review, no relation, no write to the registry or to the review service.
  assert.equal(ofKind("review_operation_request").length, requests + 1);
  assert.equal(ofKind("link").length, links);
  assert.deepEqual(writes(), []);
  assert.ok(service.calls.every((c) => c.startsWith("GET")), service.calls.join(","));

  // Asked again by the same person, by another, and through the ordinary tool: still one request.
  const same = (await call(REVIEWER, "request_screenwalk_review", { screenwalk: MAIN })).data;
  assert.equal(same.request.id, r.id);
  const other = (await call(STEWARD, "request_screenwalk_review", { screenwalk: MAIN })).data;
  assert.equal(other.state, "create_waiting");
  assert.equal(other.request.id, r.id);
  assert.equal(other.names_this_registration, true);
  assert.equal(other.approval_url, d.approval_url);
  assert.equal(ofKind("review_operation_request").length, requests + 1);
  const seen = (await call(REVIEWER, "get_screenwalk", { ref: MAIN, parts: ["relations"] })).data.review;
  assert.equal(seen.state, "no_review");
  assert.equal(seen.relation.in_connector_records[0].record, r.id);
  assert.equal(seen.relation.in_connector_records[0].approval_state, "awaiting_approval");
  assert.equal(seen.relation.in_connector_records[0].review_id, null);

  // A person approves: the review service is sent the canonical video and nothing of the registration.
  const sent = [];
  const record = made.ledger.all().find((x) => x.id === r.id);
  const outcome = await executeApproved(record, { ...PEOPLE[STEWARD], token: STEWARD }, {
    config: { reviewUrl: "http://reviews.test", reviewToken: "review-token", stateDir: state },
    ledger: made.ledger,
    miadi: {},
    identify: async () => null,
    log: () => {},
    captions: async () => ({ state: "none_yet" }),
    fetchImpl: async (url, init) => {
      sent.push({ url: String(url), method: init.method, body: init.body ? JSON.parse(init.body) : undefined });
      if (String(url).endsWith("/api/reviews")) return json(201, { id: REVIEW_NEW, version: 1 });
      return json(404, {});
    },
  });
  assert.equal(outcome.outcome, "done");
  assert.deepEqual(sent[0], { url: "http://reviews.test/api/reviews", method: "POST", body: { url: `https://youtu.be/${V_MAIN}` } });
  made.ledger.append({ id: `review_operation_request:${randomUUID()}`, kind: record.kind, created_at: new Date().toISOString(), actor: record.actor, refs: record.refs, evidence_refs: [], supersedes: record.id, approval_state: "approved", state: "completed", completion_receipt: { decision: "approve", ...outcome }, body: record.body });
  // The request and its receipt keep the registration's reference and the revision that was read.
  const done = ledger().find((x) => x.id === r.id);
  assert.equal(done.body.source.reference, `miadi-screenwalk:${MAIN}`);
  assert.equal(done.body.source.revision, 1);
  assert.equal(done.completion_receipt.response.id, REVIEW_NEW);

  // The review now exists. The same step relates the two and asks for nothing more.
  service.reviews.push({ id: REVIEW_NEW, title: "The Cockpit Session", video_id: V_MAIN, latest_version: 1 });
  const related = (await call(STEWARD, "request_screenwalk_review", { screenwalk: MAIN })).data;
  assert.equal(related.state, "review_exists");
  assert.equal(related.review.review_id, REVIEW_NEW);
  assert.equal(related.relation.from_registration.state, "recorded");
  assert.equal(ofKind("review_operation_request").length, requests + 1);
  assert.deepEqual((await call(REVIEWER, "review_lookup", { query: REVIEW_NEW })).data.screenwalks.map((s) => [s.reference, s.kind]).sort(), [[`miadi-screenwalk:${MAIN}`, "link"], [`miadi-screenwalk:${MAIN}`, "review_operation_request"]]);
});

test("#1180 V5: several reviews, an unsearchable review service, a video with no id and a test record write nothing", async () => {
  resetWorld();
  const before = made.ledger.all().length;
  const two = (await call(STEWARD, "request_screenwalk_review", { screenwalk: TWO })).data;
  assert.equal(two.state, "ambiguous");
  assert.deepEqual(two.reviews.map((r) => r.review_id).sort(), [REVIEW_B, REVIEW_C]);
  assert.equal(two.review_created, false);
  const none = await call(STEWARD, "request_screenwalk_review", { screenwalk: NOVIDEO });
  assert.equal(none.data.error, "no_video_id");
  const fixture = await call(STEWARD, "request_screenwalk_review", { screenwalk: TESTWALK });
  assert.equal(fixture.data.error, "test_record");
  service.searchDown = true;
  const down = (await call(STEWARD, "request_screenwalk_review", { screenwalk: BIG })).data;
  assert.equal(down.state, "lookup_unavailable");
  assert.match(down.message, /Nothing was recorded and no request was made/);
  const seen = (await call(STEWARD, "get_screenwalk", { ref: BIG, parts: ["relations"] })).data.review;
  assert.equal(seen.state, "lookup_unavailable", "an unsearchable review service is never read as no review");
  assert.equal(made.ledger.all().length, before);
  assert.deepEqual(writes(), []);
  assert.ok(service.calls.every((c) => c.startsWith("GET")));
});

test("#1180 V6: the ordinary review operations are as they were", async () => {
  resetWorld();
  // A create for a video that has a review is still answered with that review.
  const exists = (await call(REVIEWER, "request_review_operation", { operation: "create", video: `https://youtu.be/${V_REVIEWED}` })).data;
  assert.equal(exists.state, "review_exists");
  assert.equal(exists.reviews[0].review_id, REVIEW_A);
  // A create for a video with none still waits for a person, with the body it always had.
  const asked = (await call(REVIEWER, "request_review_operation", { operation: "create", video: "https://youtu.be/DDDDDDDDDDD", intention: "An ordinary review." })).data;
  assert.equal(asked.approval_state, "awaiting_approval");
  assert.deepEqual(asked.body, { operation: "create", review_id: null, video_id: "DDDDDDDDDDD" });
  assert.deepEqual(asked.refs, ["https://youtu.be/DDDDDDDDDDD"]);
  // A YouTube URL is still a video to get_context, and a review id still a review.
  assert.equal((await call(REVIEWER, "get_context", { ref: `https://youtu.be/${V_REVIEWED}` })).data.kind, "video");
  assert.equal((await call(REVIEWER, "review_lookup", { query: REVIEW_B })).data.state, "found");
  assert.deepEqual((await call(REVIEWER, "review_lookup", { query: REVIEW_B })).data.screenwalks, []);
  assert.deepEqual(writes(), []);
});
