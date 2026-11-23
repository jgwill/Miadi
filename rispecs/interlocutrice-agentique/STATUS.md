# STATUS

> The Return. What exists, what is not built. Last checked 2026-11-21 at origin/main `525dcfe1`.

**State: 📋 Specified. Nothing of her is built.** No agent, package, plugin, seat, alias, hostname or wheel node exists for her. No existing agent or package was changed by this specification.

## What exists that she will call

| Piece | State | Where |
|---|---|---|
| Session summaries | built | `@miadi/hooks-interpreter` 0.13.1 (`digest`, `session`, `aspects`) |
| Steering a running agent within a grant | built | `@miadi/connector` `request_session_steer` (jgwill/Miadi#930, #942) |
| A completion proposed by an agent and decided by a person | built, as a request | `@miadi/connector` `propose_session_completion`, `mission_status` |
| Decision cards | built | `@miadi/connector` `show_decisions` |
| Screenwalk registration, purpose lists, routes, the approval step from the page | built, in production since 2026-11-21 | jgwill/Miadi#1072 |
| A seat's own mail alias, a Message-ID naming the asking session | built. The first alias (`mino@`) did not yet send as itself on 2026-11-21 | `skills/miadi-factory-mail` (jgwill/Miadi#1070) |
| Receptions, `mail.received` facts | built | `packages/receptions` 0.1.0 (not on npm, checked 2026-11-21), the `miadi-mail-events` service |
| Threads with `seat` keepers and six states | decided (miadisabelle/asterion#20). Mino's `INDEX.md` keeps rows of this kind. A mapper for `seat` threads is not built | miadisabelle/asterion, miadisabelle/workspace `.mino/threads/` |
| Participant consent for a person in a video | built | `@miadi/connector` `request_participant_consent` |
| Asks to a profile | proposed | `rispecs/attention-and-rulings/` (jgwill/Miadi#1067) |
| Fact subscriptions for people | proposed | `rispecs/events/01-factory-fact-subscriptions.spec.md` |

## What is not built

1. Her five records (`05-records.spec.md`) and her home folder.
2. Her thirteen operations (`04-interface.spec.md`), and their offer as connector tools.
3. Her seat, its plugin and its primer.
4. Her identity on the wheel (Q3), her mail alias (Q4), her subdomain and its sign-in (Q10), a token of Iggy's own (Q12).
5. In the screenwalk registry, an action that moves a Blue step's state and one that adds an editor's cut. Both are written only at creation today (`07`).
6. A door that raises a decision with options when no door owns it. The connector's `show_decisions` shows existing requests only (`04` § 2.10).
7. A home and a shape for consent records outside the participant-consent door (Q11).
8. The completion facts `mission.completion.proposed` and `mission.completion.decided` in `@miadi/hooks-core`.
9. A door check for a first mail to a person. Today it is a rule of the mail skill only (`06` § 6).
10. Whether a writer token can write a beat in another's name: to confirm (`06` § 6).
11. A foundation checking the article's academic anchors at their source (`10-source-ledger.md`).

## Decisions held

Q1 to Q12, in `SPEC.md` § Decisions this specification waits on. Q1 (her name) comes first.

## Not yet named back

None of her relatives names this folder yet (kin file § Harmony).
