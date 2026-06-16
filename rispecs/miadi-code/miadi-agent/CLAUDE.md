# Miadi-Agent Runtime Specs

Active RISE specification thread for the Miadi-Agent runtime — the forked Hermes-agent that becomes the agentic counterpart to Miadi-Code at `runtime/hermes-agent`.

## How to Work Here

These specs are the source of truth for what Miadi-Agent should become — above the implementation, above the code. When implementation and spec diverge, update the implementation (or the spec with explicit reasoning). Do not treat A2A material under `a2a/` as working infrastructure; it is historical vocabulary.

## Reading Order

1. `SPEC.md` — Master specification and creative intent
2. `STATUS.md` — What is defined vs. not yet built
3. `contracts/README.md` — Phase-1 contract surface overview
4. `contracts/01-launch-contract.spec.md` — Minimal launch/result contract
5. `contracts/02-orchestration-contract.spec.md` — Provider-neutral orchestration surface
6. `contracts/03-responsibility-table.spec.md` — Ownership split (Miadi / runtime / shim / kit)
7. `contracts/04-acp-session-preset-contract.spec.md` — ACP-backed editor-session preset
8. `ARCHITECTURE_MAPE-K.md` — Self-adaptive system breakdown
9. `a2a/SPEC.md` — Historical/reference only ⚠️

## Key Decisions

- Runtime boundary: `runtime/hermes-agent` — not yet populated, contracts being specified first
- A2A is design vocabulary, not proven runtime substrate — never assume it works
- Provider-neutral contract: supports `claude-code`, `gemini`, `copilot`, `ava-pi-coding-agent`
- Miadi owns thin adapter only; runtime owns execution lifecycle
- ACP session preset (contract 04) is the first operator-facing surface for Mighty Eagle / IronSilk

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Implementing from `a2a/SPEC.md` | Revalidate A2A from scratch if reusing |
| Merging runtime logic into app/ | Miadi stays thin; runtime boundary is deliberate |
| Skipping contracts/ before building | Contracts define the minimum viable surface — read them first |
| Treating STATUS.md "not yet built" as optional | Those gaps are the current work items |
