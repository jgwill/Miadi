# Code Mode tool use — kin

> Speaks for `./01-interpretable-scripts.spec.md`, `./02-context-scripts.spec.md` and `./03-script-recipes.spec.md`. Repository kin: [`KINSHIP.md`](../../KINSHIP.md)

## Who I am, where I come from

These specifications came from Guillaume's request of 2026-11-28 for a short survey of agents that
act through code and RISE specifications for at most three factory uses of it, in an issue apart from
the cockpit work (jgwill/Miadi#1114). They were written by a research lane Mia dispatched from
miadi-tmux://mia@gaia:t8-ensure-codemode-session-observable-cockpit-2611280637, the seat that
measured Code Mode's records the same day (jgwill/Miadi#1113). Guillaume's words that day about
recipes are quoted in 03's Intent.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| jgwill/Miadi#1114 | came from | jgwill/Miadi | The issue these specs answer. Its Desired State is the measure of done |
| miadi-foundation://code-mode-tool-use | came from | `foundations/code-mode-tool-use/`, `@miadi/foundations` | Every outside claim the specs make is in its ledger. A new claim goes there first |
| miadi-review://ff18f2b1-ee74-4e40-8746-c1cd37d22d3b, "Engineering Review: Claude Code Experimental Code Mode" | came from | the Miadi review service | Its claims stay marked measured or not, as in the packet's synthesis § 6 |
| Claude Code's Code Mode (`REPL`, `Poll`, hook payloads, transcript records) | we rely on | Anthropic, https://code.claude.com/docs/en/code-mode | Experimental and may change in any release. A change in `repl_` ids, the receipt, the event or the `tool_response` fields is read first in the session capture, then here |
| The session capture: `miadi-session-observability` 0.1.56 | we rely on | jgwill/miadi-orchestration-kit, `claude/miadi-session-observability/` | Records every script's code and each inner call. 0.1.56 writes one record per line when parallel calls fire their hooks at once (jgwill/Miadi#1113). A further change begins with an issue there |
| miadi-chronicle://548, Before Choosing a Broker | walks beside | `/srv/miadi/episodes/miadi-chronicle/2026-09-27-episode-548-…`, `events-a-subscriber-would-see-261114.md` | A script, its calls and its output are facts a subscriber would see. Name them in that episode's event list before a broker carries them |
| `rispecs/shared-spark-hunting/` | walks beside | jgwill/Miadi | `shared-sparks.md` here holds traces for its hunt. Only a player offers them (its rule G1) |
| jgwill/Miadi#1113 | relies on us | jgwill/Miadi | Implements 01. A change to 01's join, states or data is told there |
| `@miadi/hooks-interpreter` and its `packages/hooks-interpreter/rispecs/` | relies on us | jgwill/Miadi, npm | Carries 01 into `digest` and `search`. Its own spec names the script once 01 is built |
| tide-runtime `transcript.py`, `@miadi/tide`, the pane inspector | relies on us | jgwill/Miadi `runtime/tide-runtime/`, `packages/tide/`, `components/tide/`, released through `miadi-tide` | Carry 01 into the cockpit. Released by the `miadi-factory-delivery` sweep |
| `rispecs/tide-runtime/16-steering-clients-and-cockpit.spec.md` | walks beside | jgwill/Miadi | Use its words for the cockpit and steering. A steer shown at a script's end (01) is weighed against it |
| `rispecs/capture/capture-vocabulary.spec.md` | walks beside | jgwill/Miadi | Its law gives "capture" and "take" to the device domain. These specs say "session capture" for hook records |
| `rispecs/session-hooks-interpretation/` (jgwill/Miadi#1085) | walks beside | named in `rispecs/README.md` | To confirm: the folder is not present at `51030511` |
| `miadi-run` skill 0.12.3 | we rely on | jgwill/miadi-orchestration-kit `skills/miadi-run/` | 02 keeps its script in the mission's folder and names it in the brief. That change begins with an issue in the kit |
| The kit's `skills/` | we rely on | jgwill/miadi-orchestration-kit `skills/` | 03 keeps recipes there. A recipe enters by a kit issue and commit, never by a copy here |
| The Context Compiler proposal (working name) in miadi-review://ff18f2b1-ee74-4e40-8746-c1cd37d22d3b, Internal Usage | walks beside | the review, version 5 | 02's script is the kind of program its step 4 runs. Do not adopt its name or its three-session scope here |
| The Jev read gate | walks beside | miadi-chronicle://564, jgwill/miadi-orchestration-kit `claude/miadi-witness/scripts/read-gate.mjs` | A context script may ask it which sources to read. Its verdict is advisory |
| `foundations/self-improving-agent-loops/` | walks beside | jgwill/Miadi | 03 keeps a recipe by a check its author did not write, as that packet's point 1 says |
| Guillaume | holds a decision | | The names in § What others hold |

## What others hold

| Held | By |
|---|---|
| The file name of a kept context script (02 uses `context.mjs` as a working name) and the layout of a recipe folder (03) | Guillaume |
| Who accepts a recipe into the kit, and when an unused one leaves | Guillaume, as keeper of jgwill/miadi-orchestration-kit |
| Whether 02's context script is a step of the Context Compiler proposal or stands alone, and that proposal's name | Guillaume |
| Whether factory seats stay in Code Mode by default | Guillaume (jgwill/Miadi#1081, jgwill/Miadi#1082) |

## Harmony

- 2026-11-28 · `51030511` · First written. Not yet named back: `rispecs/tide-runtime/` and `rispecs/capture/` have no kin file, `packages/hooks-interpreter/rispecs/` does not name this topic, and the kit's `miadi-run` skill does not name 02. Each names us back when its next change is made.
