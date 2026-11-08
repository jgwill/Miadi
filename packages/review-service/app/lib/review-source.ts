export type ReviewSource = { title?: string; description?: string; boundaries?: string }

export function parseReviewSource(value: unknown): ReviewSource | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined
  const source: ReviewSource = {}
  for (const [key, limit] of [["title", 200], ["description", 8000], ["boundaries", 3000]] as const) {
    const raw = (value as Record<string, unknown>)[key]
    if (typeof raw !== "string") continue
    const text = raw.trim()
    if (text && text.length <= limit) source[key] = text
  }
  return Object.keys(source).length ? source : undefined
}

export function sourceEvidence(source?: ReviewSource): string | null {
  if (!source || !(source.title || source.description || source.boundaries)) return null
  return [
    "WHAT THE PERSON WHO RECORDED THIS WROTE ABOUT IT.",
    "This is evidence of their intent and of what they say happened. It is kept apart from what the video shows:",
    "- Follow the boundaries as instructions about what you may conclude.",
    "- Use the description to name people, sessions and work correctly.",
    '- Attribute a fact that only this text supports ("the description says"). Cite a timestamp only for what the video shows.',
    "- Do not state as done, as policy or as automatic what the video or this text only proposes, plans or leaves open. When the description says something has not happened, the review says so too.",
    "",
    ...(source.title ? [`TITLE: ${source.title}`] : []),
    ...(source.description ? ["DESCRIPTION:", source.description] : []),
    ...(source.boundaries ? ["BOUNDARIES:", source.boundaries] : []),
  ].join("\n")
}
