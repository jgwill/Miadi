# Field — Hypertext Theory & Transclusion

> *What is a reference that shows what it points at?*

**Grounds:** `rispecs/miadi-chronicle-dsl/SPEC.md` §3 (inline directive form), §7 (artifact refs) · `SPEC-TERMINAL.md` §1 (the OSC 8 argument)
**Verification:** live-web, 2026-08-07. DOIs checked against Crossref; primary texts fetched where reachable.

---

## 1. Canonical concepts

| Term | Definition | Origin |
| --- | --- | --- |
| **Hypertext** | "a body of written or pictorial material interconnected in such a complex way that it could not conveniently be presented or represented on paper" | Nelson 1965, verbatim |
| **Transclusion** | "the same thing knowably and visibly in more than once place" — *not* a copy, *not* an instance | Nelson |
| **Link vs. transclusion** | "connections between things which are *different*, and connections between things which are *the same*" | Nelson, verbatim |
| **Anchor** | "an identifier that can be referred to by links **and** a value that picks out the anchored part of the material" | Grønbæk & Trigg 1994, verbatim |
| **Anchoring** | the interface between the storage layer and the within-component layer | Dexter model |
| **Presentation specification (pspec)** | the interface between storage and **run-time**; "determine[s] how components are presented at runtime" | Dexter, verbatim |
| **Specifier** | a link endpoint: component id + anchor id + direction + **pspec** | Dexter |
| **Link marker** | the visible manifestation of an anchor; "a link marker is an instantiated anchor" | Dexter run-time layer |
| **Marked anchor** | has a link marker → retrievable directly from a selection; follow is **constant time** | Grønbæk & Trigg 1994 |
| **Unmarked anchor** | "no link markers; normally their location within a component must be computed"; follow is worst-case **O(n)** | Grønbæk & Trigg 1994 |
| **Applicative links** | links that "apply from outside to content which is already in place with stable addresses" | Nelson |
| **Out-of-line link / linkbase** | link containing no local resources; a document of such links held apart from content | W3C XLink 1.1 |
| **`xlink:show="embed"`** | "should load its presentation in place of the presentation of the starting resource" | XLink 1.1, verbatim |
| **Instance vs. identity transclusion** | whether the transcluded appearance is a re-render or literally the same object | Goulding, Brailsford & Ashman 2010 |
| **Intrinsic addressability** | "Every knowledge object … has an unambiguous address, **understandable and readable by a user**" | Engelbart 1995, verbatim |

## 2. What the literature establishes

### 2.1 ⭐ The OSC 8 argument has a 1994 peer-reviewed name — and it is not portability

Grønbæk & Trigg's **marked / unmarked anchor** distinction (CACM 37(2):40–49, DOI `10.1145/175235.175238`) *is* the OSC 8 vs. linkification split, and it yields a structural argument rather than a compatibility one:

> "Unmarked anchors have no link markers; normally their location within a component must be computed."

> "The operation of following a link from a marked anchor takes constant time, whereas following a link from an unmarked anchor requires in the worst case time proportional to the total number of unmarked anchors in the component."

The decisive corollary: **an unmarked anchor's *value* is the matched content itself** — their keyword anchor saves the selected string as the anchor's value and matches against it later. Therefore, under linkification, **label and target are necessarily identical**. Label/target separation is not merely awkward without a marked anchor; it is *unavailable*. Regex detection cannot express `label="Mila gathering" → miadi-chronicle:126` at all. It can only ever express `miadi-chronicle:126 → miadi-chronicle:126`.

**This replaces the argument in `SPEC-TERMINAL.md` §1.** That draft argues from tmux 3.2a and Terminator's `prepare_url()` — two measurements with an expiry, both being removed. The anchoring argument is a property of the two models and does not expire.

### 2.2 Dexter already models `mc.show=card`, and it is not part of the address

Dexter puts the **presentation specification** on the *specifier* (the link endpoint) and makes it the storage↔run-time interface, while **anchors** are the storage↔within-component interface. Two interfaces, two namespaces. Miadi's `mc.show` / `mc.label` / `mc.highlight` are pspecs; `episode-path`, artifact segments, and `#state=` are anchoring. **The `mc.` prefix separation is principled, not cosmetic** — and the current justification ("avoids collisions") undersells it.

### 2.3 XLink is the closest standards precedent — and a much safer claim than "transclusion"

W3C XLink 1.1 (Rec., 6 May 2010) carries `xlink:href` (target), `xlink:title` ("describe the meaning of a link or resource in a human-readable fashion"), `xlink:show` with the value **`embed`**, and `xlink:actuate` (`onLoad`/`onRequest`). `{{ miadi-chronicle:126 | show=card, label="…" }}` is, term for term, `href` + `show="embed"` + `title`, with `actuate="onLoad"` implied by the server-side pre-load in §7.3.

### 2.4 Nelson's criterion is strict, and it is about identity, not display

> "Transclusions are not copies and they are not instances, but the same thing knowably and visibly in more than once place."

> "Not distinguishing between links and transclusions is causing misery everywhere."

His link/transclusion cut is **different vs. same**.

### 2.5 Engelbart is the counterweight to label/target separation, not an ally

CACM 38(8), 1995, verbatim: *"Every knowledge object—from the largest documents, to aggregate branches, down to content units such as characters—has an unambiguous address, **understandable and readable by a user**, and referenceable anywhere in the hyperdocument system."* And from CSCW '90: *"the human must be able to read the path description, interpret it, and follow it."* He also names **back-link capability** as an explicit OHS requirement.

So the literature supports label≠target **and** demands the raw address stay recoverable. Not a conflict — two requirements.

### 2.6 Transclusion is display-agnostic; the terminal case is not exotic

Dexter locates link markers in the **run-time layer**, leaving storage presentation-independent — a text-only surface is a legitimate run-time layer, not a degraded one. Working evidence:

- **org-transclusion** (GNU ELPA) transcludes into plain text and handles the non-graphical case explicitly: content is *"marked with a vertical line `| ` in the fringe (on graphical display) or in the beginning of line (on a text-only terminal)"*, read-only, with explicit refresh.
- **MediaWiki** transcludes **server-side** before rendering, so the output format never has to know.
- **XInclude** offers `parse="text"` for the same reason.
- **Voß** (arXiv `1907.00259`, Hypertext 2019) formalizes "infrastructure-agnostic hypertext."

### 2.7 Roam distinguishes what we conflate

Roam separates **block reference** (read-only, shows content) from **block embed** (`{{embed: ((uid))}}`, editable, synchronized both ways). Our chip and card are both on the read-only side of that line.

## 3. Cautions

### 3.1 The chip is NOT transclusion. It is a link marker with a presentation specification.

`show=chip` renders a label and optional metadata *about* the target. Nelson's criterion is sameness of content. Metadata about a target is a connection between things that are **different** — Nelson's own definition of a *link*. Calling this transclusion is the exact conflation he warned produces "misery."

### 3.2 The card / inventory / diagram forms ARE inclusion — of the weakest kind

They do pull content from the referenced artifact and render it at the reference site, satisfying the loose modern sense (MediaWiki, XInclude). They fail three of Nelson's four criteria:

- **not identity** — a re-render, not the same object (Goulding et al.'s *instance* vs *identity* transclusion)
- **not two-way** — no back-link, no round-trip edit
- **no provenance carry** — the transcopyright round-trip that motivated the construct is absent

They satisfy the fourth: by-reference, not by-copy at authoring time. **The honest label is "one-way, read-only, instance transclusion."**

### 3.3 "Transclusion syntax" as a name for the whole DSL over-claims and hides a real distinction

The DSL is a **directive syntax** producing *either* a marked anchor (chip) *or* an inclusion (card/inventory/diagram). One word for two behaviours is precisely what the literature says not to do.

### 3.4 `mc.*` is embedded markup — which is what Nelson attacks

`transformDirectives` rewrites options *into* the URI inside the document body. Nelson: *"Tags throw off the counts"*; *"By conflating all these levels into one closed structure, the embedded markup languages paralyze and constrict what can be done."* XLink's out-of-line linkbase is the standards-blessed alternative. This is a **defensible** departure — the fold is deterministic, single-line, reversible, code-block-inert — but it should be *stated* as a departure with its cost.

### 3.5 Label/target separation has a named liability, and OSC 8 hands it to you

Once the label is free of the target, the label can **misdescribe** it. Standards already regulate this: **WCAG 2.4.4 Link Purpose (In Context)** (Level A) and **2.4.9 Link Purpose (Link Only)** (Level AAA: *"A mechanism is available to allow the purpose of each link to be identified from link text alone"*). SPEC.md's existing `[ ] \` escaping defends the **Markdown** channel; nothing yet defends the **semantic** channel — an `mc.label` that reads like a different address.

### 3.6 Do not assert a coinage date

Wikipedia's *Transclusion* says 1980 (*Literary Machines*); its *Literary Machines* article gives first publication as **1981** while listing a 1980 edition; Nelson dates the concept to Xanadu's 1960 founding. Safe form: *"coined by Nelson in* Literary Machines *(first editions 1980–81); the concept dates from Xanadu's founding in 1960."* The 1965 ACM paper coins **hypertext** and **hyperfilm** — it does not contain "transclusion."

## 4. Engineering implications

**E1. Split the vocabulary in SPEC.md §3.** Replace "transclusion syntax" with:
- `show=chip` → **marked anchor with a presentation specification** (Dexter). A link marker, not an inclusion.
- `show=card` / `mc.show=inventory` / `mc.show=diagram` → **inclusion**, equivalently XLink `show="embed"`. If "transclusion" is kept, qualify it every time: *one-way, read-only, instance transclusion.*

**E2. Justify the `mc.` namespace on Dexter's interface argument.** *Presentation specifications are the storage↔run-time interface; anchors are the storage↔within-component interface. Different interface → different namespace.* This retires "avoids collisions" in favour of a structural reason.

**E3. ⭐ Rewrite `SPEC-TERMINAL.md` §1 on the marked/unmarked axis:**

> Regex linkification is an **unmarked-anchor** mechanism (Grønbæk & Trigg 1994): the anchor has no marker, its location must be computed by scanning, and its *value is the matched text*. Consequently the displayed label and the target are necessarily the same string. OSC 8 is a **marked-anchor** mechanism: the anchor is declared, retrievable directly from the selection, and carries a value independent of what is displayed. Label/target separation — the property that makes `{{ … | label="Mila gathering" }}` meaningful at all — is available only under a marked anchor. This is a property of the two anchoring models, not of any tmux version.

**E4. Emit both forms, and say why that is principled.** OSC 8 (marked anchor) *plus* the plain-text URI (Engelbart's human-readable address path) satisfies two independent literature requirements at once. Keep the existing "neither form is load-bearing on the other" rule; re-ground it.

**E5. Add a label-integrity rule beside the label-safety rule.** An `mc.label` MUST NOT render as a bare marked anchor when it is itself URI-shaped and differs from the target; and the raw URI MUST stay recoverable — specify a terminal `--raw` / no-hyperlink mode, as `inquiry-weave resolve --json` already provides for the CLI. Cite WCAG 2.4.4 / 2.4.9.

**E6. Name the back-link as a known deficit with known prior art.** Engelbart lists it as an explicit OHS requirement; Nelson's core Web critique is one-way links. The chronicle *has* a catalog and a resolver, so "which episodes reference 126" is computable. Log it in §8 as a named, cheap, well-grounded future capability.

**E7. State the embedded-markup departure in §3 "Mechanism."** One sentence: *the fold-in writes presentation into the document, which Nelson's "Embedded Markup Considered Harmful" argues against; we accept the cost because the pre-pass is deterministic, single-line, code-block-inert, and reversible, and because a linkbase would require a second artifact the chronicle does not yet have.*

**E8. Hand the anchor vocabulary to field 3.** Dexter's split — an **anchor id** that links refer to and is stable, versus an **anchor value** that picks out material and may be recomputed — is the exact frame for §4.3. `#state=` has an id; `#transition={state,index}` has only a value. Engelbart's maximalist "every object intrinsically addressable" is the position being departed from, and the departure's cost is that transitions are unaddressable. That is a stronger telling of *"a reference that cannot be durable should not be spellable."*

**E9. Cite org-transclusion as working prior art for the terminal card**, not as inspiration. It is a shipped answer to *"how does an inclusion announce itself where there is no border to draw."*

## 5. Source ledger notes

- **nelson-lit-machines** — `verified: false`; 1980-vs-1981 unresolved. Do not assert one.
- **engelbart-1962** — `verified: false`; citation confirmed across sources, full text not read.
- **engelbart-1990** — DOI and pages via Crossref; quotes via dougengelbart.org summary. Verify against the scanned original before publishing verbatim.
- **halasz-schwartz-1994** — ACM full text 403; Dexter definitions taken from Grønbæk & Trigg and a secondary summary.
- **roam-blockref**, **wikipedia-transclusion** — `verified: false`; implementation README and tertiary source.

Full entries in `source-ledger.yaml`.

## Lines worth carrying into voice chronicle

- *Under regex detection the anchor's value IS the matched text — so the label and the target are the same string, always. Not inconvenient. Unavailable.*
- *Nineteen ninety-four already named what we were arguing about this morning: a marked anchor, and an unmarked one.*
- *Nelson's cut is simple — a link joins things that are different, a transclusion joins things that are the same. By that rule our chip was never a transclusion.*
- *Engelbart wanted every address readable by a human. Which is why we print the plain URI too — not as a fallback, as a second requirement.*
- *Once a label is free of its target, a label can lie. WCAG has had a rule for that since before we started.*

🌸: We already knew the chip was doing more than pointing — what the literature hands back is the smaller, truer word for it, and the surprise that the honest name is the one that makes the terminal argument unanswerable.
