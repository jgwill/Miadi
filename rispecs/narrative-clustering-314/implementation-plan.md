# Implementation Plan — issue #314 narrative clustering

Status: scaffold for cloud-agent completion.

## Python / TypeScript parity rule

The `miadi_py/routes/*narrative*` files are parity surfaces for behavior that has existed or still exists in the TypeScript app. It is acceptable to upgrade Python parity while working #314, but any Python-side enhancement must include a reverse-parity recommendation so the TypeScript side can do the same thing or retire the duplicated surface intentionally.

For every proposed runtime change, state one of:

- Python parity only, no TS equivalent needed because TS surface is being retired.
- Python first, then reverse parity required in TypeScript.
- TypeScript first, then Python parity required.
- Shared schema/contract change required before either side should move.

## Immediate docs/spec changes

1. Complete `inventory.md`.
2. Complete `triage-model.md`.
3. Complete `story-forms-and-beats-rise.md`.
4. Complete `ncp-decolonized-upgrade.md`.

## Low-risk runtime changes

Cloud agent to fill in after inspection.

## Upstream NCP changes

Cloud agent to fill in after inspection.

## Later ML / embedding experiments

Cloud agent to fill in after inspection.

## Verification needed

- Confirm route parity between Python and TypeScript surfaces.
- Confirm whether samples under `samples/issues/` and `samples/push/` still match live webhook payloads.
- Confirm NCP submodule commit and whether upstream has newer schema work.
