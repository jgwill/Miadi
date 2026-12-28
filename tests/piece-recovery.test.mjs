/**
 * A finished piece that stops in the middle goes on where it was, or says why it cannot (components/pieces/recovery.ts,
 * jgwill/Miadi#1430), in Chromium and in WebKit. The server here stands in for Miadi's media door: it sends a player to
 * an address of the storage that ends, and answers `?check=1`. A browser this host does not have is skipped, by name.
 *
 *   node --test tests/piece-recovery.test.mjs
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { createServer } from "node:http"
import { chromium, webkit } from "@playwright/test"
import ts from "typescript"

const chrome = [process.env.CHROME_BIN, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p))
const BROWSERS = {
  chromium: chrome && (() => chromium.launch({ executablePath: chrome, args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] })),
  webkit: existsSync(webkit.executablePath()) && (() => webkit.launch()),
}
const recovery = ts.transpileModule(readFileSync(new URL("../components/pieces/recovery.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText

/** An hour of silence, so its far parts are never read ahead. */
const HOUR = (() => {
  const data = 3600 * 8000, b = Buffer.alloc(44 + data, 128)
  b.write("RIFF", 0); b.writeUInt32LE(36 + data, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(data, 40)
  return b
})()

let server, origin
const door = { signedIn: true, stored: true, readable: true, given: 0, ended: 0, held: new Set() }
/** Every address given until now ends, as they do during a long pause. */
function endAddresses() {
  door.ended = door.given
  for (const one of door.held) one.destroy()
  door.held.clear()
}
before(async () => {
  server = createServer((req, res) => {
    const at = new URL(req.url, "http://miadi")
    if (at.pathname === "/recovery.js") return res.writeHead(200, { "content-type": "text/javascript" }).end(recovery)
    if (at.pathname === "/page") {
      // `late`: the script comes after the player failed, as it does when a page's own HTML starts the player.
      const start = `import("/recovery.js").then(({ recovering }) => { window.held = recovering(m, (t) => told.push(t)) })`
      return res.writeHead(200, { "content-type": "text/html" }).end(`<!doctype html><audio src="/media/o/a?raw=1${at.searchParams.has("late") ? "#t=2" : ""}" preload="${at.searchParams.get("preload") ?? "metadata"}"></audio><script>const m = document.querySelector("audio"), told = window.told = [];${at.searchParams.has("late") ? `m.addEventListener("error", () => ${start})` : start}</script>`)
    }
    if (at.pathname === "/media/o/a") {
      if (!door.stored) return res.writeHead(404, { "content-type": "application/json" }).end(JSON.stringify({ state: "missing", say: "This piece is not in the storage." }))
      if (at.searchParams.get("check") === "1") return res.writeHead(door.signedIn ? 200 : 401, { "content-type": "application/json" }).end(JSON.stringify(door.signedIn ? { state: "ready", say: "This browser could not open it.", open: "Open it again" } : { state: "signed_out", say: "Your sign-in ended.", open: "Sign in again and go on" }))
      if (!door.signedIn) return res.writeHead(401).end()
      return res.writeHead(302, { location: `/store/${++door.given}`, "cache-control": "no-store" }).end()
    }
    const address = Number(/^\/store\/(\d+)$/.exec(at.pathname)?.[1] ?? 0)
    if (!address) return res.writeHead(404).end()
    if (address <= door.ended || !door.readable) return res.writeHead(403).end()
    const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? "")
    const from = range ? Number(range[1]) : 0, to = range?.[2] ? Math.min(Number(range[2]), HOUR.length - 1) : HOUR.length - 1
    res.writeHead(range ? 206 : 200, { "content-type": "audio/wav", "accept-ranges": "bytes", "content-length": to - from + 1, ...(range ? { "content-range": `bytes ${from}-${to}/${HOUR.length}` } : {}) })
    // As a slow line: some of it comes, and the rest waits.
    door.held.add(res)
    res.write(HOUR.subarray(from, Math.min(from + 400_000, to + 1)), () => { if (to < from + 400_000) res.end() })
  })
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready))
  origin = `http://127.0.0.1:${server.address().port}`
})
after(() => { server.closeAllConnections(); server.close() })

for (const [name, launch] of Object.entries(BROWSERS)) {
  const here = { skip: launch ? false : `no ${name} here`, timeout: 180_000 }
  let browser
  before(async () => { if (launch) browser = await launch() })
  after(() => browser?.close())

  async function opened(t, query = "") {
    Object.assign(door, { signedIn: true, stored: true, readable: true, given: 0, ended: 0 })
    const page = await browser.newPage()
    page.setDefaultTimeout(40_000)
    t.after(() => page.close())
    const go = () => page.goto(`${origin}/page${query}`, { waitUntil: "domcontentloaded" })
    return {
      page, go,
      ready: () => page.waitForFunction(() => window.held),
      play: () => page.evaluate(() => { m.muted = true; m.play().catch(() => {}) }),
      pause: () => page.evaluate(() => m.pause()),
      seek: (s) => page.evaluate((s) => { m.currentTime = s }, s),
      /** It has something to play at that second. */
      reaches: (s) => page.waitForFunction((s) => m.readyState > 1 && m.currentTime >= s && m.currentTime < s + 5, s),
      told: () => page.evaluate(() => JSON.parse(JSON.stringify(told))),
      paused: () => page.evaluate(() => m.paused),
    }
  }

  test(`${name}: an address that ended during a pause is asked again, and the piece goes on at the same second, paused as it was`, here, async (t) => {
    const p = await opened(t)
    await p.go(); await p.ready(); await p.play(); await p.reaches(0.2); await p.pause()
    endAddresses()
    await p.seek(1800)
    await p.reaches(1800)
    assert.deepEqual([await p.paused(), await p.told()], [true, []])
    await p.play()
    await p.reaches(1800.2)
  })

  test(`${name}: an address that ended before the first press is asked again`, here, async (t) => {
    const p = await opened(t)
    await p.go(); await p.ready()
    await p.page.waitForFunction(() => m.readyState > 0)
    endAddresses()
    // As a film larger than its first part: what the press needs is not here yet.
    await p.play(); await p.seek(1200)
    await p.reaches(1200.2)
    assert.deepEqual(await p.told(), [])
  })

  test(`${name}: a sign-in that ended is said, and after signing in the piece goes on at the same second`, here, async (t) => {
    const p = await opened(t)
    await p.go(); await p.ready(); await p.play(); await p.reaches(0.2)
    door.signedIn = false
    endAddresses()
    await p.seek(1800)
    await p.page.waitForFunction(() => told.at(-1)?.signIn)
    assert.deepEqual((await p.told()).at(-1), { say: "Your sign-in ended.", open: "Try again", signIn: true })
    door.signedIn = true
    await p.page.evaluate(() => held.again())
    await p.reaches(1800)
    assert.equal((await p.told()).at(-1), null, "what was wrong is no longer said")
  })

  test(`${name}: after a sign-in in another tab, the piece is there again at its second when the person is back`, here, async (t) => {
    const p = await opened(t)
    const back = () => p.page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")) })
    await p.go(); await p.ready(); await p.play(); await p.reaches(0.2)
    door.signedIn = false
    endAddresses()
    await p.seek(1800)
    await p.page.waitForFunction(() => told.at(-1)?.signIn)
    await Promise.all([p.page.waitForResponse(/check=1/), back()])
    assert.equal((await p.told()).at(-1).signIn, true, "back with no sign-in, it still says so")
    door.signedIn = true
    await back()
    await p.reaches(1800)
    assert.deepEqual([(await p.told()).at(-1), await p.paused()], [null, true], "nothing sounds before their press")
    await p.play()
    await p.reaches(1800.2)
  })

  test(`${name}: it says what the door says, and offers to try again only when the door does`, here, async (t) => {
    const p = await opened(t)
    await p.go(); await p.ready(); await p.play(); await p.reaches(0.2)
    door.stored = false
    endAddresses()
    await p.seek(1800)
    await p.page.waitForFunction(() => told.length === 2)
    assert.deepEqual(await p.told(), [{ say: "It does not play now." }, { say: "This piece is not in the storage." }])
    // The door has the file, and the browser cannot read what it is given.
    Object.assign(door, { stored: true, readable: false })
    await p.page.evaluate(() => held.again())
    await p.page.waitForFunction(() => told.length === 5)
    assert.deepEqual((await p.told()).at(-1), { say: "This browser could not open it.", open: "Open it again" })
  })

  test(`${name}: music that asks for nothing before a press goes on too`, here, async (t) => {
    const p = await opened(t, "?preload=none")
    await p.go(); await p.ready(); await p.play(); await p.reaches(0.2)
    endAddresses()
    await p.seek(1800)
    await p.reaches(1800)
    assert.deepEqual([await p.paused(), await p.told()], [false, []], "it was playing, and it plays")
  })

  test(`${name}: a player that failed before the page was ready says so, and comes back at the second its address names`, here, async (t) => {
    const p = await opened(t, "?late=1")
    door.signedIn = false
    await p.go()
    await p.page.waitForFunction(() => window.told.at(-1)?.signIn)
    door.signedIn = true
    await p.page.evaluate(() => held.again())
    await p.reaches(2)
    assert.equal(await p.paused(), true)
  })
}
