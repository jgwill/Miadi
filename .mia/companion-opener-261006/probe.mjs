// Probe the /tide companion opener as a signed-in person, desktop and phone (jgwill/Miadi#714).
// Types an episode and presses Enter only: it reads plans and never opens a seat.
// Run: GTOKEN=<admin person token> node .mia/companion-opener-261006/probe.mjs <shots-dir> [base] [listening-ep] [new-ep]
import { chromium } from "@playwright/test"
const [S, base = "http://127.0.0.1:3335", listeningEp = "339", newEp = "350"] = process.argv.slice(2)
const fail = m => { console.log("FAIL", m); process.exitCode = 1 }
const browser = await chromium.launch()
for (const [name, vp] of [["desk", { width: 1400, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp })
  const signin = await ctx.newPage()
  await signin.goto(`${base}/me`, { waitUntil: "domcontentloaded" })
  await signin.getByLabel("Token").fill(process.env.GTOKEN)
  await signin.getByRole("button", { name: "Sign in", exact: true }).click()
  await signin.getByText("My tokens").first().waitFor({ timeout: 30000 })
  await signin.close()
  const page = await ctx.newPage()
  const runs = []
  page.on("request", r => { if (r.url().includes("/api/tide/companion") && (r.postData() ?? "").includes('"run":true')) runs.push(r.url()) })
  await page.goto(`${base}/tide`, { waitUntil: "domcontentloaded" })
  const input = page.getByLabel("episode number")
  await input.waitFor({ timeout: 30000 })

  await input.fill(listeningEp); await input.press("Enter")
  const link = page.getByRole("link", { name: new RegExp(`go to episode-${listeningEp}-mia-companion`) })
  await link.waitFor({ timeout: 30000 }).then(() => console.log(name, `ok Enter on ${listeningEp}: says listening, link`, link && "→ pane"), () => fail(`${name}: no pane link for ${listeningEp}`))
  await page.screenshot({ path: `${S}/${name}-${listeningEp}.png` })

  await input.fill(newEp)
  await page.getByText(`Press Enter to see what opening episode ${newEp} will do.`).waitFor({ timeout: 5000 }).catch(() => fail(`${name}: no stale hint`))
  await input.press("Enter")
  const open = page.getByRole("button", { name: `▶ open episode-${newEp}-mia-companion` })
  await open.waitFor({ timeout: 30000 }).then(async () => {
    const bg = await open.evaluate(b => getComputedStyle(b).backgroundColor)
    console.log(name, `ok Enter on ${newEp}: gold button "${await open.textContent()}" bg ${bg}`)
  }, () => fail(`${name}: no open button for ${newEp}`))
  await page.screenshot({ path: `${S}/${name}-${newEp}.png` })
  if (runs.length) fail(`${name}: a run request was sent`)
  await ctx.close()
}
await browser.close()
