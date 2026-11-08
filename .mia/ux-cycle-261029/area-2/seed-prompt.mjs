// Save lib/memory-prompt.ts's built-in template as the first production version of circle-memory-ask
// in the Ceremonial Langfuse project. Run from the repo root with the app's .env loaded.
import { readFileSync } from "node:fs"
import { LangfuseWriter } from "@miadi/tracing-langfuse"
const src = readFileSync("lib/memory-prompt.ts", "utf8")
const text = /export const DEFAULT_MEMORY_TEMPLATE = `([\s\S]*?)`/.exec(src)[1]
const w = new LangfuseWriter()
const existing = await w.promptText("ceremony", "circle-memory-ask")
if (existing) { console.log("already has", existing.version); process.exit(0) }
const made = await w.createPrompt("ceremony", { name: "circle-memory-ask", text, labels: ["production"], tags: ["miadi", "circle-memory"], commitMessage: "The built-in template of lib/memory-prompt.ts, saved as the first version by Mia while building jgwill/Miadi#884" })
console.log(JSON.stringify(made))
const back = await w.promptText("ceremony", "circle-memory-ask")
console.log("read back", back.version, back.labels.join(","), back.text === text ? "text matches" : "TEXT DIFFERS")
