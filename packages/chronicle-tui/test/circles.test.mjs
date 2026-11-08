import { test } from "node:test"
import assert from "node:assert/strict"
import http from "node:http"
import {
  ApiError,
  MiadiApi,
  ceremonyLines,
  circleEntries,
  closeCeremony,
  holdCeremonies,
  loadCircles,
  mayWitness,
  openCeremony,
  readCeremony,
  scrollTo,
  speak,
  splitLearnings,
  whenOf,
  witness,
  writeDiary,
} from "../dist/index.js"

const EP = "2026-09-17-episode-349-miadi-conducts-a-ceremony-its-circle-can-enter"

test("closings fold into what they close: open ceremonies first, each group newest first", () => {
  const held = holdCeremonies([
    { id: "a", type: "talking_circle", timestamp: "2026-09-01T10:00:00Z" },
    { id: "b", type: "talking_circle", timestamp: "2026-09-02T10:00:00Z" },
    { id: "c", type: "opening", timestamp: "2026-09-03T10:00:00Z" },
    { id: "z", type: "closing", closes: "c", timestamp: "2026-09-03T11:00:00Z" },
    { id: "y", type: "closing", closes: "gone", timestamp: "2026-09-04T11:00:00Z" },
  ])
  assert.deepEqual(held.map((h) => [h.ceremony.id, h.open]), [["b", true], ["a", true], ["c", false]])
  assert.equal(held[2].closing.id, "z")
})

test("the circles overlay: the episode's ceremonies, then its circles, then yours, then the others", () => {
  const entries = circleEntries({
    episode: { path: EP, number: 349 },
    held: holdCeremonies([{ id: "cer", type: "talking_circle", intentions: ["Hold it"], timestamp: "2026-09-17T10:00:00Z" }]),
    circles: [
      { id: "c1", name: "For 349", active: true, member: true, forEpisode: true },
      { id: "c2", name: "Mine", active: true, member: true, forEpisode: false },
      { id: "c3", name: "Theirs", active: true, member: false, forEpisode: false },
    ],
  })
  assert.deepEqual(
    entries.map((e) => (e.kind === "heading" ? `# ${e.text}` : e.kind === "ceremony" ? `◆ ${e.held.ceremony.id}` : `○ ${e.circle.id}`)),
    ["# Held in ep 349", "◆ cer", "# Gathered for this episode", "○ c1", "# Your circles", "○ c2", "# Other circles", "○ c3"],
  )
})

const view = (over = {}) => ({
  id: "cer",
  type: "talking_circle",
  intentions: ["Hold it"],
  present: [],
  turns: [
    { id: "t1", speaker: "node:mia", speakerName: "Mia", said: "First words\nand a second line", witnesses: [], witnessNames: [], facilitatorWitnessed: false, timestamp: "2026-09-17T10:00:00Z" },
    { id: "t2", speaker: "node:g", speakerName: "Guillaume", title: "Guillaume speaks", said: "Mine", witnesses: ["node:mia"], witnessNames: ["Mia"], facilitatorWitnessed: false, timestamp: "2026-09-17T10:05:00Z" },
  ],
  diary: [{ id: "d1", who: "Mia", phase: "ningwaab", kind: "observation", content: "Seen.", timestamp: "2026-09-17T10:06:00Z" }],
  closed: false,
  me: { id: "node:g", name: "Guillaume", member: true, facilitator: true },
  can: { speak: true, witness: true, diary: true, close: true },
  ...over,
})

test("turns become lines that know their turn, with witnesses; the closing follows them", () => {
  const now = new Date("2026-09-17T12:00:00")
  const screen = ceremonyLines(view({ closing: { learnings: ["one", "two"], timestamp: "2026-09-17T11:00:00Z" } }), "turns", 40, now)
  const text = screen.lines.map((l) => l.parts.map((p) => p.text).join(""))
  assert.match(text[0], /^1 Mia · /)
  assert.deepEqual(text.slice(1, 3), ["  First words", "  and a second line"])
  // The default title ("<name> speaks") is not repeated over the words.
  assert.ok(!text.includes("  Guillaume speaks"))
  assert.ok(text.includes("  witnessed by Mia"))
  assert.deepEqual(screen.starts, [0, 4])
  assert.equal(screen.lines[screen.starts[1]].item, 1)
  assert.ok(text.some((line) => line.startsWith("Closed ")))
  assert.ok(text.includes("  · two"))
  const diary = ceremonyLines(view(), "diary", 40, now).lines.map((l) => l.parts.map((p) => p.text).join(""))
  assert.match(diary[0], /^Mia · ningwaab · observation · /)
  assert.equal(ceremonyLines(view({ turns: [] }), "turns", 40).lines[0].parts[0].text, "No one has spoken yet.")
})

test("a scroll keeps the selected turn in view, from its first line when it is taller than the window", () => {
  const screen = { lines: Array.from({ length: 30 }, () => ({ parts: [] })), starts: [0, 10, 20], ends: [9, 19, 30] }
  assert.equal(scrollTo(screen, 0, 15, 5), 0)
  assert.equal(scrollTo(screen, 1, 0, 5), 10)
  assert.equal(scrollTo(screen, 1, 0, 20), 0)
  assert.equal(scrollTo(screen, 2, 0, 20), 10)
})

test("a turn is witnessed by someone else, once, while the ceremony is open", () => {
  const v = view()
  assert.equal(mayWitness(v, v.turns[0]), true)
  assert.equal(mayWitness(v, v.turns[1]), false, "my own turn")
  assert.equal(mayWitness(view({ turns: [{ ...v.turns[0], witnesses: ["node:g"] }] }), { ...v.turns[0], witnesses: ["node:g"] }), false, "already")
  assert.equal(mayWitness(view({ can: { ...v.can, witness: false } }), v.turns[0]), false, "closed or no seat")
})

test("learnings are lines, or separated by ' | '", () => {
  assert.deepEqual(splitLearnings("one\n two \n\nthree | four"), ["one", "two", "three", "four"])
  assert.deepEqual(splitLearnings("   "), [])
})

test("when reads as a mail client dates a message", () => {
  const now = new Date(2026, 9, 3, 15, 0)
  assert.equal(whenOf(new Date(2026, 9, 3, 9, 5).toISOString(), now), "09:05")
  assert.equal(whenOf(new Date(2026, 8, 17, 14, 30).toISOString(), now), "Sep 17 14:30")
  assert.equal(whenOf(new Date(2025, 0, 2).toISOString(), now), "Jan 2, 2025")
  assert.equal(whenOf(undefined, now), "")
})

/** The circle routes as the app answered them on 2026-10-03, with what each request carried. */
async function fakeWheel() {
  const seen = []
  const server = http.createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => (body += chunk))
    request.on("end", () => {
      seen.push({ method: request.method, url: request.url, auth: request.headers.authorization ?? null, person: request.headers["x-miadi-person-token"] ?? null, body })
      const send = (status, json) => {
        response.writeHead(status, { "content-type": "application/json" })
        response.end(JSON.stringify(json))
      }
      if (request.url === "/api/circles")
        return send(200, {
          circles: [
            { id: "circle:2:cd", name: "Other", active: true, member: false, facilitator_name: "Mia" },
            { id: "circle:1:ab", name: "Episode 349 circle\u001b[2J", active: true, member: true, facilitator_name: "Guillaume", episode_path: EP },
          ],
        })
      if (request.url === `/api/chronicle/episodes/${EP}/wheel`)
        return send(200, {
          episode: { path: EP, number: 349, title: "Miadi conducts a ceremony" },
          ceremonies: [{ id: "cer-1", type: "talking_circle", direction: "east", intentions: ["Hold the opening"], circle_id: "circle:1:ab", episode_path: EP }],
          circles: [{ id: "circle:1:ab" }],
        })
      if (request.url === "/api/ceremony/cer")
        return send(200, {
          ceremony: { id: "cer-1", type: "talking_circle", direction: "east", intentions: ["Hold the opening"], participants: ["node:mia"] },
          episode: { episode_path: EP, episode_number: 349 },
          circle: { id: "circle:1:ab", name: "Episode 349 circle", members: [{ name: "Mia", role: "member" }] },
          turns: [{ id: "t1", speaker: "node:mia", speaker_name: "Mia", prose: "I hold \u001b]8;;https://x.invalid\u0007the\u001b]8;;\u0007 east.", witnesses: [], witness_names: [] }],
          diary: [],
          closed: false,
          names: { "node:mia": "Mia" },
          me: { id: "node:g", name: "Guillaume", member: true, facilitator: true },
          can: { speak: true, witness: true, diary: true, close: true, ask: true },
        })
      if (request.method === "POST") return send(201, { ok: true, ceremony: { id: "cer-new" } })
      send(404, { error: "not_found" })
    })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  return { base: `http://127.0.0.1:${server.address().port}`, seen, close: () => new Promise((resolve) => server.close(resolve)) }
}

test("circles and a ceremony read as the person, cleaned, under the ceremony's whole id", async () => {
  const app = await fakeWheel()
  try {
    const api = new MiadiApi(app.base, { writer: "w-123", person: "p-456" })
    const index = await loadCircles(api, EP)
    assert.deepEqual(index.circles.map((c) => [c.id, c.forEpisode]), [["circle:1:ab", true], ["circle:2:cd", false]])
    assert.equal(index.circles[0].name, "Episode 349 circle")
    assert.equal(index.held[0].ceremony.id, "cer-1")
    const ceremony = await readCeremony(api, "cer")
    assert.equal(ceremony.id, "cer-1")
    assert.equal(ceremony.turns[0].said, "I hold the east.")
    assert.equal(ceremony.present[0], "Mia")
    assert.ok(app.seen.every((request) => request.auth === "Bearer p-456"))
  } finally {
    await app.close()
  }
})

test("every act in a circle goes as the person alone: never the writer token, never on behalf", async () => {
  const app = await fakeWheel()
  try {
    const api = new MiadiApi(app.base, { writer: "w-123", person: "p-456" })
    await speak(api, "cer-1", "The circle hears me.")
    await witness(api, "cer-1", "t1")
    await writeDiary(api, "cer-1", { phase: "ningwaab", entryType: "learning", content: "Learned." })
    await closeCeremony(api, "cer-1", ["one"])
    await openCeremony(api, "circle:1:ab", { type: "talking_circle", direction: "east", intention: "Again", episode_path: EP })
    const posts = app.seen.filter((request) => request.method === "POST")
    assert.deepEqual(
      posts.map((p) => p.url),
      ["/api/ceremony/cer-1/turns", "/api/ceremony/cer-1/turns/t1/witness", "/api/ceremony/cer-1/diary", "/api/ceremony/cer-1/close", "/api/circles/circle%3A1%3Aab/ceremonies"],
    )
    for (const post of posts) {
      assert.equal(post.auth, "Bearer p-456")
      assert.equal(post.person, null)
    }
    assert.deepEqual(JSON.parse(posts[0].body), { said: "The circle hears me." })
    assert.deepEqual(JSON.parse(posts[3].body), { learnings: ["one"] })
    const before = app.seen.length
    await assert.rejects(speak(new MiadiApi(app.base, { writer: "w-123" }), "cer-1", "x"), (error) => error instanceof ApiError && error.code === "person_required")
    assert.equal(app.seen.length, before, "nothing was sent without a person")
  } finally {
    await app.close()
  }
})
