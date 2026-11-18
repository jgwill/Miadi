// The prompts the writing steps read, kept in the Ceremonial tracing project as `miadi/teaching/miette-<step>`,
// read at the `production` label and saved as a new version through @miadi/tracing-langfuse's write door. Until a
// step has a saved version it starts from the built-in text in packages/teachings. Same shape as
// lib/memory-prompt-store.ts. Server only. Episode 573, S7; the process page is /teachings/process.
import { LangfuseWriter } from "@miadi/tracing-langfuse"
import { promptProblem, TEACHING_PROMPT_DEFAULTS, TEACHING_STEPS, teachingPromptName, type TeachingStep } from "@/packages/teachings/src/index"
import { tracingPage } from "@/lib/memory-prompt-store"

export const TEACHING_PROMPT_DOMAIN = "ceremony" as const
export const TEACHING_PROMPT_LABEL = "production"
export const TEACHING_PROMPT_MAX = 8000

export type StepPrompt = {
  step: TeachingStep["step"]
  name: string
  text: string
  /** The provider's version; null for the built-in text. */
  version: number | null
  source: "provider" | "built-in"
  /** Why the built-in text answers, when the provider was not read. */
  note?: string
  /** The provider's page for this version, when the project can be named. */
  page: string | null
}

const writer = () => new LangfuseWriter()
let cached: { at: number; value: StepPrompt[] } | null = null
const CACHE_MS = 30_000

/** Every step's prompt at its `production` label, or the built-in text. Read at most every 30 seconds. */
export async function currentTeachingPrompts(): Promise<StepPrompt[]> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value
  const w = writer()
  const writable = w.writable(TEACHING_PROMPT_DOMAIN)
  const value = await Promise.all(
    TEACHING_STEPS.map(async (s): Promise<StepPrompt> => {
      const builtIn = (note: string): StepPrompt => ({ step: s.step, name: s.prompt, text: TEACHING_PROMPT_DEFAULTS[s.step], version: null, source: "built-in", note, page: null })
      if (!writable) return builtIn("The Ceremonial tracing project has no keys here.")
      try {
        const p = await w.promptText(TEACHING_PROMPT_DOMAIN, s.prompt, { label: TEACHING_PROMPT_LABEL })
        if (!p) return builtIn("No version is labelled production yet. Saving the text makes the first.")
        return { step: s.step, name: p.name, text: p.text, version: p.version, source: "provider", page: await tracingPage("prompt", p.name, p.version) }
      } catch (err) {
        return builtIn(`The tracing provider was not reached (${err instanceof Error ? err.message : String(err)}).`)
      }
    }),
  )
  cached = { at: Date.now(), value }
  return value
}

/** Save a new version of one step's prompt and label it production, so the next run of the step reads it. */
export async function saveTeachingPrompt(step: TeachingStep["step"], text: string, by: string, note?: string): Promise<{ version: number } | { refused: string }> {
  const problem = promptProblem(step, text)
  if (problem) return { refused: problem }
  if (text.length > TEACHING_PROMPT_MAX) return { refused: `A prompt is at most ${TEACHING_PROMPT_MAX} characters.` }
  const w = writer()
  if (!w.writable(TEACHING_PROMPT_DOMAIN)) return { refused: "The Ceremonial tracing project has no keys here, so the prompt cannot be saved." }
  const made = await w.createPrompt(TEACHING_PROMPT_DOMAIN, {
    name: teachingPromptName(step),
    text,
    labels: [TEACHING_PROMPT_LABEL],
    tags: ["miadi", "teaching", "miette"],
    commitMessage: note?.trim() ? `${note.trim()} (${by}, on Miadi)` : `Edited on Miadi by ${by}`,
  })
  cached = null
  return { version: made.version }
}
