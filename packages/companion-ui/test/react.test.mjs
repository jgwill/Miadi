import { test } from "node:test"
import assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { CompanionCard, CompanionDialogue, CompanionOpener, buildCompanionThread, sayPlan } from "../dist/index.js"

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
  assert.match(fixed, /Open Mia for this episode/)
  assert.doesNotMatch(fixed, /<input[^>]*inputmode="numeric"/i)
  const any = html(createElement(CompanionOpener, { transport }))
  assert.match(any, /Open Mia for episode/)
  assert.match(any, /aria-label="episode number"/)
  const two = html(createElement(CompanionOpener, { transport, episode: "120", seats: ["mia", "ava"] }))
  assert.match(two, /<option value="ava">Ava<\/option>/)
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
