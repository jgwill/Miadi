// The On-the-go mode in a browser: how large its places are, what a glove's touch does, what is said and when
// (rispecs/companion-page/on-the-go.spec.md in jgwill/miadi-orchestration-kit, G1 to G14). Skipped where Playwright has no
// browser. ON_THE_GO_SHOTS=<folder> keeps a picture of each state, and takes a few minutes more.
import { after, test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createServer } from "node:http"
import { join } from "node:path"
import { EMPTY_PAGE, ON_THE_GO, soundFiles } from "../dist/on-the-go-state.js"

const pw = await import("@playwright/test").catch(() => null)
const browser = await pw?.webkit.launch().catch(() => pw.chromium.launch()).catch(() => null)
const skip = browser ? false : "no browser for Playwright here"
const DIST = join(import.meta.dirname, "../dist"), SHOTS = process.env.ON_THE_GO_SHOTS || ""
const HTML = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>html { font: 17px system-ui; } body { margin: 0; height: 100vh; }</style>
<button id="before">Before</button><companion-on-the-go name="Mia" companion="mia" place="Episode 910" lang="en"></companion-on-the-go><audio id="audio"></audio><script type="module" src="/dist/on-the-go.js"></script>`
const server = createServer((req, res) => {
  if (req.url.startsWith("/dist/")) return res.writeHead(200, { "content-type": "text/javascript" }).end(readFileSync(join(DIST, req.url.slice(6))))
  res.writeHead(200, { "content-type": "text/html" }).end(HTML)
})
await new Promise((done) => server.listen(0, "127.0.0.1", done))
after(async () => { await browser?.close(); server.closeAllConnections(); server.close() })

const page = (more = {}) => ({ ...EMPTY_PAGE, recorder: "idle", last: true, ...more })
const SIZE = Math.floor(ON_THE_GO.placeMm * ON_THE_GO.pxPerMm)

async function open(t, { width = 390, height = 664, motion = "no-preference", ...attributes } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: motion })
  t.after(() => context.close())
  const tab = await context.newPage(), broken = []
  tab.on("pageerror", (error) => broken.push(error.message))
  // The page's time moves only when a test says so, however busy the host is.
  await tab.clock.install({ time: 0 })
  await tab.goto(`http://127.0.0.1:${server.address().port}/`)
  await tab.clock.pauseAt(60_000)
  await tab.evaluate(async (attributes) => {
    await customElements.whenDefined("companion-on-the-go")
    const mode = window.mode = document.querySelector("companion-on-the-go")
    window.fired = []
    for (const name of ["record", "hold", "send", "hear", "whole-page"]) mode.addEventListener(`companion-${name}`, (event) => window.fired.push([name, ...Object.values(event.detail)].join(" ")))
    window.said = []
    mode.voice = { say: (sounds) => { window.said.push(...sounds); return Promise.resolve(true) }, stop() {}, busy: false }
    for (const [name, value] of Object.entries(attributes)) mode.setAttribute(name, value)
    mode.setAttribute("open", "")
  }, attributes)
  const place = (name) => tab.locator(`companion-on-the-go .${name}`)
  const middle = async (name) => { const box = await place(name).boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2, box] }
  // A finger as the browser tells it, so it can slip, stay and be one of two.
  const finger = (type, x, y, { id = 1, first = true } = {}) => tab.evaluate(([type, x, y, id, first]) => {
    const mode = document.querySelector("companion-on-the-go"), over = mode.shadowRoot.elementFromPoint(x, y)
    window.held ??= {}
    if (type === "pointerdown") window.held[id] = over
    const event = new PointerEvent(type, { bubbles: true, composed: true, cancelable: true, pointerId: id, isPrimary: first, pointerType: "touch", clientX: x, clientY: y })
    ;(window.held[id] ?? over ?? document.body).dispatchEvent(event)
  }, [type, x, y, id, first])
  const self = {
    tab, broken, place, middle, finger,
    tell: (more) => tab.evaluate((page) => window.mode.tell(page), page(more)),
    at: () => tab.evaluate(() => window.mode.state.at),
    fired: () => tab.evaluate(() => window.fired.splice(0)),
    said: () => tab.evaluate(() => window.said.splice(0)),
    wait: (seconds) => tab.clock.runFor(seconds * 1000),
    touch: async (name) => { const [x, y] = await middle(name); await finger("pointerdown", x, y); await finger("pointerup", x, y) },
    shot: async (name) => { if (SHOTS) await tab.screenshot({ path: join(SHOTS, `${name}.png`) }) },
  }
  await self.tell()
  await self.wait(1.2)
  return self
}

// What the page knows in each state, and what was touched to reach it.
const long = { at: 35, total: 160 }
const STATES = {
  rest: {}, first: { last: false }, recording: { recorder: "recording", seconds: 762 }, paused: { recorder: "paused", seconds: 762 }, leaving: { recorder: "recording", seconds: 762 }, sending: { recorder: "sending", seconds: 762 },
  sent: { rec: "a", way: "sent" }, waiting: { answering: "answering" }, arrived: { unheard: 12, brings: "drawing" }, more: { unheard: 1, brings: "more" }, playing: { voice: { playing: true, ...long }, brings: "drawing" }, held: { voice: { playing: false, ...long }, brings: "film" },
  offline: { recorder: "recording", seconds: 762, network: false }, kept: { rec: "a", way: "kept" }, fragile: { rec: "a", way: "fragile" }, refused: { rec: "a", way: "refused" },
  silence: { recorder: "paused", seconds: 762, mic: "silent" }, call: { recorder: "paused", seconds: 762, mic: "muted" }, stopped: { recorder: "paused", seconds: 762, mic: "stopped" },
  nothing: { nothing: "empty" }, taken: { nothing: "empty", taken: true }, nomic: { nothing: "refused" }, words: { nothing: "empty", words: true, pictures: 3 }, asis: { nothing: "silent", asIs: true }, closed: { recorder: "closed" },
}
const SIZES = { "390": [390, 664], "low": [390, 560], "lower": [390, 480], "430": [430, 800], "small": [360, 600], "side": [844, 342], "tablet": [820, 1106] }

/** Every state but `leaving`, which takes a touch, measured in the page with the device's letters at two sizes. */
function measureAll({ least, states, letters, measure }) {
  const read = new Function(`return (${measure})`)(), wrong = [], stands = {}
  for (const [at, page] of Object.entries(states)) {
    if (page) { window.mode.tell(states.rest); window.mode.tell(page) }
    for (const size of letters) {
      document.documentElement.style.fontSize = `${size}px`
      window.mode.tell(window.mode.state.page)
      const { found, stand, between, words, lines } = read(least)
      wrong.push(...found.map((line) => `${at}, letters of ${size}: ${line}`))
      if (between < 17.5) wrong.push(`${at}: ${between} px between two places`)
      // Letters that a glance reads: 20 px for what a place does, 15 px for its second line.
      if (words < 20 || lines < 15) wrong.push(`${at}, letters of ${size}: words of ${words.toFixed(1)} px, lines of ${lines.toFixed(1)} px`)
      ;(stands[size] ??= []).push(stand)
    }
    document.documentElement.style.fontSize = ""
    window.mode.tell(window.mode.state.page)
  }
  return { wrong, stands: Object.fromEntries(Object.entries(stands).map(([size, all]) => [size, [...new Set(all)]])) }
}
function measure(least) {
  const root = window.mode.shadowRoot, found = [], text = (part) => part.textContent.trim().slice(0, 40)
  const seen = [...root.querySelectorAll(".head, .strip, .place")]
  for (const part of seen) {
    const box = part.getBoundingClientRect()
    if (box.left < 0 || box.top < 0 || box.right > innerWidth + .5 || box.bottom > innerHeight + .5) found.push(`${text(part)} leaves the screen`)
    if (part.scrollWidth > part.clientWidth + 1 || part.scrollHeight > part.clientHeight + 1) found.push(`${text(part)} is cut`)
    for (const other of seen) if (other !== part) { const b = other.getBoundingClientRect(); if (box.left < b.right - .5 && b.left < box.right - .5 && box.top < b.bottom - .5 && b.top < box.bottom - .5) found.push(`${text(part)} covers ${text(other)}`) }
  }
  for (const part of root.querySelectorAll(".strip b, .strip p, .place b, .place small")) if (part.clientWidth && part.scrollWidth > part.clientWidth + 1) found.push(`${text(part)} is wider than its part`)
  // Every word stands in one piece: a word cut in two is not read at a glance.
  for (const part of root.querySelectorAll(".place b")) for (const word of part.textContent.split(" ")) {
    const range = document.createRange(), start = part.textContent.indexOf(word)
    range.setStart(part.firstChild, start); range.setEnd(part.firstChild, start + word.length)
    const box = range.getBoundingClientRect(), place = part.parentElement.getBoundingClientRect()
    if (range.getClientRects().length > 1 || box.left < place.left + 10 || box.right > place.right - 10) found.push(`the word ${word} is ${Math.round(box.width)} in ${Math.round(place.width - 24)}`)
  }
  const places = [...root.querySelectorAll(".place")], boxes = places.map((part) => part.getBoundingClientRect())
  boxes.forEach((box, n) => { if (box.width < least || box.height < least) found.push(`${text(places[n])} is ${Math.round(box.width)} by ${Math.round(box.height)}`) })
  const whole = root.querySelector(".whole").getBoundingClientRect()
  if (whole.height < 44 || whole.width < 44 || whole.top > innerHeight / 4) found.push("the way out is small, or low")
  const size = (selector) => Math.min(...[...root.querySelectorAll(selector)].filter((part) => part.textContent && part.getClientRects().length).map((part) => parseFloat(getComputedStyle(part).fontSize)))
  const words = size(".strip b, .place b"), lines = size(".strip p, .place small")
  if (document.documentElement.scrollWidth > innerWidth) found.push("the page is wider than its screen")
  return { found, stand: boxes.map((box) => [box.x, box.y, box.width, box.height].map(Math.round).join(" ")).join(" | "), words, lines, between: Math.min(boxes[1].x - boxes[0].right > 0 ? boxes[1].x - boxes[0].right : boxes[1].y - boxes[0].bottom, boxes[2].x - boxes[1].right) }
}
const measureAll_ = new Function("arg", `return (${measureAll})({ ...arg, measure: ${JSON.stringify(String(measure))} })`)
async function state(mode, name) {
  await mode.tell({})
  await mode.tell(STATES[name])
  if (name === "leaving") { await mode.wait(1.2); await mode.touch("big"); await mode.tell({ recorder: "paused", seconds: 762 }) }
}
for (const [size, [width, height]] of Object.entries(SIZES)) {
  test(`G1 and G2: at ${width} by ${height}, three places of 20 mm stand still in every state, in both languages, and no word is cut`, { skip }, async (t) => {
    const mode = await open(t, { width, height })
    const wrong = [], stands = { 17: new Set(), 22: new Set() }
    const { leaving, ...others } = Object.fromEntries(Object.entries(STATES).map(([at, more]) => [at, page(more)]))
    for (const lang of ["en", "fr"]) for (const [name, companion] of [["Mia", "mia"], ["Orpheus", "orpheus"]]) {
      await mode.tab.evaluate((about) => { for (const [key, value] of Object.entries(about)) window.mode.setAttribute(key, value) }, { lang, name, companion })
      const read = async (states) => {
        const all = await mode.tab.evaluate(measureAll_, { least: SIZE, states, letters: [17, 22] })
        wrong.push(...all.wrong.map((line) => `${lang}, ${name}, ${line}`))
        for (const [letters, places] of Object.entries(all.stands)) for (const one of places) stands[letters].add(one)
      }
      await read(others)
      await state(mode, "leaving")
      assert.equal(await mode.at(), "leaving")
      await read({ leaving: null })
      if (SHOTS && name === "Orpheus") for (const at of Object.keys(STATES)) { await state(mode, at); await mode.wait(1.2); await mode.shot(`${size}-${lang}-${at}`) }
      await mode.tell({ recorder: "sending" })
    }
    assert.deepEqual(wrong, [])
    assert.deepEqual([stands[17].size, stands[22].size], [1, 1], [...stands[17], ...stands[22]].join("\n"))
    assert.deepEqual(mode.broken, [])
  })
}

test("20 mm is one value that can change", { skip }, async (t) => {
  const mode = await open(t, { width: 430, height: 800, "place-mm": "26" })
  const { found } = await mode.tab.evaluate(measure, Math.floor(26 * ON_THE_GO.pxPerMm))
  assert.deepEqual(found, [])
})

test("G10: every word stands at 7 to 1 or more against what is behind it", { skip }, async (t) => {
  const mode = await open(t), wrong = []
  for (const at of Object.keys(STATES)) {
    await state(mode, at)
    await mode.wait(1.2)
    wrong.push(...(await mode.tab.evaluate(() => {
      const light = (color) => { const [r, g, b] = color.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b }
      const behind = (part) => { for (let up = part; up; up = up.parentElement ?? up.getRootNode().host) { const color = getComputedStyle(up).backgroundColor; if (!/, 0\)$|transparent/.test(color)) return color } return "rgb(0, 0, 0)" }
      return [...window.mode.shadowRoot.querySelectorAll("strong, .head small, .whole span, .strip b, .strip p, .strip time, .place b, .place small")].filter((part) => part.textContent && part.getClientRects().length).flatMap((part) => {
        const [a, b] = [light(getComputedStyle(part).color), light(behind(part))].sort((a, b) => b - a), ratio = (a + .05) / (b + .05)
        return ratio < 7 ? [`${part.textContent} ${ratio.toFixed(1)}`] : []
      })
    })).map((line) => `${at}: ${line}`))
  }
  assert.deepEqual([...new Set(wrong)], [])
})

test("G3: a finger that slips inside its place counts, one that leaves it does nothing, and two do nothing", { skip }, async (t) => {
  const mode = await open(t), [x, y, box] = await mode.middle("big")
  await mode.finger("pointerdown", x, y)
  assert.deepEqual(await mode.fired(), [], "nothing happens while the finger is down")
  await mode.finger("pointermove", x, box.y + box.height + 60)
  await mode.finger("pointerup", x, box.y + box.height + 60)
  assert.deepEqual(await mode.fired(), [], "it left the place")
  await mode.finger("pointerdown", x, y)
  await mode.finger("pointerdown", x + 40, y, { id: 2, first: false })
  await mode.finger("pointerup", x + 40, y, { id: 2, first: false })
  await mode.finger("pointerup", x, y)
  assert.deepEqual(await mode.fired(), [], "two fingers")
  await mode.finger("pointerdown", x, y)
  await mode.wait(9)
  await mode.finger("pointermove", box.x + 6, box.y + 6)
  await mode.finger("pointerup", box.x + 6, box.y + 6)
  assert.deepEqual(await mode.fired(), ["record false"], "however long, and however far inside")
})

test("G4: a place that has just changed takes no touch for a second, and shows it", { skip }, async (t) => {
  const mode = await open(t)
  await mode.touch("big")
  await mode.touch("big")
  await mode.tell({ recorder: "recording" })
  assert.match(await mode.place("big").getAttribute("class"), /settling/)
  await mode.touch("big")
  await mode.wait(0.8)
  await mode.touch("big")
  assert.deepEqual(await mode.fired(), ["record false"], "twice on Record is one recording")
  await mode.wait(0.3)
  assert.doesNotMatch(await mode.place("big").getAttribute("class"), /settling/)
  await mode.touch("big")
  await mode.tell({ recorder: "paused" })
  await mode.touch("big")
  assert.deepEqual([await mode.fired(), await mode.at()], [["hold true"], "leaving"], "twice on Stop does not take it back")
  const [x, y] = await mode.middle("left")
  await mode.wait(1.2)
  await mode.finger("pointerdown", x, y)
  await mode.tell({ recorder: "sending" })
  await mode.finger("pointerup", x, y)
  assert.deepEqual(await mode.fired(), [], "a place that changed under the finger does nothing")
})

test("G5: Stop holds the recording for five seconds, goes on in the same spot, and sends once at their end", { skip }, async (t) => {
  const mode = await open(t)
  await mode.tell({ recorder: "recording", seconds: 42 })
  await mode.wait(1.2)
  await mode.touch("big")
  await mode.tell({ recorder: "paused", seconds: 42 })
  await mode.wait(3)
  assert.deepEqual(await mode.fired(), ["hold true"])
  await mode.touch("big")
  assert.deepEqual(await mode.fired(), ["record true"])
  await mode.tell({ recorder: "recording", seconds: 42 })
  await mode.wait(8)
  assert.deepEqual(await mode.fired(), [])
  await mode.touch("big")
  await mode.tell({ recorder: "paused", seconds: 50 })
  await mode.wait(6)
  assert.deepEqual(await mode.fired(), ["hold true", "send recording"])
  assert.deepEqual(await mode.said(), ["down", "sending-first", "down", "sending"])
})

test("the sentences during a pause are one value that can be turned off, and the rest is still said", { skip }, async (t) => {
  const mode = await open(t, { "say-in-pause": "no" })
  assert.equal(await mode.tab.evaluate(() => window.mode.saysInPause), false)
  await mode.tell({ recorder: "recording" })
  await mode.tell({ recorder: "paused" })
  await mode.wait(31)
  await mode.touch("big")
  await mode.tell({ recorder: "paused" })
  await mode.wait(5.5)
  await mode.tell({ rec: "a", way: "sent" })
  assert.deepEqual([await mode.said(), await mode.fired()], [["sent"], ["hold true", "send recording"]])
  await mode.tab.evaluate(() => window.mode.removeAttribute("say-in-pause"))
  assert.equal(await mode.tab.evaluate(() => window.mode.saysInPause), ON_THE_GO.sayInPause)
})

test("G5 and G12: what waits to leave leaves at once when the page is hidden, and when the person takes the whole page", { skip }, async (t) => {
  for (const [leave, fired] of [
    [(mode) => mode.tab.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")) }), ["send recording"]],
    [(mode) => mode.tab.evaluate(() => window.dispatchEvent(new Event("pagehide"))), ["send recording"]],
    [async (mode) => { await mode.touch("whole"); await mode.tab.evaluate(() => window.mode.removeAttribute("open")) }, ["whole-page", "send recording"]],
  ]) {
    const mode = await open(t)
    await mode.tell({ recorder: "recording" })
    await mode.wait(1.2)
    await mode.touch("big")
    await mode.tell({ recorder: "paused" })
    await mode.wait(1)
    await mode.fired()
    await leave(mode)
    assert.deepEqual(await mode.fired(), fired)
    await mode.wait(8)
    assert.deepEqual(await mode.fired(), [], "once")
  }
})

test("G12: the touch that brings the page back touches nothing of the page", { skip }, async (t) => {
  const mode = await open(t), [x, y, box] = await mode.middle("whole")
  await mode.tab.evaluate(({ x, y, width, height }) => {
    const under = Object.assign(document.createElement("button"), { textContent: "Under", onclick: () => window.fired.push("under") })
    under.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${width}px;height:${height}px`
    document.body.append(under)
    window.mode.addEventListener("companion-whole-page", () => window.mode.removeAttribute("open"))
  }, box)
  await mode.tab.touchscreen.tap(x, y)
  await mode.tab.waitForTimeout(500)
  assert.deepEqual(await mode.fired(), ["whole-page"])
  // The page itself is touched as before.
  await mode.tab.touchscreen.tap(x, y)
  await mode.tab.waitForTimeout(500)
  assert.deepEqual(await mode.fired(), ["under"])
})

test("each touch asks the page for one thing", { skip }, async (t) => {
  const mode = await open(t)
  for (const [at, spot, fired] of [
    ["rest", "right", "hear hear"], ["playing", "left", "hear hold-voice"], ["playing", "right", "hear back"], ["held", "left", "hear go-on-voice"], ["held", "right", "hear again"], ["recording", "left", "hold false"], ["paused", "left", "record true"],
    ["paused", "big", "hold true"], ["words", "left", "send words"], ["asis", "left", "send as-is"], ["words", "big", "record false"], ["playing", "big", "record false"], ["sending", "big", ""], ["rest", "left", ""], ["closed", "big", ""], ["recording", "right", ""],
  ]) {
    await mode.tell({ recorder: "loading" })
    await mode.tell(STATES[at])
    await mode.wait(1.2)
    await mode.fired()
    await mode.touch(spot)
    assert.deepEqual(await mode.fired(), fired ? [fired] : [], `${at}, ${spot}`)
    await mode.wait(3)
  }
})

test("G14: a keyboard and a screen reader use it, and nothing moves for a person who asked for less motion", { skip }, async (t) => {
  const mode = await open(t, { motion: "reduce" })
  await mode.place("big").focus()
  await mode.tab.keyboard.press("Enter")
  assert.deepEqual(await mode.fired(), ["record false"])
  await mode.tell({ recorder: "recording", seconds: 42 })
  const heard = () => mode.tab.evaluate(() => { const root = window.mode.shadowRoot, status = root.querySelector("[role=status]"); return [status.textContent, root.querySelector(".strip").getAttribute("aria-hidden"), root.querySelector(".gone").getAnimations().length + (getComputedStyle(root.querySelector(".gone")).transitionDuration === "0s" ? 0 : 1)] })
  assert.deepEqual(await heard(), ["Recording", "true", 0])
  await mode.wait(1.2)
  await mode.tab.keyboard.press("Enter")
  await mode.tell({ recorder: "paused", seconds: 42 })
  const first = (await heard())[0]
  await mode.wait(2)
  assert.equal((await heard())[0], first, "it does not read each second")
  const names = await mode.tab.evaluate(() => [...window.mode.shadowRoot.querySelectorAll("button")].map((one) => [one.innerText.trim().replace(/\s+/g, " "), one.getAttribute("aria-disabled")]))
  assert.deepEqual(names, [["Whole page", null], ["Go on recording", "false"], ["Pause", "false"], ["Hear Mia", "true"]])
})

test("G7: the page's voice waits for the recorder, says one thing at a time, drops what is over, and gives the player back", { skip }, async (t) => {
  const mode = await open(t)
  const log = await mode.tab.evaluate(async () => {
    const { sayWhenFree } = await import("/dist/on-the-go.js")
    const log = [], audio = new EventTarget()
    let runs = true, over = false
    Object.assign(audio, { play() { log.push(`${runs ? "WHILE RECORDING " : ""}${this.src}`); setTimeout(() => this.dispatchEvent(new Event("ended")), 300); return Promise.resolve() } })
    const voice = sayWhenFree(audio, () => (runs ? { state: "recording" } : { state: "paused" }), { url: (sound) => sound, before: () => log.push("takes it"), after: () => log.push("gives it back") })
    window.voiceLog = log
    window.voice = voice
    window.set = (more) => { if ("runs" in more) runs = more.runs; if ("over" in more) over = more.over }
    void voice.say(["down", "paused"]).then((heard) => log.push(`heard ${heard}`))
    void voice.say(["sent"], { still: () => !over }).then((heard) => log.push(`heard ${heard}`))
    void voice.say(["answered"]).then((heard) => log.push(`heard ${heard}`))
    return log
  })
  assert.deepEqual(log, [])
  await mode.wait(2)
  assert.deepEqual(await mode.tab.evaluate(() => [window.voiceLog.length, window.voice.busy]), [0, true])
  await mode.tab.evaluate(() => window.set({ runs: false, over: true }))
  await mode.wait(3)
  const { log: done, busy } = await mode.tab.evaluate(() => ({ log: window.voiceLog, busy: window.voice.busy }))
  assert.deepEqual([done.filter((line) => !/^heard/.test(line)), done.filter((line) => /^heard/.test(line)), busy], [["takes it", "down", "paused", "answered", "gives it back"], ["heard true", "heard false", "heard true"], false])
  await mode.tab.evaluate(() => { window.voiceLog.length = 0; void window.voice.say(["still-paused", "sent"]).then((heard) => window.voiceLog.push(`heard ${heard}`)); window.voice.stop() })
  await mode.wait(2)
  assert.deepEqual(await mode.tab.evaluate(() => [...window.voiceLog, window.voice.busy]), ["takes it", "still-paused", "heard false", false], "a touch on Record cuts it, and nothing follows")
})

test("what is kept on the device is two yes or no, and a storage that refuses stops nothing", { skip }, async (t) => {
  const mode = await open(t)
  assert.deepEqual(await mode.tab.evaluate(async () => {
    const { rememberMode } = await import("/dist/on-the-go.js"), kept = rememberMode(localStorage), refuses = rememberMode({ getItem() { throw new Error("no") }, setItem() { throw new Error("no") }, removeItem() { throw new Error("no") } })
    const first = [kept.on, kept.explained]
    kept.on = kept.explained = refuses.on = true
    const again = rememberMode(localStorage), then = [again.on, again.explained, refuses.on]
    again.on = false
    return [first, then, kept.on, Object.keys(localStorage)]
  }), [[false, false], [true, true, false], false, ["on-the-go-explained"]])
})

test("G8: the sounds are read into memory, only those of this language and this companion", { skip }, async (t) => {
  const mode = await open(t), asked = []
  await mode.tab.route("**/sounds/**", (route) => { asked.push(new URL(route.request().url()).pathname); return route.fulfill({ status: 200, contentType: "audio/mpeg", body: "x" }) })
  const urls = await mode.tab.evaluate(async () => {
    const { loadSounds } = await import("/dist/on-the-go.js"), sounds = loadSounds("/sounds", { lang: "fr", companion: "orpheus" })
    const before = sounds.url("answered"), all = await sounds.ready
    return [before, all, sounds.url("answered").slice(0, 5), sounds.url("up").slice(0, 5)]
  })
  assert.deepEqual(urls, ["/sounds/fr/answered.orpheus.mp3", true, "blob:", "blob:"])
  assert.equal(asked.length, new Set(asked).size)
  assert.ok(asked.every((path) => /^\/sounds\/(up|down)\.wav$|^\/sounds\/fr\/[\w-]+(\.orpheus)?\.mp3$/.test(path)), asked.join(" "))
  assert.equal(asked.length, new Set(soundFiles().filter((one) => one.lang === "fr").map((one) => one.file.replace(/\.(mia|orpheus)\.mp3$/, ".mp3"))).size + 2)
})
