import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { prepareResearchReport, RESEARCH_REPORT_TEMPLATE, researchBibliographyJsonSchema, ResearchReportValidationError } from "../dist/index.js"

const title = "Synthetic report"
const handbook = { id: "handbook", citation: "Example, 2022", reference: "Example, A. (2022). *A handbook*. Example Press." }
const paper = { id: "paper", citation: "Another, 2020", reference: "Another, B. (2020). A paper. *Example Journal, 5*, 1–9. https://doi.org/10.0000/example" }
const report = (markdown, sources = [handbook, paper], style = "apa7") => prepareResearchReport({ title, markdown, bibliography: { style, sources } })
const diagnosed = (code, line) => error => error instanceof ResearchReportValidationError && error.diagnostics.some(d => d.code === code && (line === undefined || d.line === line))

test("the portable document has author–date citations, a locator and alphabetical references", () => {
  const prepared = report("# Study\n\nAn observation [@handbook, p. 14; @paper].\n")
  assert.equal(prepared.markdown, `# Study\n\nAn observation (Another, 2020; Example, 2022, p. 14).\n\n## References\n\n${paper.reference}\n\n${handbook.reference}\n`)
  assert.deepEqual(prepared.bibliography, { style: "apa7", source_count: 2 })
})

test("APA 6 accepts author-provided first and subsequent citation forms", () => {
  const source = { ...handbook, citation: "Example, Smith, & Other, 2022", subsequent_citation: "Example et al., 2022" }
  const prepared = report("First [@handbook]. Again [@handbook, pp. 7–8].", [source], "apa6")
  assert.match(prepared.markdown, /\(Example, Smith, & Other, 2022\).*\(Example et al\., 2022, pp\. 7–8\)/)
  assert.equal(prepared.bibliography.style, "apa6")
})

test("invalid sources, dropped sources and competing References are refused", () => {
  assert.throws(() => report("# Study\n\nClaim [@missing]."), diagnosed("unknown_source", 3))
  assert.throws(() => report("Claim [@handbook]."), diagnosed("unused_source"))
  assert.throws(() => report("Claim [@handbook].", [handbook, handbook]), diagnosed("duplicate_source"))
  assert.throws(() => report("Claim [@handbook].", [{ ...handbook, citation: "turn123search1" }]), diagnosed("invalid_bibliography"))
  assert.throws(() => report("Claim [@handbook].", [{ ...handbook, reference: "Citation needed" }]), diagnosed("invalid_bibliography"))
  assert.throws(() => report("Claim [@handbook].", [{ ...handbook, citation: "Example, 2020" }]), diagnosed("invalid_bibliography"))
  assert.throws(() => report("Claim [@handbook].\n\n## References", [handbook]), diagnosed("manual_references", 3))
  assert.throws(() => report("Claim [@handbook].\n\n```", [handbook]), diagnosed("unclosed_fence"))
})

test("plain Markdown stays byte-for-byte when it uses portable references", () => {
  const markdown = "# Plain\r\n\r\nLiteral `[@key]` and a [source](https://example.org).\r\n"
  assert.deepEqual(prepareResearchReport({ title, markdown }), { markdown })
  assert.throws(() => prepareResearchReport({ title, markdown: "# Study\n\nciteturn42search1\niturn42image0" }), diagnosed("export_marker", 3))
  assert.throws(() => prepareResearchReport({ title, markdown: "Claim [@key]." }), diagnosed("invalid_citation", 1))
})

test("the packaged template and machine schema expose the same contract", () => {
  assert.equal(readFileSync(new URL("../template.md", import.meta.url), "utf8"), RESEARCH_REPORT_TEMPLATE)
  assert.deepEqual(researchBibliographyJsonSchema.properties.style.enum, ["apa7", "apa6"])
  assert.ok(researchBibliographyJsonSchema.properties.sources.items.properties.reference)
})
