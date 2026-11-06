// The decision card and the approval page, with a mission's open aspects, at 1280 and 400 wide, light and dark (jgwill/Miadi#939).
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
const here = dirname(fileURLToPath(import.meta.url));
const { createConnectorApp } = await import(join(here, "../../packages/connector/dist/index.js"));
const { DECISIONS_CARD_HTML } = await import(join(here, "../../packages/connector/dist/decisions.js"));

const dir = mkdtempSync(join(tmpdir(), "walk-939-"));
const id = "run_request:7a2965bc-f215-41c5-a8cc-ff32a4a762ff";
const task = "Repair busy-agent steering so an authorized correction is queued durably and delivered once at a safe checkpoint. Implement the smallest durable server-side queue, then return the pull request and its tests.";
const review = {
  id: `${id}@1`, record_id: id, version: 1, at: "2026-11-05T12:00:00Z",
  standard: { name: "mission-standard", version: 2, source: "prompt_store" },
  needs_revision: [
    { aspect: "S1", name: "where the result lands", checked_by: "jev 0.05", span: "a durable, authenticated internal research output location already supported by the factory, such as an existing shelf or a folder the creator can reach", why: "Without one exact place the worker chooses, and the result may land where the person cannot open it.", ask: "Which exact place receives the result?", fix: "Put it in the delivery field.", settled_by: "drafter" },
    { aspect: "S4", name: "a mechanism the mission dictates", checked_by: "jev 0.90", span: "Implement the smallest durable server-side queue, then return the pull request and its tests.", why: "A dictated mechanism stops the worker from finding that the work belongs elsewhere.", ask: "Was this mechanism asked for?", fix: "Quote the person in person_words, or state the result instead.", settled_by: "drafter" },
    { aspect: "S3", name: "running work on the same ground", checked_by: "code", note: "Running on the same issue: run_request:17ded9a2 (Release connector 0.1.21 and carry it to production).", why: "Two missions on one issue overwrite or undo each other, and the person is left to notice.", ask: "Does this mission wait for that work, build on it or keep clear of it?", fix: "Say which in the mission.", settled_by: "drafter" },
    // The row the local reviewer will produce (jgwill/Miadi#939 A3), so the person's own question is walked now.
    { aspect: "S2", name: "who may release, deploy or start a session", checked_by: "reviewer", span: "then return the pull request and its tests", why: "A worker reads an unstated permission as its own, or stops at a step nobody can perform.", ask: "Who performs this act, and does approving this mission authorize it?", settled_by: "person" },
  ],
  not_checked: [{ aspect: "S2", name: "who may release, deploy or start a session", reason: "The local reviewer checks this." }, { aspect: "S3", name: "running work on the same ground", reason: "Only shared issues are compared.", in_part: "only shared issues are compared" }],
  running_missions: [], preferences: [], round: 1, jev: { state: "ran" }, next_action: "",
};
const words = "the terminal agent's runtime owns when a steering message reaches its model";
const record = { id, kind: "run_request", created_at: "2026-11-05T11:58:00Z", actor: { person_id: "node:human:1", name: "Guillaume", client_name: "ChatGPT" }, refs: ["jgwill/Miadi#930"], evidence_refs: [], circle: "engineering", intention: "Repair busy-agent steering so a correction reaches a working agent.", approval_state: "awaiting_approval", state: "pending", body: { task, delivery: "a durable, authenticated internal research output location already supported by the factory, such as an existing shelf or a folder the creator can reach", person_words: words, resolved_provider: "claude", provider: "claude" } };
const idClean = "run_request:11111111-0000-4000-8000-000000000001";
const idNone = "run_request:22222222-0000-4000-8000-000000000002";
const plainBody = { task, delivery: "jgwill/Miadi#939", resolved_provider: "claude", provider: "claude" };
const idDrafter = "run_request:33333333-0000-4000-8000-000000000003";
const records = [record, { ...record, id: idClean, body: plainBody }, { ...record, id: idNone, body: plainBody }, { ...record, id: idDrafter, body: { ...record.body, person_words: undefined } }];
writeFileSync(join(dir, "ledger.jsonl"), records.map((r) => JSON.stringify(r)).join("\n") + "\n");
const cleanReview = { ...review, id: `${idClean}@1`, record_id: idClean, needs_revision: [], not_checked: review.not_checked };
writeFileSync(join(dir, "draft-reviews.jsonl"), [review, cleanReview, { ...review, id: `${idDrafter}@1`, record_id: idDrafter, needs_revision: review.needs_revision.filter((f) => f.settled_by !== "person") }].map((r) => JSON.stringify(r)).join("\n") + "\n");
const person = { id: "node:human:1", name: "Guillaume", api_tier: "write" };
const reader = { id: "node:human:1", name: "Guillaume", api_tier: "read" };
const { app } = createConnectorApp({ publicUrl: "http://127.0.0.1:0", host: "127.0.0.1", port: 0, miadiUrl: "http://127.0.0.1:9", miadiPublicUrl: "https://miadi.example", reviewUrl: "http://127.0.0.1:9", stateDir: dir }, { identify: async (t) => (t === "reader-token" ? reader : person), draftReviewEnv: {}, factoryDir: dir, log: () => {} });
const server = await new Promise((ok) => { const s = app.listen(0, "127.0.0.1", () => ok(s)); });
const base = `http://127.0.0.1:${server.address().port}`;

const decisions = [{ id, kind: "run_request", kind_label: "Agent run", title: "Repair busy-agent steering", version: 1, by: "Guillaume", via: "ChatGPT", created_at: record.created_at, circle: "engineering", intention: record.intention, consequence: "Approving starts one agent session with this task.", detail: JSON.stringify(record.body, null, 2), delivery: record.body.delivery, person_words: words, draft_review: review, approval_url: `${base}/approve/${id}`, projection: { stage: "awaiting_decision", label: "Awaiting a decision", lines: [] } }];
const nothingFlagged = { ...decisions[0], delivery: "jgwill/Miadi#939", person_words: undefined, draft_review: { ...review, needs_revision: [], not_checked: review.not_checked } };
const noReport = { ...decisions[0], delivery: "jgwill/Miadi#939", person_words: undefined, draft_review: null };
const drafterOnly = { ...decisions[0], person_words: undefined, draft_review: { ...review, needs_revision: review.needs_revision.filter((f) => f.settled_by !== "person") } };
const browser = await chromium.launch({ channel: "chrome", headless: true });
const shots = join(here, "shots");
const out = [];
for (const [w, h] of [[1280, 900], [400, 800]]) {
  for (const scheme of ["dark", "light"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: 1 });
    const card = await ctx.newPage();
    await card.addInitScript((d) => { window.openai = { toolOutput: { decisions: d, can_decide_here: true }, toolResponseMetadata: { "miadi/decisionTokens": { [d[0].id]: "x" } }, callTool: () => new Promise(() => {}) }; }, decisions);
    await card.route("http://card.test/", (r) => r.fulfill({ contentType: "text/html", body: DECISIONS_CARD_HTML }));
    await card.goto("http://card.test/");
    await card.waitForSelector("article");
    const cardBg = scheme === "dark" ? "#141311" : "#ffffff";
    await card.addStyleTag({ content: `html{background:${cardBg}}` });
    await card.screenshot({ path: join(shots, `card-${w}-${scheme}.png`), fullPage: true });
    out.push({ surface: "card", w, scheme, overflow: await card.evaluate(() => document.documentElement.scrollWidth > innerWidth), minButton: await card.evaluate(() => Math.min(...[...document.querySelectorAll("button")].map((b) => b.getBoundingClientRect().height))) });
    for (const [name, d] of [["nothing-flagged", nothingFlagged], ["no-report", noReport]]) {
      const other = await ctx.newPage();
      await other.addInitScript((list) => { window.openai = { toolOutput: { decisions: list, can_decide_here: true }, toolResponseMetadata: { "miadi/decisionTokens": { [list[0].id]: "x" } }, callTool: () => new Promise(() => {}) }; }, [d]);
      await other.route("http://card.test/", (r) => r.fulfill({ contentType: "text/html", body: DECISIONS_CARD_HTML }));
      await other.goto("http://card.test/");
      await other.waitForSelector("article");
      await other.addStyleTag({ content: `html{background:${cardBg}}` });
      await other.screenshot({ path: join(shots, `card-${name}-${w}-${scheme}.png`), fullPage: true });
      await other.close();
    }
    const stateCard = async (name, list, extra) => {
      const c = await ctx.newPage();
      await c.addInitScript(([l, x]) => { window.openai = { toolOutput: { decisions: l, can_decide_here: !x.noToken }, toolResponseMetadata: x.noToken ? {} : { "miadi/decisionTokens": { [l[0].id]: "x" } }, callTool: async () => ({ structuredContent: { projection: { stage: "completed", label: "Approved, done", lines: ["Approved by Guillaume.", "Outcome: done."] } } }) }; }, [list, extra]);
      await c.route("http://card.test/", (r) => r.fulfill({ contentType: "text/html", body: DECISIONS_CARD_HTML }));
      await c.goto("http://card.test/");
      await c.waitForSelector("article");
      await c.addStyleTag({ content: `html{background:${cardBg}}` });
      if (extra.decide) { await c.click("button:text-is('Approve')"); await c.waitForSelector(".done, .note"); }
      await c.screenshot({ path: join(shots, `card-${name}-${w}-${scheme}.png`), fullPage: true });
      await c.close();
    };
    await stateCard("drafter-only", [drafterOnly], {});
    await stateCard("no-token", decisions, { noToken: true });
    await stateCard("decided", decisions, { decide: true });
    await card.evaluate(() => document.querySelectorAll(".asp details").forEach((d) => { d.open = true; }));
    await card.screenshot({ path: join(shots, `card-unfolded-${w}-${scheme}.png`), fullPage: true });
    const page = await ctx.newPage();
    await page.goto(`${base}/approve/${encodeURIComponent(id)}`);
    await page.fill("input[name=person_token]", "walk-token");
    await page.click("button[type=submit]");
    await page.waitForSelector(".standard");
    await page.screenshot({ path: join(shots, `approve-${w}-${scheme}.png`), fullPage: true });
    await page.evaluate(() => document.querySelectorAll(".aspects details").forEach((d) => { d.open = true; }));
    await page.screenshot({ path: join(shots, `approve-unfolded-${w}-${scheme}.png`), fullPage: true });
    for (const [name, otherId, token] of [["nothing-flagged", idClean, "walk-token"], ["no-report", idNone, "walk-token"], ["drafter-only", idDrafter, "walk-token"], ["read-tier", id, "reader-token"]]) {
      const other = await ctx.newPage();
      await other.goto(`${base}/approve/${encodeURIComponent(otherId)}`);
      await other.fill("input[name=person_token]", token);
      await other.click("button[type=submit]");
      await other.waitForSelector(".standard");
      await other.screenshot({ path: join(shots, `approve-${name}-${w}-${scheme}.png`), fullPage: true });
      await other.close();
    }
    out.push({ surface: "approve", w, scheme, overflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth) });
    await ctx.close();
  }
}
await browser.close();
server.close();
rmSync(dir, { recursive: true, force: true });
console.log(JSON.stringify(out));
