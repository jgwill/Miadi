// The page of a piece in Chrome: what a person sees when it does not play. Skipped on a host with no Chrome.
import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, rmSync } from "node:fs"
import path from "node:path"
import { GUEST, miadiApp, setup } from "./fixture.mjs"

const executablePath = [process.env.CHROME_BIN, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p))
const chromium = executablePath && (await import("@playwright/test").then((m) => m.chromium, () => null))
const skip = chromium ? false : "no Chrome here"
let chrome
before(async () => { if (chromium) chrome = await chromium.launch({ executablePath, headless: true, args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] }) })
after(() => chrome?.close())

/** A minute of quiet sound, whose every second can be sought. */
function minute(seconds = 60, rate = 8000) {
  const b = Buffer.alloc(44 + seconds * rate, 128)
  b.write("RIFF", 0); b.writeUInt32LE(36 + seconds * rate, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(seconds * rate, 40)
  return b
}

async function opened(t, { readSeconds = 60, ttlMs = 50, act = () => {} } = {}) {
  const app = await miadiApp()
  Object.assign(app, { ttlMs, options: { limitMs: 500 } })
  const s = await setup({ app, here: true, signer: true, door: { readSeconds, storageLimitMs: 1000 } })
  const context = await chrome.newContext({ viewport: { width: 400, height: 700 } })
  await context.addCookies([{ name: "miadi_identity", value: GUEST, domain: "127.0.0.1", path: "/media" }])
  t.after(async () => { await context.close(); s.close() })
  const piece = await s.put(minute(), "audio/wav", "song.wav")
  await act({ s, app, piece })
  const page = await context.newPage()
  await page.goto(`${s.base}/o/${piece.digest}`, { waitUntil: "commit" })
  const sentence = async (ms = 9000) => { await page.waitForFunction(() => document.getElementById("said")?.textContent, null, { timeout: ms }); return page.locator("#said").innerText() }
  const at = () => page.evaluate(() => { const m = document.querySelector("audio"); return { t: Math.round(m.currentTime), ready: m.readyState } })
  return { s, app, piece, context, page, sentence, at }
}
const play = (page) => page.evaluate(() => document.querySelector("audio").play())
const seek = (page, t) => page.evaluate((t) => { document.querySelector("audio").currentTime = t }, t)
const loaded = (page, from = 0) => page.waitForFunction((from) => { const m = document.querySelector("audio"); return m && m.readyState > 1 && m.currentTime >= from }, from, { timeout: 8000 })

test("a sign-in that ends while a film plays says so, and signing in again goes on at the same second", { skip }, async (t) => {
  const o = await opened(t, { readSeconds: 2 })
  await loaded(o.page)
  await play(o.page)
  o.app.people.delete(GUEST)
  await new Promise((r) => setTimeout(r, 2200))
  assert.equal(await o.page.locator("#said").innerText(), "", "what plays goes on with no word")
  await seek(o.page, 40)
  assert.equal(await o.sentence(), "Your sign-in ended. Sign in again and go on at 0:40")
  // Not signed in to Miadi yet: the page that says so keeps the second too.
  await o.page.click("#said a")
  await o.page.waitForSelector("text=Sign in to Miadi")
  assert.match(await o.page.locator("a[data-again]").getAttribute("href"), /#t=40$/)
  o.app.people.set(GUEST, { name: "Guest", permissions: [] })
  await new Promise((r) => setTimeout(r, 80))
  await o.page.click("a[data-again]")
  await loaded(o.page, 40)
  assert.equal(await o.page.locator("#said").innerText(), "")
})

test("a film sought after its read address ended goes on at the same second, with no word", { skip }, async (t) => {
  const o = await opened(t, { readSeconds: 2 })
  await loaded(o.page)
  await new Promise((r) => setTimeout(r, 2200))
  await seek(o.page, 30)
  await loaded(o.page, 30)
  assert.deepEqual([(await o.at()).t, await o.page.locator("#said").innerText()], [30, ""])
})

test("a piece that is not in the storage says so, and so does its download", { skip }, async (t) => {
  const o = await opened(t, { act: ({ s, piece }) => rmSync(path.join(s.bytes, piece.custodies[0].key)) })
  assert.equal(await o.sentence(), "This piece is not in the storage. Tell whoever gave you this address.")
  await o.page.click("text=Download")
  await o.page.waitForSelector("h1:text('This piece is not in the storage.')")
  assert.equal(new URL(o.page.url()).pathname, `/o/${o.piece.digest}`, "never the storage's own address")
})

for (const mode of ["closed", "silent"]) {
  test(`a storage that ${mode === "closed" ? "refuses" : "never answers"} is named, and the piece opens again when it is back`, { skip }, async (t) => {
    const o = await opened(t, { act: ({ s }) => { s.store.mode = mode } })
    assert.equal(await o.sentence(12000), "The storage does not answer. Wait a minute, then open it again. Open it again")
    assert.equal(await o.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    o.s.store.mode = "ok"
    await o.page.click("#said a")
    await loaded(o.page)
    assert.equal(await o.page.locator("#said").innerText(), "")
  })
}

test("a share's player in another page says it too", { skip }, async (t) => {
  const o = await opened(t)
  const share = o.s.state.addShare({ digest: o.piece.digest, purpose: "stream", by: "G" })
  rmSync(path.join(o.s.bytes, o.piece.custodies[0].key))
  await o.page.goto(`${o.s.base}/m/${share.id}/embed`)
  assert.equal(await o.sentence(), "This piece is not in the storage. Tell whoever gave you this address.")
})

test("two links opened together in Chrome both open", { skip }, async (t) => {
  const o = await opened(t)
  const other = await o.s.put(Buffer.from("x"), "image/png", "b.png")
  await o.context.clearCookies({ name: "miadi_media_session" })
  const pages = [await o.context.newPage(), await o.context.newPage()]
  await Promise.all([pages[0].goto(`${o.s.base}/o/${o.piece.digest}`), pages[1].goto(`${o.s.base}/o/${other.digest}`)])
  assert.deepEqual(await Promise.all(pages.map((p) => p.locator("h1").innerText())), ["song.wav", "b.png"])
})
