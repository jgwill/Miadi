# Status — iggy-agent-session-access

## 2026-12-06 — specified, not built

| piece | where | evidence |
|---|---|---|
| the defect, verified | cockpit signed in as Iggy | New session form: "You hold nothing that starts one there"; Sessions: "No such session"; Panes: 0; Drafts gated (`tide_drafts_read`) |
| the code reading | `lib/cockpit-accounts.ts`, `lib/session-capability.ts`, `lib/session-gate.ts`, `lib/session-reach.ts` | visibility and start resolve per person via `reaches-sessions-of`; no agent relation exists in the model |
| this specification | this folder | Guillaume's instruction, 2026-12-06 |

## Not built

Phases 0–5 of the SPEC. Nothing changes for Iggy until phase 4 is posed and phase 5 verifies it live.
