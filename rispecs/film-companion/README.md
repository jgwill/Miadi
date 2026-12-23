# film-companion

> A companion a reader opens beside a finished chronicle film. The film stays linear, unchanged and its authors' own. The companion gives, on request, the concepts of the moment, short sourced passages, what the film said and what holds now, and the exact way back to the film. A person's agent reads the same companion.

**Issue**: jgwill/Miadi#1309. The toolchain that builds and distributes a companion is specified in jgwill/miadi-orchestration-kit, `rispecs/film-companion-toolchain/` (jgwill/miadi-orchestration-kit#257).
**Status**: specified on 2026-12-22, not built ([`STATUS.md`](./STATUS.md)).
**Name**: "Film Companion" is a working name (held decision H1 in [`SPEC.md`](./SPEC.md)).
**Pilots**: the films of Episode 583 (miadi-chronicle://583) and Episode 596 (miadi-chronicle://596).

| read | file | holds |
|---|---|---|
| 1 | [`SPEC.md`](./SPEC.md) | desired outcome, current reality, the five rules every part keeps, scenarios, phases, held decisions |
| 2 | [`09-film-companion-mockup.html`](./09-film-companion-mockup.html) | the reader's interface, interactive, one file, example data. Open it from a clone |
| 3 | [`03-manifest-and-graph.spec.md`](./03-manifest-and-graph.spec.md) | the manifest, the one graph, the checks that refuse a companion |
| 4 | [`04-viewer.spec.md`](./04-viewer.spec.md) | screens, components, exact return, flags, isolation, accessibility |
| 5 | [`07-agent-and-connector.spec.md`](./07-agent-and-connector.spec.md) | what an agent reads, the inquiry packet, the person's authorization |
| 6 | [`08-pilots-and-evaluation.spec.md`](./08-pilots-and-evaluation.spec.md) | the windows of both pilots, the comparison of three conditions |
| 7 | [`10-two-copies-and-acceptance.spec.md`](./10-two-copies-and-acceptance.spec.md) | what authors keep, what a reader receives, how a build is accepted. With the schema [`companion.schema.json`](./companion.schema.json) and a complete example in [`examples/`](./examples/companion.json) |
| 8 | [`05-export.md`](./05-export.md) | what is built, in what order, where each piece lands |

How it was reached: [`01-reverse-engineer.md`](./01-reverse-engineer.md), [`02-intent.md`](./02-intent.md). Relatives: [`film-companion.kin.md`](./film-companion.kin.md). Sources, confidence and the numbered observations: [`06-source-ledger.md`](./06-source-ledger.md).

Drawings, bound by [`film-companion.sysdf.json`](./film-companion.sysdf.json): data [`film-companion.erdf.json`](./film-companion.erdf.json), machines [`companion-lifecycle.smdf.json`](./companion-lifecycle.smdf.json) and [`flag-lifecycle.smdf.json`](./flag-lifecycle.smdf.json), scenarios [`a-newcomer-opens-a-concept.sqdf.json`](./a-newcomer-opens-a-concept.sqdf.json), [`an-agent-prepares-an-inquiry.sqdf.json`](./an-agent-prepares-an-inquiry.sqdf.json) and [`the-cues-change.sqdf.json`](./the-cues-change.sqdf.json).
