/** Run against a Miadi app with MIADI_PERSON_TOKEN and an optional MIADI_TEST_BASE_URL. */
import assert from "node:assert/strict"
import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { after, before, test } from "node:test"
import { chromium } from "@playwright/test"

const base = process.env.MIADI_TEST_BASE_URL || "http://127.0.0.1:3335"
const token = process.env.MIADI_PERSON_TOKEN
const evidence = process.env.MIADI_BROWSER_EVIDENCE_DIR
const artefact = "fixture-research-report"
const address = `${base}/research?report=${artefact}#shared`
const title = "Listening for the first drum entrance"
const result = "A quiet entrance can preserve the rhythm while leaving room for the voice."
const issue = "example/research#310"
const issueUrl = "https://github.com/example/research/issues/310"
const owner = { as: "owner", routes: [] }
const shared = {
  as: "shared",
  routes: [{ via: "circle", circle: "circle:fixture", circle_name: "Fixture Root Circle", by: { name: "Fixture owner" }, at: "2026-12-11" }],
}
let browser

before(async () => {
  if (!token) return
  browser = await chromium.launch()
  if (evidence) mkdirSync(evidence, { recursive: true })
})
after(async () => { await browser?.close() })

async function withReader(width, access, run) {
  const context = await browser.newContext({ viewport: { width, height: 850 } })
  try {
    await context.addCookies([{ name: "miadi_identity", value: token, url: base, httpOnly: true }])
    const page = await context.newPage()
    await page.route(`${base}/api/research/reports/${artefact}`, (route) => route.fulfill(access ? {
      json: { access, issue, issue_url: issueUrl, file: "report.md", markdown: `# ${title}\n\n${result}`, integrity: "matches_saved_sha256" },
    } : { status: 404, json: { error: "not_found" } }))
    await page.route(`${base}/api/research`, (route) => route.fulfill({
      json: { person: { id: "reader", name: "Fixture reader" }, shelf: [], shared: [], decisions: [], threads: [], notes: [] },
    }))
    await page.goto(address)
    await run(page)
  } finally {
    await context.close()
  }
}

test("a report link reads the owner's report even when Shared is empty and survives a reload", { skip: !token }, async () => {
  await withReader(1280, owner, async (page) => {
    await page.getByRole("heading", { name: title }).waitFor()
    assert.ok(await page.getByText(result).isVisible())
    assert.ok(await page.getByText("From your shelf").isVisible())
    const github = page.getByRole("link", { name: `Open GitHub issue ${issue}` })
    assert.equal(await github.getAttribute("href"), issueUrl)
    assert.equal(await github.getAttribute("target"), "_blank")
    assert.equal(page.url(), address)
    if (evidence) await page.screenshot({ path: join(evidence, "owner-1280.png") })
    await page.reload()
    await page.getByText(result).waitFor()
    await page.getByRole("link", { name: "My Research", exact: true }).click()
    await page.getByRole("tab", { name: "Shared, 0", selected: true }).waitFor()
    await page.goBack()
    await page.getByRole("heading", { name: title }).waitFor()
  })
})

test("a shared reader sees the report and its circle on a phone", { skip: !token }, async () => {
  await withReader(400, shared, async (page) => {
    await page.getByRole("heading", { name: title }).waitFor()
    assert.ok(await page.getByText(/Through Fixture Root Circle, shared by Fixture owner/).isVisible())
    assert.ok(await page.getByText(result).isVisible())
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    if (evidence) await page.screenshot({ path: join(evidence, "shared-400.png") })
  })
})

test("a missing or forbidden report shows an unavailable message with a way back", { skip: !token }, async () => {
  await withReader(400, null, async (page) => {
    await page.getByRole("alert").filter({ hasText: "This report is unavailable" }).waitFor()
    assert.equal(await page.getByText(result).count(), 0)
    assert.ok(await page.getByRole("link", { name: "My Research", exact: true }).isVisible())
    assert.equal(await page.getByRole("link", { name: /Open GitHub issue/ }).count(), 0)
    if (evidence) await page.screenshot({ path: join(evidence, "unavailable-400.png") })
  })
})
