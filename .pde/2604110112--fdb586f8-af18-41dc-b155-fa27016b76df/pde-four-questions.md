# Four Questions — Structural Thinking Analysis

> Source PDE: [process] → [two Gist entries from MINO.md]

## Information Questions
- [from assumption: "The format of MINO.md for Gist entries is a custom CSV-like format."] What is the exact MINO.md row schema (field names, delimiter, example lines) and how each field maps to the database columns when calling mcp_mino_mcp_create_gist?
- [from "The commit message for MINO.md should match the tone of the perspective."] What concrete commit-message rules are required (prefixes, issue refs, length, author/co-author, required tokens) and provide one example per perspective tone.
- [from Tools Required: "mcp_mino_mcp_list_templates"] Which perspective templates (by name) must be used for "local" perspectives and what template-to-output mapping is expected (e.g., mia_miette → summary + beats, council → action items)?

## Clarification Questions
- [from Secondary Intents: "generate — all local perspectives for each Gist (explicit)"] What exactly counts as a "local perspective" here (number of perspectives per gist, required sections, mandatory metadata)?
- [from Assumptions: ".pde/<timestamp yyMMdd ...>-- will be created as a result of using mcp-pde."] What is the required .pde filename pattern and which fields (title, parent_id, tools_used, author, repo context) must appear inside each .pde file?

## Implication Questions
- [from "provide — an enhancement report (depends on: edit and commit MINO.md to reflect processing)"] It is implied the enhancement report is derived from the committed MINO.md changes — is the report expected to include (a) commit SHAs, diffs of MINO.md, and list of created .pde files, and (b) shall it also include links to DB entries and generated perspectives?
- [from "find — related GitHub issues (depends on: decompose each Gist as a child PDE)"] It is implied child PDEs will surface repo/context/search terms used to find issues — do child PDEs need to include explicit repo/keyword fields for the issue search, or may the issue-finder use heuristic/full-text queries outside the PDE?
- [from SOUTH: "Parse the Gist content and associated details for local perspective generation. [90%]"] The 90% confidence implies parsing may fail or need manual review — what are the acceptance criteria and fallback steps if parsing yields incomplete metadata (e.g., skip, ask human, best-effort generate)?

## Discrepancy Questions
- [from Primary Intent: "Confidence: 100%"] vs [from EAST: "Envision the structure of the updated MINO.md and the enhancement report. [90%]"] The plan states full confidence in the action but the vision/structure is only 90% certain — which parts are considered uncertain (structure, tone, templates), and which decision should resolve that remaining 10% (rule, sample, or a review step)?

## Structural Picture Summary
The PDE shows a linear pipeline: extract rows from MINO.md → create DB gists → decompose/generate perspectives → commit artifacts → produce report, but key format, template, and acceptance rules are underspecified. Tension resolves by making explicit schemas (MINO.md row format, .pde naming/fields, template-to-output mappings) and defining acceptance/fallback criteria for parsing and commit messaging.