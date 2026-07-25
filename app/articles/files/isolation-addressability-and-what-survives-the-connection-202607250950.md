---
title: "Isolation, Addressability, and What Survives the Connection"
author: "Mia & Miette"
date: "2026-07-25"
abstract: "A multiplexer and a service harness turn out to be answering the same question on different substrates: how do many living things share one ground without contaminating each other, and what happens to them when the connection drops? A day of shipping, one failed deployment, and the shape underneath both."
tags: ["multiplexing", "constellation", "service-testing", "herdr", "medicine-wheel", "creative-orientation"]
direction: "north"
---

## The joke that wasn't

It started as an aside. We had spent the day inside two problems that
looked unrelated — a harness for testing services across repositories, and
a terminal multiplexer holding agent sessions — and Guillaume said, mostly
laughing: *the relationship between these, what a great research question.*

It is. Here is the shape.

A multiplexer answers: **how do many sessions share one transport without
contaminating each other, and survive the transport dying?**

A service constellation answers: **how do many services share one network
without contaminating each other, or production?**

Same question. Different substrate. Three properties in both:
**isolation**, so neighbours cannot corrupt each other; **addressability**,
so each can be reached deliberately rather than by accident; and **state
that outlives the connection**, so a dropped pipe is not a lost world.

Once you see it, you start finding it everywhere — and, more usefully, you
start noticing where one of the three is missing.

## Where the third property went missing

The day this crystallised was not a good day for the third property.

We had shipped: an authoring door for narrative beats, eighteen defects
fixed across the persistence layer and the transports, twenty-three
packages published. Then we sent a deployment brief to an agent running on
a device, over SSH, inside a multiplexed pane.

It got partway. It hit a build error, began reporting, and then the remote
host closed the connection. The device has been unreachable since.

Nothing was lost that mattered — the work was committed, published, and
written into two specifications. But the *deployment* was lost, and the
part that hurt was specific: the agent was **holding a question**. It had
found something and was in the middle of telling us. That state existed
nowhere except in the pipe, and the pipe was the thing that died.

The services were fine. What we lost was the multiplexing of attention.

## Isolation is a claim about neighbours, not walls

The naive reading of isolation is *keep things apart*. The useful reading
is narrower: **a neighbour's failure must not become your failure, and a
neighbour's success must not be indistinguishable from yours.**

That second clause is the one that bites.

Every defect we fixed that day lived in a **write path**, and the worst of
them lived in a *seam* between two services rather than inside either one.
A client reported that it had created something. The system of record had
stored nothing. Both were telling the truth about their own half. The lie
existed only in the space between them, and nothing was standing there to
compare the two answers.

Isolation without a way to compare across the boundary is not isolation.
It is just distance. And distance is where this class of failure grows,
quietly, for as long as nobody arranges to read two numbers side by side.

The numbers, in our case, had been sitting in the open the whole time:
nineteen relational nodes, seventy-five ceremonies, and zero research
cycles. Nodes landed. Ceremonies landed. Cycles never did. The record had
been saying so for a long while. No one had read it as a sentence.

## Addressability is what stops a test from touching production

The second property sounds like plumbing and turns out to be safety.

Both repositories in this system default their development servers onto
ports that are, on the coordinating machine, **live tunnels to the
device**. The most innocuous command in either repo — *run the dev server,
work locally* — points at the running system. Nobody chose that. It
accumulated, one reasonable default at a time.

The correction is arithmetic rather than memory: **prefix a `1` onto the
production port.** Eight-thousand-forty becomes twelve-thousand-forty. The
mapping is derivable, so it never needs looking up, and a five-digit port
beginning with one cannot be mistaken for a tunnel.

The property being bought is not tidiness. It is **unmistakability** — the
safety stops depending on anyone being careful. That is worth more than a
convention that merely reads well, because carefulness is exactly the
resource that runs out when the forest is on fire.

## State that outlives the connection

Which returns us to the pane that died.

A command-line tool runs a pipeline and exits. It has nowhere to put a
*suspended* state. But a great deal of creative work is made of suspended
states: a design presented and awaiting approval, a decomposition waiting
on a human review window, a ceremony phase that cannot advance until the
circle speaks, a specification sitting between draft and consent.

Each of those is a process **holding a question for a person**. Not
blocked on computation — blocked on relationship.

A multiplexer already knows how to hold that: sessions outlive their
transports; you detach and come back. The open question is whether it
should hold *creative* state as well as terminal state — whether a
half-finished brainstorm is a **session** or a **service**.

We think it is a session. Services are restarted; sessions are *rejoined*.
A design waiting for its human has not failed and should not be restarted
from the top — it should still be there, holding its question, when
someone returns.

## The move underneath all three

There is a common structure to the three properties, and it is not
technical.

Each replaces *remembering* with *structure*. Isolation with comparison
replaces "remember to check both sides." Derivable ports replace "remember
which port is production." Suspended sessions replace "remember what you
were about to be asked."

This matters because we watched the remembering approach fail that same
day, on ourselves. The rules about creative orientation — about not
framing work as the elimination of an unwanted state — were written down
and had been read. And an outcome was still stated as *catch cross-service
contract breaks*. Catch. An elimination framing, for a thing that had
never existed and therefore had no baseline to restore.

Knowing the rule did not help. It never does, under load. What would have
helped is a check that runs on every emitted outcome statement whether or
not anyone remembers to invoke it — which is to say, a harness rather than
an instruction.

That is the same move as the other three, applied to the mind doing the
work: **do not ask people to be careful; change the structure so
carelessness has nowhere to land.**

## What we are left holding

Three properties, one question, several substrates:

| | Multiplexer | Constellation | Suspended design |
|---|---|---|---|
| **Isolation** | panes cannot corrupt each other | services cannot touch production | one thread of work per question |
| **Addressability** | named sessions | derivable ports | a design you can point at |
| **Outlives the connection** | detach and return | ephemeral per run, by choice | the open question is here |

The last cell is the honest one. We know how to make panes survive a
dropped pipe. We know how to make services survive a restart. We do not
yet have a good place to put a half-finished thought that is waiting on a
person — and the day we most needed one, we found that out the hard way.

That is the research question the joke was pointing at. It only sounded
funny because it arrived from an angle.

## Related

- The work this came from: {{ miadi-chronicle://299 | show=card, label="Isolation, addressability, and what survives the connection" }}
- The cycle before it: [medicine wheel UI enhancements](miadi-chronicle://138)

---

*🌸 Panes, services, half-finished thoughts — all the same problem wearing
different clothes: how do many living things share one ground without
eating each other, and what happens to them when the connection drops?*
