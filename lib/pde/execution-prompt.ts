import type {
  AmbiguityFlag,
  PdeAmbiguityForQmd,
  PdeExecutionPromptPacket,
  PdeQmdDocument,
  StoredDecomposition,
} from "@/lib/pde-types"

// The PDE prompt surface is currently bilingual in practice: English project
// instructions plus French RISE/QMD working notes. Keep this intentionally small
// so it removes connector words without hiding domain terms from QMD lexical search.
const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "into",
  "you",
  "can",
  "probably",
  "all",
  "une",
  "des",
  "les",
  "pour",
  "avec",
  "dans",
  "que",
  "qui",
  "sur",
  "via",
])

const MAX_LEXICAL_TERMS = 24
const MAX_NAMED_ENTITIES = 16
const MAX_HYPOTHETICAL_QUERIES = 12

export interface PrepareExecutionPromptInput {
  prompt: string
  decomposition?: StoredDecomposition
  qmdDocuments?: PdeQmdDocument[]
  resolvedAmbiguities?: Record<string, string>
  additionalContext?: string[]
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.map((v) => v.trim()).filter(Boolean)))
}

function extractLexicalTerms(prompt: string): string[] {
  return unique(
    prompt
      .toLowerCase()
      .match(/[\p{L}\p{N}_-]{3,}/gu) ?? [],
  )
    .filter((term) => !STOP_WORDS.has(term))
    .slice(0, MAX_LEXICAL_TERMS)
}

function extractNamedEntities(prompt: string): string[] {
  return unique(prompt.match(/\b[A-ZÀ-ÖØ-Þ][\p{L}\p{N}_-]*(?:\/[A-ZÀ-ÖØ-Þa-zà-öø-ÿ\p{N}_-]+)?/gu) ?? [])
    .filter((entity) => entity.length > 2)
    .slice(0, MAX_NAMED_ENTITIES)
}

function deriveIntention(prompt: string, decomposition?: StoredDecomposition): string {
  const primary = decomposition?.result?.primary
  if (primary?.action && primary?.target) {
    return `${primary.action} ${primary.target}`.trim()
  }

  return prompt
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 400)
}

function deriveAmbiguities(
  decomposition: StoredDecomposition | undefined,
  resolvedAmbiguities: Record<string, string>,
): PdeAmbiguityForQmd[] {
  const ambiguities: AmbiguityFlag[] = decomposition?.result?.ambiguities ?? []

  return ambiguities.map((ambiguity) => {
    const resolvedAs = resolvedAmbiguities[ambiguity.text]
    return {
      text: ambiguity.text,
      clarificationQuery: ambiguity.suggestion || `Clarify the intended meaning of: ${ambiguity.text}`,
      resolvedAs,
      status: resolvedAs ? "resolved" : "open",
    }
  })
}

function buildHypotheticalQueries(intention: string, ambiguities: PdeAmbiguityForQmd[]): string[] {
  return unique([
    `Documentation that explains how to execute: ${intention}`,
    `Existing specs and prior decisions related to: ${intention}`,
    ...ambiguities.map((ambiguity) => ambiguity.clarificationQuery),
  ]).slice(0, MAX_HYPOTHETICAL_QUERIES)
}

function formatQmdDocument(document: PdeQmdDocument, index: number): string {
  const title = document.title || document.path || document.id || `QMD document ${index + 1}`
  const citation = document.citation || document.path || document.id || "uncited"
  return `- ${title} (${citation})\n  ${document.excerpt.trim()}`
}

function buildFinalPrompt(packet: Omit<PdeExecutionPromptPacket, "finalPrompt">): string {
  const qmdDocs = packet.context.qmdDocuments.length
    ? packet.context.qmdDocuments.map(formatQmdDocument).join("\n")
    : "- No QMD documents were supplied. Consider adding retrieval context if ambiguity exists."

  const ambiguities = packet.ambiguities.length
    ? packet.ambiguities
        .map((ambiguity) => {
          const resolution = ambiguity.resolvedAs ? `resolved as: ${ambiguity.resolvedAs}` : "still open"
          return `- ${ambiguity.text} — ${resolution}`
        })
        .join("\n")
    : "- No ambiguity flags were detected."

  return [
    "# PDE Execution Layer Prompt",
    "",
    "## Intention",
    packet.intention,
    "",
    "## Context",
    "### Explicit lexical signal",
    `- Keywords/entities for QMD BM25 search: ${packet.context.explicit.lexicalTerms.join(", ") || "none detected"}`,
    `- Named entities: ${packet.context.explicit.namedEntities.join(", ") || "none detected"}`,
    "",
    "### Implicit semantic signal",
    packet.context.implicit.semanticNeed,
    "",
    "### QMD retrieval queries",
    packet.context.implicit.hypotheticalDocumentQueries.map((query) => `- ${query}`).join("\n"),
    "",
    "### QMD retrieved context",
    qmdDocs,
    "",
    "### Additional context",
    packet.context.additionalContext.length
      ? packet.context.additionalContext.map((context) => `- ${context}`).join("\n")
      : "- No additional context supplied.",
    "",
    "## Ambiguity resolution",
    ambiguities,
    "",
    "## Execution instructions",
    "- Use the Intention as the action boundary.",
    "- Use Context only as grounding; do not expand scope beyond it.",
    "- If any ambiguity remains open and changes implementation meaning, ask a clarifying question before executing.",
    "- Preserve cited QMD facts in implementation notes or final reporting when they affect decisions.",
  ].join("\n")
}

export function preparePdeExecutionPrompt(input: PrepareExecutionPromptInput): PdeExecutionPromptPacket {
  const prompt = input.prompt.trim()
  const intention = deriveIntention(prompt, input.decomposition)
  const ambiguities = deriveAmbiguities(input.decomposition, input.resolvedAmbiguities ?? {})
  const packetWithoutPrompt: Omit<PdeExecutionPromptPacket, "finalPrompt"> = {
    prompt,
    intention,
    context: {
      explicit: {
        lexicalTerms: extractLexicalTerms(prompt),
        namedEntities: extractNamedEntities(prompt),
      },
      implicit: {
        semanticNeed: intention,
        hypotheticalDocumentQueries: buildHypotheticalQueries(intention, ambiguities),
      },
      qmdDocuments: input.qmdDocuments ?? [],
      additionalContext: input.additionalContext ?? [],
    },
    ambiguities,
    generatedAt: new Date().toISOString(),
  }

  return {
    ...packetWithoutPrompt,
    finalPrompt: buildFinalPrompt(packetWithoutPrompt),
  }
}
