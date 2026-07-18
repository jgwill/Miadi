# Miadi-Agent Runtime Specs

Active RISE specification thread for the Miadi-Agent runtime — the forked Hermes-agent that becomes the agentic counterpart to Miadi-Code at `runtime/hermes-agent`.

## How to Work Here

These specs are the source of truth for what Miadi-Agent should become — above the implementation, above the code. When implementation and spec diverge, update the implementation (or the spec with explicit reasoning). Do not treat A2A material under `a2a/` as working infrastructure; it is historical vocabulary.

## Reading Order

1. `SPEC.md` — Master specification and creative intent
2. `STATUS.md` — What is real (ep141) vs. not yet built
3. `herd-runtime/README.md` → `herd-runtime/01`–`06` — **the deployed path** (topology, ingress, tiering, delegation, device, substrate)
4. `contracts/README.md` — Phase-1 contract surface overview (the future file-based launch path)
5. `contracts/01-launch-contract.spec.md` — Minimal launch/result contract
6. `contracts/02-orchestration-contract.spec.md` — Provider-neutral orchestration surface
7. `contracts/03-responsibility-table.spec.md` — Ownership split (Miadi / runtime / shim / kit)
8. `contracts/04-acp-session-preset-contract.spec.md` — ACP-backed editor-session preset
9. `ARCHITECTURE_MAPE-K.md` — Self-adaptive breakdown (see its ep141 grounding table)
10. `a2a/SPEC.md` — A2A **v1** historical ⚠️ (v2 = `@miadi/a2a-contracts`, see `herd-runtime/06`)

## Key Decisions

- Runtime boundary: `runtime/hermes-agent` — **populated** (ep141): submodule → upstream at pin `06c72970`, parent-side `.miadi-pin`, fork policy Adopted
- No fork: Miadi behavior lives in the adapter layer (`runtime/hermes-plugins/miadi` + `.github-hooks/handlers/mightyeagle_dispatch.sh`), upstream stays pristine
- A2A **v1** (Redis-broker history) is reference only; A2A **v2** is `@miadi/a2a-contracts` — reuse its envelopes; deployed receipts speak `@miadi/hermes-conductor` (authority rule: `herd-runtime/06`)
- Provider-neutral contract: supports `claude-code`, `gemini`, `copilot`, `@miadi/agent-pi` (the concrete Pi provider)
- Miadi owns thin adapter only; runtime owns execution lifecycle
- Capability tiering by channel of origin: two toolsets + `known_plugin_toolsets` (see pitfall below)
- ACP session preset (contract 04) is the first operator-facing surface for Mighty Eagle / IronSilk

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Implementing from `a2a/SPEC.md` | That's v1 history — use `@miadi/a2a-contracts` (v2) or conductor receipts per `herd-runtime/06` |
| Merging runtime logic into app/ | Miadi stays thin; runtime boundary is deliberate |
| Skipping contracts/ before building | Contracts define the minimum viable surface — read them first |
| Treating STATUS.md "not yet built" as optional | Those gaps are the current work items |
| Assuming plugin toolsets are channel-scoped by default | Upstream default-enables unknown plugin toolsets on EVERY platform — `known_plugin_toolsets` is the required counter (`herd-runtime/03`, security-load-bearing) |
| Conflating the deployed gateway path with the launch contract | ep141's webhook/daemon path ≠ `miadi-agent.launch.v1` — the file-based launch contract is still to build |
