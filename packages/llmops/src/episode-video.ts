/**
 * The prompt that names and describes an episode video for YouTube: a screenwalk, a video overview, a
 * podcast. It is a versioned prompt in the Ceremonial tracing project (`episode-video-describe`, label
 * `production`), on the pattern of the circles' memory prompt `circle-memory-ask` (jgwill/Miadi#884).
 * The built-in template below answers when the provider has none or cannot be reached.
 *
 * The template is also the documentation: it tells the model how to write each part, so a person who
 * reads it learns the same rules. jgwill/Miadi#1016
 */

import { LangfuseWriter, type LangfuseWriterOptions } from "@miadi/tracing-langfuse"

export const EPISODE_VIDEO_PROMPT_NAME = "episode-video-describe"
export const EPISODE_VIDEO_PROMPT_DOMAIN = "ceremony" as const
export const EPISODE_VIDEO_PROMPT_LABEL = "production"
export const EPISODE_VIDEO_PROMPT_ADDRESS = `miadi-prompt:${EPISODE_VIDEO_PROMPT_DOMAIN}/${EPISODE_VIDEO_PROMPT_NAME}`
export const MAX_EPISODE_VIDEO_TEMPLATE = 16000
/** The skill that carries these rules in the provider; each prompt version names the skill version it follows. */
export const EPISODE_VIDEO_SKILL_NAME = "episode-video-describe"

/** What a template may name, with what each stands for. */
export const EPISODE_VIDEO_VARIABLES: Record<string, string> = {
  kind: "what the video is: screenwalk, video overview, podcast, or other, in the caller's words",
  stamp: "the minute the video was recorded or rendered, as yymmddHHMM",
  episode: "the number of the episode that keeps the video",
  origin: "where the video comes from: the tmux session a screenwalk recorded, or the notebook and plan an overview was made from",
  person: "the person who recorded it or asked for it",
  language: "the language the title and description are written in, by name",
  source: "what the video holds: its transcript, its outline or its notes, as given",
  relations: "what the caller already knows the video relates to, each with its Miadi address",
  today: "today's date, YYYY-MM-DD",
}

export const DEFAULT_EPISODE_VIDEO_TEMPLATE = `You name and describe a video of the Miadi Factory for YouTube. The Miadi Factory is a relational factory: its work is known through its relations, and finishing a piece of work means giving each relation a form (Guillaume, 2026-11-14, after Shawn Wilson, Research is Ceremony, who writes that a researcher is "answerable to all your relations", p. 57). Your answer gives the video its names, and gives its relations their forms.

The video
- Kind: {{kind}}
- Recorded or rendered at: {{stamp}}
- Kept by Episode {{episode}} (miadi-chronicle://{{episode}})
- Made from: {{origin}}
- Recorded or asked for by: {{person}}
- Write in: {{language}}
- Today: {{today}}

What the video holds:
{{source}}

What it is already known to relate to:
{{relations}}

Write these seven parts, in this order, each under its own heading. Settle everything you can settle yourself, and record it in part 7.

1. Safe title
A file-safe name, used for the video file, for search and in the factory's records. ASCII letters, digits and hyphens only: no space, no colon, no accent.
- A screenwalk: screenwalk-<stamp>-<relation>, where the relation is the words of the recorded tmux session's name without its time stamps, shortened to the words that tell the session apart. Optional topic words may follow, and -part-NNN for a part.
- Any other episode video: ep<episode>-<stamp>-<slug>, where the slug is the video's own title made file-safe, followed by the kind (for example -video-overview, -podcast).
- Something always follows the stamp. A bare stamp is a record's id, not a name.

2. Title
What a viewer reads: <safe prefix> | <Human Title>, where the safe prefix is screenwalk-<stamp> or ep<episode>-<stamp>. 100 characters at most, counted. Keep the video's own title when it has one.

3. Description
What a viewer reads under the video, in three to five short paragraphs, in the language asked.
- Open with what the video is and how it was made: its kind, who recorded or asked for it, the date, and the episode that keeps it. Say "a screenwalk: a recording of <person> working with agent sessions, with their voice" for a screenwalk. For a video overview or a podcast, name what it was made from (the notebook, the transcripts, the plan) and that a model made it, so a viewer knows whose voice they hear.
- Then say what happens in the video, in the order it happens.
- Keep what exists apart from what is proposed. Never write as done, or as existing, what the video only proposes or wishes. Say "proposed" or "not built yet" where it is so.
- Name things by their Miadi addresses: miadi-chronicle://<n> for an episode, miadi-review://<uuid>, miadi-circle://<id>, miadi-ceremony://<uuid>, miadi-notebook://<uuid>, miadi-foundation://<slug>, rise://<owner>/<repo>/<path> for a specification, owner/repo#n for an issue. No URL at all.
- Name no host, no file path and no permission.
- People: a person is on the record when their voice or image is in the video, or when the description names them as a speaker or participant. A person is mentioned when their name is only in a source behind the video (a transcript, a notebook, a mailbox, an episode page). A mention is never a reason to hold back (Guillaume's ruling of 2026-11-07, jgwill/Miadi#962): give a mentioned person by role, and never ask for their agreement, flag them or hold the upload for them. A person on the record needs their recorded agreement before a public share. Without it, say the video goes up unlisted until they agree.
- Write plainly: no praise of the work, no metaphor, no exclamation.

4. Relations
The things the video relates to, one per line: the address, then one sentence saying why, then (known) when the source or the known relations hold it, or (inferred) when you deduced it. These lines are for the person and the factory. They need not go in the description.

5. Follow-up inquiries
For each thing the description or the relations mention that the source does not explain (a specification, a package, a decision, a person's role), write one question the person can ask to ground it. Ask instead of inventing. When nothing is missing, write "None".

6. Reuse
One short prompt, under 120 words, that the person can paste into another session to continue with the most important aspect the video implies. It names the episode and the video by address and says what to do next.

7. Check record
Run these checks yourself, in this order, before the names reach anyone, and write each result:
- Names: the safe title uses only ASCII letters, digits and hyphens; the title is 100 characters or fewer (give the count). Pass or fail.
- Addresses: the title and description hold no URL, host, path or permission. Pass or fail.
- Proposed or done: every scene, feature and relation is stated as existing or as proposed. Pass or fail.
- People: one row per person named anywhere in the sources: name, on the record or mentioned, and the evidence that settles it (a timestamp, a transcript line, a description line). A mention is recorded and never flagged.
- Claims: one row per claim in the description, and per claim the video itself states as fact: the claim, its source, checked or failed. A claim about what a person said is checked with that person, starting from where they got it, not verified against them. Name a failed claim plainly.
Then write what only the person can decide, and nothing else: their own words where the description needs them, a ruling where no rule covers the case, and the agreement of a person on the record that only they can ask for. Write "Nothing" when there is none.`

export interface EpisodeVideoValues {
  kind: string
  stamp: string
  episode: string | number
  origin: string
  person: string
  language?: string
  source: string
  relations?: string[] | string
  today?: string
}

/** The variables a template names, in order of first use. */
export function episodeVideoTemplateVariables(template: string): string[] {
  const out: string[] = []
  for (const m of template.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)) if (!out.includes(m[1])) out.push(m[1])
  return out
}

/** Why a template cannot be used, or null when it can. */
export function episodeVideoTemplateProblem(template: string): string | null {
  if (!template.trim()) return "The template is empty."
  if (template.length > MAX_EPISODE_VIDEO_TEMPLATE) return `A template holds at most ${MAX_EPISODE_VIDEO_TEMPLATE} characters.`
  const unknown = episodeVideoTemplateVariables(template).filter((v) => !(v in EPISODE_VIDEO_VARIABLES))
  if (unknown.length) return `Unknown variable${unknown.length > 1 ? "s" : ""}: ${unknown.map((v) => `{{${v}}}`).join(", ")}.`
  if (!episodeVideoTemplateVariables(template).includes("source")) return "The template must name {{source}}: a video is described from what it holds."
  return null
}

/** The template with every variable it names filled. A variable the values lack stays as written. */
export function renderEpisodeVideoPrompt(template: string, values: EpisodeVideoValues, now = new Date()): string {
  const relations = Array.isArray(values.relations) ? values.relations.map((r) => `- ${r}`).join("\n") : values.relations
  const filled: Record<string, string> = {
    kind: values.kind,
    stamp: values.stamp,
    episode: String(values.episode),
    origin: values.origin,
    person: values.person,
    language: values.language?.trim() || "the language of the video",
    source: values.source,
    relations: relations?.trim() || "Nothing is known yet.",
    today: values.today ?? now.toISOString().slice(0, 10),
  }
  return template.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (whole, name: string) => (name in filled ? filled[name] : whole))
}

export interface EpisodeVideoTemplate {
  name: string
  text: string
  /** The provider's version; null for the built-in template. */
  version: number | null
  source: "provider" | "built-in"
  /** Why the built-in template answers, when the provider was not read. */
  note?: string
}

/** The template at the `production` label in the Ceremonial project, or the built-in one. Never throws. */
export async function currentEpisodeVideoTemplate(options: LangfuseWriterOptions = {}): Promise<EpisodeVideoTemplate> {
  const builtIn = (note: string): EpisodeVideoTemplate => ({ name: EPISODE_VIDEO_PROMPT_NAME, text: DEFAULT_EPISODE_VIDEO_TEMPLATE, version: null, source: "built-in", note })
  const w = new LangfuseWriter(options)
  if (!w.writable(EPISODE_VIDEO_PROMPT_DOMAIN)) return builtIn("The Ceremonial tracing project has no keys here.")
  try {
    const p = await w.promptText(EPISODE_VIDEO_PROMPT_DOMAIN, EPISODE_VIDEO_PROMPT_NAME, { label: EPISODE_VIDEO_PROMPT_LABEL })
    return p ? { name: p.name, text: p.text, version: p.version, source: "provider" } : builtIn("No version is labelled production yet.")
  } catch (err) {
    return builtIn(`The tracing provider was not reached (${err instanceof Error ? err.message : String(err)}).`)
  }
}

/** Save a new version and label it production. Refuses a template that cannot be used. */
export async function saveEpisodeVideoTemplate(
  text: string,
  by: string,
  note?: string,
  options: LangfuseWriterOptions = {},
  skillVersion?: number,
): Promise<{ name: string; version: number; address: string }> {
  const problem = episodeVideoTemplateProblem(text)
  if (problem) throw new Error(problem)
  const made = await new LangfuseWriter(options).createPrompt(EPISODE_VIDEO_PROMPT_DOMAIN, {
    name: EPISODE_VIDEO_PROMPT_NAME,
    text,
    labels: [EPISODE_VIDEO_PROMPT_LABEL],
    tags: ["miadi", "episode-video"],
    ...(skillVersion !== undefined
      ? { config: { skill: { name: EPISODE_VIDEO_SKILL_NAME, version: skillVersion, label: EPISODE_VIDEO_PROMPT_LABEL, provider: EPISODE_VIDEO_PROMPT_DOMAIN } } }
      : {}),
    commitMessage: note?.trim() ? `${note.trim()} (${by})` : `Saved by ${by}`,
  })
  return { name: made.name, version: made.version, address: `${EPISODE_VIDEO_PROMPT_ADDRESS}@${made.version}` }
}
