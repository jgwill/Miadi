/**
 * The prompts a screenwalk is questioned with. A model that can watch a video (Gemini, for the Blue
 * responsibility) is asked one question per prompt, and each answer gives the timeframes where what it found
 * happens, so the part can be cut and used, and so an agent can find it again. Each prompt is a versioned
 * prompt in the Ceremonial tracing project, under `miadi/screenwalk/question/<type>`, label `production`, on
 * the pattern of `episode-video-describe` (jgwill/Miadi#1016). The built-in texts below answer when the
 * provider has none or cannot be reached, and are the texts version 1 was saved from.
 *
 * Where the answers go: `registry` names the part of a screenwalk's registration
 * (`@miadi/episodic-memory-schema`, `screenwalk-registration.ts`) that holds them. What a model says about a
 * video it watched without a transcript is unverified until a person checks it.
 *
 * The nine types are the questions of the first two runs (review 6 on 2026-11-19, screenwalk-2611200743-001 on
 * 2026-11-20), as the brief of 2026-11-20 lists them. Those runs' own words were not kept, so these texts are
 * written from what each question asked.
 */

import { LangfuseWriter, type LangfuseWriterOptions } from "@miadi/tracing-langfuse"

export const SCREENWALK_QUESTION_DOMAIN = "ceremony" as const
export const SCREENWALK_QUESTION_FOLDER = "miadi/screenwalk/question"
export const SCREENWALK_QUESTION_LABEL = "production"
export const MAX_SCREENWALK_QUESTION = 8000

/** What a question's template may name. */
export const SCREENWALK_QUESTION_VARIABLES: Record<string, string> = {
  video: "the video's URL",
  title: "the title the video was uploaded with",
  duration: "the video's length, m:ss or h:mm:ss",
  person: "the person who recorded the screenwalk",
  language: "the language to answer in, by name",
}

/** The part of a registration an answer fills. `purposes`: a list of timeframes for one purpose (`purpose` names which). */
export type ScreenwalkQuestionTarget = "segments" | "aspects" | "sources" | "questions" | "observations" | "purposes"

export interface ScreenwalkQuestion {
  type: string
  /** What the prompt asks, in one line. */
  asks: string
  /** Which run first asked it. */
  first_asked: string
  registry: ScreenwalkQuestionTarget
  /** For `registry: "purposes"`: the purpose the answer's list is tagged with (`PURPOSE_KINDS` of the registration). */
  purpose?: "follow-up" | "talking-circle" | "review-reference" | "edit-cut" | "unfinished"
  /** The question, as the model reads it after the common opening. */
  question: string
}

const OPENING = `You are watching a screenwalk: a screen recording {{person}} made while working with agent sessions, uploaded to YouTube as "{{title}}" ({{video}}, {{duration}}). Answer from what the video shows and what is said in it, in {{language}}.`

const CLOSING = `For every item, give the timeframe where it happens as m:ss–m:ss (h:mm:ss–h:mm:ss in a video over an hour), so the part can be found again, cut and used. Quote the speaker when you can, in quotation marks, and say when you paraphrase. Write "none" when the video holds none. Add nothing the video does not hold, and do not guess a name, a date or a reference you cannot read or hear. Your answer is recorded as unverified until a person checks it against a transcript.`

export const SCREENWALK_QUESTIONS: readonly ScreenwalkQuestion[] = [
  {
    type: "segments",
    asks: "A timestamped breakdown of the topics, in order",
    first_asked: "review 6 (2026-11-19) and screenwalk-2611200743-001 (2026-11-20)",
    registry: "segments",
    question: `Break the video into its segments, in order, from the first second to the last. For each segment give its timeframe and a title of a few words naming what is treated in it. The segments cover the whole video without gaps or overlaps. Then list the aspects the video treats, each with every timeframe where it is treated, even when an aspect returns in several segments.`,
  },
  {
    type: "indigenous-values",
    asks: "The Indigenous values named or practised",
    first_asked: "screenwalk-2611200743-001 (2026-11-20)",
    registry: "observations",
    question: `List the Indigenous values the video names, and the ones it practises without naming them (for example relationality, reciprocity, respect, responsibility, protocol, ceremony, Two-Eyed Seeing). For each, say whether it is named or practised, how it shows in the video, and the knowledge tradition or author it is credited to when the speaker credits one.`,
  },
  {
    type: "sources",
    asks: "The sources cited or named",
    first_asked: "screenwalk-2611200743-001 (2026-11-20)",
    registry: "sources",
    question: `List every source the video cites, names or shows on screen: articles, books, editorials, reports, principles, people credited with an idea, repositories, documents. Give each as a citation (authors, year, title, venue) as far as the video gives it, and say whether it was said, shown or both.`,
  },
  {
    type: "questions",
    asks: "The questions the speaker asks or leaves open",
    first_asked: "screenwalk-2611200743-001 (2026-11-20)",
    registry: "questions",
    question: `List the questions the speaker asks, in their words, and the questions the video leaves open without asking them aloud. Mark each as asked or left open.`,
  },
  {
    type: "self-evolution",
    asks: "What would help an assistant working for the speaker to self-evolve",
    first_asked: "screenwalk-2611200743-001 (2026-11-20)",
    registry: "observations",
    question: `Imagine an assistant that works for the speaker and wants to become better at that work. From this video, list what it should learn: what the speaker values, how they want to be answered, corrections they make, what they repeat, what frustrates or pleases them, and rules they state for their agents. Give each as one instruction the assistant could keep.`,
  },
  {
    type: "follow-ups",
    asks: "The follow-ups and open work named in the video",
    first_asked: "review 6 (2026-11-19)",
    registry: "purposes",
    purpose: "follow-up",
    question: `List the work the video names as still to do: follow-ups, next steps, promises, things left unfinished. For each, say who is to do it when the video says so, and what it waits on, and whether an agent could take it on its own.`,
  },
  {
    type: "unfinished",
    asks: "The stretches where the speaker starts preparing something and does not finish it",
    first_asked: "Guillaume, 2026-11-20, for the registration's purpose lists",
    registry: "purposes",
    purpose: "unfinished",
    question: `Find the stretches where the speaker talks at length about something they start to prepare, design or decide, and leave it unfinished: they move on, are interrupted, or say they will come back to it. Give each stretch from where they begin on it to where they leave it, say in a few words what they were preparing, how far they got, and what they said about it, so the stretch can be handed on to be finished.`,
  },
  {
    type: "circle-topics",
    asks: "The stretches that could open a talking circle",
    first_asked: "Guillaume, 2026-11-20, for the registration's purpose lists",
    registry: "purposes",
    purpose: "talking-circle",
    question: `Find the stretches that raise something better talked through with other people than decided alone: a question of values or relations, a disagreement, a doubt the speaker voices, a choice that affects others. For each, give the topic as a question a circle could hold, and who it concerns when the video says so.`,
  },
  {
    type: "review-references",
    asks: "The stretches a future review or future work would cite",
    first_asked: "Guillaume, 2026-11-20, for the registration's purpose lists",
    registry: "purposes",
    purpose: "review-reference",
    question: `Find the stretches a later review, report or piece of work would cite as evidence: a decision stated, a result shown on screen, a definition given, a source read out, a demonstration that works or fails. For each, say what it is evidence of, in one sentence.`,
  },
  {
    type: "edit-cuts",
    asks: "The stretches worth cutting for an edited video",
    first_asked: "Guillaume, 2026-11-20, for the registration's purpose lists",
    registry: "purposes",
    purpose: "edit-cut",
    question: `Find the stretches that would hold on their own in an edited video: a clear explanation, a moment of discovery, a demonstration, a strong statement. Give each with clean in and out points at the start and end of sentences, and say what the cut would be used for. Leave out stretches of waiting, typing or silence.`,
  },
  {
    type: "contributors",
    asks: "The contributors, and the contributions asked for",
    first_asked: "review 6 (2026-11-19)",
    registry: "observations",
    question: `List the people and agents who contribute in the video or are asked to, and what each contributes or is asked for. Say whether each is on the record (filmed, or their own voice, words or screens shown) or only named.`,
  },
  {
    type: "concepts",
    asks: "The concepts the video defines",
    first_asked: "review 6 (2026-11-19)",
    registry: "observations",
    question: `List the concepts and terms the video defines or uses with a meaning of its own. For each, give the definition as the video gives it, in the speaker's words when you can.`,
  },
  {
    type: "factory-sessions",
    asks: "The factory sessions and the work needing follow-up",
    first_asked: "review 6 (2026-11-19)",
    registry: "observations",
    question: `List the agent sessions, terminals, pages, repositories, issues, episodes and other places of the factory the video shows or names (read the names on screen exactly). For each, say what was being done there and what of it needs follow-up.`,
  },
]

export function screenwalkQuestionName(type: string): string {
  return `${SCREENWALK_QUESTION_FOLDER}/${type}`
}

/** `miadi-prompt:ceremony/miadi/screenwalk/question/<type>[@<version>]`. */
export function screenwalkQuestionAddress(type: string, version?: number): string {
  return `miadi-prompt:${SCREENWALK_QUESTION_DOMAIN}/${screenwalkQuestionName(type)}${version !== undefined ? `@${version}` : ""}`
}

/** The whole built-in text of one question: the common opening, the question and the common closing. */
export function screenwalkQuestionTemplate(q: Pick<ScreenwalkQuestion, "question">): string {
  return `${OPENING}\n\n${q.question}\n\n${CLOSING}\n`
}

/** The variables a template names, in order of first use. */
export function screenwalkQuestionVariables(template: string): string[] {
  const out: string[] = []
  for (const m of template.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)) if (!out.includes(m[1])) out.push(m[1])
  return out
}

/** Why a template cannot be used, or null when it can. */
export function screenwalkQuestionProblem(template: string): string | null {
  if (!template.trim()) return "The template is empty."
  if (template.length > MAX_SCREENWALK_QUESTION) return `A template holds at most ${MAX_SCREENWALK_QUESTION} characters.`
  const unknown = screenwalkQuestionVariables(template).filter((v) => !(v in SCREENWALK_QUESTION_VARIABLES))
  if (unknown.length) return `Unknown variable${unknown.length > 1 ? "s" : ""}: ${unknown.map((v) => `{{${v}}}`).join(", ")}.`
  if (!/m:ss/.test(template)) return "The template must ask for timeframes (m:ss): an answer is used by the parts of the video it points to."
  return null
}

export interface ScreenwalkQuestionValues {
  video: string
  title: string
  duration?: string
  person: string
  language?: string
}

/** The template with every variable it names filled. */
export function renderScreenwalkQuestion(template: string, values: ScreenwalkQuestionValues): string {
  const filled: Record<string, string> = {
    video: values.video,
    title: values.title,
    duration: values.duration?.trim() || "length unknown",
    person: values.person,
    language: values.language?.trim() || "the language spoken in the video",
  }
  return template.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (whole, name: string) => (name in filled ? filled[name] : whole))
}

export interface ScreenwalkQuestionText {
  type: string
  name: string
  text: string
  /** The provider's version; null for the built-in text. */
  version: number | null
  source: "provider" | "built-in"
  note?: string
}

/** Each question at the `production` label in the Ceremonial project, or its built-in text. Never throws. */
export async function currentScreenwalkQuestions(options: LangfuseWriterOptions = {}): Promise<ScreenwalkQuestionText[]> {
  const w = new LangfuseWriter(options)
  const writable = w.writable(SCREENWALK_QUESTION_DOMAIN)
  return Promise.all(
    SCREENWALK_QUESTIONS.map(async (q): Promise<ScreenwalkQuestionText> => {
      const name = screenwalkQuestionName(q.type)
      const builtIn = (note: string): ScreenwalkQuestionText => ({ type: q.type, name, text: screenwalkQuestionTemplate(q), version: null, source: "built-in", note })
      if (!writable) return builtIn("The Ceremonial tracing project has no keys here.")
      try {
        const p = await w.promptText(SCREENWALK_QUESTION_DOMAIN, name, { label: SCREENWALK_QUESTION_LABEL })
        return p ? { type: q.type, name: p.name, text: p.text, version: p.version, source: "provider" } : builtIn("No version is labelled production yet.")
      } catch (err) {
        return builtIn(`The tracing provider was not reached (${err instanceof Error ? err.message : String(err)}).`)
      }
    }),
  )
}

/** Save one question as a new version and label it production. Refuses a template that cannot be used. */
export async function saveScreenwalkQuestion(
  type: string,
  by: string,
  options: LangfuseWriterOptions & { text?: string; note?: string } = {},
): Promise<{ type: string; name: string; version: number; address: string }> {
  const q = SCREENWALK_QUESTIONS.find((x) => x.type === type)
  if (!q) throw new Error(`No screenwalk question of type "${type}". Types: ${SCREENWALK_QUESTIONS.map((x) => x.type).join(", ")}.`)
  const text = options.text ?? screenwalkQuestionTemplate(q)
  const problem = screenwalkQuestionProblem(text)
  if (problem) throw new Error(problem)
  const made = await new LangfuseWriter(options).createPrompt(SCREENWALK_QUESTION_DOMAIN, {
    name: screenwalkQuestionName(type),
    text,
    labels: [SCREENWALK_QUESTION_LABEL],
    tags: ["miadi", "screenwalk", "blue"],
    config: { kind: "screenwalk-question", type, asks: q.asks, registry: q.registry, ...(q.purpose ? { purpose: q.purpose } : {}), first_asked: q.first_asked, model: "a model that watches the video (Gemini in the first runs)", responsibility: "blue" },
    commitMessage: `${by}${options.note ? `: ${options.note}` : ""}`.slice(0, 500),
  })
  return { type, name: made.name, version: made.version, address: screenwalkQuestionAddress(type, made.version) }
}
