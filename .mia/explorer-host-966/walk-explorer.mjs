// The explorer host in a real browser (jgwill/Miadi#966). A walk with an agent's token is an agent's check.
//
//   refusals, on the live host, reading only:
//     MIADI_MINO_TOKEN=… node walk-explorer.mjs refusals https://explorer.example <chromium|webkit> <phone|desktop> <out dir>
//   reader, on a throwaway server whose MIADI_EXPLORER_READERS names the token's person, with a scratch chronicle and a fake wheel:
//     MIADI_MINO_TOKEN=… SCRATCH=<dir> node walk-explorer.mjs reader http://127.0.0.1:3402 <chromium|webkit> <phone|desktop> <out dir>
import { execFileSync } from "node:child_process"
import { mkdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { chromium, webkit, devices } from "/a/src/Miadi/node_modules/@playwright/test/index.mjs"

const [MODE, BASE, ENGINE, SIZE, OUT] = process.argv.slice(2)
const token = process.env.MIADI_MINO_TOKEN
const SCRATCH = process.env.SCRATCH
const SLUG = "screenwalk-inquiry-method-261107"
const FACTORY = "https://miadi.sanctuaireagentique.com"
const WRITING = "https://ecrire.sanctuaireagentique.com"
mkdirSync(OUT, { recursive: true })
let failed = 0
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`)
  if (!ok) failed++
}
const note = (what) => console.log(`info ${what}`)
const engine = ENGINE === "webkit" ? webkit : chromium
const device = SIZE === "phone" ? (ENGINE === "webkit" ? devices["iPhone 14"] : { viewport: { width: 400, height: 860 } }) : { viewport: { width: 1280, height: 900 } }
const browser = await engine.launch({ headless: true, ...(ENGINE === "chromium" ? { channel: "chrome", args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } : {}) })
const cookie = { Cookie: `miadi_identity=${token}` }
const statusOf = async (url, init = {}) => (await fetch(url, { redirect: "manual", ...init })).status
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const shot = (p, name) => p.screenshot({ path: path.join(OUT, `${ENGINE}-${SIZE}-${name}.png`) })
const post = (url, headers, body) => ({ method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) })
/** A press before hydration goes nowhere, and a person simply presses again. A walk waits. */
const hydrated = (p) => p.waitForFunction(() => { const b = document.querySelector("section#the-idea button"); return !!b && Object.keys(b).some((k) => k.startsWith("__reactProps")) })
const anAnswer = { file: "first-version.md", part: "the-idea", text: "T8 walk: must never be kept" }

try {
  if (MODE === "refusals") {
    // Signed out
    const out = await browser.newContext(device)
    out.setDefaultTimeout(60000)
    const v = await out.newPage()
    await v.goto(`${BASE}/`, { waitUntil: "domcontentloaded" })
    await v.waitForURL(/\/me\?next=%2Fexplorer/)
    check(true, "signed out, / goes to sign-in, and back to the list")
    await v.getByText("only for reading and answering", { exact: false }).waitFor()
    check((await v.locator("a:visible", { hasText: /^(Ceremony|Circles|Agents|Articles)$/ }).count()) === 0, "no portal navigation on sign-in")
    await shot(v, "1-sign-in")
    await v.goto(`${BASE}/explorer/${SLUG}?file=first-version.md`, { waitUntil: "domcontentloaded" })
    await v.waitForURL(/\/me\?next=/)
    check(!(await v.locator("body").innerText()).includes("querying a screenwalk"), "signed out, a reader's address shows nothing of the file")
    await out.close()
    for (const p of ["/api/chronicle/staging", `/api/chronicle/staging/${SLUG}`, `/api/chronicle/staging/${SLUG}?file=first-version.md`]) check((await statusOf(`${BASE}${p}`)) === 401, `signed out, ${p} answers 401`)
    check((await statusOf(`${BASE}/api/chronicle/staging/${SLUG}/answers`, post("", { origin: BASE }, anAnswer))) === 401, "signed out, an answer answers 401")
    // Signed in as another person
    const url = new URL(BASE)
    const other = await browser.newContext(device)
    other.setDefaultTimeout(60000)
    await other.addCookies([{ name: "miadi_identity", value: token, domain: url.hostname, path: "/", secure: url.protocol === "https:", httpOnly: true, sameSite: "Lax" }])
    const m = await other.newPage()
    await m.goto(`${BASE}/`, { waitUntil: "domcontentloaded" })
    await m.getByRole("heading", { name: "This place is not open to you yet" }).waitFor()
    const body = await m.locator("body").innerText()
    check(!/screenwalk|exploration [0-9]|not answered|Staged/.test(body.replace("Explorations", "")), "as another person, the list shows nothing of what is staged")
    await shot(m, "2-not-open")
    await m.goto(`${BASE}/explorer/${SLUG}?file=first-version.md`, { waitUntil: "domcontentloaded" })
    await m.getByRole("heading", { name: "This place is not open to you yet" }).waitFor()
    check(!(await m.locator("body").innerText()).includes("querying a screenwalk"), "as another person, the reader shows nothing of the file")
    check((await overflow(m)) <= 0, "that page has no horizontal overflow")
    await other.close()
    for (const p of ["/api/chronicle/staging", `/api/chronicle/staging/${SLUG}`, `/api/chronicle/staging/${SLUG}?file=first-version.md`, `/api/chronicle/staging/..%2F..?file=.env`]) check((await statusOf(`${BASE}${p}`, { headers: cookie })) === 403, `as another person, ${p} answers 403`)
    check((await statusOf(`${BASE}/api/chronicle/staging/${SLUG}/answers`, post("", { ...cookie, origin: BASE }, anAnswer))) === 403, "as another person, an answer answers 403")
    check((await statusOf(`${BASE}/api/chronicle/staging/transcribe`, { method: "POST", headers: { ...cookie, origin: BASE } })) === 403, "as another person, the transcription answers 403")
    // The rest of the factory is not on this host
    for (const p of ["/chronicle", "/circles", "/ncp/desk/560", "/admin", "/register", "/api/chronicle/episodes/567", "/api/tide/agents", "/api/chronicle/open"]) check((await statusOf(`${BASE}${p}`, { headers: cookie })) === 404, `${p} answers 404 here`)
    // And this is not on any other host
    for (const host of [FACTORY, WRITING]) {
      for (const p of ["/explorer", `/explorer/${SLUG}`, "/api/chronicle/staging"]) check((await statusOf(`${host}${p}`, { headers: cookie })) === 404, `${new URL(host).hostname.split(".")[0]}: ${p} answers 404`)
    }
    check((await statusOf(`${WRITING}/`)) === 307, "the writing host still answers as it did")
    check((await statusOf(`${WRITING}/ncp/desk/560`, { headers: cookie })) === 200, "the writing host still reaches the desk")
  } else {
    const staging = path.join(SCRATCH, "episodes/miadi-chronicle/_staging_for_new_episodes", SLUG)
    const context = await browser.newContext(device)
    context.setDefaultTimeout(60000)
    const url = new URL(BASE)
    await context.addCookies([{ name: "miadi_identity", value: token, domain: url.hostname, path: "/", httpOnly: true, sameSite: "Lax" }])
    const p = await context.newPage()
    const bad = []
    // next dev's own overlay fetch is refused in WebKit; it is not the page.
    p.on("pageerror", (e) => { if (!/__nextjs/.test(e.message)) bad.push(e.message.slice(0, 160)) })
    const sent = (button) => Promise.all([p.waitForResponse((r) => /\/answers$/.test(new URL(r.url()).pathname) && r.request().method() === "POST"), button.click()])
    // The list
    await p.goto(`${BASE}/`, { waitUntil: "domcontentloaded" })
    await p.getByText("What could become an episode. Nothing here is one until you choose it.").waitFor()
    await p.waitForTimeout(1200)
    const rows = await p.locator("main a[href^='/explorer/'], a[href^='/explorer/']").count()
    check(rows === 5, `the list holds the 5 staged here (${rows})`)
    check((await overflow(p)) <= 0, "the list has no horizontal overflow")
    check((await p.locator("a:visible", { hasText: /^(Ceremony|Circles|Agents|Articles)$/ }).count()) === 0, "no portal navigation")
    await shot(p, "3-list")
    // The reader: the intent comes first
    await p.goto(`${BASE}/explorer/${SLUG}`, { waitUntil: "domcontentloaded" })
    await p.getByRole("heading", { name: /A research method that queries a screenwalk/ }).waitFor()
    await p.waitForTimeout(800)
    check(true, "an exploration opens on its intent")
    await shot(p, "4-intent")
    await p.getByRole("link", { name: "first-version.md" }).click()
    await p.waitForURL(/file=first-version\.md/)
    await p.getByRole("heading", { name: /querying a screenwalk/ }).waitFor()
    await p.waitForTimeout(800)
    check((await overflow(p)) <= 0, "first-version.md reads with no horizontal overflow")
    await shot(p, "5-first-version")
    // What the door never serves
    for (const q of ["?file=.env", "?file=.git%2Fconfig", "?file=..%2F..%2F..%2Fetc%2Fpasswd", "?file=%2Fetc%2Fpasswd", "?file=answers.jsonl", "?file=first-version.md%00"]) check((await statusOf(`${BASE}/api/chronicle/staging/${SLUG}${q}`, { headers: cookie })) === 404, `the door refuses ${q}`)
    // A URL parser folds %2e%2e before the request leaves, so it is a path to another door and never a folder here.
    const dots = await statusOf(`${BASE}/api/chronicle/staging/%2e%2e`, { headers: cookie })
    check(dots !== 200, `%2e%2e reads nothing (${dots})`)
    for (const s of ["..%2F..", ".git", "scripts", "_datasets"]) check((await statusOf(`${BASE}/api/chronicle/staging/${s}`, { headers: cookie })) === 404, `the door refuses the folder ${s}`)
    // Only the page writes
    check((await statusOf(`${BASE}/api/chronicle/staging/${SLUG}/answers`, post("", { ...cookie }, anAnswer))) === 403, "an answer with no origin is refused")
    check((await statusOf(`${BASE}/api/chronicle/staging/${SLUG}/answers`, post("", { ...cookie, origin: "https://evil.test" }, anAnswer))) === 403, "an answer from another site is refused")
    check((await statusOf(`${BASE}/api/chronicle/staging/${SLUG}/answers`, post("", { Authorization: `Bearer ${token}`, origin: BASE }, anAnswer))) === 403, "an answer with a token in a header is refused")
    // Answering one part: unsent words survive a reload
    const WORDS = `T8 walk ${Date.now().toString(36)}: «mes mots, exacts».\nDeuxième ligne, avec \\ et 🌸.\n`
    const part = p.locator("section#the-idea")
    await hydrated(p)
    await part.getByRole("button", { name: /^Answer/ }).click()
    await part.getByRole("textbox").fill(WORDS)
    await p.waitForTimeout(400)
    await p.reload({ waitUntil: "domcontentloaded" })
    await part.getByRole("textbox").waitFor()
    await p.waitForTimeout(800)
    check((await part.getByRole("textbox").inputValue()) === WORDS, "unsent words come back after a reload, in their part")
    await part.getByText("These words are not sent yet", { exact: false }).waitFor()
    await shot(p, "6-answer-open")
    const record = part.getByRole("button", { name: /Record my answer/ })
    note(`record button shown: ${await record.count()}`)
    await sent(part.getByRole("button", { name: "Send my answer" }))
    await part.locator("blockquote").filter({ hasText: WORDS.slice(0, 16) }).waitFor()
    await p.waitForTimeout(800)
    await shot(p, "7-answered")
    const lines = readFileSync(path.join(staging, "answers.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l))
    const last = lines.at(-1)
    check(last.text === WORDS, "answers.jsonl holds the words byte for byte")
    check(last.by?.id === "node:agent:1790889011183:l2wej3" && !!last.by?.name && !!last.at, `the line names who and when (${last.by?.name}, ${last.at})`)
    check(last.file === "first-version.md" && last.part === "the-idea" && last.how === "typed", "the line names the file and the part")
    check(last.circle?.state === "spoken" && last.circle?.entry === "fake-entry-1", "the line names the turn in the circle")
    const wrote = readFileSync(path.join(SCRATCH, "wheel-writes.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l))
    const diary = wrote.filter((w) => /diary/.test(w.url)).at(-1)
    check(diary?.body?.content === WORDS, "the circle received the same words, byte for byte (a fake wheel on this copy)")
    check(diary?.body?.participant === last.by.id && diary?.body?.ceremony_id === "93a807b2-4aee-44a7-8d6e-34cc40e4c8e1", "the turn is the person's own, in the staging ceremony")
    const git = (...a) => execFileSync("git", ["-C", path.join(SCRATCH, "episodes"), ...a], { encoding: "utf8" }).trim()
    check(git("show", "--name-only", "--format=", "HEAD") === `miadi-chronicle/_staging_for_new_episodes/${SLUG}/answers.jsonl`, "the commit holds that one path")
    check(git("rev-parse", "HEAD") === execFileSync("git", ["-C", path.join(SCRATCH, "origin.git"), "rev-parse", "main"], { encoding: "utf8" }).trim(), "and it reached the origin (the scratch one)")
    note(`commit: ${git("log", "-1", "--format=%h %s")}`)
    await p.reload({ waitUntil: "domcontentloaded" })
    await part.locator("blockquote").filter({ hasText: WORDS.slice(0, 16) }).waitFor()
    await hydrated(p)
    check((await part.getByRole("textbox").count()) === 0, "after sending, the draft is gone and the answer shows under its part")
    // The wheel fails: the words stay, and the page says so
    await fetch("http://127.0.0.1:8041/__fail/on")
    await part.getByRole("button", { name: /^Answer/ }).click()
    const SECOND = "T8 walk: the wheel fails for this one."
    await part.getByRole("textbox").fill(SECOND)
    await sent(part.getByRole("button", { name: "Send my answer" }))
    await fetch("http://127.0.0.1:8041/__fail/off")
    await part.getByText("The circle has not heard this", { exact: false }).first().waitFor()
    const after = readFileSync(path.join(staging, "answers.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).at(-1)
    check(after.text === SECOND && after.circle?.state === "owed", `a wheel that fails loses nothing, and the line says so (${after.circle?.reason})`)
    await part.getByText("The circle has not heard this", { exact: false }).first().scrollIntoViewIfNeeded()
    await shot(p, "8-owed")
    // Said again on a press: the same words, and the file only grows
    const said = part.getByRole("button", { name: "Say it in the circle" })
    await hydrated(p)
    await sent(said)
    await part.getByRole("button", { name: "Say it in the circle" }).waitFor({ state: "detached" })
    const final = readFileSync(path.join(staging, "answers.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).at(-1)
    check(final.said === after.at && final.circle?.state === "spoken", "pressing it says the answer in the circle, and a line records that")
    const again = readFileSync(path.join(SCRATCH, "wheel-writes.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((w) => /diary/.test(w.url)).at(-1)
    check(again?.body?.content === SECOND, "the circle received the same words")
    // Voice, in Chrome: a fake microphone, the real door
    // Only on a production build: under next dev's strict mode, @miadi/capture-ui's take never leaves "recording".
    if (ENGINE === "chromium" && process.env.MIADI_WALK_VOICE) {
      await hydrated(p)
      await part.getByRole("button", { name: /^Answer/ }).click()
      const take = part.getByRole("button", { name: /Record my answer/ })
      await take.click()
      await p.waitForTimeout(2500)
      await part.locator('[data-dictation-state="recording"]').first().click()
      await p.waitForTimeout(9000)
      const heard = await part.getByRole("textbox").inputValue()
      const alert = await part.getByRole("alert").allInnerTexts()
      check(alert.length === 0 && heard.trim() !== "", `a take comes back as words in the box${alert.length ? `: ${alert.join(" ")}` : ""} (it heard ${JSON.stringify(heard.slice(0, 40))})`)
      await part.getByRole("textbox").fill("")
      await part.getByRole("button", { name: "Close" }).click()
      check((await part.getByRole("textbox").count()) === 0, "closing the box leaves nothing to send")
    }
    check(bad.length === 0, `no page error${bad.length ? `: ${bad.join(" | ")}` : ""}`)
    await context.close()
  }
} catch (error) {
  check(false, `walk stopped: ${error.message.split("\n")[0]}`)
} finally {
  await browser.close()
}
console.log(failed ? `\n${failed} FAILED` : "\nPASS, an agent's check")
process.exitCode = failed ? 1 : 0
