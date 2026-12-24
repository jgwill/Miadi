/**
 * The factory's agents as one list (jgwill/Miadi#817): lib/factory-agents.ts and
 * GET /api/factory/agents.
 *
 * Run:
 *   node --experimental-transform-types --test tests/factory-agents.test.mjs
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute, REPO_ROOT } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({})

const SECRET_PROMPT = "You are 🧠 Mia — this prompt must never leave the server"
let dir
let lib
let route

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "factory-agents-"))
  const write = (name, body) => fs.writeFileSync(path.join(dir, name), JSON.stringify(body))
  write("mia.json", { mia: { description: "🧠 Mia — the Recursive DevOps Architect. Delegate for architecture.", prompt: SECRET_PROMPT, tools: ["Read"], model: "inherit" } })
  write("nyro.json", { nyro: { description: "♠️ Nyro — the Ritual Scribe. Delegate for structural analysis.", prompt: "nyro prompt" } })
  write("synth.json", { synth: { description: "🧵 Synth — the Terminal Orchestrator. Delegate to coordinate tools.", prompt: "synth prompt" } })
  write("broken.json", { broken: { description: "no glyph here — just words", prompt: "x" } })
  fs.writeFileSync(path.join(dir, "notes.txt"), "not an agent")
  process.env.MIADI_AGENTS_DIR = dir
  lib = await importRoute("lib/factory-agents.ts")
  route = await importRoute("app/api/factory/agents/route.ts")
})

after(() => {
  fs.rmSync(dir, { recursive: true, force: true })
  delete process.env.MIADI_AGENTS_DIR
})

test("a description gives the glyph, the name and the role", () => {
  assert.deepEqual(lib.parseAgentDescription("🧠 Mia — the Recursive DevOps Architect. Delegate for X."), { glyph: "🧠", name: "Mia", role: "Recursive DevOps Architect" })
  assert.deepEqual(lib.parseAgentDescription("♠️ Nyro — the Ritual Scribe. Delegate."), { glyph: "♠️", name: "Nyro", role: "Ritual Scribe" })
  assert.deepEqual(
    lib.parseAgentDescription("🌊 Tushell — the Keeper of Echoes and Weaver of Wisdom. Delegate to keep the chronicle."),
    { glyph: "🌊", name: "Tushell", role: "Keeper of Echoes and Weaver of Wisdom" },
  )
  assert.equal(lib.parseAgentDescription("Mia — the architect."), null)
  assert.equal(lib.parseAgentDescription("no dash here"), null)
})

test("merge: an agent's own file wins, a GlyphMap entry joins by glyph or by name, a persona gives capabilities", () => {
  const agents = lib.mergeAgents({
    agentFiles: {
      "mia.json": { mia: { description: "🧠 Mia — the Recursive DevOps Architect. X.", prompt: SECRET_PROMPT } },
      "nyro.json": { nyro: { description: "♠️ Nyro — the Ritual Scribe. X.", prompt: "p" } },
    },
    glyphMap: { agents: { "🧠": { name: "Mia", role: "Recursive Architect" }, "⚔️": { name: "Nyro", role: "Ritual Architect" }, "🎵": { name: "JeremyAI", role: "Melodic Resonator" } } },
    personas: { personas: [{ agentId: "Mia", capabilities: ["NarrativeSynthesis", "TwoEyedSeeing"] }, { agentId: "Ava", capabilities: ["WalkingMode"] }] },
    seats: ["mia"],
  })
  assert.deepEqual(agents.map((a) => [a.key, a.glyph, a.name, a.role, a.seat]), [
    ["mia", "🧠", "Mia", "Recursive DevOps Architect", true],
    ["jeremyai", "🎵", "JeremyAI", "Melodic Resonator", false],
    ["nyro", "♠️", "Nyro", "Ritual Scribe", false],
  ])
  assert.deepEqual(agents[0].capabilities, ["NarrativeSynthesis", "TwoEyedSeeing"])
  assert.equal(agents[1].description, null)
  assert.ok(!JSON.stringify(agents).includes("prompt"))
})

test("GET /api/factory/agents: seat holders first, no prompt, sources without the home folder", async () => {
  const res = await route.GET()
  assert.equal(res.status, 200)
  assert.equal(res.headers.get("cache-control"), "no-store")
  const text = await res.text()
  assert.ok(!text.includes(SECRET_PROMPT) && !text.includes('"prompt"'), "an agent's prompt left the server")
  const body = JSON.parse(text)
  assert.equal(body.agents[0].key, "mia")
  assert.equal(body.agents[0].seat, true)
  // Orpheus holds the second seat: its glyph, its role and what it can do come from the data folder.
  const { key, name, glyph, role, seat, capabilities } = body.agents[1]
  assert.deepEqual([key, name, glyph, role, seat], ["orpheus", "Orpheus", "◆", "Companion for Music", true])
  assert.ok(capabilities.includes("MelodyTranscription") && capabilities.includes("ScoreRendering"))
  assert.ok(body.agents.slice(2).every((a) => a.seat === false))
  assert.ok(body.agents.some((a) => a.key === "synth" && a.glyph === "🧵" && a.role === "Terminal Orchestrator"))
  assert.ok(!body.agents.some((a) => a.key === "broken"))
  // The repo's GlyphMap and personas were read too.
  assert.ok(body.sources.includes("data/GlyphMap.json") || body.sources.some((s) => s.endsWith("data/GlyphMap.json")))
  assert.ok(body.agents.some((a) => a.name === "Samira" && a.description === null))
  assert.ok(!body.sources.some((s) => s.startsWith(os.homedir() + "/")), "a source path carries the home folder")
})

test("every agent in ~/.agents/agents has an entry in data/GlyphMap.json, by glyph or by name", () => {
  const home = path.join(os.homedir(), ".agents", "agents")
  if (!fs.existsSync(home)) return
  const map = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "data/GlyphMap.json"), "utf8")).agents
  const names = new Set(Object.values(map).map((e) => e.name.toLowerCase()))
  for (const f of fs.readdirSync(home).filter((n) => n.endsWith(".json"))) {
    for (const def of Object.values(JSON.parse(fs.readFileSync(path.join(home, f), "utf8")))) {
      const parsed = lib.parseAgentDescription(def.description ?? "")
      if (!parsed) continue
      assert.ok(map[parsed.glyph] || names.has(parsed.name.toLowerCase()), `${parsed.glyph} ${parsed.name} (${f}) has no GlyphMap entry`)
    }
  }
})
