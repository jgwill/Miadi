// jgwill/Miadi#817: Enter sends from a keyboard, Shift+Enter adds a line, as in a chat window;
// the ↑ and ⏎ keys answer what a pane asks (here bash's history: ↑ recalls, ⏎ runs it again).
// Proved on a throwaway shell session this probe creates and removes, never on an agent's pane.
// Run: TOKEN=<writer token> node .mia/tide-cockpit-817/enter.mjs <shots-dir> [base]
import { chromium } from "@playwright/test"
import { execFileSync } from "node:child_process"
const [S, base = "http://127.0.0.1:3335"] = process.argv.slice(2)
const NAME = "tide-enter-probe-261019"
const MARK = "ENTER-PROBE-817"
const tmux = (...a) => execFileSync("tmux", a, { encoding: "utf8" }).trim()
try { tmux("kill-session", "-t", `=${NAME}`) } catch {}
tmux("new-session", "-d", "-s", NAME, "-c", process.env.HOME, "bash", "--norc", "--noprofile")
const paneId = tmux("list-panes", "-t", `=${NAME}`, "-F", "#{pane_id}")
console.log("probe pane", paneId)
const browser = await chromium.launch()
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const s = await ctx.newPage()
  await s.goto(`${base}/me`, { waitUntil: "domcontentloaded" })
  await s.locator("input#token").fill(process.env.TOKEN)
  await s.getByRole("button", { name: "Sign in", exact: true }).click()
  await s.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
  await s.close()
  await ctx.setExtraHTTPHeaders({ authorization: `Bearer ${process.env.TOKEN}` })
  const p = await ctx.newPage()
  // The tmux inventory is cached for a few seconds: wait until it lists the new pane.
  for (let i = 0; i < 40; i++) {
    const rows = await p.request.get(`${base}/api/tide/terminals`).then((r) => r.json()).catch(() => [])
    if (Array.isArray(rows) && rows.some((r) => r.pane_id === paneId)) break
    await p.waitForTimeout(3000)
  }
  await p.goto(`${base}/tide?mux=tmux&pane=${encodeURIComponent(paneId)}`, { waitUntil: "domcontentloaded" })
  const box = p.locator(".tide-steer-input")
  await box.waitFor({ timeout: 90000 })
  await p.waitForTimeout(3000)

  // Shift+Enter: a new line in the box, nothing sent.
  await box.click()
  await box.type("first line")
  await p.keyboard.press("Shift+Enter")
  await box.type("second line")
  console.log("Shift+Enter keeps the text in the box:", JSON.stringify(await box.inputValue()), "| status:", JSON.stringify(await p.locator(".tide-composer__status").innerText()))
  await box.fill("")

  // Enter: sent, with Enter, and the shell runs it.
  await box.type(`echo ${MARK}`)
  await p.keyboard.press("Enter")
  await p.waitForTimeout(2500)
  console.log("Enter sent:", JSON.stringify(await p.locator(".tide-composer__status").innerText()), "| box emptied:", (await box.inputValue()) === "")
  const runs = () => tmux("capture-pane", "-p", "-t", paneId).split("\n").filter((l) => l.trim() === MARK).length
  console.log("the shell ran it:", runs() === 1)

  // The key pad: ↑ recalls the last command, ⏎ runs it again. Each press is one key.
  await p.getByRole("button", { name: "Press arrow up", exact: true }).click()
  await p.waitForTimeout(800)
  console.log("after ↑:", JSON.stringify(await p.locator(".tide-composer__status").innerText()), "| view:", await p.locator('.tide-viewtab[aria-pressed="true"]').first().innerText().catch(() => "?"))
  await p.getByRole("button", { name: "Press Enter", exact: true }).click()
  await p.waitForTimeout(1500)
  console.log("after ⏎:", JSON.stringify(await p.locator(".tide-composer__status").innerText()), "| the shell ran it twice:", runs() === 2)
  await p.screenshot({ path: `${S}/enter-1440.png` })
  await ctx.close()
} finally {
  await browser.close()
  tmux("kill-session", "-t", `=${NAME}`)
  console.log("probe session removed:", !tmux("ls").split("\n").some((l) => l.startsWith(`${NAME}:`)))
}
