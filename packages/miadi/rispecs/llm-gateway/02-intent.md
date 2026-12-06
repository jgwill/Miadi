# 02 · Intent

## Desired outcome

Any Python process of the Miadi Factory (an agent's script, `storytelling`, a future package) calls
Claude through the Langfuse AI Gateway with the same labels, model ids and trace addresses as the
TypeScript routes. The person reading Langfuse finds each call in WinterSolstice / Engineering under a
name and session that say which work it served, and the caller holds the trace id to cite it.

## Current reality

- The TypeScript routes of `jgwill/Miadi` already do this (`lib/llm-gateway.ts`).
- Python processes had no shared way to do it. `storytelling` reached Claude only through OpenRouter
  and had no Anthropic provider.
- The gateway key and host live in `jgwill/storytelling`'s git-ignored `.env` and in the shell of
  host gaia. Provider keys stay inside Langfuse.
- `miadi` on PyPI (0.1.1) was a placeholder that prints a banner. It depends on `miadi-webweave`
  (which requires `playwright`) and `ironsilk`.

## What moves current reality toward the outcome

1. One Python module, `miadi.llm`, states the gateway contract once: configuration from the two
   variables, trace labels, model ids, trace id and address.
2. `storytelling` names the gateway in a URI (`langfuse-gateway://claude-haiku-5-5`), so a role of the
   story graph moves onto the gateway by changing its model string.
3. The specification records how the Python side relates to the TypeScript side, so neither drifts
   silently, and offers the choices for how consumers depend on the module (`llm-gateway.spec.md`
   § Integration proposals).

## Who holds what

| decision | holder |
|---|---|
| `O1`, `O2` or `O3` for consumers | Guillaume |
| Ingestion mode `FULL` or `USAGE` | the gateway managers of the WinterSolstice organization |
| Which models a gateway key may call | the same managers, per key |
