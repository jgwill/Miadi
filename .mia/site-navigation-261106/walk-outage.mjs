// A signed-in person during a wheel outage: never offered a sign-in door, and told why the menu is short.
// Needs a second dev server whose wheel address answers nothing, beside a healthy one to sign in through:
//
//   MIADI_NEXT_DIST_DIR=.next/outage MIADI_CHRONICLE_MW_URL=http://127.0.0.1:9 MW_API_URL=http://127.0.0.1:9 next dev --webpack --port 3398
//   set -a; . /src/.env.miadi-260919; set +a
//   SHOTS=.mia/site-navigation-261106/shots node .mia/site-navigation-261106/walk-outage.mjs
//
// Ref: jgwill/Miadi#318
import { chromium } from "@playwright/test"

const HEALTHY = process.env.MIADI_BASE ?? "http://127.0.0.1:3399"
const OUTAGE = process.env.OUTAGE_BASE ?? "http://127.0.0.1:3398"
const SHOTS = process.env.SHOTS ?? "."
let failed = 0
const ok = (cond, what) => {
  console.log(`${cond ? "ok  " : "FAIL"} ${what}`)
  if (!cond) failed += 1
}

const browser = await chromium.launch({ channel: "chrome", headless: true })
try {
  for (const width of [1280, 400]) {
    const context = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: width <= 500, colorScheme: "dark" })
    context.setDefaultTimeout(120000)
    await context.addInitScript(() => localStorage.setItem("theme", "dark"))
    // A cookie is not bound to a port, so signing in on the healthy server signs this browser in on both.
    const login = await context.request.post(`${HEALTHY}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN ?? process.env.EH_TOKEN } })
    if (!login.ok()) throw new Error(`could not sign in: ${login.status()}`)

    const page = await context.newPage()
    const firstPaint = await (await context.request.get(`${OUTAGE}/docs`)).text()
    ok(!/>Sign in</.test(firstPaint.split("main-content")[0]), `@${width} the first paint offers no sign-in door to a person it cannot read`)

    await page.goto(`${OUTAGE}/docs`, { waitUntil: "domcontentloaded" })
    const bar = page.locator('nav[aria-label="Primary"]')
    await bar.waitFor()
    const unknown = bar.getByRole("status").filter({ hasText: "Who you are cannot be read right now" })
    await unknown.waitFor()
    ok(true, `@${width} the bar settles on the unknown glyph`)
    ok((await bar.getByRole("button", { name: "Sign in" }).count()) === 0, `@${width} and still no sign-in door`)
    ok((await bar.getByRole("button", { name: "Admin" }).count()) === 0, `@${width} only what is open to all is offered`)
    await page.screenshot({ path: `${SHOTS}/outage-dark-${width}-bar.png`, clip: { x: 0, y: 0, width, height: 120 } })
    if (width === 400) {
      await bar.getByRole("button", { name: "Open the menu" }).tap()
      const note = bar.locator(".nav-sheet-note")
      await note.waitFor()
      ok(/cannot be read right now/.test(await note.innerText()), "@400 the sheet says why it is short")
      await page.waitForTimeout(250)
      await page.screenshot({ path: `${SHOTS}/outage-dark-400-sheet.png` })
    }
    await context.close()
  }
} finally {
  await browser.close()
}
console.log(failed ? `\nFAILED ${failed}` : "\nPASS")
process.exit(failed ? 1 : 0)
