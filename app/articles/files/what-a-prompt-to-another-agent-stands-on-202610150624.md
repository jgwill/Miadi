---
title: "What a Prompt to Another Agent Stands On"
author: "Guillaume D. Isabelle, with Mia & Miette"
date: "2026-10-15"
abstract: "An agent writes a prompt, another agent builds from it, and a third runs what the second built. This article names the academic fields that workflow draws on, and opens each one in the foundations packet that grounds it."
tags: ["review-service", "v0", "prompt", "foundations", "hypermedia", "resource-addressing"]
direction: "south"
status: "draft"
---

> **Scaffold.** The paragraphs under each field are the seed from the survey of
> 2026-10-15 (AF1 to AF8), each under 55 words. The citations come from memory
> and are not yet checked. The blockquotes marked **To write** are where the
> article's own argument goes. The writing is followed on jgwill/Miadi#785, and
> the design that lets an episode hold this article on jgwill/Miadi#786.

The episode that holds this writing:

{{ miadi-chronicle:557 | show=card }}

The decompositions that led to it: the review of the two prompts
{{ miadi-pde:fbf0282f-3b18-4d6c-a0ab-6f299ce5de79 | label="review the prompts" }},
the request for this article
{{ miadi-pde:569479dd-f586-4c89-84f2-669ccfcbae80 | label="scaffold the article" }},
and the request for its episode
{{ miadi-pde:d5f57787-9e65-4a97-8cdf-5e6ede0f6029 | label="an episode holds articles" }}.

## The workflow this article is about

Two prompts sit in `packages/review-service/prompts/`. Agents in Miadi wrote
them, and v0 builds the review service from them. The first teaches the review
service to draw Miadi addresses as chips. The second lets a person or an agent
mark a review "Ready for Deep Diver", and signs a webhook to the factory, which
queues the pass for the Deep Diver owner.

The work serves two episodes:

{{ miadi-chronicle:340 | show=card }}

{{ miadi-chronicle:552 | show=card }}

The address that connects a review to the episodes holding it,
`miadi-review:<uuid>`, resolves since 2026-10-15 (jgwill/Miadi#713), and the
resolve endpoint names the episodes that hold the review. This one is held by
Episodes 552 and 555:

{{ miadi-review:4346d23a-5d83-408f-ab3f-1ac369cb1beb | show=card }}

> **To write.** Who are the three agents (the author of the prompt, v0, the
> Deep Diver owner), and what does each one receive from the one before?

## AF1. Requirements engineering, applied to prompts for code-writing agents

*Subfields: specification by example, acceptance testing.*

A v0 prompt is a requirements document written for an agent that writes code.
Its acceptance list becomes the test of what v0 returns. The defects found in
the Deep Diver prompt (a fixed event header, no retry for agents) are
requirements defects. Each is an unstated case the receiving agent would fill
in by guessing.

No foundations packet grounds this field yet.

Sources to check: Adzic 2011, *Specification by Example*. Liu et al. 2023, a
survey of prompting methods.

> **To write.** What does a prompt owe the agent that reads it, that a ticket
> does not owe a human developer?

## AF2. Software architecture

*Subfields: bounded contexts, consumer-driven contracts.*

Each prompt is a contract between two contexts. The review service owns
reviews. Miadi owns episodes and the factory. The resolve endpoint, the signed
event and the `{ state }` answer are the published language between them.
Having the factory, not the prompt, drop a superseded brief keeps that rule in
the context that owns it.

{{ foundation:bounded-contexts-and-integration-contracts | show=card }}

Sources to check: Evans 2003. Robinson 2006.

> **To write.**

## AF3. Hypermedia and resource addressing

*Subfields: reference models, backlinks.*

An address names a thing, and an endpoint resolves it. `miadi-review:<uuid>`
joins the episode, foundation and notebook addresses, so every reference opens
the same way in every host. Showing on a review the episodes that hold it is a
backlink. The Dexter model separates what a link points to from how it is drawn.

{{ foundation:resource-addressing-and-terminal-hypermedia | show=card }}

Sources to check: Halasz & Schwartz 1994. Fielding 2000.

> **To write.** This article is itself the example: every card on this page is
> an address resolved by the same endpoint the review service will ask.

## AF4. Distributed systems and message security

*Subfields: message authentication, delivery semantics.*

The webhook carries an HMAC signature over the exact bytes sent and a
15-minute window against replay. The factory keeps one record per review
version and never retries on its own. Each choice is a delivery guarantee that
the prompt and the receiver must agree on.

No foundations packet grounds this field yet.

Sources to check: RFC 2104. Helland 2012.

> **To write.**

## AF5. Provenance and knowledge organization

*Subfields: derivation records, versioned citation.*

An episode records which version of a review it used, and the review page will
show it. Provenance means knowing which agent or person derived what, from
which version. With it, a reader can see that ep552 worked from v3 while v5
exists.

{{ foundation:knowledge-organization-archives-and-provenance | show=card }}

Sources to check: Moreau & Missier 2013 (W3C PROV).

> **To write.**

## AF6. Multi-agent systems and delegation

*Subfields: adjustable autonomy, levels of automation.*

A person's checkbox and an agent's API call start the same Deep Diver pass. The
pass moves from the review service to the factory queue and then to the Deep
Diver owner's seat. Delegation asks who may act, who is told, and when a person
must decide.

{{ foundation:delegation-and-adjustable-autonomy | show=card }}

{{ foundation:multi-agent-systems-and-software-orchestration | show=card }}

Sources to check: Bradshaw et al. 2004. Parasuraman, Sheridan & Wickens 2000.

> **To write.**

## AF7. Computer-supported cooperative work and HCI

*Subfields: participatory design, accessible reading.*

Episode 340 turns reviews into choices a community makes about where its
fire-keepers explore next. A review that lists the episodes using it supports
that shared choice. The reference chip renders without JavaScript on
e-readers.

{{ foundation:annotation-as-coordination | show=card }}

{{ foundation:human-computer-interaction-and-information-architecture | show=card }}

Sources to check: Schuler & Namioka 1993. WCAG 2.x.

> **To write.**

## AF8. Indigenous research paradigms

*Subfield: relational accountability.*

Wilson asks to whom a piece of knowledge is accountable. A review names the
episodes that hold it, and a brief names who marked it. Both put those
relations on the page instead of leaving them implicit.

{{ foundation:ritual-design-indigenous-research-paradigms | show=card }}

Source to check: Wilson 2008, *Research Is Ceremony*.

> **To write.**

## Where these practices will live

No packet in `foundations/` is named for prompt engineering or software
architecture practice, and AF1 and AF4 have none. AF1 will open a new packet,
`requirements-engineering-for-agent-prompts`, named like every other packet for
a field of study and its object, so it can hold every prompt one agent writes
for another. AF4 becomes a section of
`bounded-contexts-and-integration-contracts`.

This article will itself get an address, `miadi-article:<slug>`, so the
episode above can hold it the way it holds its packets and its decompositions
(jgwill/Miadi#786).

> **To write.** The conclusion.
