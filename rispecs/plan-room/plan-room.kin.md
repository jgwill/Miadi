# Plan room — kin

> Speaks for [`SPEC.md`](./SPEC.md) and its parts. Repository kin: [`KINSHIP.md`](../../KINSHIP.md)

## Who I am, where I come from

Guillaume asked for a way to interact with Miette's reading of a plan without attaching a tmux session, then for its parts to be usable by other apps (2026-12-31, quoted in [`02-intent.md`](./02-intent.md)). The plan that raised it is the mission room's, related to Episode 595 (miadi-chronicle://595) and Episode 060 (miadi-chronicle://060).

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| The plugin `miette-plan-insight` | we rely on | jgwill/miadi-orchestration-kit `claude/miette-plan-insight/` | It writes the seat's folder. A change to a file name or a field is made there first and told here |
| `hermes-agent/miette-plan-insight` | relies on us | jgwill/miadi-orchestration-kit | It runs the same scripts. Test a Hermes id with each change of part 04 |
| `@miadi/plan-insight`'s own specs | walks beside | `packages/plan-insight/rispecs/` | The package writes no prose and never rewrites a session's files. The new entries keep both |
| The v-next of that package | walks beside | jgwill/Miadi#532 to jgwill/Miadi#537 | 0.4.0 adds entries and closes none of them. Say so in its release |
| `@miadi/annotate-ui`, `@miadi/companion-ui`, `@miadi/pde-ui` | came from | `packages/` | `@miadi/plan-ui` keeps their shape: no URL, no token, a transport passed in |
| `/api/tide/steer` and `@miadi/tide` | we rely on | `app/api/tide/steer/`, `packages/tide/` | The answer door never lets through what the steer door refuses. When one gate changes, change both |
| Claude Code's plan dialog | we rely on | the `claude` command, read on 2.1.358 | Its wording is not a contract. A screen we cannot read is "no dialog", and nothing is typed |
| The mission room | relies on us | its plan of 2026-12-31, miadi-chronicle://595 | Tell its session when `@miadi/plan-ui` is published |
| Asterion | relies on us | miadisabelle/asterion `app/` | Reads from the wheel's record. It keeps no Miadi token, so it does not answer |
| The wheel's record of a reading | we rely on | jgwill/medicine-wheel `rispecs/plan-insight-perspective-registration.spec.md` | A new field starts by an issue there |
| Another answer loop | walks beside | jgwill/binscripts#153 | Its answers file and ours should be one (H1) |
| The decision page of a mission | walks beside | jgwill/Miadi#1258 | Another place where a person decides on an agent's proposal. V2 of the reading that started this asks for what it describes |

## What others hold

| Held | By |
|---|---|
| H1, one answers file | Guillaume and the author of jgwill/binscripts#153 |
| H2, fields on the wheel's record | jgwill/medicine-wheel |
| H3, answering from another app | Guillaume |

## Harmony

- 2026-12-31 · `db29f86b` · Read the plugin, both packages' manifests, Asterion's sign-in and jgwill/binscripts#153. Out of balance: the page and the plugin each hold a rule for where `plans/` is, and part 04 gives it to the plugin.
