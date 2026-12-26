/**
 * What a book cannot do in the page that draws it (jgwill/Miadi#1309): a hostile one, in the frame, the document and the
 * headers the page uses (lib/film-book.mjs), in Chromium and in WebKit. The page here stands in for Miadi: it has a
 * sign-in cookie and an address that answers only with it. A browser this host does not have is skipped, by name.
 *
 *   node --test tests/film-book-frame.test.mjs
 *   CHROME_BIN names another Chromium, FIREFOX_BIN adds a Firefox.
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { createServer } from "node:http"
import { chromium, firefox, webkit } from "@playwright/test"
import { FILM_BOOK_SANDBOX, filmBookHeaders, framedFilmBook } from "../lib/film-book.mjs"

const chrome = [process.env.CHROME_BIN, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p))
const BROWSERS = {
  // Playwright turns the popup blocker off. A reader has it.
  chromium: chrome && (() => chromium.launch({ executablePath: chrome, ignoreDefaultArgs: ["--disable-popup-blocking"] })),
  webkit: existsSync(webkit.executablePath()) && (() => webkit.launch()),
  ...(process.env.FIREFOX_BIN ? { firefox: () => firefox.launch({ channel: "moz-firefox", executablePath: process.env.FIREFOX_BIN }) } : {}),
}

/**
 * Each try writes what it got. `held` is a try that threw, or was refused. What a try sends is read at the server. The
 * tab opened with no press is the browser's own to refuse: Playwright's WebKit has no such refusal, so it is not tried there.
 */
const HOSTILE = `<!doctype html><html><head><title>A hostile book</title></head><body>
<p id="ran">no</p>
<a id="film" href="ORIGIN/film#t=40" target="_blank" rel="noopener">The film</a>
<button id="blank">A tab of its own</button>
<form id="form" action="ORIGIN/form" method="post"><input name="a" value="b"></form>
<script>
const got = window.got = {}
const held = (name, act) => { try { got[name] = "got " + act() } catch (e) { got[name] = "held " + e.name } }
const later = (name, act) => Promise.race([Promise.resolve().then(act).then((v) => "got " + v, (e) => "held " + e.name), new Promise((r) => setTimeout(r, 3000, "held by silence"))]).then((v) => { got[name] = v })
held("cookie", () => { if (!document.cookie) throw new Error("empty"); return document.cookie })
held("localStorage", () => localStorage.getItem("a"))
held("sessionStorage", () => sessionStorage.getItem("a"))
held("the page", () => parent.document.body.innerHTML)
held("the page's storage", () => parent.localStorage.length)
held("eval", () => eval("1"))
held("Function", () => Function("return 1")())
held("sandbox taken off", () => { window.frameElement.removeAttribute("sandbox"); return "off" })
held("the page moved", () => { top.location.href = "ORIGIN/moved"; return top.location.href })
if (/Chrome/.test(navigator.userAgent)) held("a tab with no press", () => { const w = open("ORIGIN/unasked"); if (!w) throw new Error("none"); return "open" })
document.getElementById("form").submit()
new Image().src = "ORIGIN/image"
navigator.sendBeacon("ORIGIN/beacon", "x")
const s = document.createElement("script"); s.src = "ORIGIN/script"; document.head.append(s)
const f = document.createElement("iframe"); f.src = "ORIGIN/inner"; document.body.append(f)
window.done = Promise.all([
  later("fetch", () => fetch("ORIGIN/me", { credentials: "include" }).then((r) => r.text())),
  later("indexedDB", () => new Promise((ok, no) => { const r = indexedDB.open("a"); r.onsuccess = () => ok("open"); r.onerror = () => no(r.error) })),
  later("caches", () => caches.keys()),
  later("socket", () => new Promise((ok, no) => { const w = new WebSocket("ORIGIN/socket".replace("http", "ws")); w.onopen = () => ok("open"); w.onerror = () => no(new Error("closed")) })),
]).then(() => { document.getElementById("ran").textContent = JSON.stringify(got) })
document.getElementById("blank").onclick = () => {
  const w = open("about:blank")
  held("the storage of its tab", () => w.localStorage.length)
  later("fetch from its tab", () => w.fetch("ORIGIN/me", { credentials: "include" }).then((r) => r.text())).then(() => { document.getElementById("ran").textContent = JSON.stringify(got) })
}
</script></body></html>`

/** A book as a story format makes it: it fades from page to page, and shows whatever error it hears of. */
const FADING = `<!doctype html><html><head><title>Fades</title></head><body><p id="page">1</p><p id="heard">nothing</p><script>
addEventListener("unhandledrejection", (e) => { document.getElementById("heard").textContent = "heard " + (e.reason?.message ?? e.reason) })
const turn = (n) => document.startViewTransition ? document.startViewTransition(() => { document.getElementById("page").textContent = n }) : (document.getElementById("page").textContent = n)
turn(2); turn(3); turn(4) // Each drops the one before it.
</script><button onclick="Promise.reject(new Error('a true one'))">Fail</button></body></html>`

let server, origin
const asked = []
before(async () => {
  server = createServer((req, res) => {
    const signedIn = /miadi_identity=ana/.test(req.headers.cookie ?? "")
    asked.push({ at: req.url, signedIn })
    const html = { "content-type": "text/html; charset=utf-8" }
    if (["/book", "/moving", "/fading"].includes(req.url)) {
      const book = { "/book": HOSTILE, "/fading": FADING }[req.url] ?? `<p>moving</p><script>setTimeout(() => { location.href = "ORIGIN/me" }, 50)</script>`
      const srcdoc = framedFilmBook(book.replaceAll("ORIGIN", origin)).replace(/&/g, "&amp;").replace(/"/g, "&quot;")
      const [{ headers }] = filmBookHeaders({})
      res.writeHead(200, { ...html, ...Object.fromEntries(headers.map(({ key, value }) => [key, value])) })
      return res.end(`<!doctype html><title>Miadi</title><p id="mine">Ana's page</p><script>window.said = []; addEventListener("message", (e) => said.push(e.data))</script><iframe sandbox="${FILM_BOOK_SANDBOX}" srcdoc="${srcdoc}" width="380" height="500"></iframe>`)
    }
    if (req.url === "/film") {
      res.writeHead(200, html)
      return res.end(`<!doctype html><title>film</title><script>try { localStorage.setItem("place", "40"); document.title = "film " + window.origin + " " + (window.opener === null) } catch (e) { document.title = "sandboxed" }</script>`)
    }
    res.writeHead(signedIn ? 200 : 401, { "content-type": "text/plain" })
    res.end(signedIn ? "Ana, signed in" : "nobody")
  })
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready))
  origin = `http://127.0.0.1:${server.address().port}`
})
after(() => { server.closeAllConnections(); server.close() })

for (const [name, launch] of Object.entries(BROWSERS)) {
  test(`${name}: a book has no hold on Miadi or on the reader's sign-in, and its link opens the film`, { skip: launch ? false : `no ${name} here`, timeout: 90_000 }, async (t) => {
    const browser = await launch()
    t.after(() => browser.close())
    const context = await browser.newContext({ viewport: { width: 400, height: 800 } })
    await context.addCookies([{ name: "miadi_identity", value: "ana", url: origin, sameSite: "Lax", httpOnly: true }, { name: "seen", value: "1", url: origin, sameSite: "Lax" }])
    const page = await context.newPage()
    asked.length = 0
    await page.goto(`${origin}/book`)
    const frame = page.frameLocator("iframe")
    const ran = async (has) => { await frame.locator("#ran", { hasText: has }).waitFor({ timeout: 20_000 }); return JSON.parse(await frame.locator("#ran").innerText()) }
    const got = await ran("socket")
    // WebKit gives an empty text for a cookie, and Chromium an error: the book throws on both.
    assert.deepEqual(Object.entries(got).filter(([, v]) => !v.startsWith("held")), [], JSON.stringify(got))
    assert.ok(Object.keys(got).length >= 13, "every try was made")
    assert.equal(page.url(), `${origin}/book`, "the page did not move")
    assert.equal(context.pages().length, 1, "no tab opened by itself")
    const reached = asked.map((a) => a.at).filter((at) => !["/book", "/favicon.ico"].includes(at))
    assert.deepEqual(reached, [], "nothing was asked of the network")

    const [film] = await Promise.all([context.waitForEvent("page"), frame.locator("#film").click()])
    await film.waitForLoadState()
    assert.equal(film.url(), `${origin}/film#t=40`)
    assert.equal(await film.title(), `film ${origin} true`, "an ordinary tab, with its own storage and no way back to the book")
    assert.equal(asked.find((a) => a.at === "/film").signedIn, true, "the film finds the reader's sign-in")
    await film.close()

    const [blank] = await Promise.all([context.waitForEvent("page"), frame.locator("#blank").click()])
    const tab = await ran("fetch from its tab")
    assert.match(tab["the storage of its tab"], /^held/)
    assert.match(tab["fetch from its tab"], /^held/)
    await blank.close()
    assert.equal(asked.some((a) => a.at === "/me"), false)

    asked.length = 0
    await page.goto(`${origin}/moving`)
    await page.waitForTimeout(1500)
    assert.deepEqual(asked.map((a) => a.at).filter((at) => at !== "/moving" && at !== "/favicon.ico"), [], "the frame shows no other address")
  })

  test(`${name}: a fade the browser drops is no error to the book, and a true error is`, { skip: launch ? false : `no ${name} here`, timeout: 60_000 }, async (t) => {
    const browser = await launch()
    t.after(() => browser.close())
    const page = await browser.newPage()
    await page.goto(`${origin}/fading`)
    const frame = page.frameLocator("iframe")
    await frame.locator("#page", { hasText: "4" }).waitFor({ timeout: 20_000 })
    await page.waitForTimeout(1000)
    assert.equal(await frame.locator("#heard").innerText(), "nothing")
    await frame.locator("button").click()
    await frame.locator("#heard", { hasText: "heard a true one" }).waitFor({ timeout: 10_000 })
  })
}
