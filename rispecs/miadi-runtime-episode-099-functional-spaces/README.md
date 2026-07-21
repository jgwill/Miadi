# Miadi Runtime Episode 099 Functional Spaces

Implementation issue: `jgwill/Miadi#457`  
Builds on: `jgwill/Miadi#456`  
Workspace parent: `miadisabelle/workspace#56`

This RISE pack decomposes Jerry's Episode 099 plan into functional runtime spaces for `miadi-agent` / `miadi-runtime`.

The prior pack, `../episode-099-review-loop/`, defines the event contract and review-loop shape. This pack says how that shape becomes navigable runtime architecture.

## Space Index

| Space | File | Function |
|---|---|---|
| 00 | `00-runtime-functional-spaces-master.spec.md` | Master RISE map for all spaces |
| 01 | `spaces/01-event-intake-and-schema-parity.spec.md` | Receive, validate, wrap, and store `miadi.*` events |
| 02 | `spaces/02-composition-eventgen.spec.md` | Parse composition manifests and emit deterministic Lane A events |
| 03 | `spaces/03-perspective-review-pack-worker.spec.md` | Convert Miette perspective artifacts into review-pack requests |
| 04 | `spaces/04-voice-channel-adapters.spec.md` | Keep Assembly Voice, Telegram, Redis Streams, and future channels replaceable |
| 05 | `spaces/05-human-reply-return-bridge.spec.md` | Interpret Jerry's reply and route revision/approval back to source session |
| 06 | `spaces/06-approval-and-execution-gates.spec.md` | Keep plan approval and execution authorization separate |
| 07 | `spaces/07-herdr-plan-dx-and-observability.spec.md` | Preserve plan-session DX, ledger visibility, and no hidden pane state |
| Contract | `contracts/runtime-space-envelope.schema.json` | Shared JSON envelope for space definitions |
| Fixture | `fixtures/episode099-functional-space-map.json` | Machine-readable space map |

## Functional North Star

`miadi-agent` can process Episode 099 review-loop work as an autonomous chain while never confusing review, approval, and execution.

## Source Evidence

- Revised plan: `/src/_sessiondata/9b575026-6bfc-41f9-8922-947ac8f8923b/proposed/jerry-approved-this-plan-effervescent-reddy.md`
- Miette perspective: `/src/_sessiondata/9b575026-6bfc-41f9-8922-947ac8f8923b/plans/miette_perspective.md`
- Event contract pack: `../episode-099-review-loop/`

## Discreet Credit

This pack applies RISE to the Episode 099 plan and Miette relational perspective prepared by William and Jerry, then maps them onto the Miadi runtime architecture.
