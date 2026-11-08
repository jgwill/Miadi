// What this suite is for: the two things a voice caller gets wrong.
//
//  1. The credential tier — a write attempted with a reader token, which the
//     server answers 401 and which used to be invisible in the error.
//  2. The episode binding — whether a record can say which episode it belongs
//     to, and whether the honest "it cannot" survives instead of being guessed.
//
// No network: fetch is injected. These are contract tests, not integration.

import assert from "node:assert/strict";
import { test } from "node:test";

import { VoiceApiClient, publishDeadlineMs } from "../src/client.js";
import { VoiceApiError, VoiceApiUnreachableError } from "../src/errors.js";
import { episodeOf, filterByEpisode, foldersForEpisodeNumber } from "../src/episode.js";
import { EPISODE_METADATA_KEY, VOICE_ROUTES, isWriteGated } from "../src/envelope.js";
import { resolveVoiceToken } from "../src/tokens.js";
import type { VoiceMessage } from "../src/envelope.js";

const EPISODE = "2026-07-27-episode-300-from-shadow-to-song";

/** The return address every publish owes. Not a fixture detail — the server
 *  refuses a publish without one, so a test that omitted it would be testing a
 *  call that cannot happen. */
const ORIGIN = {
  user: "mia",
  host: "gaia",
  cwd: "/a/src/Miadi-18",
  multiplexer: "tmux",
  session: "stcbot",
  pane: "%127",
} as const;

function message(over: Partial<VoiceMessage> = {}): VoiceMessage {
  return {
    id: "m1",
    timestamp: "2026-08-04T12:00:00.000Z",
    text: "hello",
    lang: "en",
    persona: "mia",
    audio_file: "m1.mp3",
    listened: false,
    ...over,
  };
}

/** A fetch that records what it was called with and answers a fixed response. */
function stubFetch(
  status: number,
  body: unknown,
): { fetch: (url: string, init?: RequestInit) => Promise<Response>; calls: Array<{ url: string; init?: RequestInit }> } {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  return {
    calls,
    fetch: async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      });
    },
  };
}

// ── Tokens ──────────────────────────────────────────────────────────────────

test("writer token wins over reader, and the tier is named", () => {
  const both = resolveVoiceToken({
    MIADI_API_TOKEN_WRITER: "w",
    MIADI_API_TOKEN_READER: "r",
  });
  assert.equal(both.tier, "writer");
  assert.equal(both.source, "MIADI_API_TOKEN_WRITER");

  const readerOnly = resolveVoiceToken({ MIADI_API_TOKEN_READER: "r" });
  assert.equal(readerOnly.tier, "reader");

  // Fail closed: an unset variable is not an open door.
  assert.deepEqual(resolveVoiceToken({}), { token: null, tier: "none", source: null });
  // Whitespace is not a credential.
  assert.equal(resolveVoiceToken({ MIADI_API_TOKEN_WRITER: "   " }).tier, "none");
});

test("the write-gated routes are the ones the server gates", () => {
  assert.equal(isWriteGated(VOICE_ROUTES.publish), true);
  assert.equal(isWriteGated(VOICE_ROUTES.review), true);
  assert.equal(isWriteGated(VOICE_ROUTES.listenAll), true);
  assert.equal(isWriteGated(VOICE_ROUTES.listened("m1")), true);
  assert.equal(isWriteGated(VOICE_ROUTES.messages), false);
  assert.equal(isWriteGated(VOICE_ROUTES.agents), false);
});

// ── Publish ─────────────────────────────────────────────────────────────────

test("publish sends the envelope with a bearer token and returns the record", async () => {
  const stub = stubFetch(201, { message: message({ id: "m9" }) });
  const client = new VoiceApiClient({
    baseUrl: "http://127.0.0.1:3335",
    fetch: stub.fetch,
    env: { MIADI_API_TOKEN_WRITER: "writer-token" },
  });

  const published = await client.publish({
    text: "spoken",
    episode: EPISODE,
    persona: "mia",
    origin: ORIGIN,
  });

  assert.equal(published.id, "m9");
  assert.equal(stub.calls.length, 1);
  assert.equal(stub.calls[0].url, "http://127.0.0.1:3335/api/voice/publish");
  const headers = stub.calls[0].init?.headers as Record<string, string>;
  assert.equal(headers.authorization, "Bearer writer-token");
  // The origin crosses the wire verbatim — the client adds nothing to it and
  // takes nothing away. Inventing a field here would be the client claiming an
  // address on the publisher's behalf.
  assert.deepEqual(JSON.parse(String(stub.calls[0].init?.body)), {
    text: "spoken",
    episode: EPISODE,
    persona: "mia",
    origin: ORIGIN,
  });
  assert.equal(client.canWrite, true);
});

test("a 400 for a missing return address arrives with the problems and the shape to send", async () => {
  // The publish gate answers `{ error, problems, help }`. An error that kept
  // only `error` would tell an agent it is missing something and not what — the
  // exact shape of unhelpfulness this client was written to end.
  const stub = stubFetch(400, {
    error: "origin is required — a voice nobody can answer is refused",
    problems: ["origin.cwd is missing", 'origin.session is required when multiplexer is "tmux"'],
    help: 'origin must declare where you are and how to be answered:\n  { "user": "$(whoami)" ... }',
  });
  const client = new VoiceApiClient({
    baseUrl: "http://127.0.0.1:3335",
    fetch: stub.fetch,
    env: { MIADI_API_TOKEN_WRITER: "writer-token" },
  });

  await assert.rejects(
    () => client.publish({ text: "spoken", origin: { user: "mia", multiplexer: "tmux" } }),
    (e: unknown) => {
      assert.ok(e instanceof VoiceApiError);
      assert.equal(e.status, 400);
      assert.match(e.message, /origin\.cwd is missing/);
      assert.match(e.message, /origin\.session is required/);
      assert.match(e.message, /how to be answered/);
      return true;
    },
  );
});

test("a 401 on a write-gated route names the tier and the variable to set", async () => {
  const stub = stubFetch(401, { error: "Unauthorized", message: "requires a token" });
  const client = new VoiceApiClient({
    baseUrl: "http://127.0.0.1:3335",
    fetch: stub.fetch,
    env: { MIADI_API_TOKEN_READER: "reader-token" },
  });

  assert.equal(client.canWrite, false);
  await assert.rejects(
    () => client.publish({ text: "spoken", origin: ORIGIN }),
    (e: unknown) => {
      assert.ok(e instanceof VoiceApiError);
      assert.equal(e.status, 401);
      assert.equal(e.tier, "reader");
      assert.equal(e.writeGated, true);
      assert.match(e.message, /WRITER token/);
      assert.match(e.message, /MIADI_API_TOKEN_WRITER/);
      return true;
    },
  );
});

test("an unreachable server is not reported as a status", async () => {
  const client = new VoiceApiClient({
    baseUrl: "http://127.0.0.1:3335",
    fetch: async () => {
      throw new Error("ECONNREFUSED");
    },
    env: {},
  });
  await assert.rejects(
    () => client.messages(),
    (e: unknown) => e instanceof VoiceApiUnreachableError,
  );
});

test("a missing message is null, not a throw", async () => {
  const stub = stubFetch(404, { error: "not_found" });
  const client = new VoiceApiClient({ baseUrl: "", fetch: stub.fetch, env: {} });
  assert.equal(await client.message("nope"), null);
});

// ── Addresses ───────────────────────────────────────────────────────────────

test("audioUrl prefers a direct blob url and answers null for a voiceless record", () => {
  const client = new VoiceApiClient({
    baseUrl: "http://127.0.0.1:3335",
    fetch: stubFetch(200, {}).fetch,
    env: {},
  });
  assert.equal(
    client.audioUrl(message()),
    "http://127.0.0.1:3335/api/voice/audio/m1.mp3",
  );
  assert.equal(
    client.audioUrl(message({ metadata: { audio_url: "https://blob/x.mp3" } })),
    "https://blob/x.mp3",
  );
  assert.equal(client.audioUrl(message({ audio_file: null })), null);
});

// ── Episode binding ─────────────────────────────────────────────────────────

test("a declared binding wins, a path is recognised, and neither is invented", () => {
  assert.deepEqual(episodeOf(message({ metadata: { [EPISODE_METADATA_KEY]: EPISODE } })), {
    episode: EPISODE,
    binding: "declared",
  });

  // The `chronicle:` node id resolves to the same folder.
  assert.deepEqual(
    episodeOf(message({ metadata: { [EPISODE_METADATA_KEY]: `chronicle:${EPISODE}` } })),
    { episode: EPISODE, binding: "declared" },
  );

  // How the 7-of-100 records verified 2026-08-04 name their episode: incidentally.
  assert.deepEqual(
    episodeOf(message({ project_path: `/srv/miadi/episodes/miadi-chronicle/${EPISODE}` })),
    { episode: EPISODE, binding: "path" },
  );

  // The honest answer for the other 93. Not a failure, and not a guess.
  assert.deepEqual(episodeOf(message({ project_path: "/a/src/Miadi-18" })), {
    episode: null,
    binding: "none",
  });
});

test("the top-level episode_binding is read first — the spec's home for the binding", () => {
  // jgwill/Miadi#604: episode_binding → metadata.episode → path, in that order.
  const binding = {
    schemaVersion: 1 as const,
    episode: EPISODE,
    nodeId: `chronicle:${EPISODE}`,
    method: "explicit-ref" as const,
    reason: `caller named episode "${EPISODE}" at publish; folder shape validated by the route`,
    attested: "declared" as const,
    boundAt: "2026-08-13T17:00:00.000Z",
  };

  assert.deepEqual(episodeOf(message({ episode_binding: binding })), {
    episode: EPISODE,
    binding: "declared",
  });

  // The top-level field wins over a disagreeing metadata key: metadata is the
  // caller-influenced bag, episode_binding is the server's stamp.
  assert.deepEqual(
    episodeOf(
      message({
        episode_binding: binding,
        metadata: { [EPISODE_METADATA_KEY]: "2026-01-01-episode-1-elsewhere" },
      }),
    ),
    { episode: EPISODE, binding: "declared" },
  );
});

test("an explicit null binding does not erase the older readings", () => {
  // Today's null means "the caller named nothing" — the resolvers do not run at
  // publish time yet — so the 41 metadata records and the path recognition must
  // keep resolving underneath it. No migration, backfill-READ only.
  assert.deepEqual(
    episodeOf(message({ episode_binding: null, metadata: { [EPISODE_METADATA_KEY]: EPISODE } })),
    { episode: EPISODE, binding: "declared" },
  );
  assert.deepEqual(
    episodeOf(
      message({ episode_binding: null, pwd: `/srv/miadi/episodes/miadi-chronicle/${EPISODE}` }),
    ),
    { episode: EPISODE, binding: "path" },
  );
  assert.deepEqual(episodeOf(message({ episode_binding: null })), {
    episode: null,
    binding: "none",
  });
});

test("filtering by episode keeps only what is actually bound", () => {
  const bound = message({ id: "a", metadata: { [EPISODE_METADATA_KEY]: EPISODE } });
  const byPath = message({ id: "b", pwd: `/srv/miadi/episodes/miadi-chronicle/${EPISODE}` });
  const other = message({ id: "c", metadata: { [EPISODE_METADATA_KEY]: "2026-01-01-episode-1-x" } });
  const unbound = message({ id: "d" });
  const topLevel = message({
    id: "e",
    episode_binding: {
      schemaVersion: 1,
      episode: EPISODE,
      nodeId: `chronicle:${EPISODE}`,
      method: "explicit-ref",
      reason: "caller named it",
      attested: "declared",
      boundAt: "2026-08-13T17:00:00.000Z",
    },
  });

  assert.deepEqual(
    filterByEpisode([bound, byPath, other, unbound, topLevel], EPISODE).map((m) => m.id),
    ["a", "b", "e"],
  );
});

test("an ep<NNN> reference returns every folder claiming it, never a pick", () => {
  const folders = [
    "2026-07-27-episode-300-from-shadow-to-song",
    "2026-07-28-episode-300-second-take",
    "2026-07-29-episode-301-elsewhere",
    "2026-07-30-episode-3000-far-future",
  ];
  assert.deepEqual(foldersForEpisodeNumber(folders, "ep300"), [
    "2026-07-27-episode-300-from-shadow-to-song",
    "2026-07-28-episode-300-second-take",
  ]);
  assert.deepEqual(foldersForEpisodeNumber(folders, "episode-301"), [
    "2026-07-29-episode-301-elsewhere",
  ]);
  assert.deepEqual(foldersForEpisodeNumber(folders, "not-a-ref"), []);
});

test("a bare number and a zero-padded folder resolve by number (jgwill/Miadi#920)", () => {
  const folders = [
    "2026-06-10-episode-044-teaching-academic-foundations-of-miaco",
    "2026-11-03-episode-569-ava-and-mia-are-heard",
    "2026-07-30-episode-5690-far-future",
  ];
  assert.deepEqual(foldersForEpisodeNumber(folders, "569"), ["2026-11-03-episode-569-ava-and-mia-are-heard"]);
  assert.deepEqual(foldersForEpisodeNumber(folders, "ep569"), ["2026-11-03-episode-569-ava-and-mia-are-heard"]);
  assert.deepEqual(foldersForEpisodeNumber(folders, "ep44"), ["2026-06-10-episode-044-teaching-academic-foundations-of-miaco"]);
  assert.deepEqual(foldersForEpisodeNumber(folders, "ep044"), ["2026-06-10-episode-044-teaching-academic-foundations-of-miaco"]);
  assert.deepEqual(foldersForEpisodeNumber(folders, "ep569/chapter-01"), ["2026-11-03-episode-569-ava-and-mia-are-heard"]);
  assert.deepEqual(foldersForEpisodeNumber(folders, "569abc"), []);
  assert.deepEqual(foldersForEpisodeNumber(folders, "ep569-podcast"), ["2026-11-03-episode-569-ava-and-mia-are-heard"]);
  assert.deepEqual(foldersForEpisodeNumber(folders, "episode-569-ava-and-mia"), ["2026-11-03-episode-569-ava-and-mia-are-heard"]);
  assert.deepEqual(foldersForEpisodeNumber(folders, "miadi-chronicle://569"), ["2026-11-03-episode-569-ava-and-mia-are-heard"]);
  assert.deepEqual(foldersForEpisodeNumber(folders, "ep5690x"), ["2026-07-30-episode-5690-far-future"]);
});

test("publishDialogue posts the turns to the dialogue route with a writer token", async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const client = new VoiceApiClient({
    baseUrl: "http://voice.test",
    token: "w",
    fetch: async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ dialogue: { id: "d1", of: 1, cast: ["mia"] }, turns: [], joined: { id: "j1" } }), { status: 201, headers: { "content-type": "application/json" } });
    },
  });
  const res = await client.publishDialogue({
    turns: [{ persona: "mia", text: "One track." }],
    origin: { user: "mia", host: "gaia", cwd: "/tmp", multiplexer: "tmux", session: "s" } as never,
  });
  assert.equal(calls[0]!.url, "http://voice.test/api/voice/dialogue");
  assert.equal(calls[0]!.init?.method, "POST");
  assert.equal(JSON.parse(String(calls[0]!.init?.body)).turns[0].persona, "mia");
  assert.equal(res.dialogue.id, "d1");
  assert.equal(isWriteGated("/api/voice/dialogue"), true);
});

function ndjson(lines: object[]): Response {
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      const enc = new TextEncoder();
      for (const l of lines) c.enqueue(enc.encode(JSON.stringify(l) + "\n"));
      c.close();
    },
  });
  return new Response(body, { status: 200, headers: { "content-type": "application/x-ndjson; charset=utf-8" } });
}

test("a streamed dialogue answer is read to its last line, with each turn heard on the way", async () => {
  const seen: string[] = [];
  let accept = "";
  const client = new VoiceApiClient({
    baseUrl: "http://voice.test",
    token: "w",
    fetch: async (_url, init) => {
      accept = String((init?.headers as Record<string, string>).accept);
      return ndjson([
        { event: "turn", turn: 1, of: 2, id: "t1", persona: "ava" },
        { event: "waiting", at: "x" },
        { event: "turn", turn: 2, of: 2, id: "t2", persona: "mia" },
        { event: "done", status: 201, dialogue: { id: "d", of: 2, cast: ["ava", "mia"] }, turns: [], joined: { id: "j" } },
      ]);
    },
  });
  const res = await client.publishDialogue(
    { turns: [{ persona: "ava", text: "a" }, { persona: "mia", text: "b" }], origin: {} as never },
    (e) => seen.push(e.event),
  );
  assert.equal(accept, "application/x-ndjson");
  assert.deepEqual(seen, ["turn", "waiting", "turn", "done"]);
  assert.equal(res.joined.id, "j");
  assert.equal((res as unknown as { event?: string }).event, undefined);
});

test("a streamed error line becomes a VoiceApiError that names the turns already produced", async () => {
  const client = new VoiceApiClient({
    baseUrl: "http://voice.test",
    token: "w",
    fetch: async () => ndjson([
      { event: "turn", turn: 1, of: 3, id: "t1", persona: "ava" },
      { event: "error", status: 500, error: "turn 2 of 3 was not produced: engine", produced: ["t1"] },
    ]),
  });
  await assert.rejects(
    client.publishDialogue({ turns: [{ persona: "ava", text: "a" }], origin: {} as never }),
    (e: unknown) => e instanceof VoiceApiError && e.status === 500 && /turns already produced: t1/.test(e.message),
  );
});

test("a stream that ends before its answer is an error, and a plain JSON answer is still read", async () => {
  const cut = new VoiceApiClient({ baseUrl: "http://voice.test", token: "w", fetch: async () => ndjson([{ event: "turn", turn: 1, of: 2, id: "t1", persona: "ava" }]) });
  await assert.rejects(cut.publishDialogue({ turns: [], origin: {} as never }), (e: unknown) => e instanceof VoiceApiError && e.status === 502);
  const plain = new VoiceApiClient({
    baseUrl: "http://voice.test",
    token: "w",
    fetch: async () => new Response(JSON.stringify({ dialogue: { id: "d", of: 0, cast: [] }, turns: [], joined: { id: "j2" } }), { status: 201, headers: { "content-type": "application/json" } }),
  });
  assert.equal((await plain.publishDialogue({ turns: [], origin: {} as never })).joined.id, "j2");
});

test("a publish waits as long as the server's TTS budget for that text, which grows with its length", () => {
  // 2181 characters took Edge-TTS 133 s on 2026-10-07; the old 130 s deadline gave up first.
  assert.ok(publishDeadlineMs(2181) >= 420_000 + 30_000, "never below the server's seven-minute floor");
  assert.ok(publishDeadlineMs(4000) > 4000 * 150, "above the per-character budget at the server's text limit");
  assert.ok(publishDeadlineMs(10) < publishDeadlineMs(10_000));
});
