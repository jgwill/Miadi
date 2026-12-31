# Repository housekeeping: kin

> Speaks for `./SPEC.md` and `./plan.md`. Repository kin: [`KINSHIP.md`](../../KINSHIP.md)

## Who I am, where I come from

Guillaume's draft of 2026-12-22, his additions of 2026-12-30, and the brief Iggy prepared from them. jgwill/Miadi#1505 follows the work.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| jgwill/Miadi#655, jgwill/Miadi#656 | came from | issues | say there what the measure shows after each phase |
| `context7.json` | we rely on | this repository's root | its exclusions and its rules describe the same repository. Change both together |
| Backups | we rely on | jgwill/Miadi#646, `scripts/ops/DISASTER-RECOVERY.md` | the archive stays under `/srv/miadi` or `/srv/git`, which are backed up |
| `service-continuity/` | relies on us | `rispecs/service-continuity/` | it links to `experiments/`. Move that folder only with its links |
| `packages/foundations` | relies on us | `packages/foundations/scripts/bundle.mjs` | the build reads `foundations/`. It changes before the folder leaves |
| `plugins/` | relies on us | jgwill/miadi-orchestration-kit | open an issue there before the plugins arrive |
| Repository mapping | walks beside | jgwill/medicine-wheel, `.miadi/capabilities.jsonl` | state the rows of a moved path again |
| Security work | walks beside | jgwill/Miadi#661 | what must be withdrawn is handled there, never by a move |

## What others hold

| Held | By |
|---|---|
| D1 to D6 of `plan.md`, and each path marked "to settle" | Guillaume |
| Creating a repository, and making it public | Guillaume |

## Harmony

- 2026-12-30 · `b0a334ac` · written with the plan. The relatives do not name this folder back yet. That happens with the first path that moves.
