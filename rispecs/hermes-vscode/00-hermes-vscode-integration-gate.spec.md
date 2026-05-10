# Hermes-VSCode Integration Gate

**Framework**: RISE v1.0
**Status**: Draft — hold
**Scope**: Decision criteria for bringing `hermes-vscode` into Mighty Eagle as a submodule or adapter
**Tracking**: `jgwill/Miadi#250`, `jgwill/Miadi#299`
**Reference implementation**: `/workspace/repos/miadisabelle/hermes-vscode`

---

## Desired Outcome

A clear, written gate that says: under these conditions, `hermes-vscode` moves from external reference into the repo. Until those conditions are met, it stays external and Miadi-owned logic lives only in the ACP preset layer.

---

## Current Reality

- `hermes-vscode` is a working VS Code extension that launches `hermes acp` over stdio JSON-RPC.
- It already proves: session create/load, prompt streaming, tool call handling, permission requests, session id persistence.
- It lives outside this repo. Miadi does not own or fork it yet.
- The ACP session preset contract (`contracts/04-acp-session-preset-contract.spec.md`) defines what Miadi adds above raw ACP — that layer does not require the extension to be inside this repo.
- The dry-run ACP preset loader (next implementation step) will prove the seam further without pulling the extension in.

---

## Hold Conditions

Do NOT add `hermes-vscode` as a submodule while any of these are true:

1. The ACP preset loader has not been implemented and proven in Mighty Eagle.
2. `runtime/hermes-agent` is not yet a stable submodule with a pinned contract.
3. No Miadi-specific adapter logic has been identified that cannot live in the ACP preset layer.
4. The editor-session contract has not been validated against a real ACP session round-trip.

---

## Promotion Trigger

Promote `hermes-vscode` to a submodule or forked dependency when ALL of:

| Criterion | Signal |
|---|---|
| Preset loader is proven | `.miadi/sessions/<id>/editor-session.json` is written and read correctly in a real session |
| Miadi-specific patch needed | at least one change required in the extension that cannot be injected through the ACP preset layer or a config file |
| Owner decision | explicit agreement that Miadi will maintain or fork the extension, not just consume it |
| Contract alignment | the extension's ACP surface matches `contracts/04-acp-session-preset-contract.spec.md` without requiring the extension to be modified for each Miadi workspace |

---

## Structural Tension

### Tension A: Editor convenience vs. runtime discipline
- Having the extension inside the repo makes Miadi-specific operator UX easier to ship.
- It also couples the repo to VS Code as a runtime dependency, which narrows the provider-neutral surface.

**Resolution signal**: keep the extension external until Miadi has a concrete operator UX requirement that cannot be served by the preset layer alone.

### Tension B: Proven reference vs. fork overhead
- The existing extension is a proven reference. Forking it means owning its maintenance surface.
- Consuming it as-is through the ACP protocol keeps Miadi's surface narrow.

**Resolution signal**: fork only if the Miadi-specific delta is persistent and non-trivial.

---

## If Promotion Is Decided

Options in order of preference:

1. **Submodule at `runtime/hermes-vscode`** — preserves upstream identity, pin is explicit.
2. **Fork under Miadi org, submodule** — use if Miadi-specific patches are required.
3. **Vendored copy** — only if the extension is abandoned upstream and must be maintained locally.

Whichever option is chosen, the Miadi-specific adapter logic must remain isolated from the raw extension code, following the same pattern as `runtime/hermes-agent`.

---

## Acceptance Criteria (for gate passage)

- All hold conditions above are resolved.
- A promotion decision is recorded in `HANDOFF.md` with rationale.
- The chosen integration form (submodule / fork / vendor) is committed with a `.miadi-pin` file.
- The editor-session contract is updated to reflect any new surface exposed by the integration.
