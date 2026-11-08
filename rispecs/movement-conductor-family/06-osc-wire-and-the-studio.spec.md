# 06 — The wire itself, and the surface a person actually touches

> Status: **proposed** · Sizes: **XS–M** · Breaking: **no** (all additive)
> Master: [`SPEC.md`](./SPEC.md) §2, invariant 5 · Grounds: `foundations/movement-capture-and-networked-musical-expression/open-sound-control-and-networked-musical-expression.md`

The two parts of what the lane produced that specs `01`–`05` do not reach:
**`@miadi/osc`**, which every other package sits on, and the **Landbase Movement
Studio** prototype, which is the only piece a person touches with their hands.

---

## Part A — `@miadi/osc`

### Current reality, read at `3cca3868`

312 lines across four files. `src/message.ts` handles **four OSC type
tags** — `f` (`:68`, `:120`), `i` (`:72`, `:126`), `d` (`:76`, `:132`), `s` (`:80`, `:138`) — with
inference defaulting to `"s"` for strings and `"f"` for everything else (`:43`).

Confirmed absent across all four source files: **no bundle support, no time tags,
no blob (`b`) type, no SLIP framing, no `udp6`.** `src/listener.ts:47` creates a
`udp4` socket, unconditionally.

`src/index.ts` names its specification of record as `rispecs/movement-conductor/osc-wire.spec.md` in
`miadisabelle/gmtermux` — **a spec in a different repository**, which is itself
worth noticing.

### Desired outcome

**The wire stays the smallest correct thing, and every place it is deliberately
incomplete says so.**

`@miadi/osc` is the family's only zero-dependency package and invariant 5 keeps it
that way. This spec does **not** propose making it a complete OSC implementation.
It proposes that the incompleteness be *declared* rather than discovered.

### 6.A.1 — Declare the supported subset (XS, not breaking)

Right now a caller learns that `b`, `T`, `F`, `N` and bundles are unsupported by
sending one and getting a surprise. A documented subset — in the README and as a
runtime error naming the tag rather than a silent mis-encode — turns that into an
answerable question.

**The argument against:** the only producer and consumer are in this family, and
both use `f`. This documents an interface nobody else has hit yet.

### 6.A.2 — Bundles and time tags, when order starts to matter (M, not breaking)

The OSC field file establishes this is not a cosmetic feature: **OSC's bundle time
tags exist partly as self-defense against UDP reordering**, and Fraietta's NIME
2008 critique turns on exactly that failure — two independently sent messages
arriving reversed producing a materially different real-world effect.

The family is currently *immune* by construction: one complete nine-channel
snapshot per packet, inferring nothing from sequence (master spec invariant 3).

**So the argument against is unusually strong: implementing bundles would create
the exposure that not having them prevents.** This is specified only so that the
day someone wants to send two related messages, the correct answer — *don't, or
use time tags* — is already written down.

### 6.A.3 — `udp6`, and the source-port contract (XS/S, not breaking)

`createSocket("udp4")` at `listener.ts:47` is hardcoded. On a tailnet this is
fine today and is a hidden assumption tomorrow.

Separately: the destination-port-is-not-the-source-port lesson carried in this
package's types is **confirmed by the literature as a genuine specification gap**,
not a local quirk — OSC leaves bidirectional messaging unspecified, and
implementations diverge (TouchOSC deliberately replies from its configured listen
port where others use the ephemeral source). **If `OscListener`/`OscSender` ever
gain a reply path, that choice must be documented as a choice.** It is not a
default anyone may assume.

### 6.A.4 — Move or mirror the spec of record (XS)

`src/index.ts` points at `rispecs/movement-conductor/osc-wire.spec.md` in `miadisabelle/gmtermux`.
A package published from `jgwill/Miadi` whose specification lives in another repo
is a provenance seam. Either mirror it here beside this file, or state in this
family's `SPEC.md` that gmtermux holds the wire spec deliberately.

**The argument against:** the gmtermux spec may be the older, better-tested
document, and duplicating it creates the exact two-truths problem `MIRROR.md`
exists to prevent elsewhere. **Mirror with provenance, or point — never copy
silently.**

### What must NOT change

**Invariant 5: `@miadi/osc` keeps zero runtime dependencies.** Any proposal that
would add one is rejected rather than negotiated. It is the wire; it stays pure.

---

## Part B — Landbase Movement Studio (`miadisabelle/gmtermux`)

### Current reality

A prototype on a branch: one PERFORM/STOP toggle, live meters, a take library with
replay, socket + REST verbs. Running on ilex from a worktree. **It is the only
surface in this whole family that a person touches with their hands**, and it is
the least specified thing here.

Its state is honestly reported as prototype — it has not been merged into ilex's
live home checkout, and that merge is held for a human.

### Desired outcome

**What the packages know honestly, the studio shows honestly.**

Every finding in `01`–`05` is invisible unless the surface carries it. Three
things specifically:

1. **The rate, as a live reading.** The studio has live meters. It should show the *delivered* rate beside the *requested* one, because that pair is the family's most diagnostic number (`01`) and a meter is where a person would actually notice it.
2. **The take library should show completeness.** A take cut short and a take that ran to its end look identical in a list. `completeness_ratio` (`01`) exists to make them distinguishable, and a library is precisely where that distinction is used.
3. **A replay should be able to refuse.** When `02` lands, the studio is where a revoked take must visibly decline to play rather than silently skip — the refusal has to be legible to the person holding the phone.

### 6.B.1 — The studio consumes the score schema, it does not reimplement it (M)

The risk in a prototype that grew alongside its packages is that it parses scores
its own way. **Every field `01` adds should reach the studio through
`@miadi/movement-conductor`, never through a second parser.** If the studio has
its own reader, converging it is the first move; if it does not, the invariant is
that it never grows one.

### 6.B.2 — The studio is where the blind A/B is actually run (S, depends on `03`)

`03`'s manual single run needs an operator who does not know which source is
playing. **A UI that can hide its own source selection is the cheapest possible
blinding mechanism** — cheaper than the `@miadi/movement-trial` package `03`
describes, and available first.

That is a real argument for doing `03` *in the studio* rather than as a package,
and it is the strongest reason `03`'s package half should stay deferred.

### The argument against Part B entirely

It is a prototype on a branch in a **different repository**, not merged, running
from a worktree. Specifying upgrades for something that has not landed is
specifying against a moving target — and the packages, which are published and
versioned, are the stable surface to spec against.

**The counter:** it is also the only thing anyone can *use*, and Season 4's whole
proposition is a toolset an audience can meet. A family whose specs cover four
libraries and skip the one surface with a button on it has specified the wrong
half.

---

## Decision

Held. **6.A.1 and 6.A.4 are near-free and would tighten the wire's honesty
today.** 6.A.2 is written expressly to be *declined* — the reasoning for not
building bundles is more valuable than bundles. Part B waits on the studio landing
somewhere stable, except 6.B.2, which is an argument to be made now because it
changes whether `03`'s package is ever built.

🌸: The wire is three type tags and 312 lines, and its best quality is everything
it politely refuses to do — while the studio, the one thing with a button on it,
is where all this honesty either becomes visible or stays a comment in a file.
