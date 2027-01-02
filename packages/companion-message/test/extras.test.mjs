// The box itself, in a browser, against the package's own handler (jgwill/Miadi#1485). Skipped where Playwright has no
// browser. EXTRAS_SHOTS=<folder> keeps a picture of each state.
import { after, test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { MAX_PICTURE_BYTES, MAX_SOUND_BYTES, MAX_TEXT_CHARS } from "../dist/index.js"
import { MessageDrafts, messageHandler } from "../dist/node.js"

const pw = await import("@playwright/test").catch(() => null)
const browser = await pw?.webkit.launch().catch(() => pw.chromium.launch()).catch(() => null)
const skip = browser ? false : "no browser for Playwright here"
after(() => browser?.close())

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")
const DIST = join(import.meta.dirname, "../dist")
const PAGE = `<!doctype html><meta name="viewport" content="width=device-width"><body style="background:#151515;color:#f9f9f9;font:16px system-ui">
<companion-extras base="/api/messages"></companion-extras><script type="module" src="/dist/extras.js"></script>`

async function open(t, attributes = "") {
  const base = mkdtempSync(join(tmpdir(), "companion-extras-"))
  const drafts = new MessageDrafts(join(base, "drafts")), handle = messageHandler({ drafts, basePath: "/api/messages" })
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1")
    if (url.pathname === "/") return res.writeHead(200, { "content-type": "text/html" }).end(PAGE.replace("<companion-extras ", `<companion-extras ${attributes} `))
    if (url.pathname.startsWith("/dist/")) return res.writeHead(200, { "content-type": "text/javascript" }).end(readFileSync(join(DIST, url.pathname.slice(6))))
    const body = []
    for await (const piece of req) body.push(piece)
    const answer = await handle(new Request(url, { method: req.method, headers: req.headers, ...(req.method === "POST" ? { body: Buffer.concat(body) } : {}) }))
    res.writeHead(answer?.status ?? 404, { "content-type": answer?.headers.get("content-type") ?? "text/plain" }).end(answer ? Buffer.from(await answer.arrayBuffer()) : "")
  })
  await new Promise((done) => server.listen(0, "127.0.0.1", done))
  const context = await browser.newContext({ viewport: { width: 390, height: 664 } })
  t.after(async () => { await context.close(); server.closeAllConnections(); server.close(); rmSync(base, { recursive: true, force: true }) })
  const page = await context.newPage()
  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  await page.locator(".plus").click()
  const element = page.locator("companion-extras")
  const text = (selector) => page.locator(selector).textContent()
  const says = (selector, words) => page.waitForFunction(([s, w]) => document.querySelector("companion-extras").shadowRoot.querySelector(s).textContent.includes(w), [selector, words])
  const until = async (is) => { for (let n = 0; n < 200 && !is(); n += 1) await page.waitForTimeout(50); assert.ok(is(), "the host has it") }
  return {
    page, drafts, text, says, until,
    write: (words) => page.locator("textarea").fill(words),
    add: (...files) => page.locator("input.pictured").setInputFiles(files.map(([name, buffer, mimeType = "image/png"]) => ({ name, buffer, mimeType }))),
    hear: (name, buffer, mimeType = "audio/mpeg") => page.locator("input.heard").setInputFiles({ name, buffer, mimeType }),
    set: (name, on) => element.evaluate((node, [name, on]) => node.toggleAttribute(name, on), [name, on]),
    events: async (name) => { await element.evaluate((node, name) => { window.seen = []; node.addEventListener(name, (event) => window.seen.push(event.detail.file ? { name: event.detail.name, size: event.detail.file.size, type: event.detail.file.type } : event.detail)) }, name); return () => page.evaluate(() => window.seen) },
    message: () => element.evaluate((node) => node.message),
    seal: () => element.evaluate((node) => { const id = node.seal(); return { id, empty: node.empty, words: node.shadowRoot.querySelector("textarea").value.length } }),
    flush: (id) => element.evaluate((node, id) => node.flush(id), id),
    shot: async (name) => { if (process.env.EXTRAS_SHOTS) await page.screenshot({ path: join(process.env.EXTRAS_SHOTS, `${name}.png`) }) },
  }
}
const words = (count) => "The upper path stays dry. ".repeat(Math.ceil(count / 26)).slice(0, count - 1) + "."

test("the box says how much is left near the limit, and how much is too much past it, and cuts nothing", { skip }, async (t) => {
  const box = await open(t), id = await box.message()
  await box.write(words(MAX_TEXT_CHARS * 0.9 - 1))
  assert.equal(await box.text(".limit"), "", "far from it, nothing is said")
  await box.write(words(MAX_TEXT_CHARS - 1500))
  assert.equal(await box.text(".limit"), "1,500 characters left.")
  await box.shot("near-the-limit")
  await box.until(() => box.drafts.read(id).text.length === MAX_TEXT_CHARS - 1500)
  await box.write(words(MAX_TEXT_CHARS + 1))
  assert.match(await box.text(".limit"), /^1 character too many\. One message takes 20,000\. Make it shorter, or it stays here when your recording goes\.$/)
  await box.shot("over-the-limit")
  assert.equal(await box.page.locator("textarea").evaluate((node) => node.value.length), MAX_TEXT_CHARS + 1)
  await box.page.waitForTimeout(1200) // the box sends what was typed after 800 ms
  assert.equal(await box.text(".note"), "", "and it does not say that these words go with the recording")
  await box.write(words(MAX_TEXT_CHARS))
  assert.equal(await box.text(".limit"), "0 characters left.")
  await box.until(() => box.drafts.read(id).text.length === MAX_TEXT_CHARS)
})

test("words over the limit stay in the box when the recording goes, and the host keeps no first part of them", { skip }, async (t) => {
  const box = await open(t), first = await box.message()
  await box.write(words(300))
  await box.until(() => box.drafts.read(first).text.length === 300)
  await box.add(["arrow.png", PNG])
  await box.write(words(MAX_TEXT_CHARS + 40))
  const closed = await box.seal()
  assert.deepEqual(closed, { id: first, empty: false, words: MAX_TEXT_CHARS + 40 })
  await box.flush(first)
  const went = box.drafts.read(first)
  assert.deepEqual([went.text, went.pictures.map((picture) => picture.name)], ["", ["arrow.png"]])
  assert.equal(await box.text(".note"), "These words did not go with your recording: there were too many.")
  assert.equal(await box.page.locator(".panel").isVisible(), true, "and they are in sight")
  await box.shot("words-that-stayed")
  // After a reload they are still there. Made shorter, they go with the next recording.
  await box.page.reload()
  await box.page.locator(".plus").click()
  await box.says(".limit", "40 characters too many.")
  await box.write(words(200))
  const next = await box.seal()
  assert.deepEqual([next.empty, next.words, next.id === first], [true, 0, false])
  await box.flush(next.id)
  assert.equal(box.drafts.read(next.id).text.length, 200)
  assert.equal(await box.text(".note"), "")
})

test("words over the limit with nothing else name no message for the recording", { skip }, async (t) => {
  const box = await open(t)
  await box.write(words(MAX_TEXT_CHARS + 1))
  assert.deepEqual(await box.seal(), { id: "", empty: false, words: MAX_TEXT_CHARS + 1 })
  assert.match(await box.text(".note"), /^These words did not go with your recording/)
})

test("the note keeps every refusal until the message is closed, whatever is added after", { skip }, async (t) => {
  const box = await open(t), id = await box.message()
  const refusals = ["Not added: large.png is over 20 MB.", "Not added: notes.txt is not a PNG, JPEG, WebP or GIF picture.",
    "drawing.png was not taken: a message takes PNG, JPEG, WebP and GIF pictures.", "empty.png was not taken: the picture arrived empty."]
  await box.add(["large.png", Buffer.alloc(MAX_PICTURE_BYTES + 1)], ["notes.txt", Buffer.from("notes"), "text/plain"], ["drawing.png", Buffer.from("not a picture")], ["empty.png", Buffer.alloc(0)], ["one.png", PNG])
  await box.says(".note", "empty.png")
  await box.add(["two.png", Buffer.concat([PNG, PNG])])
  await box.until(() => box.drafts.read(id).pictures.length === 2)
  assert.deepEqual((await box.text(".note")).split("\n"), refusals)
  assert.equal(await box.page.locator(".thumb").count(), 2, "what was refused is not shown as added")
  await box.shot("refusals")
  // The host does not answer: that is said after them, and taken back when it does.
  await box.page.route("**/api/messages/**", (route) => route.abort())
  await box.write("Look at the arrow.")
  await box.says(".note", "Kept on this device. It goes with your recording.")
  assert.deepEqual((await box.text(".note")).split("\n").slice(0, 4), refusals)
  await box.page.unroute("**/api/messages/**")
  await box.write("Look at the second arrow.")
  await box.until(() => box.drafts.read(id).text === "Look at the second arrow.")
  await box.page.waitForFunction(() => !document.querySelector("companion-extras").shadowRoot.querySelector(".note").textContent.includes("Kept"))
  assert.deepEqual((await box.text(".note")).split("\n"), refusals)
  assert.equal((await box.seal()).empty, true)
  assert.equal(await box.text(".note"), "")
})

const MP3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(2000, 7)])

test("written words can be sent without a recording, and only words can", { skip }, async (t) => {
  const box = await open(t)
  const send = box.page.locator(".send")
  assert.equal(await send.isVisible(), false, "while a recording runs, the box goes with it")
  assert.equal(await box.page.locator(".sounded").isVisible(), false, "a host that takes no sound file offers none")
  await box.set("send", true)
  assert.equal(await box.page.locator("textarea").getAttribute("placeholder"), "Write a message, or words that go with your recording")
  assert.equal(await send.isDisabled(), true)
  await box.add(["arrow.png", PNG])
  assert.equal(await send.isDisabled(), true, "a picture with no words is not a message")
  await box.write("Look at the arrow.")
  const sent = await box.events("extras-send")
  assert.ok((await send.boundingBox()).height >= 44)
  await box.shot("written")
  await send.click()
  assert.deepEqual(await sent(), [{ message: await box.message() }])
  assert.equal(await box.page.locator("companion-extras").evaluate((node) => node.written), true)
  await box.write(words(MAX_TEXT_CHARS + 1))
  assert.equal(await send.isDisabled(), true)
})

test("a chosen sound file goes with the next recording by itself, as a picture does", { skip }, async (t) => {
  const box = await open(t, "sounds send"), id = await box.message()
  assert.match(await box.text(".hint"), /m4a, mp3, wav, ogg or webm, up to 100 MB/)
  await box.hear("a walk.mp3", MP3)
  await box.until(() => box.drafts.sounds(id).length === 1)
  assert.deepEqual(readFileSync(box.drafts.sounds(id)[0].path), MP3)
  assert.equal(await box.text(".plus span"), "1 added")
  const line = () => box.text(".sounds p"), now = box.page.getByRole("button", { name: "Send it now, as if I had just said it" })
  assert.equal(await line(), "It goes with your next recording, or with words: write some, then touch Send.")
  assert.deepEqual([await box.page.locator(".send").isDisabled(), await box.page.locator(".hint").isVisible(), await now.count()], [true, false, 1])
  assert.ok((await now.boundingBox()).height >= 44)
  assert.ok(await box.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await box.shot("a-sound-file")
  // Still there after a reload.
  await box.page.reload()
  await box.page.locator(".plus").click()
  await box.page.locator(".sound .name", { hasText: "a walk.mp3" }).waitFor()
  await box.write("Is it the same?")
  assert.equal(await line(), "It goes with these words when you touch Send, or with your next recording.")
  await box.write("")
  // The person touches Record, speaks, and the recording ends.
  await box.set("send", false)
  assert.deepEqual([await line(), await now.count()], ["It goes with your recording.", 0])
  assert.deepEqual(await box.seal(), { id, empty: true, words: 0 })
  await box.flush(id)
  assert.deepEqual([box.drafts.sounds(id).map((sound) => sound.name), await box.page.locator(".sound").count(), await box.text(".plus span")], [["a walk.mp3"], 0, "Add"])
})

test("a sound file sent now leaves the message, and the host's copy of it too", { skip }, async (t) => {
  const box = await open(t, "sounds send"), id = await box.message()
  const said = await box.events("extras-sound"), now = box.page.getByRole("button", { name: "Send it now, as if I had just said it" })
  await box.write("Listen to this.")
  await box.hear("a walk.mp3", MP3)
  await box.until(() => box.drafts.sounds(id).length === 1)
  // The network is away when it is touched: the message cannot go before the host dropped its copy, or it would go twice.
  await box.page.route("**/sounds/*", (route) => (route.request().method() === "DELETE" ? route.abort() : route.continue()))
  await now.click()
  assert.deepEqual(await said(), [{ name: "a walk.mp3", size: MP3.length, type: "audio/mpeg" }])
  assert.equal(await box.page.locator(".sound").count(), 0)
  await box.seal()
  await assert.rejects(box.flush(id))
  await box.page.unroute("**/sounds/*")
  await box.flush(id)
  assert.deepEqual([box.drafts.read(id).text, box.drafts.sounds(id)], ["Listen to this.", []])
  // Taken off with its cross, it leaves the host as well.
  await box.page.locator(".plus").click()
  await box.hear("a walk.mp3", MP3)
  const next = await box.message()
  await box.until(() => box.drafts.sounds(next).length === 1)
  await box.page.locator(".sound .off").click()
  await box.until(() => box.drafts.sounds(next).length === 0)
  assert.equal(await box.text(".note"), "")
})

// An invented file with no note (jgwill/Miadi#1524).
const MIDI = Buffer.from("4d546864000000060000000101e04d54726b0000000400ff2f00", "hex")

test("a MIDI file the person chose, or one the page attaches, goes with the message and is never sent as something said", { skip }, async (t) => {
  const box = await open(t, "sounds send"), id = await box.message()
  const attach = (name, bytes) => box.page.locator("companion-extras").evaluate((node, [name, bytes]) => node.attach(new File([new Uint8Array(bytes)], name)).then(() => "", (error) => error.message), [name, [...bytes]])
  await box.hear("chosen.mid", MIDI, "audio/midi")
  await box.page.locator(".sound .name", { hasText: "chosen.mid" }).waitFor()
  assert.equal(await attach("played.mid", Buffer.concat([MIDI, MIDI])), "")
  await box.until(() => box.drafts.sounds(id).length === 2)
  assert.deepEqual(box.drafts.sounds(id).map(({ name, type }) => [name, type]), [["chosen.mid", "audio/midi"], ["played.mid", "audio/midi"]])
  assert.deepEqual([await box.text(".plus span"), await box.page.locator(".plus").getAttribute("title"), await box.page.locator(".sound .now").count()], ["2 added", "2 MIDI files", 0])
  await box.shot("midi-files")
  assert.match(await attach("words.mid", Buffer.from("these are only words")), /^Not added: words\.mid is not an m4a/)
  assert.equal(await attach("a walk.mp3", MP3), "")
  assert.equal(await box.page.locator(".sound .now").count(), 1, "a sound file still can be")
  assert.equal(await attach("fourth.mid", MIDI), "Not added: a message takes 3 sound files.")
  assert.equal(await box.text(".note"), "", "the page says why, where the person asked for it")
})

test("the page's own button stands beside the others, as large as they are", { skip }, async (t) => {
  const box = await open(t, "sounds send")
  await box.page.locator("companion-extras").evaluate((node) => { node.innerHTML = '<button slot="add" type="button">Play a keyboard</button>' })
  const own = await box.page.getByRole("button", { name: "Play a keyboard" }).boundingBox(), sound = await box.page.getByRole("button", { name: "Add a sound file" }).boundingBox()
  assert.ok(own.height >= 44 && Math.abs(own.height - sound.height) < 2, JSON.stringify({ own, sound }))
  await box.page.locator("companion-extras").evaluate((node) => { node.firstChild.hidden = true })
  assert.equal(await box.page.getByRole("button", { name: "Play a keyboard" }).isVisible(), false)
  assert.ok(await box.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
})

test("a file the host refuses after the message has left is said, with the box open", { skip }, async (t) => {
  const box = await open(t, "sounds send"), id = await box.message()
  let answer
  const asked = new Promise((done) => { answer = done })
  await box.page.route("**/sounds?*", async (route) => { await asked; await route.fulfill({ status: 422, contentType: "application/json", body: JSON.stringify({ error: "this file holds 7 seconds without sound" }) }) })
  await box.hear("empty.mp3", MP3)
  await box.page.locator(".sound .name", { hasText: "empty.mp3" }).waitFor()
  await box.seal()
  assert.equal(await box.page.locator(".panel").isVisible(), false)
  answer()
  await box.flush(id)
  assert.equal(await box.text(".note"), "empty.mp3 was not taken: this file holds 7 seconds without sound.")
  assert.equal(await box.page.locator(".panel").isVisible(), true)
})

test("what is no sound file, or is too large, is refused at once in words", { skip }, async (t) => {
  const box = await open(t, "sounds send")
  await box.hear("notes.mp3", Buffer.from("these are only words"))
  await box.says(".note", "notes.mp3")
  assert.equal(await box.text(".note"), "Not added: notes.mp3 is not an m4a, mp3, wav, ogg or webm sound file, or a MIDI file.")
  assert.equal(await box.page.locator(".sound").count(), 0)
  assert.equal(MAX_SOUND_BYTES, 100 * 1024 * 1024)
})

test("a message comes back into the box under its own id, before what was added since", { skip }, async (t) => {
  const box = await open(t), first = await box.message()
  await box.write("The first words.")
  await box.add(["arrow.png", PNG])
  await box.until(() => box.drafts.read(first).pictures.length === 1)
  await box.seal()
  assert.notEqual(await box.message(), first)
  if (!(await box.page.locator(".panel").isVisible())) await box.page.locator(".plus").click()
  await box.write("Words typed since.")
  await box.add(["path.png", Buffer.concat([PNG, Buffer.from([0])])]) // other bytes: the host keeps the same ones once
  const reopen = (id) => box.page.locator("companion-extras").evaluate((node, id) => node.reopen(id), id)
  assert.equal(await reopen("m-nothing-here-000"), false)
  assert.deepEqual(await box.page.locator("companion-extras").evaluate((node, id) => Promise.all([node.reopen(id), node.reopen(id)]), first), [true, true], "asked for twice at once, it comes back once")
  assert.equal(await box.message(), first)
  for (const open of [false, true]) {
    await box.page.locator("companion-extras").evaluate((node, open) => node.show(open), open)
    assert.equal(await box.page.locator(".panel").isVisible(), open)
  }
  assert.equal(await box.page.locator("textarea").inputValue(), "The first words.\n\nWords typed since.")
  await box.until(() => box.drafts.read(first).pictures.length === 2 && box.drafts.read(first).text.endsWith("since."))
  assert.deepEqual(box.drafts.read(first).pictures.map((picture) => picture.name), ["arrow.png", "path.png"])
  await box.page.reload()
  await box.page.locator(".plus").click()
  assert.equal(await box.page.locator("textarea").inputValue(), "The first words.\n\nWords typed since.")
})
