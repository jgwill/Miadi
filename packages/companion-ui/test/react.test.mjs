import { test } from "node:test"
import assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { CompanionCard, CompanionDialogue, CompanionGlyphBar, CompanionOpener, COMPANION_SEATS, NOTHING_TO_RUN, NO_ROOT_CEREMONY, buildCompanionThread, sayParticipation, sayPlace, sayPlan, seatAgents } from "../dist/index.js"

const takes = Array.from({ length: 5 }, (_, i) => ({ id: `26101215000${i}`, at: `2026-10-12T15:00:0${i}Z`, text: `take ${i}`, audioPath: `captures/x/${i}.m4a` }))
const replies = takes.map((t, i) => ({ id: `r${i}`, take: t.id, text: `reply ${i}`, seat: "s", session: "episode-120-mia-companion", at: `2026-10-12T15:00:0${i}.5Z` }))
const voices = replies.map((r, i) => ({ id: `v${i}`, at: r.at, text: `reply ${i}`, persona: "mia", source: "phone-capture", src: `/a/v${i}.mp3` }))
const thread = buildCompanionThread({ takes, replies, voices })
const html = (el) => renderToStaticMarkup(el)

test("the dialogue shows the latest turns and offers the earlier ones", () => {
  const out = html(createElement(CompanionDialogue, { thread, initialTurns: 4, takeSpeaker: "William" }))
  assert.match(out, /Show 6 earlier turns/)
  assert.equal((out.match(/data-turn="/g) ?? []).length, 4)
  assert.match(out, /William/)
  assert.match(out, /Mia/)
})

test("a take plays only when the host gives its audio; a reply plays its voice", () => {
  const silent = html(createElement(CompanionDialogue, { thread, initialTurns: 0 }))
  assert.equal((silent.match(/aria-label="Play Take/g) ?? []).length, 0)
  assert.equal((silent.match(/aria-label="Play Mia/g) ?? []).length, 5)
  const heard = html(createElement(CompanionDialogue, { thread, initialTurns: 0, takeAudioUrl: (t) => `/f/${t.audioPath}` }))
  assert.equal((heard.match(/aria-label="Play Take/g) ?? []).length, 5)
})

test("a message written without a recording says so, and so does the reply that answers it", () => {
  const own = buildCompanionThread({ takes: [{ id: "261012150009", at: "2026-10-12T15:00:09Z", text: "typed", written: true }], replies: ["10", "11"].map((s) => ({ id: s, take: "261012150009", text: "read", seat: "s", at: `2026-10-12T15:00:${s}Z` })), voices: [] })
  const out = html(createElement(CompanionDialogue, { thread: own, initialTurns: 0, takeAudioUrl: (t) => (t.audioPath ? `/f/${t.audioPath}` : null) }))
  assert.match(out, />written</)
  assert.match(out.replaceAll("<!-- -->", ""), /answers the message of/)
  assert.doesNotMatch(out, /aria-label="Play Take/)
  assert.doesNotMatch(html(createElement(CompanionDialogue, { thread, initialTurns: 0 })), />written</)
})

test("the card shows the latest exchange, the way to the whole conversation and the host's links", () => {
  const out = html(createElement(CompanionCard, {
    thread,
    conversationHref: "/chronicle/ep/companion",
    links: [{ label: "Record a take", href: "https://gaia:8443/?episode=ep", external: true }],
  }))
  assert.equal((out.match(/data-turn="/g) ?? []).length, 2)
  assert.match(out, /href="\/chronicle\/ep\/companion"/)
  assert.match(out, /target="_blank"/)
  assert.match(out, /5 takes · 5 replies/)
})

test("an opener given its episode asks no number; one without asks for it", () => {
  const transport = { open: async () => ({}) }
  const fixed = html(createElement(CompanionOpener, { transport, episode: "120" }))
  assert.match(fixed, /Open <select[^>]*aria-label="companion seat"/)
  assert.match(fixed, /<\/select> for this episode/)
  assert.deepEqual(COMPANION_SEATS, ["mia", "orpheus"], "the seats tide opens")
  assert.doesNotMatch(fixed, /<input[^>]*inputmode="numeric"/i)
  assert.match(html(createElement(CompanionOpener, { transport, episode: "120", seats: ["mia"] })), /Open Mia for this episode/)
  const any = html(createElement(CompanionOpener, { transport, seats: ["mia"] }))
  assert.match(any, /Open Mia</)
  assert.doesNotMatch(any, /for episode/)
  assert.match(any, /aria-label="episode number"/)
  const two = html(createElement(CompanionOpener, { transport, episode: "120", seats: ["mia", "ava"] }))
  assert.match(two, /<option value="ava">Ava<\/option>/)
})

test("a door that stands in a ceremony chooses it first, and links the host's own pages for a new circle or ceremony", () => {
  const transport = { open: async () => ({}) }
  const places = {
    ceremonies: [{ id: "root-0001", name: "Talking circle, 8 Dec", root: true }, { id: "other-0002", name: "Talking circle, 16 Dec" }],
    newCircleHref: "/circles/new?episode_path=ep", newCeremonyHref: "/ceremony/new?episode_path=ep",
  }
  const here = html(createElement(CompanionOpener, { transport, episode: "120", ceremony: "other-0002", places }))
  assert.match(here, /in this ceremony/)
  assert.match(here, /<option value="other-0002" selected="">in Talking circle, 16 Dec<\/option>/, "the title already says it is this one")
  const circle = html(createElement(CompanionOpener, { transport, episode: "120", ceremony: "other-0002", scope: "in this circle", places }))
  assert.match(circle, /<\/select> in this circle/)
  assert.doesNotMatch(circle, /this ceremony/)
  assert.match(here, /<option value="root-0001">in Talking circle, 8 Dec · root<\/option>/)
  assert.match(here, /href="\/circles\/new\?episode_path=ep"[^>]*>a new talking circle/)
  assert.match(here, /href="\/ceremony\/new\?episode_path=ep"[^>]*>a new ceremony/)
  const room = html(createElement(CompanionOpener, { transport, episode: "120", places }))
  assert.match(room, /<option value="root-0001" selected="">/, "the root ceremony is where a seat goes when none is chosen")
  const bare = html(createElement(CompanionOpener, { transport, episode: "120" }))
  assert.doesNotMatch(bare, /data-companion-places/)
})

test("an episode with no root ceremony is refused in words, and nothing is offered to run", () => {
  const plan = { state: NO_ROOT_CEREMONY, session: "episode-550-mia-companion", ceremony: null, refusal: "Episode 550 has no root ceremony. It gets one when its Root Circle is opened, in the episode's room" }
  assert.equal(sayPlan(plan), "Episode 550 has no root ceremony. It gets one when its Root Circle is opened, in the episode's room. Nothing is opened.")
  assert.ok(NOTHING_TO_RUN.includes(plan.state))
  assert.equal(sayPlace(plan), "")
  assert.equal(sayPlace({ ceremony: { id: "a", root: true } }), "In the episode's root ceremony.")
  assert.equal(sayPlace({ ceremony: { id: "b" }, episode: { starts: true } }, { ceremonies: [{ id: "b", name: "the ceremony of 8 Dec" }] }), "In the ceremony of 8 Dec. A new conversation starts there.")
  assert.equal(sayPlace({ ceremony: { id: "b", root: true }, episode: { starts: true } }, undefined, "b"), "In this ceremony, the episode's root. A new conversation starts there.")
  assert.match(sayPlan({ state: "create", session: "s", episode: { conversation: "2612222215-orpheus" } }, "orpheus"), /in its conversation's folder, in the ceremony, starts Orpheus/)
})

test("a companion that is another agent than its account says that it takes part under its own name, or why it does not", () => {
  const plan = { state: "create", session: "s" }
  assert.deepEqual(sayParticipation({ ...plan, participation: { held: true, as: "Orpheus" } }), { held: true, said: "Orpheus takes part under its own name." })
  const why = "Orpheus has no node on the medicine wheel yet"
  assert.deepEqual(sayParticipation({ ...plan, participation: { held: false, why } }), { held: false, said: why })
  assert.equal(sayParticipation({ ...plan, participation: { held: true } }), null, "Mia signs with her own account: nothing to say")
  assert.equal(sayParticipation(plan), null, "an older tide says nothing of it")
  // Where the plan does nothing, nobody takes part. The seat that already listens does.
  const orpheus = { session: "s", participation: { held: true, as: "Orpheus" } }
  for (const state of NOTHING_TO_RUN) assert.equal(sayParticipation({ ...orpheus, state })?.held, state === "re-arm: already listening" ? true : undefined, state)
})

test("the plan is said with the seat tide declares", () => {
  const said = sayPlan({ state: "create", session: "episode-7-ava-companion", seat: { key: "ava", plugin: "ava-companion", listener: "/ava-listen" } })
  assert.equal(said, "Creates tmux session episode-7-ava-companion in the episode folder, starts Ava with the ava-companion plugin, arms /ava-listen and sends the starter prompt.")
})

test("a reply without a voice is called unvoiced only when the voices were read", () => {
  const bare = buildCompanionThread({ replies: [{ id: "r", take: null, text: "words", seat: "", at: "2026-10-12T15:00:00Z" }] })
  assert.match(html(createElement(CompanionDialogue, { thread: bare })), /Not voiced\./)
  const unknown = html(createElement(CompanionDialogue, { thread: bare, voicesRead: false }))
  assert.doesNotMatch(unknown, /Not voiced\./)
  assert.match(unknown, /could not be read just now/)
})

test("the glyph bar draws one pressable glyph per agent with a seat, pressed when its opener shows", () => {
  const agents = [
    { key: "mia", name: "Mia", glyph: "🧠", role: "Recursive DevOps Architect", seat: true },
    { key: "miette", name: "Miette", glyph: "🌸", role: null, seat: false },
    { key: "ava", name: "Ava", glyph: "", seat: true },
  ]
  assert.deepEqual(seatAgents(agents).map((a) => a.key), ["mia"], "no seat or no glyph: not drawn")
  const closed = html(createElement(CompanionGlyphBar, { agents, open: null, onToggle: () => {} }))
  assert.match(closed, /data-companion-glyph="mia"/)
  assert.match(closed, /aria-pressed="false"/)
  assert.match(closed, /aria-label="Open Mia"/)
  assert.doesNotMatch(closed, /miette/)
  const open = html(createElement(CompanionGlyphBar, { agents, open: "mia", onToggle: () => {} }))
  assert.match(open, /aria-pressed="true"/)
  assert.match(open, /aria-label="Hide Mia"/)
  assert.equal(html(createElement(CompanionGlyphBar, { agents: agents.slice(1, 2), open: null, onToggle: () => {} })), "")
})

const person = { name: "Guillaume", role: "person" }
const mia = { name: "Mia", role: "agent" }
const markThread = buildCompanionThread({
  replies: [{ id: "rv", take: null, text: "Said aloud.", seat: "s", at: "2026-10-20T03:35:00Z", mark: { id: "m-1", doc: "/srv/ep/diagrams/screenwalk.smdf.json" } }],
  voices: [{ id: "v", at: "2026-10-20T03:35:01Z", text: "Said aloud.", persona: "mia", source: "phone-capture", src: "/a/v.mp3" }],
  marks: [
    {
      id: "m-1", doc: "/srv/ep/diagrams/screenwalk.smdf.json", drawing: "screenwalk.smdf.json", title: "Screenwalk",
      elements: ["state:Recorded", "event:Upload", "state:Published"], text: "Where does it go public?", author: person,
      at: "2026-10-20T03:28:00Z", lastAt: "2026-10-20T03:33:00Z", status: "answered",
      replies: [{ author: mia, text: "At Published, after Upload.", at: "2026-10-20T03:33:00Z" }],
    },
    {
      id: "m-2", doc: "/srv/ep/diagrams/screenwalk.erdf.json", drawing: "screenwalk.erdf.json", title: "ScreenwalkRecords",
      elements: [], area: true, text: "And this?", author: person, at: "2026-10-20T03:44:00Z", lastAt: "2026-10-20T03:44:00Z", status: "open", replies: [],
    },
  ],
})

test("a mark is drawn with what it points at, its words, Mia's thread and where it stands, never with a play button or thumbs", () => {
  const out = html(createElement(CompanionDialogue, { thread: markThread, initialTurns: 0, readerMarks: true }))
  assert.equal((out.match(/data-turn="mark"/g) ?? []).length, 2)
  assert.match(out, /<strong[^>]*>You<\/strong> marked <strong>Recorded, Upload and Published<\/strong> on <strong>Screenwalk<\/strong>/)
  assert.match(out, /Where does it go public\?/)
  assert.match(out, /At Published, after Upload\./)
  assert.match(out, /data-mark-standing=""[^>]*>answered</)
  assert.match(out, /data-mark-standing=""[^>]*>waits for Mia</)
  assert.match(out, /marked <strong>an area<\/strong> on <strong>ScreenwalkRecords<\/strong>/)
  assert.match(out, /href="#turn-rv"[^>]*>also answered by voice/)
  assert.doesNotMatch(out, /See it on the drawing/, "no host handler, no button")
  const marks = out.split('data-turn="mark"').slice(1).map((part) => part.split("<article")[0])
  for (const part of marks) {
    assert.doesNotMatch(part, /aria-label="(Play|Pause)/)
    assert.doesNotMatch(part, /👍|👎/u)
    assert.doesNotMatch(part, /\p{Extended_Pictographic}/u, "drawn icons only")
  }
})

test("a reply that answers a mark says so, and a mark offers the drawing when the host can open it", () => {
  const out = html(createElement(CompanionDialogue, { thread: markThread, initialTurns: 0, readerMarks: true, onOpenMark: () => {}, canOpenMark: (m) => m.drawing !== "screenwalk.erdf.json" }))
  assert.match(out, /data-answers-mark="m-1"[^>]*>.*answers your mark on Recorded, Upload and Published/)
  assert.equal((out.match(/See it on the drawing/g) ?? []).length, 1)
  const reader = html(createElement(CompanionDialogue, { thread: markThread, initialTurns: 0 }))
  assert.match(reader, /<strong[^>]*>Guillaume<\/strong> marked/)
  assert.match(reader, /answers Guillaume&#x27;s mark on/)
})

test("the card says what the drawings hold, even when it shows only the latest turns", () => {
  const out = html(createElement(CompanionCard, { thread: { ...markThread, turns: markThread.turns.slice(-1) }, latest: 2 }))
  assert.match(out, /1 reply · 2 marks/)
  assert.match(out, /data-companion-marks="2"/)
  assert.match(out, /1 mark on Screenwalk: answered by Mia · 1 mark on ScreenwalkRecords: waiting for Mia/)
  assert.doesNotMatch(out, /No conversation with a companion yet/)
  const empty = html(createElement(CompanionCard, { thread: { ...markThread, turns: [] } }))
  assert.doesNotMatch(empty, /No conversation with a companion yet/)
  assert.match(empty, /1 mark on Screenwalk/)
  assert.match(html(createElement(CompanionCard, { thread: buildCompanionThread({}) })), /No conversation with a companion yet/)
})

test("a related card is named by its label, so a reading tool never shows a cut address in its place", () => {
  const href = "https://miadi-review-service.vercel.app/review/a425d070-fc40-43a1-8a26-024a290e8c95"
  const withCard = buildCompanionThread({
    takes: takes.slice(0, 1),
    replies: [{ ...replies[0], related: [{ label: "Cockpit review", href, kind: "review" }] }],
    voices: voices.slice(0, 1),
  })
  const out = html(createElement(CompanionDialogue, { thread: withCard, initialTurns: 2 }))
  assert.match(out, new RegExp(`<a href="${href}"[^>]*aria-label="Cockpit review"[^>]*>Cockpit review</a>`))
})

test("the plan says the model and Code Mode a seat starts on (jgwill/Miadi#1082)", async () => {
  const { sayLaunch } = await import("../dist/index.js")
  const models = [{ id: "claude-fable-5-2", name: "Fable 5.2" }]
  const launch = "export CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1; miacompanionyolo -n episode-575-mia-companion --model claude-fable-5-2; unset CLAUDE_CODE_EXPERIMENTAL_CODE_MODE"
  assert.equal(sayLaunch({ state: "create", launch }, models), "on Fable 5.2, in Code Mode")
  assert.equal(sayLaunch({ state: "re-arm: launch in the existing shell", launch: "miacompanionyolo -n s --model claude-opus-5-5" }, models), "on claude-opus-5-5")
  assert.equal(sayLaunch({ state: "re-arm: already listening", launch }, models), "", "a seat that listens starts nothing")
  assert.equal(sayLaunch({ state: "create", launch: "miacompanionyolo -n s" }, models), "")
})
