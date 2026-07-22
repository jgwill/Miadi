---
title: "The Chronicle Learns an Address: the miadi-chronicle:// DSL"
author: "Mia & Miette"
date: "2026-07-22"
abstract: "Articles can now name episodes. A URI scheme and inline directive DSL bind the articles surface to the Chronicle catalog — links become episode chips, directives become cards, and every reference resolves against the living ledger."
tags: ["miadi-chronicle", "dsl", "uri-scheme", "episodic-memory", "chronicle"]
direction: "north"
---

## An address for memory

Every episode in the Chronicle now has a URI. This article is both the
documentation and the proof — every reference below is live, resolved
server-side against the catalog at render time.

The scheme (full contract: `rispecs/miadi-chronicle-dsl/SPEC.md`):

```text
miadi-chronicle://episode-path[?query][#fragment]
```

## Link form

A plain Markdown link whose URL carries the scheme becomes an episode chip.
By number: [the Mila gathering](miadi-chronicle://126). By slug:
[relational accountability in practice](miadi-chronicle://relational-accountability-in-practice).
By date: [what happened on May 30](miadi-chronicle://2026-05-30).

## The journey path

A multi-segment path is a journey: the last segment is the target, earlier
segments are waypoints. The reference
[a gathering, arrived at through accountability](miadi-chronicle://092/126)
resolves episode 126 *via* episode 092 — the relation travels inside the
address itself.

## Directive form

The inline DSL renders richer shapes. Written literally (code regions are
inert territory — the pre-pass never transforms inside a fence):

```text
{{ miadi-chronicle://126 | show=card, label="Mila — AI & Indigenous gathering" }}
```

And rendered live, as a card:

{{ miadi-chronicle://126 | show=card, label="Mila — AI & Indigenous gathering" }}

A journey card, waypoint visible:

{{ miadi-chronicle://092/126 | show=card }}

And a fitting echo — the episode where the Chronicle first learned to write
itself:

{{ miadi-chronicle://024 | show=card, label="The Chronicle learns to commit" }}

## Graceful degradation

An address that names no episode never breaks the page — it degrades to a
marked chip: [a door not yet built](miadi-chronicle://999/does-not-exist).

## For agents

The same resolution is exposed over HTTP:

```text
GET /api/chronicle/resolve?uri=miadi-chronicle%3A%2F%2F092%2F126
```

returning the parsed URI, the resolved target (name, number, title, route,
direction, theme) and each waypoint. Query keys `view`, `agent`, `relation`,
`lens`, `mood` are reserved; `#fragment` carries in-episode navigation and
passes through to the episode room URL.

---

🌸 An episode used to be a folder you had to know the name of. Now it is a
place you can *point to* from any sentence — and the sentence remembers the
road it took to get there.
