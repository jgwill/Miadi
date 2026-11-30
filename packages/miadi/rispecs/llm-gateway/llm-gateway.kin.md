# Kin of llm-gateway

| relation | relative | where it lives | what the relationship asks of us |
|---|---|---|---|
| came from | the TypeScript twin `lib/llm-gateway.ts` | `jgwill/Miadi` (a6970422) | keep labels, model ids and the trace address the same. A change on one side is made on both, or recorded in the spec as a divergence |
| came from | request `2611290936` and its PDE `9b1cf1b6-2e5d-4ae8-95e3-239b1f1d7a90` | `jgwill/storytelling` `.pde/` | the spec answers what was asked there |
| we rely on | Langfuse AI Gateway (beta), EU host `gateway.cloud.langfuse.com` | Langfuse Cloud | follow its changelog. It can still change. Read traces through `/api/public/v2/observations` |
| we rely on | the `anthropic` connection and the gateway keys of the WinterSolstice organization | Langfuse settings | never print a key. Name the variable when one is missing |
| we rely on | `anthropic` (Python SDK) and `langchain-anthropic` | PyPI | extras `miadi[llm]` and `miadi[langchain]` |
| relies on us | `storytelling` (`langfuse-gateway://` scheme, extra `storytelling[gateway]`) | `jgwill/storytelling` `storytelling/llm_providers.py` | tell it when the contract changes. Its `KINSHIP.md` names this spec back |
| walks beside | `@miadi/llmops` | `jgwill/Miadi` `packages/llmops` | it reads the Engineering project by domain keys (`ENG_LANGFUSE_*`). The trace domain `eng` used here is its vocabulary |
| holds a decision | Guillaume | | the integration choice `O1` / `O2` / `O3` |
