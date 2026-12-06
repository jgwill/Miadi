# Kin — iggy-agent-session-access

## Came from

- Guillaume's instruction of 2026-12-06: an agent such as Iggy should have the permissions her work needs — to start sessions on his behalf, to see and steer sessions — and defining an agent should carry the flexibility to choose that inheritance.
- The same morning's evidence: Iggy's cockpit, signed in with her own token, listing nothing, starting nothing, its Drafts tab gated — while Mia's Episode 587 companion seat sat live and unreachable from her seat.
- The earlier brief for a T8 fix session (Iggy's draft of 2026-12-06), whose investigation of `lib/cockpit-accounts.ts` / `lib/session-capability.ts` / `lib/session-gate.ts` / `lib/session-reach.ts` this spec carries, and whose launch failed on the very defect it described.

## Built with

- jgwill/medicine-wheel#197 — the grant kinds on `SERVES` and their reading, `@medicine-wheel/community-identity` 0.27.24.
- `rispecs/community/10-trust-between-accounts.spec.md` — M6's resolution, which gains step 5b (an agent of a person).
- `rispecs/community/09-agents-of-a-person.rispec.md` — the /me/agents surface the session choices sit on.

## Feeds into

- jgwill/Miadi#1196 — Loomino access for Iggy; its phase 1 (PR #1199, the Weaverbird drawing door) is phase 0 here.
- Episode 587 — the companion communication this unblocks: Iggy steering Mia's seat and reading her answers in the companion UI.
- The Weaverbird thread's preparation protocol: an agent who can start and steer sessions is the precondition of preparing factory delegations at all.
