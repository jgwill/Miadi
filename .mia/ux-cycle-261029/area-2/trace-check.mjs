// Read a trace back from the Ceremonial Langfuse project, to prove the writer's OTLP span landed.
import { LangfuseProvider } from "@miadi/tracing-langfuse"
const p = new LangfuseProvider()
for (let i = 0; i < 8; i++) {
  const t = await p.getTrace("ceremony", process.argv[2])
  if (t) { console.log(JSON.stringify(t)); process.exit(0) }
  await new Promise((r) => setTimeout(r, 5000))
}
console.log("not found after 40s"); process.exit(1)
