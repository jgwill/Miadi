# Shorts registration — kin

> Speaks for `./SPEC.md` and its parts.

## Who I am, where I come from

This stub specification was opened on 2026-12-05 by Iggy, at Guillaume's
direction, so the Shorts-registration work has a workplace of its own in the
repository where the registry lives. It gathers three design passes made the
same day — a data model, a factory survey, and a workflow design — and holds
their open decisions open, as held decisions, until Guillaume rules.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| The screenwalk registry | we extend | jgwill/Miadi, `lib/screenwalk-registry.ts`, `@miadi/episodic-memory-schema` (`screenwalk-registration.ts`) | A change to a record's shape begins in the schema package; the Short record follows the registry's own rule — a record of its own, reaching other things only by relation |
| `rispecs/screenwalk-registry/` (jgwill/Miadi#1112) | we reconcile with | Branch `docs/screenwalk-registry-root-261127`, not merged | Build on the registry as it runs today; name what changes if the #1112 work later lands — never silently assume it landed. Done in `SPEC.md` §9 |
| `rispecs/screenwalk-entry-door/` (jgwill/Miadi#1102) | we rely on | jgwill/Miadi, `rispecs/screenwalk-entry-door/` | The Shorts door extends this door's pattern: whole-record entry, a check that writes nothing, refusals naming every failing field, the same steward guard |
| @miadi/connector 0.1.44 (jgwill/Miadi#1180) | we rely on | jgwill/Miadi, `packages/connector/` | The durable both-directions relation and the canonical-YouTube-ID matching are proven here; the Short ↔ walk relation repeats that shape, and the connector surface (S6) follows it |
| miadisabelle/mightyeagle PR 45, « rispec delivery 01 » | we are not | miadisabelle/mightyeagle | PR 45 is Jerry's R2 delivery mechanism, a different repository and layer; it carries nothing about registering a Short, and this work does not ride on it |
| Episode 257 | we never relate to | The chronicle | A Short never becomes a 257 entry; only a walk's SharedSpark possibilities go there, and a Short may be cited as evidence inside one |
| Episode 120 | relates to us from its side | The chronicle | The editing home of the pilot walk's Shorts; it reaches them by `has-short`, written from the episode side (`SPEC.md` §5.2) |
| The four Shorts of walk 2612040600 | our pilot | YouTube, JGWill channel; the day record is held with the Blue work | Their segments, titles and verified facts are S7's table; their transcriptions and the owed AI-label read-backs come before their registrations |
| Cosmo's tracking (goal_6567a9badc1a) | witnesses us | Cosmo's registry, « The full cycle — created, proposed, online, registered in the factory » | The pilot's verified result is reported there when it lands; tracking is not capability, and this spec never mistakes one for the other |
