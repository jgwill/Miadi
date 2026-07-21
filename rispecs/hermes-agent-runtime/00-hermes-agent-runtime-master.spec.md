# Hermes Agent Runtime

**Framework**: RISE v1.0
**Status**: Sketch
**Scope**: Runtime boundary for the forked Hermes-agent execution environment inside Miadi

---

## Desired Outcome Definition

Miadi can invoke Hermes-agent capabilities through a stable runtime boundary at `./runtime/hermes-agent`, without importing the entire upstream codebase into the main application tree. The runtime remains easy to pin, upgrade, inspect, and replace.

---

## Current Reality

- Miadi already uses the pattern of external authority + local integration:
  - submodule for upstream dependency (`lib/coaia-narrative`)
  - local mirrors/adapters for runtime independence (`lib/coaia/`)
- `./runtime/hermes-agent` is a natural place for the executable boundary because it keeps agent runtime concerns separate from app concerns.
- A working VS Code extension fork already exists at `/workspace/repos/miadisabelle/hermes-vscode` and proves a real editor-side interaction surface for Hermes through `hermes acp` over stdio JSON-RPC.
- That ACP surface already covers session creation, prompt submission, streamed updates, tool calls, and session reuse, which makes it a better first operator surface for Miadi-Agent than inventing a bespoke IDE protocol from scratch.
- The open decision is not whether Hermes-agent exists in Miadi, but **what role it plays**:
  - pinned dependency
  - forked runtime
  - vendored local codebase
  - published package/container consumed by Miadi

---

## Structural Tension

### Tension A: Reproducibility vs. Velocity
- A full import of the upstream repo gives immediate local editing freedom.
- It also makes drift, merge pain, and ownership blur much more likely.

### Tension B: Isolation vs. Coupling
- A submodule boundary preserves a clear contract and version pin.
- A wholesale import collapses the boundary and makes Miadi harder to reason about.

### Tension C: Upstream Sync vs. Local Customization
- The runtime will likely need Miadi-specific adapters.
- Those adapters should not force the whole upstream tree to become Miadi-specific.

---

## Proposed Shape

### Recommended placement

```text
/src/Miadi/
  runtime/
    hermes-agent/
      (fork or submodule checkout)
      adapter/
      scripts/
      config/
```

### First operator surface

Treat ACP as the first interactive boundary above the runtime:

```text
VS Code / editor surface
  -> ACP client (`hermes acp`)
  -> runtime/hermes-agent
  -> Miadi adapter / orchestration layer
```

This keeps the runtime process authoritative for session continuity and tool execution while allowing Mighty Eagle and IronSilk to host a richer operator workspace without collapsing editor concerns into app routes.

### Decision direction

**Start as a submodule or pinned upstream checkout.**

That gives Miadi a hard boundary around the runtime while leaving room for a local adapter layer. If the fork later becomes deeply Miadi-specific and no longer tracks upstream meaningfully, extract it into its own first-class repo/package and consume it as a versioned artifact.

---

## What belongs inside `runtime/hermes-agent`

- Runtime entrypoint(s)
- Agent bootstrap/config loading
- Miadi-specific adapter layer
- ACP server compatibility and session lifecycle ownership
- Environment contract and default values
- Message/task translation between Miadi and Hermes-agent
- Logging, tracing, and run artifacts
- Minimal wrapper scripts for launch and validation
- Review-loop workers that can consume Episode 099 `miadi.*` events, prepare review packs, and route revision/approval decisions without starting execution

---

## What should stay outside

- Miadi app routes
- Product-specific UI code
- Domain data models that are not runtime concerns
- Feature-specific workflows that do not need to be part of the execution envelope

---

## Creative Advancement Scenarios

### 1. Stable runtime invocation
**Desired Outcome**: Miadi can launch Hermes-agent tasks from a fixed path and a fixed contract.
**Current Reality**: The runtime boundary is not yet named.
**Natural Progression**: A dedicated `runtime/hermes-agent` envelope exposes one launch surface and one config surface.
**Resolution**: Miadi orchestrates the runtime without owning the upstream internals.

### 2. Upstream upgrade without app churn
**Desired Outcome**: Hermes-agent can be upgraded without rewriting Miadi integration code.
**Current Reality**: Integration details are still conceptual.
**Natural Progression**: The adapter translates Miadi expectations into runtime calls and absorbs upstream API changes.
**Resolution**: The main app stays stable while the runtime evolves.

### 3. Forked customization with clean exit path
**Desired Outcome**: Local changes remain maintainable if the fork diverges.
**Current Reality**: A fork could easily become too entangled with the app.
**Natural Progression**: The runtime is treated as a replaceable artifact with a narrow contract.
**Resolution**: Miadi can later swap to a published package or container image without changing its orchestration shape.

### 4. ACP-backed editor presence
**Desired Outcome**: Miadi-Agent can be discussed, steered, and observed from an editor-native surface in Mighty Eagle and IronSilk.
**Current Reality**: `/workspace/repos/miadisabelle/hermes-vscode` already demonstrates that Hermes can serve an IDE sidebar by launching `hermes acp`.
**Natural Progression**: Miadi adopts ACP as the first operator-facing session protocol while keeping product-specific orchestration in the adapter layer.
**Resolution**: the editor surface becomes a thin client over the runtime rather than a second agent implementation.

---

## Initial Acceptance Criteria

- `./runtime/hermes-agent` exists as the named runtime boundary.
- The runtime can be pinned to a specific upstream commit or tag.
- Miadi-specific glue is kept in a thin adapter layer.
- The runtime can expose an ACP-compatible session surface for editor clients without moving orchestration logic into the editor.
- The runtime can participate in the Episode 099 review-loop contract at `/src/Miadi/rispecs/episode-099-review-loop/` while preserving approval vs execution authorization as separate gates.
- Runtime changes do not require broad edits across the main app tree.
- The boundary supports later extraction into a standalone repo or package if needed.

---

## Open Questions

- Is the runtime implemented in the same language stack as Miadi, or as a separate process boundary?
- Do we want the submodule to point at upstream Hermes-agent or at a Miadi fork of it?
- What is the minimal adapter API Miadi needs from the runtime?
- Should Miadi standardize on ACP for IDE/editor interaction before designing any bespoke sidebar or dashboard session protocol?
- Should launch artifacts live under `runtime/hermes-agent/output/` or a repo-wide runtime log location?

---

## Relation to Existing Miadi Patterns

This sketch follows the same architectural instinct already visible in Miadi:

- external authority stays external
- local runtime mirrors stay thin
- adapters absorb the translation cost
- the main app remains the orchestration shell

That is the cleanest fit for a forked Hermes-agent runtime.
