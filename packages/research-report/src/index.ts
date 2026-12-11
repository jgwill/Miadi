import { z } from "zod"

export const citationStyleSchema = z.enum(["apa7", "apa6"])
export const DEFAULT_CITATION_STYLE = "apa7" as const

const sourceId = /^[a-z][a-z0-9_-]{0,63}$/i
const line = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\r\n]+$/)
const citationDate = /, (\d{4}[a-z]?|n\.d\.(?:-[a-z])?|in press)$/
const referenceDate = /\((\d{4}[a-z]?|n\.d\.(?:-[a-z])?|in press)(?:, [^)]+)?\)\.\s+\S/
const citation = line(240).regex(/^[^,]+/).regex(citationDate)
const sourceSchema = z.strictObject({
  id: z.string().regex(sourceId),
  citation: citation.describe("Parenthetical author and date without outer parentheses, such as Example, 2022."),
  subsequent_citation: citation.optional().describe("Author and date for later citations when the selected edition uses a shorter form."),
  reference: line(1200).regex(referenceDate).describe("Complete reference entry in the selected edition. Include author or title, a parenthesized date, title and publication details, and a DOI or URL when available."),
})

export const researchBibliographySchema = z.strictObject({
  style: citationStyleSchema,
  sources: z.array(sourceSchema).min(1).max(200),
})
export const researchBibliographyJsonSchema = z.toJSONSchema(researchBibliographySchema)
export type ResearchBibliography = z.infer<typeof researchBibliographySchema>

export const RESEARCH_REPORT_TEMPLATE = `# [Report title]

## Research question
[State the question and scope.]

## Method
[Identify where and when you looked, how you selected sources, and how you assessed them.]

## Findings
[Explain each material finding and cite the work that supports it.] [@source-id]

## Limitations
[Name gaps, uncertainty, and the limits of the evidence.]

## Conclusion
[Answer the question and distinguish supported conclusions from implications.]
`

export function researchReportTemplate(style: ResearchBibliography["style"] = DEFAULT_CITATION_STYLE) {
  return {
    style,
    markdown_template: RESEARCH_REPORT_TEMPLATE,
    bibliography_schema: researchBibliographyJsonSchema,
    instructions: [
      "Verify sources and apply the selected APA edition before delivery.",
      "Provide the full reference for every source. Cite in Markdown with [@source-id], [@source-id, p. 14], or [@first; @second].",
      "Replace ChatGPT citation and media markers with verified citations and portable Markdown links before saving.",
      "For multipart uploads, include bibliography with the first part.",
    ],
  }
}

export type ReportDiagnostic = {
  code: "export_marker" | "invalid_bibliography" | "duplicate_source" | "unknown_source" | "unused_source" | "invalid_citation" | "manual_references" | "unclosed_fence"
  field: "title" | "markdown" | "bibliography"
  message: string
  line?: number
  source?: string
}

export class ResearchReportValidationError extends Error {
  constructor(readonly diagnostics: ReportDiagnostic[]) {
    const first = diagnostics[0]!
    super(`${first.line ? `Line ${first.line}. ` : ""}${first.message}`)
    this.name = "ResearchReportValidationError"
  }
}

/** ChatGPT interface markers and bare web tool references have no portable destination. */
const exportMarker = /[\uE200-\uE203]|&#(?:x0*e20[0-3]|0*5785[6-9]);|\bturn\d+(?:search|image|view|open|news|video)\d+\b/iu
const markerMessage = "Replace the ChatGPT citation or media marker with a verified source or an ordinary Markdown link."

function collectMarkers(text: string, field: ReportDiagnostic["field"], diagnostics: ReportDiagnostic[]) {
  const lines = text.split("\n")
  for (const [index, value] of lines.entries()) {
    if (diagnostics.length >= 20) return
    if (exportMarker.test(value)) diagnostics.push({ code: "export_marker", field, line: index + 1, message: markerMessage })
  }
}

// Reserve citation placeholders in prose, leaving literal Markdown examples in code alone.
const group = /(?<!\\)\[@([^\]\r\n]*)\](?!\()/g
const citeItem = /^([a-z][a-z0-9_-]{0,63})(?:,\s*([^;\]]+))?$/i

/** Validate first, then render one Markdown document for every delivery destination. */
export function prepareResearchReport(input: { title: string; markdown: string; bibliography?: unknown }): {
  markdown: string
  bibliography?: { style: ResearchBibliography["style"]; source_count: number }
} {
  const diagnostics: ReportDiagnostic[] = []
  collectMarkers(input.title, "title", diagnostics)
  collectMarkers(input.markdown, "markdown", diagnostics)
  if (diagnostics.length) throw new ResearchReportValidationError(diagnostics)

  const parsed = input.bibliography === undefined ? undefined : researchBibliographySchema.safeParse(input.bibliography)
  if (parsed && !parsed.success) {
    throw new ResearchReportValidationError(parsed.error.issues.slice(0, 20).map(issue => ({
      code: "invalid_bibliography", field: "bibliography", message: `${issue.path.join(".") || "bibliography"}. ${issue.message}`,
    })))
  }
  const bibliography = parsed?.data
  const sources = new Map<string, z.infer<typeof sourceSchema>>()
  const references = new Set<string>()
  for (const source of bibliography?.sources ?? []) {
    if (sources.has(source.id)) diagnostics.push({ code: "duplicate_source", field: "bibliography", source: source.id, message: `Use a unique source ID for ${source.id}.` })
    if (references.has(source.reference)) diagnostics.push({ code: "duplicate_source", field: "bibliography", source: source.id, message: `Use one source ID for each reference. ${source.id} repeats an entry.` })
    const date = referenceDate.exec(source.reference)?.[1]
    if (citationDate.exec(source.citation)?.[1] !== date || (source.subsequent_citation && citationDate.exec(source.subsequent_citation)?.[1] !== date)) {
      diagnostics.push({ code: "invalid_bibliography", field: "bibliography", source: source.id, message: `Use the same date in the citations and reference for ${source.id}.` })
    }
    for (const value of [source.reference, source.citation, source.subsequent_citation ?? ""]) collectMarkers(value, "bibliography", diagnostics)
    sources.set(source.id, source)
    references.add(source.reference)
  }
  if (diagnostics.length) throw new ResearchReportValidationError(diagnostics.slice(0, 20))

  const used = new Set<string>()
  let fence: string | undefined
  const lines = input.markdown.split("\n").map((value, index) => {
    const delimiter = /^ {0,3}(`{3,}|~{3,})/.exec(value)?.[1]
    if (fence) {
      if (delimiter?.[0] === fence[0] && delimiter.length >= fence.length && /^ {0,3}(?:`+|~+)\s*$/.test(value)) fence = undefined
      return value
    }
    if (delimiter) { fence = delimiter; return value }
    if (diagnostics.length >= 20 || /^(?: {4}|\t)/.test(value)) return value
    const line = index + 1
    if (bibliography && /^\s{0,3}#{1,6}\s+References(?:\s+#+)?\s*$/i.test(value)) {
      diagnostics.push({ code: "manual_references", field: "markdown", line, message: "Supply references in bibliography.sources. The renderer adds the References section." })
    }
    return value.split(/(`+[^`\n]*`+)/).map((text, part) => part % 2 ? text : text.replace(group, (whole: string, content: string) => {
      const citations = content.split(/;\s*@/).map((item) => {
        const match = citeItem.exec(item)
        const id = match?.[1]
        const source = id ? sources.get(id) : undefined
        if (!source || !match || !id) {
          if (diagnostics.length < 20) diagnostics.push({
            code: !bibliography || !id ? "invalid_citation" : "unknown_source", field: "markdown", line, ...(id ? { source: id } : {}),
            message: !bibliography ? "Supply a bibliography for source placeholders, or write a complete author–date citation." : !id ? "Use a citation in the form [@source-id] or [@source-id, p. 5]." : `Add ${id} to bibliography.sources or correct the citation key.`,
          })
          return null
        }
        const authorDate = used.has(id) ? source.subsequent_citation ?? source.citation : source.citation
        used.add(id)
        return { authorDate: `${authorDate}${match[2] ? `, ${match[2].trim()}` : ""}`, reference: source.reference }
      })
      if (citations.some((entry) => entry === null)) return whole
      return `(${citations.filter(entry => entry !== null).sort((a, b) => a.reference.localeCompare(b.reference, "en")).map(entry => entry.authorDate).join("; ")})`
    })).join("")
  })

  if (fence && bibliography) diagnostics.push({ code: "unclosed_fence", field: "markdown", message: "Close the fenced code block so the References section renders as text." })
  for (const id of sources.keys()) {
    if (diagnostics.length >= 20) break
    if (!used.has(id)) diagnostics.push({ code: "unused_source", field: "bibliography", source: id, message: `Cite ${id} in the report or remove its reference.` })
  }
  if (diagnostics.length) throw new ResearchReportValidationError(diagnostics)
  if (!bibliography) return { markdown: input.markdown }
  const sortedReferences = [...references].sort((a, b) => a.localeCompare(b, "en"))
  return {
    markdown: `${lines.join("\n").trimEnd()}\n\n## References\n\n${sortedReferences.join("\n\n")}\n`,
    bibliography: { style: bibliography.style, source_count: sources.size },
  }
}
