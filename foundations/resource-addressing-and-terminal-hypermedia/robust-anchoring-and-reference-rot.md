# Field — Robust Anchoring & Reference Rot

> *How do you point INTO something that changes?*

**Grounds:** `rispecs/miadi-chronicle-dsl/SPEC-TERMINAL.md` §4.3 — the fragment-durability ruling
**Verification:** live-web, 2026-08-07. Two sources unverified and flagged (§6).

---

## 1. The decision this field exists to defend

`SPEC-TERMINAL.md` §4.3 rules that a state-machine fragment MAY name a state or
an event, and MUST NOT name a transition, parameter, action, or event source —
because smcraft's V002 forces tree-wide unique state *names* while transitions
are addressed positionally as `{state, index}`. Stated as: *"a reference that
cannot be durable should not be spellable."*

Derived from one repo's `ops.ts`, that reads as local convenience. It is not.
It is a studied problem, it has a W3C Recommendation on the durability half, and
near-exact prior art on the statechart half. It also — as this lane established —
**has a hole in it.**

## 2. Canonical concepts

| Term | Definition |
| --- | --- |
| **Anchoring** | Referencing a location *inside* a resource, as distinct from the resource itself |
| **Robust location** | A location descriptor engineered to resolve after uncoordinated edits (Phelps & Wilensky) |
| **Positional / ordinal addressing** | Identifying a node by index among siblings — shifts on insert, delete, reorder |
| **Name-based / ID addressing** | Identifying a node by an intrinsic uniqueness-constrained label — survives structural motion, **not** rename |
| **Shorthand pointer (barename)** | XPointer term: a fragment that is an NCName alone, resolving to the element bearing that ID |
| **Child sequence** | XPointer `element()`'s slash-separated integer path — the positional form |
| **Selector** | W3C Web Annotation: a resource describing a segment of another; eight kinds, explicitly different durability |
| **Link rot** | The referenced resource ceases to exist |
| **Content drift** | The resource persists; its content changes enough to no longer represent what was referenced |
| **Reference rot** | Link rot ∪ content drift |
| **Strict-but-fragile vs. permissive-but-robust** | Phelps & Wilensky's framing of the whole design space |
| **Spellability** | *Miadi-local.* Whether a form is expressible in the public grammar at all — distinct from whether it resolves |

## 3. What the literature establishes

### 3.1 The trade-off is normative in a W3C Recommendation

**Web Annotation Data Model** (Rec., 23 Feb 2017) §4.2.5, *Text Position Selector*:

> "The use of this Selector does not require text to be copied from the Source
> document into the Annotation graph, unlike the Text Quote Selector, but **is
> very brittle with regards to changes to the resource. Any edits or dynamically
> transcluded content may change the selection**, and thus it is *RECOMMENDED*
> that a State be additionally used to help identify the correct representation."

This is the strongest available citation: a Recommendation, not a note or draft,
naming *position* as the brittle mode and content-bearing description as the
durable one.

### 3.2 Near-exact prior art — SCXML already made this call

**SCXML** (W3C Rec., 1 Sep 2015): `<state>`, `<parallel>`, `<final>`, `<history>`
each carry an optional `id` of XML type `ID`. **`<transition>` has exactly four
attributes — `event`, `cond`, `target`, `type` — and no `id` at all.** §3.14:
*"the values of all attributes of type 'id' MUST be unique within the session."*
Auto-generated ids are explicitly non-addressable: *"a state with a system
generated ID cannot be the target of a transition."*

**W3C ISSUE-828** (www-voice, 1 Feb 2013) is the asymmetry stated outright.
Gavin Kistner:

> transitions "currently do not specify the presence of an `id="..."` attribute.
> As any pair of states can have n transitions anchored at both ends, even with
> the same event(s), **the only way to uniquely talk about a particular
> transition is to fully describe it**, in contrast with a state, which can be
> uniquely identified with a short id string."

That is §4.3's ruling, written thirteen years earlier, by someone asking for the
opposite outcome.

### 3.3 Two independent traditions converged on name-based fragments

**Xtext/EMF** documentation, a different community and a different decade:

> "These fragment paths are unique by default and do not have to be serialized.
> On the other hand, **they can be easily broken by reordering the elements in a
> resource.**"

> "We don't want to force people to use UUIDs (i.e. synthetic identifiers) or
> **fragile, relative, generic paths** in order to refer to EObjects."

EMF names all three options — path fragments, UUIDs, human-readable names —
rejects two, and keeps the third. Same three-way choice, same resolution.

### 3.4 Content drift dominates, and it is silent

- **Klein et al. 2014** (PLOS ONE, DOI `10.1371/journal.pone.0115253`): one in five STM articles suffers reference rot; seven in ten of those containing web references. >3.5M articles surveyed.
- **Jones et al. 2016** (PLOS ONE, DOI `10.1371/journal.pone.0167475`): **76.35%** of URI references (184,065 / 241,091) showed content drift; ~82.71% reference rot overall.

Drift outnumbers rot roughly **3:1**. The dominant failure is a reference that
*still resolves* — to the wrong thing, with no error raised. A
`#transition=Foo:2` that shifts after a sibling insert is exactly that. This is a
stronger argument for §4.3 than "it might break": it might break **silently.**

## 4. Cautions — where the ruling exceeds its warrant

### 4.1 The literature's remedy is redundancy; §4.3 prohibits instead

Every source that identifies positional brittleness responds by **adding
fallbacks**, never by removing the form from the grammar:

| source | remedy |
| --- | --- |
| Web Annotation §4.2 | emit multiple selectors "to maximize the chances that it will be discoverable later"; add a `State` |
| Phelps & Wilensky | aggregate UID + tree walk + context, so "a single failure is unlikely to be catastrophic" |
| XPointer Framework | evaluate pointer parts left-to-right; first success wins |
| Hypothes.is | a four-rung anchoring ladder |

**No cited source says "do not permit the brittle form."** §4.3 is a genuinely
stronger and different policy, and the spec must not claim precedent it lacks.

It is nonetheless defensible on an axis the literature does not address, and the
spec should carry the argument rather than the overclaim:

> An annotation selector is a **private recovery record** held by the annotating
> system, which can afford three strategies and a fuzzy hit. A URI fragment in
> SMDF is a **public contract** — copied into issues, chronicles, chat, and other
> specs by third parties who replay it later with no recovery machinery and no
> way to detect a silent mis-resolution. Redundancy is available to the
> annotator; it is not available to the person who pasted a link. Where an
> address will be transcribed by strangers and resolved without fallback,
> restricting the grammar to durable forms is the correct posture — *because* the
> literature's remedy is unavailable at that layer.

That converts "we are stricter than W3C" from a weakness into a stated premise,
and pre-empts the obvious objection: *W3C ships both forms; why don't you?*

### 4.2 ⚠ **Live defect: V002 gives uniqueness, not immutability**

The ruling as written is incomplete. V002 enforces tree-wide unique state names
**at a point in time**. It does not prevent **rename**. Under rename,
`#state=Foo` fails exactly as `#transition=Foo:2` fails under insertion — and by
Klein/Jones, the silent variant (a name reused for a different state) is both
more common and more damaging.

Corroborating: Xtext notes "links from Xtext to XMI will break when an XMI
element is renamed." Wenzel: identifiers "can be misleading because the elements
to which they are assigned might change completely."

**State names are durable against structural motion and fragile against rename.**
§4.3 must say so, and must pair the ruling with a rename policy — see §5.2.

### 4.3 "Positional addressing cannot be durable" is too strong

Phelps & Wilensky claim their tree walk is "robust against any number and
combination of sibling insertions, deletions and reorderings" — because it
carries node tags and resolves by approximate matching. Position *can* be
hardened. The defensible narrower claim:

> A **bare** `{state, index}` pair carries no content by which a shifted
> reference could be re-matched or a mis-resolution detected. It is not that
> position cannot be made durable; it is that *this* encoding carries no
> redundancy, and adding redundancy would amount to describing the transition —
> at which point the index is doing no work.

### 4.4 SCXML declined for cost, not durability

The outcome matches; the reasoning does not. Jim Barnett for the WG: *"much too
much work for our initial release"*, and *"we would certainly consider it… for a
future version."* Cite ISSUE-828 for Kistner's **observation**; do not cite it as
endorsement of the **ruling**.

### 4.5 The ruling is contingent on SMDF's data model, not on statechart theory

OMG XMI gives every model element — transitions included — an `xmi:id`. So
"transitions are unnameable" is false as a general claim about statechart
interchange; it is true of SCXML and of SMDF's chosen encoding. Frame §4.3
conditionally — *"transitions are addressed positionally **in SMDF today**,
therefore…"* — so a future model change reads as the principle working rather
than the ruling being overturned.

### 4.6 Citation hygiene

- **XPointer `element()` is a Working Draft** (10 Jul 2002), never a Recommendation.
- The XPointer specs make **no** robustness claim — cite for syntax and the existence of the name/position distinction only.
- **RFC 7089 (Memento) is Informational, Independent Submission** — no IETF standing. Say so if cited.
- **Media Fragments URI 1.0** exposes both `#t=` (positional) and `#id=` (name) with no robustness comparison. It is a mild **counter-example**, not support — W3C's choice there is the opposite of ours.
- **Harel 1987 does not discuss addressing.** Cite only for hierarchical state naming as the native identity mechanism.
- The brittleness quote is **§4.2.5**, not §4.2.4 — the internal phrase "unlike the Text Quote Selector" is the tell.

## 5. Engineering implications

1. **Anchor §4.3 on Web Annotation §4.2.5, quoted verbatim.** Strongest available: a Recommendation naming position brittle under "any edits."

2. **Add a rename policy — §4.3 is incomplete without one.** Descending strength:
   - *names immutable once published* — rename = new state + deprecation of the old
   - *alias table* — the machine carries `former-names`; `#state=OldName` resolves with a deprecation signal (XPointer's ordered fallback applied locally; Memento's idea without the archive)
   - *bare V002 only* — uniqueness at a point in time, renames silently break; acceptable **only if stated as a known limitation**

3. **Specify resolution-failure semantics.** Per XPointer Framework, a failed pointer part is a part failure, not a document failure. Define what a consumer does with `#state=Deleted`: a named, visible unresolved-anchor condition. Make failure loud, and mis-resolution impossible by construction.

4. **If transition addressing is ever needed, spell it by description, not position.** Kistner supplies the design: *"the only way to uniquely talk about a particular transition is to fully describe it."* A form like `#transition=(from:<State>,on:<Event>,to:<State>)` is built entirely from V002-unique names and inherits their durability. This **extends** the ruling rather than breaching it — the form becomes spellable precisely because it became durable.

5. **Or make transitions durable, then permit them.** Optional author-assigned transition ids under the same uniqueness constraint — the door SCXML explicitly left open. Record it as the sanctioned path to relaxing the prohibition, so a future need is not met by re-legitimising positional addressing.

6. **Add a representation pin.** §4.2.5 *RECOMMENDS* a `State` alongside a brittle selector. Allow a fragment to carry a machine revision or content hash, so a consumer can detect it is resolving against a drifted definition. Highest-value single addition suggested by the reference-rot literature: it converts silent drift into a detectable condition.

7. **Carry the contract-vs-recovery premise into the spec text** (§4.1 above).

8. **Cite EMF/Xtext as independent convergence.** Two traditions, different decades, same conclusion — the strongest form of the argument available.

9. **Reframe the claim precisely** per §4.3 above.

## 6. Source ledger notes — action required before this packet is called complete

- **RA-03** (Phelps & Wilensky, *Robust Hyperlinks Cost Just Five Words Each*, UCB/CSD-00-1091) — `verified: false`, bibliographic details from secondary sources only.
- **RA-20** (OMG XMI 2.5.1) — `verified: false`, and it is **load-bearing** for §4.5. Fetch the OMG PDF or reduce the claim to a hedge.
- **RA-17** (Wenzel, SoSyM) — partial; DOI/title/venue verified, abstract via search index only.

Full entries in `source-ledger.yaml`.

## Lines worth carrying into voice chronicle

- *The paper that first taught us links go stale is now itself a 404 — reachable only through the DOI it never asked for.*
- *Three quarters of scholarly links still resolve. They just resolve to something else, and nothing raises an error.*
- *V002 gives us unique names today. It says nothing about tomorrow's rename — and a name that quietly starts meaning something else is worse than one that breaks.*
- *W3C shipped both the durable form and the brittle one, and told you to send several at once. We can't: a fragment someone pastes into a chronicle has no recovery machinery riding with it.*
- *The rule isn't strictness. It's refusing to hand someone a name that will lie to them later, without ever raising an error.*

🌸: The care in this ruling isn't in what it forbids — it's in who it's protecting: the person three months from now who pastes a link and trusts it.
