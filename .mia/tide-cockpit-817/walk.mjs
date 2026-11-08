// jgwill/Miadi#817: the cockpit after review a425d070, walked on :3335 at desktop and phone width.
// Only admins and the writer token open /tide (app/tide/layout.tsx), and both hold every
// permission, so the walk signs in with the writer token, sent as a header as well because the
// tide reads take it from there. It opens one pane and reads what the spec asked for. It types
// nothing into a pane, sets no team and makes no mark.
// Run: SUBMITTER=<writer token> PANE=%NN node .mia/tide-cockpit-817/walk.mjs <shots-dir> [base]
import { chromium } from "@playwright/test"
const [S, base = "http://127.0.0.1:3335"] = process.argv.slice(2)
const pane = process.env.PANE
const out = (...a) => console.log(...a)
const browser = await chromium.launch()

async function signIn(ctx, token) {
  const p = await ctx.newPage()
  await p.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.locator("input#token").fill(token)
  await p.getByRole("button", { name: "Sign in", exact: true }).click()
  await p.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
  await p.close()
}

async function walk(label, token, width) {
  const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } })
  // The page's door reads the /me cookie and the tide reads take the header: both are set.
  await signIn(ctx, token)
  await ctx.setExtraHTTPHeaders({ authorization: `Bearer ${token}` })
  const p = await ctx.newPage()
  const tag = `${label}-${width}`
  // The glyph opens Mia's opener, which no longer says "for episode". Checked with no pane
  // open: on a phone the pane's sheet covers the header.
  await p.goto(`${base}/tide`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.locator('[data-companion-glyph="mia"]').waitFor({ timeout: 90000 })
  out(tag, "glyphs in header:", await p.locator("[data-companion-glyph]").count(), "| opener shown before press:", await p.locator("[data-companion-opener]").count())
  await p.locator('[data-companion-glyph="mia"]').click()
  await p.locator("[data-companion-opener]").waitFor({ timeout: 10000 })
  out(tag, "opener after press:", (await p.locator("[data-companion-opener] label").first().innerText()).trim())
  await p.screenshot({ path: `${S}/${tag}-0-opener.png` })
  await p.locator('[data-companion-glyph="mia"]').click()
  out(tag, "opener after second press:", await p.locator("[data-companion-opener]").count())

  await p.goto(`${base}/tide?mux=tmux&pane=${encodeURIComponent(pane)}`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.locator(".tide-inspector").waitFor({ timeout: 90000 })
  await p.waitForTimeout(6000)
  // The composer and the bar only: the pane's own dialogue may quote the spec's words.
  const text = (await p.locator(".tide-composer").innerText()) + (await p.locator(".tide-inspector__head").innerText())
  out(tag, "heading 'Send keys to terminal' present:", /send keys to terminal/i.test(text))
  out(tag, "'after content' present:", /after content/i.test(text))
  out(tag, "send Enter toggle shown:", await p.getByText("⏎ send Enter").count() > 0)
  out(tag, "copy chips in the bar (should be 0 until the menu opens):", await p.locator(".tide-inspector__head .tide-copychip").count())
  out(tag, "team badge:", (await p.locator(".tide-inspector__head .tide-pill").first().textContent().catch(() => "none"))?.trim())
  // The order: Send comes before the Enter toggle in the composer row.
  out(tag, "composer row order:", await p.evaluate(() => [...document.querySelectorAll(".tide-composer__row")[0]?.children ?? []].map(e => e.textContent?.trim()).join(" | ")))
  out(tag, "composer in view:", await p.evaluate(() => { const r = document.querySelector(".tide-composer")?.getBoundingClientRect(); return r ? r.bottom <= window.innerHeight + 1 : null }),
    "| bar height px:", await p.evaluate(() => Math.round(document.querySelector(".tide-inspector__head")?.getBoundingClientRect().height ?? 0)))
  out(tag, "page overflow px:", await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
  await p.screenshot({ path: `${S}/${tag}-1-pane.png` })

  // The copy menu opens from one button.
  await p.getByRole("button", { name: "Copy", exact: true }).click()
  out(tag, "copy menu items:", (await p.locator(".tide-pop__panel .tide-copychip").allInnerTexts()).join(" · "))
  await p.screenshot({ path: `${S}/${tag}-2-copy.png` })
  await p.keyboard.press("Escape")

  // The team menu lists the kit's teams (opened, nothing chosen).
  const team = p.locator(".tide-inspector__head .tide-pill").first()
  if (await team.count()) {
    await team.click()
    out(tag, "team menu:", (await p.locator("[data-tide-team-menu] .tide-pop__note").first().innerText()).replace(/\s+/g, " "), "| teams listed:", await p.locator("[data-tide-team-menu] .tide-pop__item").count())
    await p.screenshot({ path: `${S}/${tag}-3-team.png` })
    await p.keyboard.press("Escape")
  }

  // Full screen: the composer sits at the bottom of the viewport.
  await p.getByRole("button", { name: "Full screen", exact: true }).click()
  await p.waitForTimeout(500)
  const geo = await p.evaluate(() => {
    const c = document.querySelector(".tide-composer")?.getBoundingClientRect()
    return c ? { composerBottom: Math.round(c.bottom), viewport: window.innerHeight } : null
  })
  out(tag, "full screen composer:", JSON.stringify(geo))
  // The scrollback is still the element that scrolls, so the newest line is in view.
  out(tag, "full screen scrollback at its bottom:", await p.evaluate(() => {
    const el = document.querySelector(".tide-conv .tide-scrollback")
    return el ? { scrolls: el.scrollHeight > el.clientHeight, atBottom: el.scrollHeight - el.scrollTop - el.clientHeight < 30 } : null
  }))
  await p.screenshot({ path: `${S}/${tag}-5-full.png` })

  // Annotate in full screen: the reply's parts with 👍 / 👎 beside each.
  await p.getByRole("button", { name: /annotate/ }).click()
  await p.locator("[data-annotate-part]").first().waitFor({ timeout: 60000 }).catch(() => {})
  await p.waitForTimeout(1500)
  out(tag, "after fetch, the row says:", (await p.locator(".tide-composer__row--sub").innerText()).replace(/\s+/g, " "))
  out(tag, "annotate: parts", await p.locator("[data-annotate-part]").count(), "| reaction buttons", await p.locator('[data-annotate-action="react"]').count(),
    "| annotator head (should be 0)", await p.locator(".annotate-head").count(), "| Enter-after-paste toggle", await p.getByText("press Enter after paste").count())
  await p.screenshot({ path: `${S}/${tag}-6-annotate.png` })
  await p.getByRole("button", { name: "Leave full screen", exact: true }).click()
  await p.getByRole("button", { name: /conversation/ }).click()
  // Back to annotate keeps the loaded reply: no second fetch.
  await p.getByRole("button", { name: /annotate/ }).click()
  await p.waitForTimeout(800)
  out(tag, "annotate again, still loaded:", await p.locator("[data-annotate-part]").count(), "| reading:", await p.getByText("reading…").count())
  await p.getByRole("button", { name: /conversation/ }).click()

  // The list folds away beside the pane (desktop only).
  if (width > 760) {
    await p.getByRole("button", { name: "Hide the pane list", exact: true }).click()
    await p.waitForTimeout(300)
    out(tag, "list visible after fold:", await p.locator(".tide-list").isVisible())
    await p.screenshot({ path: `${S}/${tag}-7-list-folded.png` })
  }
  await ctx.close()
}

for (const width of [1440, 390]) {
  await walk("writer", process.env.SUBMITTER, width)
}
await browser.close()
