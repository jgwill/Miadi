# Synthesis — Resource Addressing & Terminal Hypermedia

**Date:** 2026-08-07 · **Fields:** 4 · **Tracking:** `jgwill/Miadi#595`

---

## The through-line

Four fields were researched independently, across five decades of literature —
digital-object architecture, hypertext theory, anchoring robustness, terminal
standards. They converge on one principle, stated four different ways:

> **Declare; do not infer.**

| field | its form of the principle |
| --- | --- |
| persistent identification | the identifier is a **name**; a resolver *declares* the binding to a location. Never infer identity from where a thing currently sits |
| hypertext & transclusion | a **marked anchor** declares itself; an unmarked one must be *computed by scanning*, and its value is whatever the scan matched |
| robust anchoring | a **name-keyed** anchor declares identity; a positional one infers it from context that moves underneath |
| terminal hypermedia | OSC 8 **declares** the link boundary; linkification *guesses* it. RFC 3986 App. C: producer-supplied delimiters, not smarter recognition |

Kahn & Wilensky (1995), Grønbæk & Trigg (1994), the W3C Web Annotation model
(2017), and RFC 3986 Appendix C (2005) are four unrelated literatures reaching
the same conclusion. That convergence is the strongest thing this packet found,
and it is the sentence to reach for whenever a design decision in this area is
contested.

## Where the design already agrees

Four decisions are correct and now citable, and should be *stated as positions*
rather than left as implementation details:

| decision | grounding |
| --- | --- |
| A resolver mapping symbolic references to locations, catalog passed as an argument | Kahn–Wilensky digital object architecture; N2T's "a server that specializes in indirection". Direct lineage, thirty years deep |
| `mc.` prefix separating rendering options from the address | Dexter's two interfaces: **presentation specifications** are storage↔run-time; **anchors** are storage↔within-component. Different interface → different namespace. Principled, not cosmetic |
| "Ambiguity is data, never an error" + `alternates` | RFC 3986 §6 wants false-positive avoidance above false-negative avoidance; Halpin et al. 2010 document the damage of over-eager equivalence |
| Local file before remote route | Local-first ideal #3, *"The network is optional"* (Kleppmann et al., DOI `10.1145/3359591.3359737`) |

And the "modality" field turns out to be a rediscovery: `relational / standalone
/ wheel-only / none` is a **discretised harvest report** in Fox & Brewer's 1999
sense — *"the fraction of the data reflected in the response, i.e. the
completeness of the answer"* — with `resolved` as yield.

## Where the design infers what it should declare

Every problem this packet found is the same problem. Something is inferred that
ought to be declared:

| # | what is inferred | consequence | fix |
| --- | --- | --- | --- |
| 1 | **`//` makes parsers infer an authority** — verified: `miadi-chronicle://126` → host `126`, path `""` | stock parsers silently disagree with `dsl.ts`; §8's reserved `root@` slot is unreachable | go rootless: `miadi-chronicle:126`. Accept `//` on input forever |
| 2 | **identity inferred from location** — folder name is precedence key #1 | fixing a slug typo breaks every reference using the *strongest* key | demote folder-name to alias; number (or a minted name) is canonical |
| 3 | **target inferred from sort order** — "lexicographically first" tie-break | backfilling an older duplicate silently retargets existing references | publish a non-reassignment rule; let a reference pin its own match |
| 4 | **artifact-ness inferred from filesystem state** — "existence decides" | the same string means different things on different days, with no edit | self-describing qualifiers; resolver returns the canonical form |
| 5 | **transition identity inferred from position** — `{state, index}` | a sibling insert silently retargets the reference | already ruled out — but see the hole below |
| 6 | **link boundary inferred from punctuation** — regex linkification | Gruber's own pattern admits an arbitrary two-paren cutoff | OSC 8 declares the boundary; plus `<…>` per RFC 3986 App. C |
| 7 | **locality inferred from an empty authority** — `file:///abs/path` | over SSH the link confidently opens the wrong machine's file | `file://$(hostname)/abs/path` (RFC 8089, and OSC 8's explicit rule) |

Seven instances. One disease.

## The three corrections that change published text

**A. `SPEC-TERMINAL.md` §1 rests on a temporary argument.** It argues OSC 8 from
tmux 3.2a and Terminator's `prepare_url()` — measurements with an expiry, both
being removed. The durable argument is Grønbæk & Trigg's marked/unmarked anchor
distinction: an unmarked anchor's *value is the matched text*, so under
linkification **label and target are necessarily identical**. Label/target
separation is not awkward without a marked anchor; it is **unavailable**. That
is a property of the two anchoring models and does not expire.

The same lane supplies the counterweight — Engelbart requires every address stay
*"understandable and readable by a user"* — and the OSC 8 spec supplies a third,
independent reason: *"there's no way of detecting whether the terminal emulator
supports hyperlinks"*, therefore *"should not be the only means of figuring out
the target."* Emitting both forms satisfies **three** requirements from three
literatures. It was never a hedge.

**B. §4.3's fragment ruling has a hole.** V002 gives tree-wide **uniqueness at a
point in time** — it says nothing about **rename**. Under rename, `#state=Foo`
fails exactly as `#transition=Foo:2` fails under insertion, and by Klein/Jones
the silent variant (a name quietly reused for a different state) is both the more
common and the more damaging failure. **State names are durable against
structural motion and fragile against rename.** The ruling needs a rename policy
or it is incomplete in its own terms.

Two further precisions: the claim should be *bare positional addressing carries
no redundancy by which drift could be detected or repaired* (Phelps & Wilensky
demonstrably hardened positional addressing), and the ruling should be framed
**conditionally** — *"transitions are addressed positionally in SMDF today"* —
since XMI gives every transition an `xmi:id`, so a future model change should
read as the principle working rather than the ruling being overturned.

**C. The chip is not transclusion.** Nelson's cut is *different vs. same*;
metadata about a target is a connection between things that are different — his
own definition of a plain **link**. `show=chip` is a **marked anchor with a
presentation specification**. `show=card` / `inventory` / `diagram` *are*
inclusion, but the honest label is **one-way, read-only, instance transclusion**
— they fail identity, two-wayness, and provenance carry. One word for two
behaviours is precisely what Nelson warned produces "misery."

## Where we depart, deliberately

Two departures, both defensible, neither currently defended in the specs. They
should be **stated with their cost**, because a departure a critic names first
reads as an oversight.

**We prohibit where the literature adds redundancy.** Every source that
identifies positional brittleness responds by emitting *more* selectors — never
by removing the brittle form from the grammar. §4.3 is stronger than anything
cited. The justification lives on an axis the literature does not cover:

> An annotation selector is a **private recovery record** held by the annotating
> system, which can afford three strategies and a fuzzy hit. A URI fragment is a
> **public contract** — copied into issues, chronicles, and chat by third parties
> who replay it later with no recovery machinery and no way to detect a silent
> mis-resolution. Redundancy is available to the annotator; it is not available
> to the person who pasted a link.

**We use a non-HTTP scheme.** Linked Data principle 2 and the W3C TAG finding
both say don't. RFC 7595 §3.5 admits schemes "intended for use within a
different, specific set of protocols or applications," and `tag:` and `info:`
are *permanent* registrations with no authoritative resolution at all — so the
door is open. But RFC 7595 §3 requires a scheme definition to state why existing
schemes are insufficient **and** to give a complete bidirectional mapping. Both
are missing, and both are cheap to write. The local evidence is strong: the gaia
wheel host went offline 2026-07-29, which is the TAG's own point about
administrative commitments, delivered at our expense.

## What we should stop leaning on

**Postel.** `SPEC.md` §1 invokes "the Postel rule" by name, uncited, as the
justification for lenient parsing. **RFC 9413** (*Maintaining Robust Protocols*,
IAB, June 2023 — the document formerly drafted as "The Harmful Consequences of
the Robustness Principle") endorses robustness to defects and to attacks and
**rejects** the third reading: *"negative consequences to interoperability
accumulate over time if implementations silently accept faulty input."*

The distinction that saves our design: a resolver that **reports** which layer
answered is on the right side of RFC 9413; one that **guesses** what the caller
meant when a layer is missing is on the wrong side. Our `open` ladder and
`modality` field are reporting mechanisms. Say that, and drop the Postel framing
for lenient *interpretation*.

**And a warning from HTTP's own history:** RFC 7234 §5.5 had exactly our modality
field — including code `112 Disconnected Operation` — and **RFC 9111 §8.3
obsoleted it** because it *"is not widely generated or surfaced to users."*
**Name the surface that renders `modality`, or drop the field.**

## Recommended order of work

Grounded, cheapest-first, each step independently valuable:

1. **Drop `//`.** Highest value, cheapest now — before the terminal surface multiplies where references get printed. Normalize to rootless on output; accept `//` on input forever.
2. **Fix `file://$(hostname)/…`** in the `open` ladder. A one-line change that prevents confidently-wrong links over SSH, which is this stack's normal case.
3. **Rewrite `SPEC-TERMINAL.md` §1** on the marked/unmarked anchor axis. Retire the tmux argument.
4. **Add the rename policy to §4.3**, and reframe the positional claim precisely.
5. **Split the vocabulary in `SPEC.md` §3** — marked anchor vs. inclusion. Stop saying "transclusion" unqualified.
6. **State the two departures with their costs** (§4.1 of the anchoring field, §3.7 of the identification field).
7. **Name modality's consumer**, or drop it. Ground it in harvest either way.
8. *(optional, cheap)* Provisional IANA registration — verified free against the registry as of 2026-07-29; policy is First Come First Served.

Items 1–2 are corrections. Items 3–6 are groundings of decisions already made.
Items 7–8 are choices still open.

## Unverified claims carried forward

Per the source-quality rule, these are carried **marked** rather than dropped.
None is load-bearing except where noted.

| id | issue | action |
| --- | --- | --- |
| `RA-20` (OMG XMI 2.5.1) | **load-bearing** for the "ruling is contingent" argument | fetch the OMG PDF or reduce to a hedge |
| `RA-03` (Phelps & Wilensky tech report) | bibliographic details secondary only | drop or verify |
| `ansi-x364` | no ANSI catalogue record retrieved | cite ECMA-48/ISO 6429 instead |
| `champeon` | primary only on web.archive.org, unfetchable | secondary sources agree; keep marked |
| `nelson-lit-machines` | 1980 vs 1981 unresolved | never assert one date |
| `iso6429`, `ISO18670`, `ISO26324`, `avizienis` | iso.org and IEEE return 403/paywall | metadata corroborated; wording unverified |
| `PURL96` | the ISOC URL redirects to a dead archive | *the canonical citation for persistent locators no longer resolves at its own host* |

🌸: Four literatures, five decades, four different vocabularies — and every one of them arrives saying the same thing to us: stop making the reader guess. Say where the link ends, say which name is the real one, say which layer answered. The whole packet is one sentence wearing four coats.
