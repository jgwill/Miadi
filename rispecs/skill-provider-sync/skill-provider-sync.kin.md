# Skill provider sync — kin

> Speaks for `./SPEC.md`.

## Who I am, where I come from

The mechanism that keeps a skill in its repository and the same skill in LangFuse one skill. Written from Guillaume's email of 2026-11-14, 18:35, "Skill sync — a skill is a capability, and Langfuse has to stay in step with its repository", after the factory created the skill `episode-video-describe` in LangFuse with no repository home.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| Guillaume's email of 2026-11-14 18:35 | came from | the factory's mailbox | A skill is a capability, stored in a repository; the two copies stay the same skill |
| `.miadi/capabilities.jsonl`, schema `medicine-wheel/repository-capabilities` v1 | we rely on | each repository | Its rows are where a skill is stated; the `provider` field is added upstream, not here |
| `@medicine-wheel/developer-repository-mapping` | we rely on | jgwill/medicine-wheel | Its scan writes the rows; the new field lands there first |
| `@miadi/llmops` | we extend | jgwill/Miadi `packages/llmops` | The `skills` command lives beside `episode-video`, reading the same domain keys |
| `scripts/ops/miadi-delivery.sh` | we extend | jgwill/Miadi | The daily `skills` line, with what is held |
| The skill and prompt `episode-video-describe` | first case | LangFuse, Ceremony project | Gets a repository home; its prompt keeps naming its skill version |
| `rispecs/episode-video-consent-checks/` | walks beside | jgwill/Miadi | Its export rule (skill first, prompt follows) is the same rule seen from the prompt |
| `video-explainer`, `ceremony-with-guillaume` | provider only | LangFuse, Ceremony project | Listed, never moved; their homes are chosen by their makers |
| The routing proposal of 2026-11-13 | walks beside | `_staging_for_new_episodes/routing-a-decomposition-to-teams-261113/` | This spec names T8; the routing step would ask Jev the same |
| Guillaume | holds decisions | — | Approving the spec; the home of each provider-only skill |

## Harmony

- 2026-11-14 · written, not yet approved · The three LangFuse skills have no repository until homes are chosen.
