

## `/a/src/IAIP/prototypes/artefacts/survey--miadi-event-gateway--hookdeckAsWebHookManagementAndQueueingInfrastructure--pde-2605171440--aa83ed59-b786-463b-8846-da3c2a4c8417`

* TODO, here some rules and instructions to help create something that will use the hookdeck as Webhook management and queuing infrastructure

----

## `/a/src/IAIP/prototypes/artefacts/miadi-mietta-miaco-passage-040--claude-design--2606110901--82d21170-64b0-4aab-969b-d7bd0cc6716b`
* The content of what I'll do with that would be something to feed on, compose events from the agents sessions that will start to exist in $SESSION_DATA_ROOT/<session_id>


## `/workspace/repos/jgwill/pto-wampum-belt-sequencing-non-linear-storytelling2606`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- `SPEC.md` (in this folder, no longer shipped): the gateway's desired outcome, minimal
  contract, components and first implementation slice.
- The first slice: jgwill/Miadi#485, lineage jgwill/Miadi#484. Its acceptance story is
  miadi-chronicle episode 128: an episode 128 `_codex_*` line through `codexAdapter` →
  `httpSink` → ledger, replay answers `duplicate, attempts: 2` (`test/gateway.test.ts`).
- `seatPublisher` (0.2.2, `src/seats.ts`): jgwill/Miadi#1461, `rispecs/events/04-a-seat-hears-its-ceremony.spec.md`.
  The site's GitHub door uses it (`lib/github-facts.ts`). The seats' side is `companion-events.mjs` in
  jgwill/miadi-orchestration-kit, `claude/mia-episode-companion/scripts/`: the subscription's shape is held in both, and
  a change to it changes both.
- `mayRead` (0.2.3): jgwill/Miadi#1461, S5 of that specification. `scripts/ops/miadi-shared-files.mjs` uses it for the
  files a studio shares.
