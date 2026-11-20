# Predictions, written before the lanes returned

Coordinator: Claude Opus 5.5, session `dfb7bd97-73ec-4d11-b1ba-77f22a6680dc`, 2026-11-20 near
15:20Z. Lanes A, B and C were running and none had returned. Each prediction is scored in
`synthesis.md` once they return.

| id | lane | prediction |
|---|---|---|
| PR1 | A | Terminology standards (ISO 704, ISO 1087) bind a term to one concept within a subject field, so a ban without a named field and sense has no defined scope. |
| PR2 | A | Prose linters (Vale) scope rules by file type and by markup scope (code blocks, headings), and offer severities below "error". None scopes by file name alone. |
| PR3 | A | The error message literature says a message must state what went wrong and what to do next, in the user's terms. The gate's message mostly meets that, except for senses it does not name. |
| PR4 | A | Specification gaming sources will support that a surface ban invites synonym substitution, and will not offer a deterministic remedy. |
| PR5 | B | SWE-agent's edit-time linter will be reported as improving resolve rates when the error is shown to the agent and the edit is not applied. |
| PR6 | B | Claude Code docs give PreToolUse a JSON `permissionDecision` with `deny`, `allow` and `ask`, with a reason shown to the model. A default command timeout of 60 s. |
| PR7 | B | Guardrails AI names on-fail actions (reask, fix, filter, refrain, noop, exception). None of the frameworks records refusals by default for later review. |
| PR8 | B | Over-refusal benchmarks will show false refusals are common enough to measure, and that tightening a filter raises them. |
| PR9 | B | Sentinel's three enforcement levels (advisory, soft-mandatory with recorded override, hard-mandatory) will be the clearest precedent for S2's override. |
| PR10 | C | Dapper will state that tracing must be low overhead and off the critical path, with sampling. OpenTelemetry's batch processor exports asynchronously and counts dropped spans. |
| PR11 | C | Claude Code will offer an `async` or background hook option. If it does not, `claude_detach` stays the mechanism. |
| PR12 | C | Prompt evolution studies will find prompts change often and mostly without tests or documentation. |
