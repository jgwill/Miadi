# Miadi-Agent ACP Handoff

**Date**: 2026-05-07
**Direction**: ACP-backed editor-native operator surface for Miadi-Agent
**Primary issue**: `jgwill/Miadi#299`

## What Changed

- Added `contracts/` under the Mighty Eagle Miadi-Agent spec family.
- Ported the IronSilk phase-1 launch, orchestration, and responsibility contracts into Mighty Eagle.
- Added `04-acp-session-preset-contract.spec.md` to define the Miadi context layer above raw ACP.
- Cross-linked the contract surface from `SPEC.md` and `STATUS.md`.

## Grounding

The ACP contract is grounded in `/workspace/repos/miadisabelle/hermes-vscode`, which already proves a VS Code sidebar launching `hermes acp` over stdio JSON-RPC with session create/load, prompt streaming, cancellation, permission requests, and ACP session id persistence.

## Next Smallest Move

Add a dry-run Miadi ACP preset loader for the editor adapter:
- resolve the Mighty Eagle workspace root
- write `.miadi/sessions/<session_id>/editor-session.json`
- inject `jgwill/Miadi#299` and the Miadi-Agent spec/contract paths as prompt anchors
- keep the existing `hermes acp` protocol flow unchanged

No submodule was added for this step. The next implementation should prove preset loading before deciding whether the runtime or editor reference deserves a submodule.

## IronSilk Mirror

The ACP-specific contract should be mirrored to:

```text
/usr/local/src/ironsilk/rispecs/miadi-code/miadi-agent/contracts/04-acp-session-preset-contract.spec.md
```

This workspace turn only wrote inside `/usr/local/src/mightyeagle`, so the IronSilk mirror remains the next cross-repo sync action.
