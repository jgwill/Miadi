/**
 * The prompt the circles' memory is asked with. A person's question is placed
 * in a template that says who asks, what the answer may draw on and how to
 * cite; the wheel asks its memory provider with the rendered prompt and still
 * matches its own records on the question alone (jgwill/medicine-wheel#171).
 *
 * The template is a versioned prompt in the Ceremonial tracing project
 * (`circle-memory-ask`, label `production`), read and written through
 * @miadi/tracing-langfuse's write door; the built-in one below answers when
 * the provider has none or cannot be reached. jgwill/Miadi#884
 *
 * Dependency-free apart from types, so tests/memory-prompt.test.mjs can
 * compile it alone.
 */

export const MEMORY_PROMPT_NAME = "circle-memory-ask"
export const MEMORY_PROMPT_DOMAIN = "ceremony"
export const MEMORY_PROMPT_LABEL = "production"
export const MAX_TEMPLATE = 8000

export const DEFAULT_MEMORY_TEMPLATE = `You are the memory of the talking circles {{person}} sits in. Your answer may draw only on what was said and written in {{ceremonies}} ceremonies of {{circles}} circles: {{circle_names}}.

{{person}} asks: {{question}}

Write your whole answer in {{language}}, whatever language the question, the earlier turns or the records are in. Name the circle and the person behind each thing you draw on. When the circles hold nothing about it, say so plainly instead of guessing.`

/** What a template may name, with what each stands for. */
export const MEMORY_PROMPT_VARIABLES: Record<string, string> = {
  question: "the person's question, as typed or said",
  person: "the name of the person asking",
  circles: "how many circles the answer may draw on",
  ceremonies: "how many ceremonies the answer may draw on",
  circle_names: "the names of those circles, up to twelve",
  language: "the language the answer is written in, by name (English, French): the one the asker chose, else their profile's, else the platform's (jgwill/Miadi#1013)",
  today: "today's date, YYYY-MM-DD",
}

export interface MemoryPromptValues {
  question: string
  person: string
  circles: number
  ceremonies: number
  circle_names: string[]
  /** The language the answer is written in, by name. Absent: the prompt names none. */
  language?: string
  today?: string
}

/** The variables a template names, in order of first use. */
export function templateVariables(template: string): string[] {
  const out: string[] = []
  for (const m of template.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)) if (!out.includes(m[1])) out.push(m[1])
  return out
}

/** Why a template cannot be used, or null when it can. */
export function templateProblem(template: string): string | null {
  if (!template.trim()) return "The template is empty."
  if (template.length > MAX_TEMPLATE) return `A template holds at most ${MAX_TEMPLATE} characters.`
  const unknown = templateVariables(template).filter((v) => !(v in MEMORY_PROMPT_VARIABLES))
  if (unknown.length) return `The template names ${unknown.map((v) => `{{${v}}}`).join(", ")}, which the memory does not fill. It fills ${Object.keys(MEMORY_PROMPT_VARIABLES).map((v) => `{{${v}}}`).join(", ")}.`
  return null
}

/** The line added to a template that never names {{language}}, so the language always reaches the memory. */
export function languageLine(language: string): string {
  return `Write your whole answer in ${language}, whatever language the question, the earlier turns or the records are in.`
}

/**
 * The template with its variables filled. A template that never names
 * {{question}} gets the question appended, so the person's words always reach
 * the memory; one that never names {{language}} gets the language line after
 * it, so the answer's language is named last.
 */
export function renderMemoryPrompt(template: string, values: MemoryPromptValues): string {
  const names = values.circle_names.slice(0, 12)
  const filled: Record<string, string> = {
    question: values.question.trim(),
    person: values.person,
    circles: String(values.circles),
    ceremonies: String(values.ceremonies),
    circle_names: names.length ? `${names.join("; ")}${values.circle_names.length > names.length ? `; and ${values.circle_names.length - names.length} more` : ""}` : "none named",
    language: values.language?.trim() || "the language of the question",
    today: values.today ?? new Date().toISOString().slice(0, 10),
  }
  const out = template.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (whole, name: string) => (name in filled ? filled[name] : whole))
  const named = templateVariables(template)
  const asked = named.includes("question") ? out : `${out.trimEnd()}\n\n${filled.question}`
  return named.includes("language") || !values.language?.trim() ? asked : `${asked.trimEnd()}\n\n${languageLine(values.language.trim())}`
}
