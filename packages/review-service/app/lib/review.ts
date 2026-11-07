import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { generateText, Output } from "ai"
import { z } from "zod"
import type { ReviewData } from "./db"
import { sourceEvidence, type ReviewSource } from "./review-source"
export type { ReviewSource } from "./review-source"

// Gemini watches the YouTube video directly (Google's servers fetch it), so we
// never depend on scraping captions from our own datacenter IP. One call does
// transcription + analysis.
export const REVIEW_MODEL = "gemini-3.7-flash"

export function googleProvider() {
  // Primary key is GEMINI_API_KEY; also accept the AI SDK's conventional
  // GOOGLE_GENERATIVE_AI_API_KEY so either variable name works.
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set. Add your Google AI Studio key to generate reviews.")
  }
  return createGoogleGenerativeAI({ apiKey })
}

const aspectSchema = z.object({
  title: z.string().describe("A concise title you assign to this aspect."),
  body: z
    .string()
    .describe("The narrative for this aspect. STRICTLY fewer than 55 words, excluding the title."),
  timestamp: z
    .string()
    .describe("Timestamp or range from the video, e.g. '13:23-13:51'. Empty string if unknown."),
})

const reviewSchema = z.object({
  title: z.string().describe("A short overall title for this review."),
  videoTitle: z.string().describe("The actual title of the video, as best you can determine it. Empty if unknown."),
  channel: z.string().describe("The channel or speaker name(s). Empty string if unknown."),
  summary: z
    .string()
    .describe("A single tight paragraph capturing the agentic/engineering narrative of the video."),
  aspects: z
    .array(aspectSchema)
    .min(1)
    .max(8)
    .describe(
      "The distinct aspects touched in the video, each as a named narrative under 55 words. Aim for 3-6 when the content supports it.",
    ),
  coreAspect: z.object({
    title: z.string(),
    body: z
      .string()
      .describe("The single core aspect of the actual end-result of implementation. Under 55 words."),
    timestamp: z.string(),
  }),
  results: z
    .array(aspectSchema)
    .min(1)
    .max(8)
    .describe(
      "Concrete end results of implementation, each named with a timestamp and under 55 words. Aim for 2-5 when the content supports it.",
    ),
})

const SYSTEM = `You are Miadi Review, an analyst that turns a YouTube video into a structured "loop-to-graph engineering" review.
You write in a precise, engineering-minded, narrative voice. You never invent facts that are not supported by what is actually said in the video.
You ALWAYS cite the video timestamps (in [mm:ss] or [h:mm:ss] form) that support each aspect and each result.
Hard rule: every "body" field and every result MUST be fewer than 55 words, excluding its title. Count words and stay under the limit.`

function buildInstruction(): string {
  return `Watch the attached video end to end, then produce the review.

TASK 1 — Go over the data points as a NARRATIVE and identify the aspects touched inside the video. Give each aspect a title, then a narrative of fewer than 55 words (excluding the title). Attach the supporting timestamp range.

TASK 2 — Expand with the ACTUAL END RESULT of implementation that we are capable of doing with this. Start by naming and describing the single CORE ASPECT (under 55 words), then list the concrete RESULTS, each named, under 55 words, with supporting timestamps.

Also write a tight one-paragraph SUMMARY of the overall narrative, and fill in the video's real title and channel/speaker if you can identify them.`
}

export type ReviewInput = {
  source?: ReviewSource
  videoUrl: string
  videoId: string
  /** Optional pre-fetched transcript. When present, it is analyzed instead of the video. */
  transcript?: string
  /** Optional caller-provided metadata. */
  title?: string
  channel?: string
}

export type GeneratedReview = {
  data: ReviewData
  markdown: string
  model: string
}

export async function generateReview(input: ReviewInput): Promise<GeneratedReview> {
  const google = googleProvider()
  const model = google(REVIEW_MODEL)

  // If a transcript was supplied, analyze the text directly (no video fetch).
  // Otherwise attach the YouTube URL and let Gemini watch it.
  const content: Array<
    { type: "text"; text: string } | { type: "file"; mediaType: string; data: string }
  > = [{ type: "text", text: buildInstruction() }]

  const evidence = sourceEvidence(input.source)
  if (evidence) content.push({ type: "text", text: evidence })

  if (input.transcript && input.transcript.trim()) {
    content.push({
      type: "text",
      text: `Analyze this transcript (do not fetch the video):\n\n${input.transcript}`,
    })
  } else {
    content.push({ type: "file", mediaType: "video/mp4", data: input.videoUrl })
  }

  const { output } = await generateText({
    model,
    system: evidence ? `${SYSTEM}\nWhen source evidence is supplied, also use it as attributed evidence of the recorder's intent. For source-only claims, attribute the description instead of inventing timestamps. Distinguish proposals from completed results and honor the supplied boundaries.` : SYSTEM,
    messages: [{ role: "user", content }],
    output: Output.object({ schema: reviewSchema }),
  })

  const data = output as ReviewData
  if (input.source?.title) data.title = input.source.title
  // Prefer caller-supplied metadata, then what the model identified.
  const meta = {
    videoId: input.videoId,
    title: input.title || data.videoTitle || "",
    channel: input.channel || data.channel || "",
  }
  const markdown = buildMarkdown(data, meta)
  return { data, markdown, model: REVIEW_MODEL }
}

type VideoMeta = { videoId: string; title?: string; channel?: string }

export function buildMarkdown(data: ReviewData, meta: VideoMeta): string {
  const ts = (v?: string) => (v && v.trim() ? ` (${v.trim()})` : "")
  const lines: string[] = []

  lines.push(`# ${data.title}`)
  lines.push("")
  const sourceTitle = meta.title || data.videoTitle
  if (sourceTitle) {
    lines.push(`> Source: **${sourceTitle}**${meta.channel ? ` — ${meta.channel}` : ""}`)
    lines.push(`> https://youtu.be/${meta.videoId}`)
    lines.push("")
  }

  lines.push("## Summary")
  lines.push("")
  lines.push(data.summary)
  lines.push("")

  lines.push("## Aspects")
  lines.push("")
  for (const a of data.aspects) {
    lines.push(`### ${a.title}${ts(a.timestamp)}`)
    lines.push("")
    lines.push(a.body)
    lines.push("")
  }

  lines.push("## End-results and Core Aspect")
  lines.push("")
  lines.push(`### Core Aspect — ${data.coreAspect.title}${ts(data.coreAspect.timestamp)}`)
  lines.push("")
  lines.push(data.coreAspect.body)
  lines.push("")
  lines.push("### Results")
  lines.push("")
  for (const r of data.results) {
    lines.push(`- **${r.title}${ts(r.timestamp)}:** ${r.body}`)
  }
  lines.push("")

  return lines.join("\n")
}
