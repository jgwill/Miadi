# Screenwalk registry — kin

> Speaks for `./SPEC.md` and its parts.

## Who I am, where I come from

This spec proposes the refactoring that gives the screenwalk registry a home of its own. It came from Guillaume's words of 2026-11-27 ("Screen walks at the root level should be stored not inside of an episode in itself but have a relationship with an episode"), Iggy's brief of the same day with her audit of how the design went wrong, and her steering note on the Medicine Wheel.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| Guillaume | holds a decision | — | The home's form (Q2), a SharedSpark relation kind (Q1), the review rule (Q3), the home's name (Q4) |
| Iggy, the registering agent | relies on us | Inside Guillaume's account | She carries this spec into every registration. Her seven waiting corrections are re-made after the move (`07`, B6). |
| Iggy's audit (`screenwalk-design-flaw-audit-261127.md`, `registration-architecture-findings-261127.md`) | came from | Iggy-side, not read here | Its chain is checked against the code in `01` |
| `rispecs/screenwalk-entry-door/` (jgwill/Miadi#1102) | walks beside | jgwill/Miadi | Its door, amend route and `creative_title` stay. Its `05-episode-gathering.spec.md` is revised by our `04` (the keeper filter goes). |
| jgwill/Miadi#1016, the registry | came from | jgwill/Miadi | The record, its rights and its landing are what we move |
| `@miadi/episodic-memory-schema` | we rely on | `packages/episodic-memory-schema/` | Schema `/3` begins there, issue before publish |
| Episode 550 (miadi-chronicle://550), the screenwalk format and its drawings | came from | `miadi-chronicle/2026-10-01-episode-550-the-screenwalk-as-a-media-type/diagrams/` | Its fields and purposes are inputs, not redesigned. Its ERD is revised here, not in place. |
| Episode 257 (miadi-chronicle://257), the SharedSpark hunting ground | relies on us | the chronicle | Keeps its purpose and its gathered view. Holds no record after the move. |
| Jerry, the hunter of Episode 257 | relies on us | Episode 257 | His view reads relations, the same 15 before and after |
| jgwill/Miadi#1093, the episode comments | walks beside | jgwill/Miadi | The gathering keeps its gates and its number comparison |
| `miadi-studio/` (jgwill/Miadi#622) | walks beside | `/srv/miadi/episodes/miadi-studio` | The precedent for a home beside the chronicle, addressed by ref |
| `@medicine-wheel/storage-provider` capture registry, `@medicine-wheel/client`, `@medicine-wheel/ceremonial-diary` | we rely on | jgwill/medicine-wheel | The projection uses `/api/captures` as it stands. Changes there go upstream first (`skills/medicine-wheel-upstream-delivery`). |
| `rispecs/shared-spark-hunting/` | walks beside | jgwill/Miadi | The game the SharedSpark relations serve. Q1 is weighed with it. |
| `screenwalk-names` skill | walks beside | `jgwill/miadi-orchestration-kit` | It says where the record keeps a walk's names. It is updated when the home moves. |
