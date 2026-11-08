/**
 * Where the circles' memory prompt lives and how each ask is observed: the
 * template read from and saved to the Ceremonial tracing project through
 * @miadi/tracing-langfuse's write door, and one trace per ask. Server only.
 * The template's rules are in lib/memory-prompt.ts. jgwill/Miadi#884
 */

import { createTracingService, tracingReference } from "@miadi/tracing"
import { LangfuseProvider, LangfuseWriter, type TraceRecord } from "@miadi/tracing-langfuse"
import { DEFAULT_MEMORY_TEMPLATE, MEMORY_PROMPT_DOMAIN, MEMORY_PROMPT_LABEL, MEMORY_PROMPT_NAME } from "./memory-prompt"

export interface MemoryTemplate {
  name: string
  text: string
  /** The provider's version; null for the built-in template. */
  version: number | null
  source: "provider" | "built-in"
  /** Why the built-in template answers, when the provider was not read. */
  note?: string
}

const writer = () => new LangfuseWriter()
let cached: { at: number; value: MemoryTemplate } | null = null
const CACHE_MS = 30_000

/** The template at the `production` label, or the built-in one. Read at most every 30 seconds. */
export async function currentMemoryTemplate(): Promise<MemoryTemplate> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value
  const builtIn = (note: string): MemoryTemplate => ({ name: MEMORY_PROMPT_NAME, text: DEFAULT_MEMORY_TEMPLATE, version: null, source: "built-in", note })
  let value: MemoryTemplate
  const w = writer()
  if (!w.writable(MEMORY_PROMPT_DOMAIN)) value = builtIn("The Ceremonial tracing project has no keys here.")
  else {
    try {
      const p = await w.promptText(MEMORY_PROMPT_DOMAIN, MEMORY_PROMPT_NAME, { label: MEMORY_PROMPT_LABEL })
      value = p ? { name: p.name, text: p.text, version: p.version, source: "provider" } : builtIn("No version is labelled production yet; saving the template makes the first.")
    } catch (err) {
      value = builtIn(`The tracing provider was not reached (${err instanceof Error ? err.message : String(err)}).`)
    }
  }
  cached = { at: Date.now(), value }
  return value
}

/** Save a new version and label it production, so the next ask uses it. */
export async function saveMemoryTemplate(text: string, by: string, note?: string): Promise<{ version: number }> {
  const w = writer()
  const made = await w.createPrompt(MEMORY_PROMPT_DOMAIN, {
    name: MEMORY_PROMPT_NAME,
    text,
    labels: [MEMORY_PROMPT_LABEL],
    tags: ["miadi", "circle-memory"],
    commitMessage: note?.trim() ? `${note.trim()} (${by}, on Miadi)` : `Edited on Miadi by ${by}`,
  })
  cached = null
  return { version: made.version }
}

/** The provider's page for a trace or a prompt version, when the project can be named. */
export async function tracingPage(resource: "trace" | "prompt" | "session", id: string, version?: number): Promise<string | null> {
  try {
    return await createTracingService(new LangfuseProvider()).uiUrl(tracingReference(MEMORY_PROMPT_DOMAIN, resource, id, version))
  } catch {
    return null
  }
}

/** One ask as a trace in the Ceremonial project; null when it could not be recorded. Never throws. */
export async function traceMemoryAsk(record: TraceRecord): Promise<{ traceId: string } | null> {
  const w = writer()
  if (!w.writable(MEMORY_PROMPT_DOMAIN)) return null
  try {
    return await w.recordTrace(MEMORY_PROMPT_DOMAIN, record)
  } catch (err) {
    console.error("[circles memory] trace not recorded:", err instanceof Error ? err.message : err)
    return null
  }
}
