// The writing host, live (Episode 567, rispecs/writing-subdomain; jgwill/Miadi#780). Against a side
// server, never :3335: `node walk-writing-host.mjs set|unset <port> <out dir> <state file>`. Started with
// HOME pointing at a scratch folder, so no mark of a real author moves. Signed in as Guillaume to read
// only: the walk writes nothing to any desk. Raw Host headers for statuses, as the tunnel delivers them.
import http from "node:http"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"
import { chromium } from "/a/src/Miadi/node_modules/@playwright/test/index.mjs"

const [mode, portArg, OUT, STATE] = process.argv.slice(2)
const PORT = Number(portArg)
const HOSTNAME = "write.localhost"
const H = `http://${HOSTNAME}:${PORT}`
const OTHER = `http://127.0.0.1:${PORT}`
const token = /^EH_TOKEN=["']?([^"'\s#]+)/m.exec(readFileSync("/src/.env.miadi-260919", "utf8"))[1]
mkdirSync(OUT, { recursive: true })

function raw(pathname, host = `${HOSTNAME}:${PORT}`, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port: PORT, path: pathname, headers: { host, ...headers } }, (res) => {
      res.resume()
      res.on("end", () => resolve({ status: res.statusCode, location: res.headers.location ?? null }))
    })
    req.on("error", reject)
    req.setTimeout(240000, () => req.destroy(new Error(`timeout ${pathname}`)))
    req.end()
  })
}

const lines = []
let failed = 0
function check(ok, what) {
  lines.push(`${ok ? "ok  " : "FAIL"} ${what}`)
  if (!ok) failed++
}

const PORTAL_LINK = (p) => p.locator('a:visible', { hasText: /^(Ceremony|Circles|Agents|Articles)$/ })

const browser = await chromium.launch({ channel: "chrome", headless: true })
try {
  if (mode === "unset") {
    check((await raw("/ncp/desk")).status === 404, "unset: /ncp/desk on the named host answers 404, as today")
    check((await raw("/ncp/desk", `127.0.0.1:${PORT}`)).status === 404, "unset: /ncp/desk on any other host answers 404")
    const home = await raw("/")
    check(home.status === 200, `unset: / is the home page (${home.status})`)
    const room = await raw("/chronicle")
    check(room.status === 200, `unset: /chronicle answers (${room.status})`)
    const door = await raw(`/api/chronicle/open?uri=${encodeURIComponent("miadi-chronicle:120")}`, undefined, { cookie: `miadi_identity=${token}` })
    check(door.status === 302 && door.location?.startsWith("/chronicle/"), `unset: the door's Location stays relative (${door.status} ${door.location?.slice(0, 40)})`)
    const pinned = await raw("/api/ncp/desk/560/pinned", `127.0.0.1:${PORT}`)
    check(pinned.status !== 404, `unset: the Pinned door still answers (${pinned.status})`)
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    ctx.setDefaultTimeout(240000)
    await ctx.addCookies([{ name: "miadi_identity", value: token, url: H }])
    const p = await ctx.newPage()
    await p.goto(`${H}/ncp/desk/560`, { waitUntil: "domcontentloaded" })
    await p.getByRole("heading", { name: "The Author's Desk" }).waitFor()
    await PORTAL_LINK(p).first().waitFor()
    check((await PORTAL_LINK(p).count()) > 0, "unset: the desk keeps the portal's navigation on that host name too")
    check((await p.getByText("← story studio").count()) === 1, "unset: the desk keeps its way back to the studio")
    await ctx.close()
  } else {
    // S1, statuses
    for (const pathname of ["/chronicle", "/chronicle/120", "/ceremony/2391ad4f-6dbb-4823-bcda-a784c3dae857", "/circles", "/admin", "/tide", "/missions", "/docs", "/ncp", "/register", "/api/ncp/desk/560/pinned", "/api/chronicle/episodes/567/attention", "/api/tide/agents", "/api/tide/drafts", "/api/voice/transcribe"]) {
      const r = await raw(pathname)
      check(r.status === 404, `S1/S6 on the host: ${pathname} answers 404 (${r.status})`)
    }
    const door = await raw(`/api/chronicle/open?uri=${encodeURIComponent("miadi-chronicle:120/threads.yaml#PT4")}`)
    check(door.status === 307 && door.location?.startsWith("https://") && door.location.includes("uri=miadi-chronicle"), `the door answers at the factory, query kept: ${door.status} ${door.location}`)
    // Every other host keeps working, on the same server
    for (const pathname of ["/", "/chronicle"]) {
      const r = await raw(pathname, `127.0.0.1:${PORT}`)
      check(r.status === 200, `S1 on another host: ${pathname} answers (${r.status})`)
    }
    check((await raw("/ncp/desk", `127.0.0.1:${PORT}`)).status === 404, "S2: /ncp/desk stays no page on another host")
    const otherDoor = await raw(`/api/chronicle/open?uri=${encodeURIComponent("miadi-chronicle:120")}`, `127.0.0.1:${PORT}`, { cookie: `miadi_identity=${token}` })
    check(otherDoor.status === 302 && otherDoor.location?.startsWith("/chronicle/"), `another host's door stays relative (${otherDoor.status} ${otherDoor.location?.slice(0, 30)})`)

    // S3: signed out, the existing /me flow, on that host, and back
    rmSync(STATE, { force: true })
    const out = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    out.setDefaultTimeout(240000)
    const p = await out.newPage()
    const problems = []
    const waitsDoors = []
    p.on("request", (r) => {
      if (/\/attention|\/api\/tide|\/rulings|\/pinned/.test(new URL(r.url()).pathname)) waitsDoors.push(new URL(r.url()).pathname)
    })
    p.on("pageerror", (e) => problems.push(`pageerror ${e.message.slice(0, 160)}`))
    p.on("response", (r) => {
      const u = new URL(r.url())
      if (u.hostname === HOSTNAME && r.status() >= 400 && r.status() !== 401) problems.push(`${r.status()} ${u.pathname}`)
    })
    await p.goto(`${H}/`, { waitUntil: "domcontentloaded" })
    await p.waitForURL(/\/me\?next=%2Fncp%2Fdesk/)
    check(true, `S3: signed out, / goes to ${new URL(p.url()).pathname}${new URL(p.url()).search}`)
    const tokenBox = p.locator('input[type="password"], input[name="token"], input#token').first()
    await tokenBox.waitFor()
    check((await PORTAL_LINK(p).count()) === 0, "S4: no portal navigation on /me")
    await p.screenshot({ path: path.join(OUT, "1-sign-in-1280.png") })
    await tokenBox.fill(token)
    await tokenBox.press("Enter")
    // S2: no desk opened yet: Episode 560's
    await p.waitForURL(/\/ncp\/desk\/560$/)
    await p.getByRole("heading", { name: "The Author's Desk" }).waitFor()
    check(true, "S2+S3: after sign-in, no desk opened yet: lands on /ncp/desk/560")
    const cookies = await out.cookies(H)
    const identity = cookies.find((c) => c.name === "miadi_identity")
    check(identity?.domain === HOSTNAME, `S3: the identity cookie is host-only (domain ${identity?.domain})`)
    check((await out.cookies(OTHER)).every((c) => c.name !== "miadi_identity"), "S3: another host holds no identity cookie")

    // S4 and S6 at the desk
    await p.getByRole("tab", { name: "Latest" }).waitFor()
    await p.waitForTimeout(4000)
    check((await PORTAL_LINK(p).count()) === 0, "S4: no portal navigation at the desk")
    check((await p.getByText("← story studio").count()) === 0, "S4: no way back to the studio at the desk")
    check((await p.getByText(/^Pinned/).count()) === 0, "S6: no Pinned panel at the desk")
    // Words in a beat's own text are material (scenario 4): what is checked is that nothing asks for what waits.
    check(waitsDoors.length === 0, `S6: the page asks no door for a stop, an attention item or a ruling${waitsDoors.length ? `: ${waitsDoors.join(" ")}` : ""}`)
    check((await p.getByRole("heading", { name: /attention|rulings/i }).count()) === 0, "S6: no attention or rulings panel on the page")
    check((await p.getByText("Your words", { exact: true }).count()) >= 1, "scenario 1: the writing column is there")
    await p.screenshot({ path: path.join(OUT, "2-desk-1280.png") })
    await p.setViewportSize({ width: 400, height: 860 })
    await p.waitForTimeout(800)
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    check(overflow <= 0, `400 wide: no horizontal overflow (${overflow})`)
    await p.screenshot({ path: path.join(OUT, "3-desk-400.png") })
    await p.setViewportSize({ width: 1280, height: 900 })

    // Every link on the desk that stays on this host answers
    const same = await p.evaluate((host) => [...document.querySelectorAll("a[href]")].map((a) => a.href).filter((h) => new URL(h).host === host), `${HOSTNAME}:${PORT}`)
    const byPath = new Map(same.map((href) => [new URL(href).pathname, href]))
    for (const href of byPath.values()) {
      const u = new URL(href)
      const r = await raw(u.pathname + u.search)
      check(r.status < 400, `a desk link stays alive: ${u.pathname.slice(0, 60)} (${r.status})`)
    }

    // S2: the desk opened last, from the same state
    const seen = JSON.parse(readFileSync(STATE, "utf8"))
    const mine = Object.keys(seen).find((id) => id.includes("episode-560"))
    check(!!mine, "the desk's opening was recorded in the state Latest keeps")
    const key = mine.slice(mine.indexOf("|") + 1)
    const fifty7 = "2026-06-15-episode-057-miadi-wampum-narrative-engine-foundations"
    writeFileSync(STATE, JSON.stringify({ ...seen, [`${fifty7}|${key}`]: { last: new Date(Date.now() + 60000).toISOString(), before: null } }))
    await p.goto(`${H}/`, { waitUntil: "domcontentloaded" })
    await p.waitForURL(/\/ncp\/desk\/57$/)
    check(true, "S2: / lands on the desk opened last (/ncp/desk/57)")
    writeFileSync(STATE, JSON.stringify({ ...seen, ["2020-01-01-episode-999-gone|" + key]: { last: new Date(Date.now() + 120000).toISOString(), before: null } }))
    await p.goto(`${H}/ncp/desk`, { waitUntil: "domcontentloaded" })
    await p.waitForURL(/\/ncp\/desk\/560$/)
    check(true, "S2: a last desk gone from the shelf falls back to /ncp/desk/560")

    // /me signed in: its links lead out, none is dead
    await p.goto(`${H}/me`, { waitUntil: "domcontentloaded" })
    await p.getByRole("button", { name: /sign out/i }).first().waitFor()
    const meSame = await p.evaluate((host) => [...document.querySelectorAll("a[href]")].map((a) => a.href).filter((h) => new URL(h).host === host), `${HOSTNAME}:${PORT}`)
    check(meSame.length === 0, `/me signed in has no link left on this host (${meSame.slice(0, 3).join(" ")})`)
    await p.screenshot({ path: path.join(OUT, "4-me-1280.png") })
    await p.setViewportSize({ width: 400, height: 860 })
    await p.waitForTimeout(500)
    await p.screenshot({ path: path.join(OUT, "5-me-400.png") })
    await p.setViewportSize({ width: 1280, height: 900 })

    check(problems.length === 0, `no page error and no refused request while walking${problems.length ? `: ${[...new Set(problems)].join(" | ")}` : ""}`)

    // A refused page, as the person sees it
    await p.goto(`${H}/chronicle`, { waitUntil: "domcontentloaded" })
    await p.getByText("Page Not Found").waitFor()
    check((await PORTAL_LINK(p).count()) === 0, "S4: no portal navigation on the 404 either")
    await p.screenshot({ path: path.join(OUT, "6-refused-1280.png") })
    await out.close()

    // Another host on the same server keeps its chrome
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    ctx2.setDefaultTimeout(240000)
    await ctx2.addCookies([{ name: "miadi_identity", value: token, url: OTHER }])
    const q = await ctx2.newPage()
    await q.goto(`${OTHER}/ncp/desk/560`, { waitUntil: "domcontentloaded" })
    await q.getByRole("heading", { name: "The Author's Desk" }).waitFor()
    await PORTAL_LINK(q).first().waitFor()
    check((await PORTAL_LINK(q).count()) > 0, "S4 on another host: the portal's navigation stays")
    check((await q.getByText("← story studio").count()) === 1, "on another host the desk keeps its way back to the studio")
    await ctx2.close()
  }
} catch (e) {
  check(false, `walk stopped: ${e.message.split("\n")[0]}`)
} finally {
  await browser.close()
  console.log(lines.join("\n"))
  console.log(failed ? `\n${failed} FAILED` : `\nPASS (${lines.length} checks)`)
  process.exitCode = failed ? 1 : 0
}
