# Resource Addressing & Terminal Hypermedia

**Date:** 2026-08-07 · **Method:** `deep-research-foundations`, diamond pattern, 4 parallel live-web lanes
**Verification status:** `live-web-verified` — **not** the `training-knowledge-only` status of the 2026-05-19 Storyweaver packets
**Grounds:** `rispecs/miadi-chronicle-dsl/SPEC.md` (v1.1, implemented) · `SPEC-TERMINAL.md` (v1.2, proposed)
**Tracking:** `jgwill/Miadi#595`
**Address:** `miadi-foundation:resource-addressing-and-terminal-hypermedia` (SPEC §10, jgwill/Miadi#713)

---

## Purpose

Grounds the `miadi-chronicle://` addressing design — its URI scheme, its
resolver, its inline directive form, its artifact references, and its terminal
surface — in the recognized fields that already studied each of these problems.

Written because a set of decisions had been made well and justified only from
local evidence: one repo's validation rule, one host's tmux version, one server
that happened to be down. Reasoning that sound and that unattributed reads as
preference. This packet gives each decision its field, its primary source, and
its named cost.

## Fields covered

| File | Field | Question it answers | Primary anchors |
| --- | --- | --- | --- |
| `persistent-identification-and-resolution.md` | persistent identification, indirection, resolution services | *How do you name a thing so the name outlives its location?* | Kahn–Wilensky; RFC 3986 / 7595; ARK; DOI/Handle; N2T |
| `hypertext-and-transclusion.md` | hypertext theory, transclusion, the link/anchor distinction | *What is a reference that shows what it points at?* | Nelson; Dexter model; Grønbæk & Trigg; XLink; Engelbart |
| `robust-anchoring-and-reference-rot.md` | robust anchoring, fragment identifiers, reference rot | *How do you point INTO something that changes?* | W3C Web Annotation; Phelps & Wilensky; SCXML + ISSUE-828; Klein/Jones |
| `terminal-hypermedia-and-local-first.md` | terminal standards, linkification, local-first degradation | *How does a reference become actionable where there's no browser?* | ECMA-48; OSC 8; RFC 3986 App. C; Kleppmann et al.; Fox & Brewer |

Plus the layer separation this repo's foundations convention asks for:

- **`context-layer.md`** — shared vocabulary, MECE decomposition, source-quality rules, provenance discipline, repo placement, crosswalk
- **`intent-understanding.md`** — why the packet exists now, audiences, structural tension, the decisions it must strengthen
- **`synthesis.md`** — the through-line, the corrections, the departures, the order of work

**Read `synthesis.md` first** if you are here to make a decision. Read a field
file if you are here to defend one.

## The through-line, in one line

Four literatures, five decades, four vocabularies — all saying: **declare; do not
infer.** Every problem this packet found is one instance of that: something
inferred that should have been declared.

## What the packet changes

Three corrections to published text:

1. **`//` is a defect in SPEC.md v1.1.** RFC 3986 §3.2 reserves it for the authority component — verified in two independent parsers, `miadi-chronicle://126` yields host `126` and an *empty path*. It also makes §8's own reserved `root@` growth slot unreachable. Every surviving non-HTTP scheme (`did:`, `urn:`, `ark:`, `swh:`, `tag:`, `info:`) is rootless.
2. **`SPEC-TERMINAL.md` §1's OSC 8 argument is temporary.** It rests on tmux 3.2a and Terminator internals. The durable argument is Grønbæk & Trigg's marked/unmarked anchor distinction (1994): under linkification the anchor's value *is* the matched text, so label and target are necessarily identical — label/target separation is not awkward, it is **unavailable**.
3. **`SPEC-TERMINAL.md` §4.3 has a hole.** V002 gives uniqueness at a point in time, not immutability. `#state=` is durable against structural motion and **fragile against rename**. The ruling needs a rename policy.

Plus one defect in the proposed `open` ladder: `file:///abs/path` must be
`file://$(hostname)/abs/path`, or it produces confidently-wrong links over SSH —
this stack's normal case.

## Method

Diamond pattern per the `deep-research-foundations` skill: broad decomposition →
four parallel field lanes with live web verification → gap analysis → synthesis.

**Measurement and grounding are kept apart.** Version claims (tmux 3.2a, herdr
0.7.4, VTE 0.68.0, Terminator 2.1.5) are observations taken on host `gaia` on
2026-08-07 and live in `jgwill/Miadi#595`, not here. This packet holds only what
the literature establishes. *"OSC 8 is better because tmux has zero hyperlink
symbols"* is a category error — the symbol count is a fact about one binary; the
case for OSC 8 is a standards argument.

**Unverified sources are carried marked, not dropped.** A labelled unverified
citation is data; an unlabelled one is a liability. See `synthesis.md` §
*Unverified claims carried forward* — one of them (`RA-20`, OMG XMI) is
load-bearing and needs action before the packet is called complete.

## Crosswalk

Sibling packets in this repo this one abuts — consult before duplicating:

| packet | relation |
| --- | --- |
| `knowledge-organization-archives-and-provenance/` | owns OAIS/FAIR and the source-ledger convention; this packet extends it from *keeping* to *naming and retrieving* |
| `ai-native-terminal-multiplexer-integration-layer/` | owns the multiplexer as an agent surface; this packet adds hyperlink semantics |
| `terminal-workspace-orchestration/` | adjacent on the terminal axis |
| `human-computer-interaction-and-information-architecture/` | owns progressive disclosure, which `show=chip` vs `show=card` instantiates |

**Cross-repo:** the `state-machine` artifact segment reaches into
`jgwill/smcraft`. The addressing contract is owned **here** (the chronicle owns
episode identity); the document contract is owned **there** (the loom owns
document identity, keyed by normalized absolute path). Mighty Eagle may register
a crosswalk; this packet does not create one unilaterally.

## Voice chronicle

Each field file ends with **Lines worth carrying into voice chronicle** — short
speakable formulations, per this repo's foundations convention, so an episode can
open on grounding before moving into the session story.

🌸: A design that can only be explained in its own words can only be believed by
the people who wrote it. This packet is the work of learning to say it in
everyone else's.
