# Research report delivery

Use this contract to deliver the same Markdown to a reader, a repository, or an API. Start with [the template](template.md). APA 7 is the default recommendation. Choose APA 6 when the venue asks for it.

1. Verify the source against the original publication or its catalogue. Record the actual author, date, title, and publication details. Include a DOI or stable URL when the source has one and the selected edition calls for it.
2. Write the research question, method, findings, limitations, and conclusion. Cite a source near the claim it supports. Use a page or other locator for a direct quotation.
3. Supply a short ID, the parenthetical author and date without the outer parentheses, and the complete reference entry formatted for the selected edition. For a source whose in-text citation shortens after the first occurrence, supply `subsequent_citation`.
4. Place `[@source-id]` or `[@source-id, p. 14]` in the report. Group sources with `[@first; @second]`. Supply media with an ordinary Markdown link or approved attachment and identify its source in the caption.
5. Pass the report through `prepareResearchReport`. Use the returned Markdown for delivery. It contains the author–date citations and the References section. The bibliography must account for every citation key, and every entry must be cited.

```js
import { prepareResearchReport, researchBibliographyJsonSchema } from "@miadi/research-report"

// Example citation data only. Replace it with checked bibliographic information.
const report = prepareResearchReport({
  title: "Field observations",
  markdown: "# Field observations\n\nThe source distinguishes noise from signal. [@example, p. 14]",
  bibliography: {
    style: "apa7",
    sources: [{ id: "example", citation: "Example, 2022", reference: "Example, A. (2022). *Field observations*. Example Press." }],
  },
})
```

The package exports the Zod schema, its JSON Schema representation, the Markdown template, and typed error diagnostics with input locations. Invalid export markers fail validation even for plain Markdown. Clean Markdown supplied without a bibliography keeps its original bytes.

The author supplies and verifies the APA wording, source accuracy, and support for each claim. The library checks the delivery structure and resolves citation keys. Use APA’s reference examples for the specific source type and the sixth-edition manual when a venue requires it. [APA author–date guidance](https://apastyle.apa.org/style-grammar-guidelines/citations) · [APA reference examples](https://apastyle.apa.org/style-grammar-guidelines/references/examples/) · [Changes from APA 6 to APA 7](https://owl.purdue.edu/owl/research_and_citation/apa_style/apa_formatting_and_style_guide/apa_changes_7th_edition.html)
