// Listening on the explorer (jgwill/Miadi#966), walked in a real browser with a fake voice, so the
// player's states hold still for a shot. The server is a throwaway `next start` on a scratch
// chronicle whose MIADI_EXPLORER_READERS names the token's person.
//
//   TOKEN=… node walk-listen.mjs http://127.0.0.1:3402 <chromium|webkit> <phone|desktop> <out dir>
import { mkdirSync } from "node:fs"
import path from "node:path"
import { chromium, webkit, devices } from "/a/src/Miadi/node_modules/@playwright/test/index.mjs"

const [BASE, ENGINE, SIZE, OUT] = process.argv.slice(2)
const SLUG = "the-session-on-another-host-261110"
mkdirSync(OUT, { recursive: true })
let failed = 0
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`)
  if (!ok) failed++
}
const engine = ENGINE === "webkit" ? webkit : chromium
const device = SIZE === "phone" ? (ENGINE === "webkit" ? devices["iPhone 14"] : { viewport: { width: 400, height: 860 } }) : { viewport: { width: 1280, height: 900 } }
const browser = await engine.launch({ headless: true, ...(ENGINE === "chromium" ? { channel: "chrome", args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } : {}) })
const shot = (p, name) => p.screenshot({ path: path.join(OUT, `${ENGINE}-${SIZE}-${name}.png`) })
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

try {
  const url = new URL(BASE)
  const context = await browser.newContext(device)
  context.setDefaultTimeout(60000)
  await context.addCookies([{ name: "miadi_identity", value: process.env.TOKEN, domain: url.hostname, path: "/", secure: false, httpOnly: true, sameSite: "Lax" }])
  // A voice that speaks only when told to finish a piece: window.__end() ends the piece being said.
  const FAKE = () => {
    const said = []
    window.__said = said
    // window.speechSynthesis is a getter on the prototype: assigning it does nothing, so it is defined on the window itself.
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speak: (u) => said.push(u), cancel: () => { const u = said.at(-1); setTimeout(() => u?.onend?.(), 0) }, getVoices: () => [{ lang: "en-US" }], pause() {}, resume() {} } })
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, writable: true, value: function (text) { this.text = text; this.lang = ""; this.voice = null; this.onend = null; this.onerror = null } })
    window.__end = () => said.at(-1)?.onend?.()
  }
  await context.addInitScript(FAKE)
  let p = await context.newPage()
  await p.goto(`${BASE}/explorer/${SLUG}?file=script.md`, { waitUntil: "domcontentloaded" })
  const listen = p.getByRole("button", { name: "Listen to this file" })
  await listen.waitFor()
  await p.waitForFunction(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.includes("Listen to this file")); return !!b && Object.keys(b).some((k) => k.startsWith("__reactProps")) })
  check((await p.getByText("12 parts").count()) === 1, "the bar counts the file's 12 parts")
  check((await p.getByRole("button", { name: /^Listen from here: / }).count()) === 12, "every part has Listen from here")
  check((await overflow(p)) <= 0, "no horizontal overflow at rest")
  await shot(p, "1-at-rest")

  await listen.click()
  const player = p.getByRole("region", { name: "Listening" })
  await player.waitFor()
  check((await player.innerText()).includes("part 1 of 12"), "Listen starts at part 1 of 12")
  check(await p.evaluate(() => window.__said.at(-1)?.text?.startsWith("The session on another host.")), "the voice begins with the file's title")
  // One piece at a time, letting the page draw between them, as a voice would.
  const reading = () => p.evaluate(() => document.querySelector('[data-reading]')?.id ?? null)
  for (let i = 0; i < 20 && (await reading()) === "top"; i++) {
    await p.evaluate(() => window.__end())
    await p.waitForTimeout(60)
  }
  await p.waitForFunction(() => document.querySelector('[data-reading]')?.id === "synopsis")
  check((await player.innerText()).includes("Synopsis"), "when part 1 ends the voice goes on to the Synopsis, and the player says so")
  await shot(p, "2-reading-synopsis")

  await p.getByRole("button", { name: /^Listen from here: S5/ }).click()
  await p.waitForFunction(() => document.querySelector('[data-reading]')?.id?.startsWith("s5-"))
  check((await player.innerText()).includes("part 8 of 12"), "Listen from here on S5 reads part 8 of 12")
  check((await p.getByRole("button", { name: /^Pause: S5/ }).count()) === 1, "S5's own button now pauses")
  await shot(p, "3-reading-s5")

  await player.getByRole("button", { name: "Pause" }).click()
  await p.waitForFunction(() => document.querySelector('[role="region"][aria-label="Listening"]')?.textContent?.includes("paused"))
  check((await p.getByRole("button", { name: /^Resume: S5/ }).count()) === 1, "paused, S5's button resumes")
  check((await p.evaluate(() => document.querySelector("[data-reading]")?.getAttribute("data-reading"))) === "paused", "the part is marked paused, not reading")
  await shot(p, "4-paused")
  await player.getByRole("button", { name: "Resume" }).click()
  await player.getByRole("button", { name: "The next part" }).click()
  await p.waitForFunction(() => document.querySelector('[data-reading]')?.id?.startsWith("s6-"))
  check(true, "next goes to S6")

  // Answering while the voice reads: the form opens beside the part's listen button, and a take pauses the voice.
  await p.getByRole("button", { name: /^Answer “S6/ }).click()
  await p.locator("textarea").first().waitFor()
  check((await overflow(p)) <= 0, "the answer form opens with no horizontal overflow")
  const form = await p.locator("textarea").first().boundingBox()
  check(form && form.width >= (SIZE === "phone" ? 280 : 600), `the answer form is wide enough to write in (${Math.round(form?.width ?? 0)} px)`)
  await shot(p, "7-answering-while-listening")
  const record = p.getByRole("button", { name: /Record my answer/ })
  if (ENGINE === "chromium" && (await record.count())) {
    await record.click()
    await p.waitForFunction(() => document.querySelector('[role="region"][aria-label="Listening"]')?.textContent?.includes("paused: you are recording"))
    check(true, "a take pauses the voice, and the player says why in words that fit")
    check(await p.getByRole("button", { name: /^Stop recording first/ }).first().isDisabled(), "listening waits while the take runs")
    // Another part's answer opening (its own recorder mounting idle) does not end this take's hold.
    await p.getByRole("button", { name: /^Answer “S7/ }).click()
    await p.waitForTimeout(300)
    check(await p.getByRole("button", { name: /^Stop recording first/ }).first().isDisabled(), "a second answer opening keeps listening on hold while the first take runs")
    await shot(p, "8-paused-while-recording")
    // Stop the take without sending it anywhere: the page is closed before its transcription.
    await context.close()
    const again = await browser.newContext(device)
    await again.addCookies([{ name: "miadi_identity", value: process.env.TOKEN, domain: url.hostname, path: "/", secure: false, httpOnly: true, sameSite: "Lax" }])
    await again.addInitScript(FAKE)
    p = await again.newPage()
    await p.goto(`${BASE}/explorer/${SLUG}?file=script.md`, { waitUntil: "domcontentloaded" })
    await p.getByRole("button", { name: "Listen to this file" }).waitFor()
    await p.waitForFunction(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.includes("Listen to this file")); return !!b && Object.keys(b).some((k) => k.startsWith("__reactProps")) })
  } else {
    await p.getByRole("button", { name: /^Close/ }).first().click()
  }
  const player2 = () => p.getByRole("region", { name: "Listening" })

  await p.getByRole("button", { name: /^Hear Mia's words/ }).click()
  await p.waitForFunction(() => document.querySelector('[data-reading]')?.id === "heard-0")
  check((await player2().innerText()).includes("an answer"), "an answer is heard on its own, and the player says so")
  check((await player2().getByRole("button", { name: "The next part" }).count()) === 0, "no next or previous while an answer is heard")
  await shot(p, "5-hearing-an-answer")
  await p.evaluate(() => window.__end())
  await player2().waitFor({ state: "detached" })
  check(true, "when the answer ends, the player leaves")

  // Scrolled away, the page keeps the person's place; the player's title takes them back.
  await p.getByRole("button", { name: /^Listen from here: S3/ }).click()
  await player2().waitFor()
  await p.waitForTimeout(900)
  // A person's own scroll: the page moves and the browser says a wheel turned.
  await p.evaluate(() => { window.scrollBy(0, -2400); window.dispatchEvent(new WheelEvent("wheel", { deltaY: -2400 })) })
  await p.waitForTimeout(300)
  const before = await p.evaluate(() => window.scrollY)
  const was = await p.evaluate(() => document.querySelector("[data-reading]")?.id)
  for (let i = 0; i < 20 && (await p.evaluate(() => document.querySelector("[data-reading]")?.id)) === was; i++) {
    await p.evaluate(() => window.__end())
    await p.waitForTimeout(60)
  }
  await p.waitForTimeout(400)
  check((await p.evaluate(() => document.querySelector("[data-reading]")?.id)) !== was, "the voice went on to the next part")
  check(Math.abs((await p.evaluate(() => window.scrollY)) - before) < 4, "the voice going on does not move a person who scrolled away")
  await player2().getByRole("button", { name: /^Go to the part being read/ }).click()
  await p.waitForTimeout(900)
  check(await p.evaluate(() => { const r = document.querySelector("[data-reading]")?.getBoundingClientRect(); return !!r && r.top > -4 && r.top < window.innerHeight * 0.6 }), "the player's title brings the part being read into view")
  await player2().getByRole("button", { name: "Stop listening" }).click()

  await p.getByRole("button", { name: "Listen to this file" }).scrollIntoViewIfNeeded()
  await p.getByRole("button", { name: "Go to a part" }).click()
  check((await overflow(p)) <= 0, "the parts open with no horizontal overflow")
  await shot(p, "6-parts")
  const sizes = await p.evaluate(() => [...document.querySelectorAll("main button, button, summary")].filter((b) => b.offsetParent).map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)))
  check(sizes.every((s) => s >= 34), `every control is 34 px or more (${Math.min(...sizes)})`)
  await p.getByRole("link", { name: /S7 · The choice/ }).click()
  check((await p.getByRole("button", { name: "Go to a part" }).count()) === 1, "a jump closes the parts")
  await p.context().close()
} finally {
  await browser.close()
}
console.log(failed ? `${failed} FAILED` : "all ok")
process.exit(failed ? 1 : 0)
