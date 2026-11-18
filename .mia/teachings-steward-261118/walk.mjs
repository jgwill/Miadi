// Walks the teachings' section as the person MIADI_PERSON_TOKEN names (an admin), at 1280 and 400 wide, on a side dev
// server. Read-only: no confirm is pressed, and the walk fails if any request other than a GET leaves a page.
//
//   MIADI_NEXT_DIST_DIR=.next-teachings-261118 npx next dev --webpack -H 127.0.0.1 -p 3361
//   BASE=http://127.0.0.1:3361 SHOTS=.mia/teachings-steward-261118/shots node .mia/teachings-steward-261118/walk.mjs
import { chromium } from "@playwright/test"

const BASE = process.env.BASE ?? "http://127.0.0.1:3361"
const SHOTS = process.env.SHOTS ?? "."
let failed = 0
const ok = (cond, what) => {
  console.log(`${cond ? "ok  " : "FAIL"} ${what}`)
  if (!cond) failed += 1
}
const browser = await chromium.launch({ channel: "chrome", headless: true })
try {
  for (const width of [1280, 400]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width <= 500, colorScheme: "dark" })
    context.setDefaultTimeout(90000)
    await context.addInitScript(() => localStorage.setItem("theme", "dark"))
    const login = await context.request.post(`${BASE}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })
    if (!login.ok()) throw new Error(`could not sign in: ${login.status()}`)
    const page = await context.newPage()
    const writes = []
    page.on("request", (r) => {
      if (r.method() !== "GET" && r.method() !== "HEAD" && !r.url().includes("/_next/") && !r.url().includes("hmr") && !r.url().includes("__nextjs")) writes.push(`${r.method()} ${r.url()}`)
    })
    page.on("pageerror", (e) => console.log(`pageerror @${width}: ${String(e.message).slice(0, 300)}`))
    page.on("console", (m) => m.type() === "error" && console.log(`console.error @${width}: ${m.text().slice(0, 300)}`))
    const load = async (path, ready) => {
      for (let attempt = 0; attempt < 3; attempt++) {
        await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" })
        try {
          await ready().waitFor({ timeout: 45000 })
          return
        } catch {
          console.log(`retry ${path}`)
        }
      }
      throw new Error(`${path} did not load`)
    }
    // Dev hydration can take seconds, and React replays a click made before it: so wait until the button carries its
    // React props, click once, and wait for what it opens.
    const clickUntil = async (button, ready) => {
      for (let attempt = 0; attempt < 40; attempt++) {
        if (await button.evaluate((el) => Object.keys(el).some((k) => k.startsWith("__reactProps"))).catch(() => false)) break
        await page.waitForTimeout(500)
      }
      await button.click()
      try {
        await ready.waitFor({ timeout: 30000 })
      } catch (error) {
        await page.screenshot({ path: `${SHOTS}/fail-${width}.png` })
        console.log("expanded now:", await page.locator("button[aria-expanded=true]").count(), "url", page.url())
        throw error
      }
    }
    const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}-${width}.png` })

    await load("/teachings", () => page.getByRole("heading", { name: "Teachings", level: 1 }))
    await shot("1-teachings")
    const asked = page.locator("#asked")
    await asked.scrollIntoViewIfNeeded()
    const where = asked.getByRole("button", { name: /Choose its circle/ }).first()
    ok((await where.count()) > 0, `@${width} an admin meets "Circle and ceremony" under a request`)
    ok((await asked.getByRole("button", { name: /Set its stage/ }).count()) > 0, `@${width} and "Set its stage"`)
    ok((await asked.getByRole("button", { name: /Write a note/ }).count()) > 0, `@${width} and "Write a note"`)
    ok((await asked.getByRole("button", { name: /Say it for/ }).count()) > 0, `@${width} and "Say it for <name>" on an owed request`)
    await clickUntil(where, page.getByRole("radiogroup", { name: "Circle and ceremony" }))
    await shot("2-hold-open")
    await page.getByRole("radio", { name: /A new circle/ }).click()
    await page.getByPlaceholder("Miette's teachings").fill("Miette's teachings")
    await page.locator('section[aria-label="Steward"]').scrollIntoViewIfNeeded()
    await shot("3-hold-new-circle")
    ok((await page.getByRole("button", { name: "Hold it there" }).isEnabled()), `@${width} the confirm is enabled once the circle has a name`)
    await page.getByRole("radio", { name: /A ceremony that exists/ }).click()
    const select = page.locator('section[aria-label="Steward"] select')
    await select.waitFor()
    const options = await select.locator("option").count()
    ok(options > 1, `@${width} the ceremonies are listed (${options - 1})`)
    ok(await page.getByRole("button", { name: "Hold it there" }).isDisabled(), `@${width} the confirm waits for a ceremony`)
    await shot("4-hold-ceremony")
    await where.click() // close
    await clickUntil(asked.getByRole("button", { name: /Set its stage/ }).first(), page.getByLabel("The stage it has reached"))
    await page.getByLabel("The stage it has reached").selectOption("host-found")
    ok(await page.getByRole("button", { name: "Set the stage", exact: true }).isDisabled(), `@${width} a host-found stage waits for the episode`)
    await page.getByPlaceholder("miadi-chronicle://44").fill("44")
    await page.locator('section[aria-label="Steward"]').scrollIntoViewIfNeeded()
    await shot("5-stage")

    await load("/teachings/terms", () => page.getByRole("heading", { name: "Glossary", level: 1 }))
    await shot("6-glossary")
    await load("/teachings/terms/talking-circle", () => page.getByRole("heading", { name: "talking circle", level: 1 }))
    const def = await page.locator('section[aria-label="What it is"]').innerText()
    ok(/talking circle is a place online/i.test(def), `@${width} the term page shows the teaching's own defining sentence`)
    await shot("7-term")

    await load("/teachings/process", () => page.getByRole("heading", { name: "How a teaching is written", level: 1 }))
    await shot("8-process")
    await page.locator("ol > li").first().scrollIntoViewIfNeeded()
    await shot("8-process-step")
    await clickUntil(page.getByRole("button", { name: "Edit the prompt" }).first(), page.locator('section[aria-label^="Prompt of the step"]').first())
    await page.locator('section[aria-label^="Prompt of the step"]').first().scrollIntoViewIfNeeded()
    await shot("9-prompt-editor")
    const save = page.getByRole("button", { name: /Save (the first|a new) version/ })
    ok(await save.isDisabled(), `@${width} Save waits for a change`)

    await load("/teachings/573/closing-a-cycle", () => page.getByRole("heading", { level: 1 }))
    const termLinks = await page.locator('article a[href^="/teachings/terms/"]').count()
    ok(termLinks > 0, `@${width} marked words in a teaching lead to the glossary (${termLinks})`)

    for (const path of ["/teachings", "/teachings/terms", "/teachings/process"]) {
      await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" })
      await page.getByRole("heading", { level: 1 }).first().waitFor()
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      ok(over <= 0, `@${width} ${path} has no horizontal overflow (${over})`)
    }
    ok(writes.length === 0, `@${width} no request other than a GET left a page${writes.length ? `: ${writes.join(", ")}` : ""}`)
    await context.close()
  }
} finally {
  await browser.close()
}
console.log(failed ? `${failed} failed` : "all ok")
process.exit(failed ? 1 : 0)
