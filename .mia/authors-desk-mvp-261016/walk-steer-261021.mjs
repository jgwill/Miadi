// William's three points (TLID=261021): the thread viewer, the acts' layout, the circle's memory at the desk.
// Signed in as Guillaume (EH_TOKEN) for reading only: no click writes to his desk; his "last opened" mark is restored after.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs"
import { chromium } from "/a/src/Miadi/node_modules/@playwright/test/index.mjs"
const token = /^EH_TOKEN=["']?([^"'\s#]+)/m.exec(readFileSync("/src/.env.miadi-260919", "utf8"))[1]
const SEEN = "/home/mia/.local/state/miadi/desk-opened.json"
const seenBefore = existsSync(SEEN) ? readFileSync(SEEN, "utf8") : null
const OUT = "/a/src/Miadi/.mia/authors-desk-mvp-261016/steer-261021"
mkdirSync(OUT, { recursive: true })
const B = "http://127.0.0.1:3335"
const browser = await chromium.launch({ channel: "chrome", headless: true })
const out = []
const errors = []
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  ctx.setDefaultTimeout(180000)
  await ctx.addCookies([{ name: "miadi_identity", value: token, url: B }])
  const p = await ctx.newPage()
  p.on("pageerror", (e) => errors.push(e.message))

  // 1. The thread viewer, through the door the desk's chips use
  await p.goto(`${B}/api/chronicle/open?uri=${encodeURIComponent("miadi-chronicle:120/threads.yaml#PT4")}`, { waitUntil: "domcontentloaded" })
  await p.getByText("Plot thread · PT4").waitFor()
  out.push(`door → ${new URL(p.url()).pathname}`)
  out.push(`beats shown: ${await p.locator("main ol > li").count()}; on the belt: ${(await p.getByText(/carried this thread record onto a belt/).count()) ? "yes" : "no"}`)
  await p.screenshot({ path: `${OUT}/1-thread-PT4.png`, fullPage: true })

  // 2. The acts' controls stay inside their column
  await p.goto(`${B}/ncp/desk/560`, { waitUntil: "domcontentloaded" })
  const onstage = p.locator("section[aria-label=Onstage]")
  await onstage.getByText("Act 1 · Setup").waitFor()
  const act = onstage.locator("div.rounded-xl").first()
  const select = act.locator("select").first()
  if (await select.count()) {
    const a = await act.boundingBox()
    const s = await select.boundingBox()
    out.push(`act 1: card right ${Math.round(a.x + a.width)}, select right ${Math.round(s.x + s.width)} → ${s.x + s.width <= a.x + a.width + 0.5 ? "inside" : "OVERFLOWS"}`)
  }
  await onstage.screenshot({ path: `${OUT}/2-acts.png` })

  // 3. The circle's memory, asked from his desk (a read)
  await p.getByRole("tab", { name: "Circle memory" }).click()
  await p.getByRole("radiogroup", { name: "How far the memory reaches" }).waitFor()
  out.push(`scopes: ${(await p.locator("[role=radiogroup] label").allInnerTexts()).map((t) => t.split("\n")[0]).join(" | ")}`)
  await p.getByLabel(/All my circles/).check()
  await p.getByLabel("Question for the circle's memory").fill("Qu'est-ce qui a été dit du sanctuaire agentique dans nos cercles ?")
  await p.getByRole("button", { name: "Ask the circle's memory" }).click()
  await p.getByText(/^Reached \d+ ceremon/).waitFor()
  out.push(`memory: ${await p.getByText(/^Reached \d+ ceremon/).innerText()}; sources ${await p.locator("section[aria-label=Backstage] ul > li").count()}`)
  await p.locator("section[aria-label=Backstage]").screenshot({ path: `${OUT}/3-memory.png` })
  out.push(errors.length ? `PAGE ERRORS: ${errors.join(" | ")}` : "no page errors")
  console.log(out.join("\n") + "\nPASS")
} catch (e) {
  console.log(out.join("\n") + `\n${errors.join("\n")}\nFAIL: ${e.message}`)
  process.exitCode = 1
} finally {
  await browser.close()
  if (seenBefore !== null) writeFileSync(SEEN, seenBefore)
  console.log("his last-opened mark restored")
}
