/**
 * Browser regression gate for #889. All decisions and research data are synthetic;
 * API mutations are intercepted/aborted, never sent to production.
 * Run after the app build: node --test tests/research-request-state.browser.mjs
 * Set MIADI_BROWSER_CARD_ONLY=1 to test the embedded card without an app server.
 */
import { before, after, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { chromium } from "@playwright/test"
import { DECISIONS_CARD_HTML } from "../packages/connector/dist/decisions.js"
import { projectRequest } from "../packages/connector/dist/request-state.js"

const BASE = process.env.MIADI_TEST_BASE_URL || "http://127.0.0.1:3335"
const EVIDENCE = process.env.MIADI_BROWSER_EVIDENCE_DIR
const REF = "review_operation_request:00000000-0000-4000-8000-000000000001"
const REVIEW = "00000000-0000-4000-8000-000000000002"
const record = {
  id: REF, kind: "review_operation_request", actor: { person_id: "fixture", name: "Fixture owner" },
  created_at: "2026-10-31T18:00:00Z", refs: [], evidence_refs: [],
  body: { operation: "new_version", review_id: REVIEW }, approval_state: "approved", state: "completed",
  completion_receipt: { decision: "approve_with_changes", decided_by: { name: "Fixture approver" }, decided_at: "2026-10-31T18:05:00Z", outcome: "done", instructions: "Add the Academic Fields section. <img src=x onerror=alert(1)>", response: { id: REVIEW, version: 1 } },
}
const completed = projectRequest(record, { reviewBase: "https://reviews.invalid" })
const recording = projectRequest({ ...record, approval_state: "awaiting_approval" }, { recording: true })
const card = { id: REF, title: "Synthetic review request", kind: record.kind, by: "Fixture owner", created_at: record.created_at, consequence: "Fixture only: no real work runs.", detail: "Synthetic data", approval_url: "https://connector.invalid/approve/fixture" }
let browser
before(async () => { browser = await chromium.launch({ headless: true }); if (EVIDENCE) fs.mkdirSync(EVIDENCE, { recursive: true }) })
after(async () => { await browser?.close() })

async function cardPage(viewport, initial, response) {
  const page = await browser.newPage({ viewport })
  await page.goto("about:blank")
  await page.evaluate(({ initial, response, recording, completed, ref }) => {
    window.fixtureCalls = []
    window.openai = {
      toolOutput: { decisions: [initial], can_decide_here: true },
      toolResponseMetadata: { "miadi/decisionTokens": initial.projection ? {} : { [ref]: "synthetic-ui-token" } },
      callTool: async (name) => {
        window.fixtureCalls.push(name)
        return { structuredContent: name === "get_run_result" ? { projection: completed } : { projection: response === "recording" ? recording : completed } }
      },
    }
  }, { initial, response, recording, completed, ref: REF })
  await page.setContent(DECISIONS_CARD_HTML)
  return page
}

test("card: an in-flight result can refresh to its receipt without another decision", async () => {
  const page = await cardPage({ width: 390, height: 844 }, card, "recording")
  try {
    await page.getByRole("button", { name: "Approve", exact: true }).click()
    await page.getByText("Being recorded", { exact: true }).waitFor()
    assert.equal(await page.getByRole("button", { name: "Approve", exact: true }).count(), 0)
    await page.getByRole("button", { name: "Refresh status" }).click()
    await page.getByText(completed.label, { exact: true }).waitFor()
    assert.equal(await page.locator(`a[href="${completed.receipt_url}"]`).count(), 1)
    assert.equal(await page.locator('img[src="x"]').count(), 0, "instructions are text, not executable HTML")
    assert.deepEqual(await page.evaluate(() => window.fixtureCalls), ["decide_request", "get_run_result"])
    if (EVIDENCE) await page.screenshot({ path: path.join(EVIDENCE, "card-phone-019.png"), fullPage: true })
  } finally { await page.close() }
})

test("card: reopening a completed request renders its receipt, never an approval form", async () => {
  const page = await cardPage({ width: 1280, height: 900 }, { ...card, projection: completed }, "completed")
  try {
    await page.getByText(completed.label, { exact: true }).waitFor()
    assert.equal(await page.getByRole("button").count(), 0)
    assert.equal(await page.locator(`a[href="${completed.receipt_url}"]`).count(), 1)
    assert.deepEqual(await page.evaluate(() => window.fixtureCalls), [])
  } finally { await page.close() }
})

function reading(projection, rerun = false) {
  return {
    person: { id: "fixture", name: "Fixture owner" }, may_approve: true, decisions: [], notes: [], unowned: [], read_at: record.created_at,
    threads: [{ title: "Synthetic review thread", visibility: "private", items: [{
      ref: REF, kind: record.kind, title: "Synthetic completed review", at: record.created_at, by: "Fixture owner", refs: [], links: [],
      status: projection.label, standing: projection.standing, projection, ...(rerun ? { rerun: true } : {}),
    }] }],
  }
}

async function researchPage(viewport, data) {
  const page = await browser.newPage({ viewport })
  await page.route("**/api/**", async (route) => {
    const req = route.request()
    if (new URL(req.url()).pathname === "/api/research") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(data) })
    if (!["GET", "HEAD"].includes(req.method())) return route.abort("connectionfailed")
    return route.continue()
  })
  await page.goto(`${BASE}/research`, { waitUntil: "networkidle" })
  return page
}

test("/research: refreshed history keeps outstanding instructions and a clickable receipt on phone and desktop", { skip: !!process.env.MIADI_BROWSER_CARD_ONLY }, async () => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
    const page = await researchPage(viewport, reading(completed))
    try {
      const outcome = page.getByRole("region", { name: "Request outcome", exact: true })
      await outcome.waitFor()
      assert.ok((await outcome.innerText()).includes("did not run"))
      assert.equal(await outcome.getByRole("link", { name: "Open review receipt" }).getAttribute("href"), completed.receipt_url)
      assert.equal(await page.locator('img[src="x"]').count(), 0)
      assert.equal(await page.getByRole("button", { name: "Approve", exact: true }).count(), 0)
      if (EVIDENCE) await page.screenshot({ path: path.join(EVIDENCE, `research-${viewport.width}-019.png`), fullPage: true })
    } finally { await page.close() }
  }
})

test("/research: a failed rerun transport restores its button instead of remaining busy", { skip: !!process.env.MIADI_BROWSER_CARD_ONLY }, async () => {
  const failed = projectRequest({ ...record, state: "blocked", completion_receipt: { ...record.completion_receipt, outcome: "failed", message: "Fixture timeout" } })
  const page = await researchPage({ width: 390, height: 844 }, reading(failed, true))
  try {
    const button = page.getByRole("button", { name: "Run it again", exact: true })
    await button.click()
    await page.getByText("Failed to fetch", { exact: true }).waitFor()
    assert.equal(await button.isEnabled(), true)
  } finally { await page.close() }
})
