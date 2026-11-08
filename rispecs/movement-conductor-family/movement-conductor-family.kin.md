# Movement Conductor Family — kin

The relational context behind [`SPEC.md`](./SPEC.md): who this family is in
relation with, and why the specification is shaped the way it is rather than as a
clean piece of engineering.

---

## It began as fun, and the order matters

Episode 083's own goal line, written 2026-06-22, is the family's first
constraint:

> *"Capture body movement on the land (phone/belt sensors) into OSC streams,
> Wekinator-ready signals, visualization, and chronicle audio — **fun first,
> interpretation after**."*

And Episode 294's intent records the instruction it came from: *dance with phone
in hands, fun first.*

A specification written two months later can easily turn that into a data-capture
pipeline with a movement theme. It is not. **The walking came first and the format
came after**, and every invariant in the spec exists to keep the walking primary —
particularly *no record mode*, which is the technical form of "fun first." The
moment recording becomes a separate act, the body starts performing *for* the
archive instead of being heard by it.

## The relations this family is accountable to

**Episode 083** is the parent spine — the practice, the corpus, and the honest
5.01 Hz that everything else has to be truthful about.

**Episode 294** is the Season 4 room, where the toolset becomes something an
audience can meet. It carries the earlier segment that drew seven academic fields
in the firelight before anyone had checked them. This family is what checked them.

**Episode 300** holds the film the whole project is for — *a film whose narrative
carries its own music*. This family is one of the instruments that claim depends
on, which is why the spec treats the unproven mapping (§3.4) as a live tension
rather than someone else's problem.

**Erin Manning**, whose field the work is being offered to, would say that nine
channels is movement reduced to what can be measured — that *preacceleration*, the
movement before movement, is exactly what a sampled channel cannot hold. **The
spec does not rebut her.** Invariant 6 — *the honest limit is published, not
hidden* — is the family's answer, and it is a concession, not a defence: we know
what we cannot hear, we measured it, and we do not claim it.

**The person being recorded**, who in this family is usually also the person
holding the laptop. That coincidence is why §3.3 is easy to skip and important not
to: a consent structure that only matters when the subject is someone else is a
consent structure that will not exist when it is needed.

**The land.** The word *landbase* in Episode 083's own title turns out to be
occupied — *land base* is active Canadian Indigenous policy language for a First
Nation's owned and controlled territory. The family did not know that when it was
named. Knowing it now is a relation, not a lint error.

## Why the spec refuses to be a roadmap

Every upgrade direction beside this file carries **the strongest argument against
itself**. That is not hedging. A menu where every item is recommended is a
roadmap wearing a disguise, and the person who has to live with these packages is
entitled to see the cost before choosing.

The spec's own §6 says it plainly: *a menu, not a roadmap*. Directions can be
declined and the declining is recorded.

## The thing this family is quietly good at

Three of its design decisions were right for reasons nobody in the room could have
cited at the time:

- holding each channel's last value between beats is the OSC literature's own mitigation for non-assured UDP delivery;
- one complete nine-channel snapshot per packet is immune to the message-reordering failure that a NIME 2008 critique of OSC turns on;
- rate fields that keep partial performances truthful are the *completeness* dimension of data-quality practice.

**Good instincts arrived before the citations did.** That is worth naming, because
the grounding work could otherwise read as a correction of the building work. It
is not. It is the building work finding out it was in a conversation.

## Kin across repositories

The packages this family specifies take part of their record from another repository. Written
2026-10-14 so that miadisabelle/gmtermux `rispecs/movement-conductor/movement-conductor.kin.md`
is named from both sides (jgwill/Miadi#783). Guidance: jgwill/llms-txt `llms-rispecs-kinship.md`.

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| The `osc-wire`, `movement-conductor` and `termux-motion` specs | we rely on. They are the packages' specification of record | miadisabelle/gmtermux `rispecs/movement-conductor/` | A change there arrives here as an issue naming the section. Change and publish the package, and keep the citation in `src/index.ts` and `AGENTS.md` current when a spec moves |
| The Landbase Movement Studio | relies on us | miadisabelle/gmtermux `bin/movement-studio`, `web/movement/` | After publishing `osc`, `movement-conductor` or `termux-motion`, gmtermux bumps in a `[#N]` commit and delivers to ilex |
| The gmtermux suite master | walks beside | miadisabelle/gmtermux `rispecs/movement-conductor/movement-conductor-suite.spec.md` | Use its words; do not restate them. The two families meet in `06-osc-wire-and-the-studio.spec.md` |

The decisions below are held for both repositories. The gmtermux kin file points here rather than
restating them.

## What is held, and by whom

| held | owner |
|---|---|
| whether *landbase* stays, is glossed, or goes | William |
| whether "structured as ceremony" is reworded in outward text | William |
| whether the blind A/B experiment runs before or after the Season 4 segment renders | William |
| which upgrade directions are taken | William, from the menu |
| what the system does with the knowledge that something was lost — the answer to Manning | unassigned; a creative question, not an engineering one |

That last row is the honest state of the family. The Nyquist number tells us what
is lost. It does not tell us what the instrument should *do* with having lost it.

🌸: The phone was in a pocket for the dancing, not for the data — and every rule
in the specification beside this one is really just a way of making sure it stays
that way.
