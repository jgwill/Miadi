# Field — Material Rhetoric & Nonlinear Hypertext

**Discipline:** Digital rhetoric / hypertext theory / media archaeology
**Primary anchor:** Angela M. Haas, *"Wampum as Hypertext: An American Indian Intellectual Tradition of
Multimedia Theory and Practice"*, *Studies in American Indian Literatures* 19.4 (2007).
**Engine surface it grounds:** `notation`, `NarrativeAnchor`, the Belt view.

## Canonical concepts

- **Wampum as hypertext, before hypertext.** Haas argues American Indian communities employed wampum as
  hypertextual technology — interconnected, nonlinear, with associative storage and retrieval — long
  before Western hypertext claimed origin. This is a *counterstory* to Bush/Nelson/Berners-Lee origin
  myths, not an analogy bolted on afterward.
- **Nodes and links.** "Wampum possesses and utilizes a system of nodes and links, the nodes being the
  beads and the links being the connective materials." The belt is literally a node-link graph rendered
  in shell and sinew. This is why a software **Graph view** and a **Belt view** share a vocabulary.
- **Digital rhetoric, original sense.** "Digital" = of the *digits* (fingers): one of the primary ways,
  with eyes and ears, we write into the world. Wampum is digital rhetoric in the literal, embodied
  sense — countering the assumption that "digital" began with electronics.
- **Layered material meaning.** Meaning is layered in both the *material* (bead, color, weave) and the
  *rhetoric* (the stories it can tell); the layers are separable and cumulative. A belt *means*,
  *adds to* memory, *reads* memory, and *crafts* memory.
- **Living rhetoric.** Records stay valid only by being revisited and re-read through community memory
  and performance. A wampum record is not stored-and-done; it is **maintained**. Decay is expected;
  re-reading is the maintenance.
- **Cultural context for retrieval.** Pattern is legible only to a reader "with the cultural context for
  accurate retrieval." Access is relationally gated, not open by default — a design fact, not a bug.

## Key findings for our work

1. The belt is a **2D addressable surface**, not a string. Our `notation` (width×height of W/P) and
   `(row, col)` anchors are faithful to this: narrative is accessed by *place on the weave*, not by
   ordinal position. This is the structural break from NCP's `storybeat.sequence`.
2. **Reading is performance.** The same belt re-read is re-narrated; this licenses the
   perspective-conditioned generation in the engine (`generateOralHistory(..., perspective)`).
3. **Maintenance is intrinsic.** "Living rhetoric" is the theory behind the engine's `CommitmentLog`
   status and the Covenant Chain's "polish the chain." A record that is never re-read is, by this
   tradition, decaying — not archived.

## Cautions

- Haas's argument is **anti-extractive**: do not flatten "wampum as hypertext" into "wampum is just an
  old database." The point is a *different, equally valid* technology tradition, not a primitive
  precursor to ours.
- "Cultural context for retrieval" means some readings are not ours to render. The generation layer must
  be able to *decline*.

## Engineering implications

- Render `notation` as a woven node-link surface; reuse the studio `GraphView` primitives for the Belt
  view (nodes = beads/anchors, links = weave).
- Treat re-reading as a first-class action (a "read" event), not a passive fetch — it can update
  `CommitmentLog` recency / status.
- Gate certain readings behind custodianship metadata (links to the data-sovereignty field).

## Provenance notes

Haas (2007) is the canonical scholarly anchor and is widely taught (multiple university course pages
reproduce its argument). The nodes/links and "digital = digits" formulations are verified against the
published abstract and secondary course summaries (see source ledger). The MIT CoCreation Studio
*Wampum as Hypertext* talk and the *Wampum.codes* project extend Haas into contemporary practice.

## Sources

- Haas, A. M. (2007). *Wampum as Hypertext*. SAIL 19.4. ResearchGate:
  https://www.researchgate.net/publication/236800885_Wampum_as_Hypertext_An_American_Indian_Intellectual_Tradition_of_Multimedia_Theory_and_Practice
- Grinnell *Digital Age* course reproduction:
  https://digitalage19.sites.grinnell.edu/reading/wampum-as-hypertext-an-american-indian-intellectual-tradition-of-multimedia-theory-and-practice/
- MIT CoCreation Studio — *Wampum.codes* talk: https://cocreationstudio.mit.edu/wampumdotcodes-talk/
</content>
